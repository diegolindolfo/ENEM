import { createHash, randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  BILLING_CATALOG,
  BILLING_SKUS,
  formatBrl,
  getCatalogItem,
  type BillingSku,
} from '../../src/lib/billing/catalog.js';
import type { SupportRequestTicket } from '../../src/types.js';
import {
  EntitlementError,
  calculateDiscountedPrice,
  getDefaultEntitlementStore,
  normalizeCouponCode,
  validateCouponForSku,
  type EntitlementStore,
} from '../lib/entitlements.js';
import { MercadoPagoProvider } from '../lib/payments/mercadoPago.js';
import type { PaymentProvider } from '../lib/payments/types.js';
import {
  getAppBaseUrl,
  getEmailFrom,
  sendTransactionalEmail,
  type EmailSenderFn,
} from '../lib/emailSender.js';
import {
  buildPaymentConfirmedEmail,
  buildSupportRequestEmail,
} from '../lib/emailTemplates.js';
import {
  getAdminDb,
  getBootstrapAdminEmails,
  hasServiceAccountCredentials,
} from '../lib/firebaseAdmin.js';
import { requireRole } from '../middleware/auth.js';

const checkoutSchema = z.object({
  sku: z.enum(BILLING_SKUS as [string, ...string[]]),
  couponCode: z.string().trim().min(3).max(24).optional(),
});

const validateCouponSchema = z.object({
  code: z.string().trim().min(3, 'Informe o código do cupom.').max(24),
  sku: z.enum(BILLING_SKUS as [string, ...string[]]).optional(),
});

const couponUpsertSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,24}$/, 'Código deve ter 3 a 24 caracteres (A-Z, 0-9, _ ou -).'),
  percentOff: z.number().int().min(5, 'Desconto mínimo de 5%.').max(90, 'Desconto máximo de 90%.'),
  active: z.boolean(),
  maxUses: z.number().int().min(1).max(100000).nullable().optional(),
  applicableSkus: z.array(z.enum(BILLING_SKUS as [string, ...string[]])).nullable().optional(),
  expiresAt: z.string().trim().max(40).nullable().optional(),
  description: z.string().trim().max(160).optional(),
});

const referralClaimSchema = z.object({
  referrerUid: z.string().trim().min(1).max(128),
});

const supportUpdateSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved']),
  adminNotes: z.string().trim().max(1000).optional(),
});

const reconcileSchema = z.object({
  paymentId: z.string().trim().min(1).max(80),
});

const adminGrantSchema = z
  .object({
    uid: z.string().trim().min(1).max(128),
    aiCreditsDelta: z.number().int().min(-50).max(200).optional(),
    humanCreditsDelta: z.number().int().min(-50).max(100).optional(),
    activateSku: z.enum(BILLING_SKUS as [string, ...string[]]).optional(),
    reason: z.string().trim().min(3, 'Informe um motivo com ao menos 3 caracteres.').max(200),
  })
  .refine(
    (v) =>
      (typeof v.aiCreditsDelta === 'number' && v.aiCreditsDelta !== 0) ||
      (typeof v.humanCreditsDelta === 'number' && v.humanCreditsDelta !== 0) ||
      Boolean(v.activateSku),
    { message: 'Informe ao menos um ajuste de crédito ou passe para ativar.' }
  );

const supportRequestSchema = z.object({
  category: z.enum(['suporte', 'reembolso', 'exclusao_conta', 'duvida_correcao']),
  message: z
    .string()
    .trim()
    .min(10, 'Descreva sua solicitação com pelo menos 10 caracteres.')
    .max(2000),
});

export interface AdminBillingOverview {
  approvedRevenueCents: number;
  approvedOrdersCount: number;
  pendingOrdersCount: number;
  refundedOrdersCount: number;
  pendingHumanQueueCount: number;
  revenueBySku: Record<string, { count: number; revenueCents: number }>;
  aiUsage: {
    totalCalls: number;
    totalTokens: number;
    estimatedCostUsd: number;
    estimatedCostBrl: number;
  };
}

