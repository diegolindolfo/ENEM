import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  BILLING_CATALOG,
  BILLING_SKUS,
  formatBrl,
  getCatalogItem,
} from '../../src/lib/billing/catalog.js';
import {
  EntitlementError,
  getDefaultEntitlementStore,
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
import { buildPaymentConfirmedEmail } from '../lib/emailTemplates.js';
import { getAdminDb, hasServiceAccountCredentials } from '../lib/firebaseAdmin.js';

const checkoutSchema = z.object({
  sku: z.enum(BILLING_SKUS as [string, ...string[]]),
});

const reconcileSchema = z.object({
  paymentId: z.string().trim().min(1).max(80),
});

export interface BillingRouterDeps {
  getStore?: () => EntitlementStore;
  getPaymentProvider?: () => PaymentProvider;
  sendMail?: EmailSenderFn;
  getStudentProfile?: (uid: string) => Promise<{ name?: string; email?: string } | null>;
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
      const orderId = `ord_${randomUUID()}`;
      await store.createPendingOrder({
        id: orderId,
        uid,
        sku: item.sku,
        amountCents: item.priceCents,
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
        title: item.name,
        description: item.shortDescription,
        priceCents: item.priceCents,
        payerEmail,
        payerName,
        successUrl: `${appUrl}/planos?checkout=success&order_id=${encodeURIComponent(orderId)}`,
        failureUrl: `${appUrl}/planos?checkout=failure&order_id=${encodeURIComponent(orderId)}`,
        pendingUrl: `${appUrl}/planos?checkout=pending&order_id=${encodeURIComponent(orderId)}`,
        notificationUrl: `${appUrl}/api/billing/webhook`,
      });

      return res.json({
        checkoutUrl: preference.checkoutUrl,
        orderId,
      });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('POST /api/billing/checkout error:', error);
      return res.status(500).json({ error: 'Não foi possível iniciar o checkout agora.' });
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

  return { webhookRouter, protectedRouter };
}