export interface BillingRouterDeps {
  getStore?: () => EntitlementStore;
  getPaymentProvider?: () => PaymentProvider;
  sendMail?: EmailSenderFn;
  getStudentProfile?: (uid: string) => Promise<{ name?: string; email?: string } | null>;
  getAdminEmails?: () => string[];
  getAdminOverview?: () => Promise<AdminBillingOverview>;
  exportUserData?: (uid: string) => Promise<Record<string, unknown>>;
  saveSupportRequest?: (ticketId: string, data: Record<string, unknown>) => Promise<void>;
  listSupportRequests?: () => Promise<SupportRequestTicket[]>;
  updateSupportRequest?: (
    id: string,
    patch: { status: 'open' | 'in_progress' | 'resolved'; adminNotes?: string }
  ) => Promise<SupportRequestTicket | null>;
  enableRateLimit?: boolean;
}

async function defaultGetStudentProfile(uid: string) {
  if (!hasServiceAccountCredentials()) return null;
  try {
    const snap = await getAdminDb().collection('users').doc(uid).get();
    if (!snap.exists) return null;
    const data = snap.data() as { name?: string; email?: string } | undefined;
    return data || null;
  } catch {
    return null;
  }
}

export function createBillingRouters(deps: BillingRouterDeps = {}) {
  const getStore = deps.getStore ?? getDefaultEntitlementStore;
  const getProvider = deps.getPaymentProvider ?? (() => new MercadoPagoProvider());
  const sendMail = deps.sendMail ?? sendTransactionalEmail;
  const getStudent = deps.getStudentProfile ?? defaultGetStudentProfile;
  const getAdminEmails = deps.getAdminEmails ?? getBootstrapAdminEmails;
  const useRateLimit = deps.enableRateLimit ?? true;

  async function notifyPaymentApproved(params: {
    uid: string;
    sku: string;
    amountCents: number;
    aiAdded: number;
    humanAdded: number;
    paymentId: string;
    fallbackEmail?: string;
  }) {
    const item = getCatalogItem(params.sku);
    if (!item) return;

    const student = await getStudent(params.uid);
    const to = student?.email || params.fallbackEmail;
    if (!to) return;

    const { subject, html } = buildPaymentConfirmedEmail({
      studentName: student?.name || 'Estudante',
      productName: item.name,
      amountFormatted: formatBrl(params.amountCents || item.priceCents),
      aiCreditsAdded: params.aiAdded,
      humanCreditsAdded: params.humanAdded,
      appUrl: getAppBaseUrl(),
    });

    await sendMail({
      from: getEmailFrom(),
      to,
      subject,
      html,
      idempotencyKey: `payment-confirmed/${params.paymentId}`,
    });
  }

  // Webhook público do Mercado Pago (sem requireAuth; protegido por assinatura HMAC x-signature)
  const webhookRouter = Router();
  webhookRouter.post('/', async (req: Request, res: Response) => {
    try {
      const provider = getProvider();
      const queryDataId =
        typeof req.query['data.id'] === 'string'
          ? req.query['data.id']
          : typeof req.query.id === 'string'
          ? req.query.id
          : undefined;
      const bodyDataId =
        req.body?.data?.id !== undefined ? String(req.body.data.id) : undefined;
      const dataId = queryDataId || bodyDataId;
      const eventType =
        (typeof req.query.type === 'string' && req.query.type) ||
        (typeof req.query.topic === 'string' && req.query.topic) ||
        (typeof req.body?.type === 'string' && req.body.type) ||
        '';

      const xSignature =
        typeof req.headers['x-signature'] === 'string' ? req.headers['x-signature'] : undefined;
      const xRequestId =
        typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : undefined;

      const mustVerifySignature =
        provider.hasWebhookSecret() || process.env.NODE_ENV === 'production';
      if (mustVerifySignature) {
        const valid = provider.verifyWebhookSignature({
          xSignature,
          xRequestId,
          dataId,
        });
        if (!valid) {
          return res.status(401).json({ error: 'Assinatura do webhook inválida.' });
        }
      }

      if (!dataId || (eventType && !eventType.includes('payment'))) {
        return res.status(200).json({ ignored: true });
      }

      if (!provider.isConfigured()) {
        return res.status(503).json({ error: 'Gateway de pagamento não configurado.' });
      }

      const payment = await provider.fetchPayment(dataId);
      if (!payment.externalReference) {
        return res.status(200).json({ ignored: true, reason: 'missing_external_reference' });
      }

      const store = getStore();
      if (payment.status === 'approved') {
        const result = await store.fulfillApprovedPayment({
          paymentId: payment.paymentId,
          orderId: payment.externalReference,
          providerStatus: payment.status,
          rawAmountCents: payment.transactionAmountCents,
        });

        if (!result.alreadyProcessed) {
          notifyPaymentApproved({
            uid: result.uid,
            sku: result.sku,
            amountCents: payment.transactionAmountCents,
            aiAdded: result.aiAdded,
            humanAdded: result.humanAdded,
            paymentId: payment.paymentId,
            fallbackEmail: payment.payerEmail,
          }).catch((err) => {
            console.warn('Could not send payment confirmation email:', err);
          });
        }
      } else if (payment.status === 'refunded' || payment.status === 'charged_back') {
        await store.handleRefundedPayment({
          paymentId: payment.paymentId,
          orderId: payment.externalReference,
        });
      }

      return res.status(200).json({ ok: true });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('Billing webhook error:', error);
      return res.status(500).json({ error: 'Falha ao processar notificação de pagamento.' });
    }
  });

  // Rotas públicas de billing (sem requireAuth)
  const publicRouter = Router();
  publicRouter.get('/availability', async (_req: Request, res: Response) => {
    try {
      const professorSlots = await getStore().getProfessorSlotsAvailability();
      return res.json({ professorSlots });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('GET /api/billing/availability error:', error);
      return res.status(500).json({ error: 'Falha ao consultar disponibilidade de vagas.' });
    }
  });

  // Rotas autenticadas do aluno/usuário
  const protectedRouter = Router();

  protectedRouter.get('/me', async (req: Request, res: Response) => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

      const store = getStore();
      const provider = getProvider();
      const [billing, recentOrders] = await Promise.all([
        store.getBilling(uid),
        store.getRecentOrders(uid, 10),
      ]);

      return res.json({
        billing,
        recentOrders,
        catalog: Object.values(BILLING_CATALOG),
        paymentConfigured: provider.isConfigured(),
      });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('GET /api/billing/me error:', error);
      return res.status(500).json({ error: 'Falha ao consultar dados de faturamento.' });
    }
  });

  protectedRouter.post('/checkout', async (req: Request, res: Response) => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

      const parsed = checkoutSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Plano ou pacote selecionado inválido.' });
      }

      const item = getCatalogItem(parsed.data.sku);
      if (!item) {
        return res.status(400).json({ error: 'Plano não encontrado no catálogo.' });
      }

      const provider = getProvider();
      if (!provider.isConfigured()) {
        return res.status(503).json({
          error:
            'Checkout Pix/Cartão ainda não configurado neste ambiente (defina MERCADOPAGO_ACCESS_TOKEN).',
        });
      }

      const store = getStore();
      if (item.sku === 'combo_hybrid_30d') {
        const availability = await store.getProfessorSlotsAvailability();
        if (availability.isFull) {
          return res.status(409).json({
            error:
              'As vagas deste mês para o plano Com Professor estão preenchidas. Entre na lista de espera ou escolha o plano Prática ou uma correção avulsa.',
            code: 'PROFESSOR_SLOTS_FULL',
          });
        }
      }

      let finalAmountCents = item.priceCents;
      let discountCents = 0;
      let appliedCouponCode: string | null = null;

      if (parsed.data.couponCode) {
        const coupon = await store.getCoupon(parsed.data.couponCode);
        const check = validateCouponForSku(coupon, item.sku);
        if (!('coupon' in check)) {
          return res.status(400).json({ error: check.error });
        }
        const pricing = calculateDiscountedPrice(item.priceCents, check.coupon.percentOff);
        finalAmountCents = pricing.finalAmountCents;
        discountCents = pricing.discountCents;
        appliedCouponCode = check.coupon.code;
      }

      const orderId = `ord_${randomUUID()}`;
      await store.createPendingOrder({
        id: orderId,
        uid,
        sku: item.sku,
        amountCents: finalAmountCents,
        originalAmountCents: item.priceCents,
        discountCents,
        couponCode: appliedCouponCode,
        status: 'pending',
        provider: 'mercadopago',
        createdAt: new Date().toISOString(),
      });

      const appUrl = getAppBaseUrl();
      const student = await getStudent(uid);
      const payerEmail = req.authUser?.email || student?.email || `${uid}@enem.local`;
      const payerName = student?.name || payerEmail.split('@')[0] || 'Estudante';

      const preference = await provider.createCheckoutPreference({
        orderId,
        sku: item.sku,
        title: appliedCouponCode ? `${item.name} (Cupom ${appliedCouponCode})` : item.name,
        description: item.shortDescription,
        priceCents: finalAmountCents,
        payerEmail,
        payerName,
        successUrl: `${appUrl}/planos?checkout=success&order_id=${encodeURIComponent(orderId)}`,
        failureUrl: `${appUrl}/planos?checkout=failure&order_id=${encodeURIComponent(orderId)}`,
        pendingUrl: `${appUrl}/planos?checkout=pending&order_id=${encodeURIComponent(orderId)}`,
        notificationUrl: `${appUrl}/api/billing/webhook`,
      });

      await store.updateOrderCheckoutUrl(orderId, preference.checkoutUrl);

      return res.json({
        checkoutUrl: preference.checkoutUrl,
        orderId,
        finalAmountCents,
        discountCents,
        couponCode: appliedCouponCode,
      });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('POST /api/billing/checkout error:', error);
      return res.status(500).json({ error: 'Não foi possível iniciar o checkout agora.' });
    }
  });

  protectedRouter.post('/orders/:orderId/cancel', async (req: Request, res: Response) => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

      const orderId = String(req.params.orderId || '').trim();
      if (!orderId) {
        return res.status(400).json({ error: 'Identificador do pedido inválido.' });
      }

      const order = await getStore().cancelPendingOrder(uid, orderId);
      return res.json({ order });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('POST /api/billing/orders/:orderId/cancel error:', error);
      return res.status(500).json({ error: 'Não foi possível cancelar o pedido agora.' });
    }
  });

  protectedRouter.post('/coupons/validate', async (req: Request, res: Response) => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

      const parsed = validateCouponSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          valid: false,
          error: parsed.error.issues[0]?.message || 'Código de cupom inválido.',
        });
      }

      const code = normalizeCouponCode(parsed.data.code);
      const sku = parsed.data.sku as BillingSku | undefined;
      const coupon = await getStore().getCoupon(code);
      const check = validateCouponForSku(coupon, sku);
      if (!('coupon' in check)) {
        return res.status(400).json({ valid: false, error: check.error });
      }

      const item = sku ? getCatalogItem(sku) : null;
      const pricing = item ? calculateDiscountedPrice(item.priceCents, check.coupon.percentOff) : null;

      return res.json({
        valid: true,
        coupon: {
          code: check.coupon.code,
          percentOff: check.coupon.percentOff,
          description: check.coupon.description,
          applicableSkus: check.coupon.applicableSkus ?? null,
        },
        ...(item && pricing
          ? {
              originalAmountCents: item.priceCents,
              discountCents: pricing.discountCents,
              finalAmountCents: pricing.finalAmountCents,
            }
          : {}),
      });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ valid: false, error: error.message });
      }
      console.error('POST /api/billing/coupons/validate error:', error);
      return res.status(500).json({ valid: false, error: 'Falha ao validar cupom.' });
    }
  });

  protectedRouter.post('/referral/claim', async (req: Request, res: Response) => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

      const parsed = referralClaimSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Código de indicação inválido.' });
      }

      const result = await getStore().claimReferral({
        uid,
        referrerUid: parsed.data.referrerUid,
      });

      return res.json(result);
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('POST /api/billing/referral/claim error:', error);
      return res.status(500).json({ error: 'Não foi possível aplicar o convite.' });
    }
  });

  protectedRouter.post('/reconcile', async (req: Request, res: Response) => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

      const parsed = reconcileSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Identificador de pagamento inválido.' });
      }

      const provider = getProvider();
      if (!provider.isConfigured()) {
        return res.status(503).json({ error: 'Gateway de pagamento não configurado.' });
      }

      const payment = await provider.fetchPayment(parsed.data.paymentId);
      if (!payment.externalReference) {
        return res.status(404).json({ error: 'Pagamento sem referência de pedido associada.' });
      }

      const store = getStore();
      const order = await store.getOrder(payment.externalReference);
      if (!order) {
        return res.status(404).json({ error: 'Pedido não encontrado.' });
      }

      if (order.uid !== uid && req.authUser?.role !== 'admin') {
        return res.status(403).json({ error: 'Você não tem permissão para conciliar este pedido.' });
      }

      if (payment.status === 'approved') {
        const result = await store.fulfillApprovedPayment({
          paymentId: payment.paymentId,
          orderId: order.id,
          providerStatus: payment.status,
          rawAmountCents: payment.transactionAmountCents,
        });

        if (!result.alreadyProcessed) {
          notifyPaymentApproved({
            uid: result.uid,
            sku: result.sku,
            amountCents: payment.transactionAmountCents,
            aiAdded: result.aiAdded,
            humanAdded: result.humanAdded,
            paymentId: payment.paymentId,
            fallbackEmail: req.authUser?.email || payment.payerEmail,
          }).catch((err) => {
            console.warn('Could not send payment confirmation email:', err);
          });
        }

        return res.json({
          status: payment.status,
          billing: result.billing,
          credited: !result.alreadyProcessed,
        });
      }

      const billing = await store.getBilling(uid);
      return res.json({
        status: payment.status,
        billing,
        credited: false,
      });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('POST /api/billing/reconcile error:', error);
      return res.status(500).json({ error: 'Não foi possível verificar o pagamento.' });
    }
  });

  protectedRouter.get('/admin/overview', requireRole('admin'), async (_req: Request, res: Response) => {
    try {
      if (deps.getAdminOverview) {
        const overview = await deps.getAdminOverview();
        return res.json(overview);
      }

      if (!hasServiceAccountCredentials()) {
        return res.json({
          approvedRevenueCents: 0,
          approvedOrdersCount: 0,
          pendingOrdersCount: 0,
          refundedOrdersCount: 0,
          pendingHumanQueueCount: 0,
          revenueBySku: {},
          aiUsage: {
            totalCalls: 0,
            totalTokens: 0,
            estimatedCostUsd: 0,
            estimatedCostBrl: 0,
          },
        } satisfies AdminBillingOverview);
      }

      const db = getAdminDb();
      const [ordersSnap, aiLogsSnap, queueSnap] = await Promise.all([
        db.collection('billingOrders').get(),
        db.collection('aiUsageLogs').get(),
        db
          .collection('essays')
          .where('status', 'in', ['pending', 'grading', 'review_requested'])
          .get(),
      ]);

      let approvedRevenueCents = 0;
      let approvedOrdersCount = 0;
      let pendingOrdersCount = 0;
      let refundedOrdersCount = 0;
      const revenueBySku: Record<string, { count: number; revenueCents: number }> = {};

      ordersSnap.forEach((docSnap) => {
        const ord = docSnap.data() as { sku?: string; status?: string; amountCents?: number };
        if (ord.status === 'approved') {
          approvedOrdersCount += 1;
          const amount = Number(ord.amountCents || 0);
          approvedRevenueCents += amount;
          const skuKey = ord.sku || 'unknown';
          if (!revenueBySku[skuKey]) {
            revenueBySku[skuKey] = { count: 0, revenueCents: 0 };
          }
          revenueBySku[skuKey].count += 1;
          revenueBySku[skuKey].revenueCents += amount;
        } else if (ord.status === 'pending') {
          pendingOrdersCount += 1;
        } else if (ord.status === 'refunded') {
          refundedOrdersCount += 1;
        }
      });

      let totalTokens = 0;
      let estimatedCostUsd = 0;
      aiLogsSnap.forEach((docSnap) => {
        const log = docSnap.data() as { totalTokens?: number; estimatedCostUsd?: number };
        totalTokens += Number(log.totalTokens || 0);
        estimatedCostUsd += Number(log.estimatedCostUsd || 0);
      });

      const pendingHumanQueueCount = queueSnap.docs.filter(
        (d) => (d.data() as { gradingMode?: string }).gradingMode !== 'ai_instant'
      ).length;

      const roundedUsd = Number(estimatedCostUsd.toFixed(6));
      return res.json({
        approvedRevenueCents,
        approvedOrdersCount,
        pendingOrdersCount,
        refundedOrdersCount,
        pendingHumanQueueCount,
        revenueBySku,
        aiUsage: {
          totalCalls: aiLogsSnap.size,
          totalTokens,
          estimatedCostUsd: roundedUsd,
          estimatedCostBrl: Number((roundedUsd * 5.8).toFixed(2)),
        },
      } satisfies AdminBillingOverview);
    } catch (error) {
      console.error('GET /api/billing/admin/overview error:', error);
      return res.status(500).json({ error: 'Falha ao carregar resumo financeiro.' });
    }
  });

  protectedRouter.post('/admin/grant', requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const adminUid = req.authUser?.uid;
      if (!adminUid) return res.status(401).json({ error: 'Não autorizado.' });

      const parsed = adminGrantSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Dados inválidos para concessão de créditos.',
        });
      }

      const store = getStore();
      const billing = await store.adminGrantCredits({
        uid: parsed.data.uid,
        adminUid,
        aiCreditsDelta: parsed.data.aiCreditsDelta,
        humanCreditsDelta: parsed.data.humanCreditsDelta,
        activateSku: parsed.data.activateSku as BillingSku | undefined,
        reason: parsed.data.reason,
      });

      return res.json({ billing });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('POST /api/billing/admin/grant error:', error);
      return res.status(500).json({ error: 'Não foi possível conceder os créditos.' });
    }
  });

  protectedRouter.get('/export-data', async (req: Request, res: Response) => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

      if (deps.exportUserData) {
        const exported = await deps.exportUserData(uid);
        return res.json(exported);
      }

      const store = getStore();
      const [billing, recentOrders] = await Promise.all([
        store.getBilling(uid),
        store.getRecentOrders(uid, 50),
      ]);

      if (!hasServiceAccountCredentials()) {
        return res.json({
          exportedAt: new Date().toISOString(),
          uid,
          profile: {
            uid,
            email: req.authUser?.email || '',
            role: req.authUser?.role || 'student',
          },
          billing,
          recentOrders,
          essays: [],
          corrections: [],
          leads: [],
        });
      }

      const db = getAdminDb();
      const [userSnap, essaysSnap, correctionsSnap] = await Promise.all([
        db.collection('users').doc(uid).get(),
        db.collection('essays').where('studentId', '==', uid).get(),
        db.collection('corrections').where('studentId', '==', uid).get(),
      ]);

      const profileData = userSnap.exists ? userSnap.data() : null;
      const leads: Array<Record<string, unknown>> = [];
      const userEmail = String(
        (profileData as { email?: string } | null)?.email || req.authUser?.email || ''
      )
        .trim()
        .toLowerCase();

      if (userEmail) {
        try {
          const leadDocId = createHash('sha256').update(userEmail).digest('hex');
          const leadSnap = await db.collection('leads').doc(leadDocId).get();
          if (leadSnap.exists) {
            leads.push({ id: leadSnap.id, ...leadSnap.data() });
          }
        } catch {
          // Não bloqueia exportação LGPD caso a consulta de leads falhe
        }
      }

      return res.json({
        exportedAt: new Date().toISOString(),
        uid,
        profile: profileData,
        billing,
        recentOrders,
        essays: essaysSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
        corrections: correctionsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
        leads,
      });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('GET /api/billing/export-data error:', error);
      return res.status(500).json({ error: 'Não foi possível exportar seus dados agora.' });
    }
  });

  const supportLimiter = useRateLimit
    ? rateLimit({
        windowMs: 60 * 60 * 1000,
        max: 5,
        keyGenerator: (req: Request) => req.authUser?.uid || req.ip || 'anon',
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Limite de solicitações por hora atingido. Tente novamente mais tarde.' },
      })
    : (_req: Request, _res: Response, next: () => void) => next();

  protectedRouter.post('/support-request', supportLimiter, async (req: Request, res: Response) => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

      const parsed = supportRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Dados inválidos para solicitação.',
        });
      }

      const student = await getStudent(uid);
      const studentName = student?.name || req.authUser?.email?.split('@')[0] || 'Estudante';
      const studentEmail = student?.email || req.authUser?.email || '';
      const ticketId = `sup_${randomUUID()}`;
      const createdAt = new Date().toISOString();

      const ticketPayload = {
        id: ticketId,
        uid,
        studentName,
        studentEmail,
        category: parsed.data.category,
        message: parsed.data.message,
        status: 'open',
        createdAt,
      };

      if (deps.saveSupportRequest) {
        await deps.saveSupportRequest(ticketId, ticketPayload);
      } else if (hasServiceAccountCredentials()) {
        await getAdminDb().collection('supportRequests').doc(ticketId).set(ticketPayload);
      }

      const adminEmails = getAdminEmails();
      if (adminEmails.length > 0) {
        const { subject, html } = buildSupportRequestEmail({
          studentName,
          studentEmail,
          uid,
          category: parsed.data.category,
          message: parsed.data.message,
          ticketId,
          appUrl: getAppBaseUrl(),
        });
        sendMail({
          from: getEmailFrom(),
          to: adminEmails[0],
          ...(adminEmails.length > 1 ? { bcc: adminEmails.slice(1) } : {}),
          subject,
          html,
          idempotencyKey: `support-request/${ticketId}`,
        }).catch((err) => {
          console.warn('Could not send support request email:', err);
        });
      }

      return res.status(201).json({ ticketId, received: true });
    } catch (error) {
      console.error('POST /api/billing/support-request error:', error);
      return res.status(500).json({ error: 'Não foi possível registrar sua solicitação.' });
    }
  });

  protectedRouter.get('/admin/coupons', requireRole('admin'), async (_req: Request, res: Response) => {
    try {
      const coupons = await getStore().listCoupons();
      return res.json({ coupons });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('GET /api/billing/admin/coupons error:', error);
      return res.status(500).json({ error: 'Falha ao carregar cupons.' });
    }
  });

  protectedRouter.post('/admin/coupons', requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const parsed = couponUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Dados inválidos para cupom.',
        });
      }

      const coupon = await getStore().upsertCoupon({
        code: parsed.data.code,
        percentOff: parsed.data.percentOff,
        active: parsed.data.active,
        maxUses: parsed.data.maxUses ?? null,
        applicableSkus: (parsed.data.applicableSkus as BillingSku[] | null | undefined) ?? null,
        expiresAt: parsed.data.expiresAt ?? null,
        description: parsed.data.description,
      });

      return res.status(200).json({ coupon });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('POST /api/billing/admin/coupons error:', error);
      return res.status(500).json({ error: 'Não foi possível salvar o cupom.' });
    }
  });

  protectedRouter.delete(
    '/admin/coupons/:code',
    requireRole('admin'),
    async (req: Request, res: Response) => {
      try {
        const rawCode = String(req.params.code || '').trim();
        if (!rawCode) {
          return res.status(400).json({ error: 'Código de cupom inválido.' });
        }
        await getStore().deleteCoupon(rawCode);
        return res.json({ deleted: true, code: normalizeCouponCode(rawCode) });
      } catch (error) {
        if (error instanceof EntitlementError) {
          return res.status(error.status).json({ error: error.message, code: error.code });
        }
        console.error('DELETE /api/billing/admin/coupons/:code error:', error);
        return res.status(500).json({ error: 'Não foi possível excluir o cupom.' });
      }
    }
  );

  protectedRouter.get(
    '/admin/support-requests',
    requireRole('admin'),
    async (_req: Request, res: Response) => {
      try {
        if (deps.listSupportRequests) {
          const tickets = await deps.listSupportRequests();
          return res.json({ tickets });
        }
        if (!hasServiceAccountCredentials()) {
          return res.json({ tickets: [] });
        }
        const snap = await getAdminDb()
          .collection('supportRequests')
          .orderBy('createdAt', 'desc')
          .limit(100)
          .get();
        const tickets = snap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<SupportRequestTicket, 'id'>) })
        );
        return res.json({ tickets });
      } catch (error) {
        console.error('GET /api/billing/admin/support-requests error:', error);
        return res.status(500).json({ error: 'Falha ao carregar solicitações de suporte.' });
      }
    }
  );

  protectedRouter.patch(
    '/admin/support-requests/:id',
    requireRole('admin'),
    async (req: Request, res: Response) => {
      try {
        const id = String(req.params.id || '').trim();
        if (!id) return res.status(400).json({ error: 'Identificador inválido.' });

        const parsed = supportUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Dados inválidos.',
          });
        }

        if (deps.updateSupportRequest) {
          const updated = await deps.updateSupportRequest(id, {
            status: parsed.data.status,
            adminNotes: parsed.data.adminNotes,
          });
          if (!updated) return res.status(404).json({ error: 'Solicitação não encontrada.' });
          return res.json({ ticket: updated });
        }

        if (!hasServiceAccountCredentials()) {
          return res.status(404).json({ error: 'Solicitação não encontrada.' });
        }

        const ref = getAdminDb().collection('supportRequests').doc(id);
        const snap = await ref.get();
        if (!snap.exists) {
          return res.status(404).json({ error: 'Solicitação não encontrada.' });
        }

        const nowIso = new Date().toISOString();
        const existing = snap.data() as Omit<SupportRequestTicket, 'id'>;
        const nextData: Omit<SupportRequestTicket, 'id'> = {
          ...existing,
          status: parsed.data.status,
          adminNotes: parsed.data.adminNotes ?? existing.adminNotes ?? '',
          updatedAt: nowIso,
          resolvedAt: parsed.data.status === 'resolved' ? nowIso : null,
        };
        await ref.set(nextData, { merge: true });
        return res.json({ ticket: { id: snap.id, ...nextData } });
      } catch (error) {
        console.error('PATCH /api/billing/admin/support-requests/:id error:', error);
        return res.status(500).json({ error: 'Não foi possível atualizar a solicitação.' });
      }
    }
  );

  return { webhookRouter, publicRouter, protectedRouter };
}
