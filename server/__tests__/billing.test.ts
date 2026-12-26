import { createHmac } from 'node:crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { InMemoryEntitlementStore } from '../lib/entitlements';
import { FREE_DAILY_REWRITE_PLAN_LIMIT, getPlanLabel } from '../../src/lib/billing/catalog';
import {
  buildMercadoPagoManifest,
  verifyMercadoPagoSignature,
} from '../lib/payments/mercadoPago';
import type { PaymentProvider } from '../lib/payments/types';
import { sendTransactionalEmail } from '../lib/emailSender';
import type { ServerUserRole } from '../middleware/auth';

function signMpWebhook(secret: string, dataId: string, requestId: string, ts: string): string {
  const manifest = buildMercadoPagoManifest({ dataId, xRequestId: requestId, ts });
  const v1 = createHmac('sha256', secret).update(manifest).digest('hex');
  return `ts=${ts},v1=${v1}`;
}

function makeBillingTestApp(options: {
  initialUsers?: Record<string, { aiCreditsRemaining?: number; humanCreditsRemaining?: number }>;
  paymentStatus?: string;
  paymentAmountCents?: number;
  shouldAiFail?: boolean;
  webhookSecret?: string;
  mailShouldSucceed?: boolean;
  adminEmails?: string[];
  mailRejects?: boolean;
  adminOverview?: {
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
  };
} = {}) {
  const store = new InMemoryEntitlementStore(
    options.initialUsers ?? {
      'u-student': { aiCreditsRemaining: 2, humanCreditsRemaining: 0 },
      'u-other': { aiCreditsRemaining: 2, humanCreditsRemaining: 0 },
    }
  );
  const savedEssays = new Map<string, Record<string, unknown>>();
  const savedSupportRequests = new Map<string, Record<string, unknown>>();
  const sendMailSpy = vi.fn(async () => ({ messageId: 'mail-1' }));
  const createCheckoutPreferenceSpy = vi.fn(async (input: { orderId: string }) => ({
    checkoutUrl: `https://mercadopago.com.br/checkout/pref_${input.orderId}`,
    preferenceId: `pref_${input.orderId}`,
  }));

  const webhookSecret = options.webhookSecret ?? 'mp-test-secret';
  let paymentAmount = options.paymentAmountCents ?? 7990;
  let paymentStatus = options.paymentStatus ?? 'approved';

  const mockProvider: PaymentProvider = {
    isConfigured: () => true,
    hasWebhookSecret: () => Boolean(webhookSecret),
    verifyWebhookSignature: (params) => verifyMercadoPagoSignature(webhookSecret, params),
    createCheckoutPreference: createCheckoutPreferenceSpy,
    fetchPayment: async (paymentId) => {
      const orders = await Promise.all([
        store.getRecentOrders('u-student', 20),
        store.getRecentOrders('u-other', 20),
      ]);
      const allOrders = orders.flat();
      const firstOrder = allOrders[0];
      return {
        paymentId,
        status: paymentStatus,
        externalReference: firstOrder?.id || 'ord_missing',
        transactionAmountCents: paymentAmount,
        payerEmail: 'aluno@example.com',
      };
    },
  };

  const generateContentMock = vi.fn(async () => {
    if (options.shouldAiFail) {
      const err = new Error('503 Service Unavailable') as Error & { status?: number };
      err.status = 503;
      throw err;
    }
    return {
      text: JSON.stringify({
        qualidade_estrutura_sintatica: 'excelente',
        falhas_sintaticas: [],
        desvios_identificados: [],
        abordagem_tema: 'completa',
        tipo_textual: 'dissertativo_argumentativo',
        aglomerado_caotico_palavras: false,
        qtd_partes_texto: 3,
        partes_embrionarias_indices: [],
        conclusao_finalizada_ideia_incompleta: false,
        copia_excessiva_motivadores: false,
        repertorios: [
          {
            trecho_citado: 'Constituição Federal de 1988',
            fonte_ou_area: 'Legislação',
            legitimado: true,
            pertinente: true,
            uso_produtivo: true,
            baseado_textos_motivadores: false,
          },
        ],
        qualidade_projeto_texto: 'estrategico',
        desenvolvimento_argumentativo: 'todo_texto',
        possui_contradicao_grave: false,
        presenca_coesivos: 'expressiva',
        conectivos_interparagrafos_contagem: 3,
        inadequacoes_coesivas: [],
        repeticoes_excessivas_palavras: [],
        eh_monobloco: false,
        proposta_intervencao: {
          agente: { trecho: 'Ministério da Educação', valido: true },
          acao: { trecho: 'implementar oficinas digitais', valido: true },
          meio_modo: { trecho: 'por meio de parcerias escolares', valido: true },
          efeito: { trecho: 'a fim de reduzir a desigualdade', valido: true },
          detalhamento: { trecho: 'com acompanhamento pedagógico semestral', valido: true },
          eh_estrutura_condicional: false,
          desrespeita_direitos_humanos: false,
          nao_relacionada_ao_assunto: false,
        },
        anulacao_detectada: { houve_anulacao: false },
      }),
      usageMetadata: { promptTokenCount: 150, candidatesTokenCount: 100, totalTokens: 250 },
      candidates: [{ groundingMetadata: { groundingChunks: [] } }],
    };
  });

  const app = createApp({
    authDeps: {
      verifyToken: async (token: string) => {
        if (token === 'token-student') {
          return { uid: 'u-student', email: 'aluno@example.com', email_verified: true };
        }
        if (token === 'token-other') {
          return { uid: 'u-other', email: 'outro@example.com', email_verified: true };
        }
        if (token === 'token-admin') {
          return { uid: 'u-admin', email: 'admin@example.com', email_verified: true };
        }
        throw new Error('Invalid token');
      },
      resolveRole: async (uid: string): Promise<ServerUserRole> =>
        uid === 'u-admin' ? 'admin' : 'student',
    },
    aiDeps: {
      enableRateLimit: false,
      canUseAdminDb: () => false,
      getStore: () => store,
      getAiClient: () =>
        ({
          models: { generateContent: generateContentMock },
        }) as never,
    },
    essaysDeps: {
      canUseAdminDb: () => false,
      getStore: () => store,
      saveEssay: async (id, data) => {
        savedEssays.set(id, data);
      },
      sendMail: options.mailRejects
        ? vi.fn(async () => {
            throw new Error('SMTP_DOWN');
          })
        : sendMailSpy,
      getAdminEmails: () => options.adminEmails ?? [],
      getAiClient: () =>
        ({
          models: { generateContent: generateContentMock },
        }) as never,
    },
    billingDeps: {
      getStore: () => store,
      getPaymentProvider: () => mockProvider,
      sendMail: options.mailRejects
        ? vi.fn(async () => {
            throw new Error('SMTP_DOWN');
          })
        : sendMailSpy,
      getAdminEmails: () => options.adminEmails ?? [],
      enableRateLimit: false,
      saveSupportRequest: async (id, data) => {
        savedSupportRequests.set(id, data);
      },
      listSupportRequests: async () =>
        (Array.from(savedSupportRequests.values()) as Array<{
          id: string;
          uid: string;
          studentName: string;
          studentEmail: string;
          category: 'suporte' | 'reembolso' | 'exclusao_conta' | 'duvida_correcao';
          message: string;
          status: 'open' | 'in_progress' | 'resolved';
          adminNotes?: string;
          createdAt: string;
          updatedAt?: string;
          resolvedAt?: string | null;
        }>).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      updateSupportRequest: async (id, patch) => {
        const existing = savedSupportRequests.get(id) as
          | {
              id: string;
              uid: string;
              studentName: string;
              studentEmail: string;
              category: 'suporte' | 'reembolso' | 'exclusao_conta' | 'duvida_correcao';
              message: string;
              status: 'open' | 'in_progress' | 'resolved';
              adminNotes?: string;
              createdAt: string;
              updatedAt?: string;
              resolvedAt?: string | null;
            }
          | undefined;
        if (!existing) return null;
        const nowIso = new Date().toISOString();
        const updated = {
          ...existing,
          status: patch.status,
          adminNotes: patch.adminNotes ?? existing.adminNotes ?? '',
          updatedAt: nowIso,
          resolvedAt: patch.status === 'resolved' ? nowIso : null,
        };
        savedSupportRequests.set(id, updated as Record<string, unknown>);
        return updated;
      },
      ...(options.adminOverview
        ? { getAdminOverview: async () => options.adminOverview! }
        : {}),
      getStudentProfile: async (uid) => ({
        name: uid === 'u-student' ? 'Maria Estudante' : 'Outro Aluno',
        email: uid === 'u-student' ? 'aluno@example.com' : 'outro@example.com',
      }),
    },
    emailDeps: {
      enableRateLimit: false,
      sendMail:
        options.mailShouldSucceed === false
          ? async () => {
              throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
            }
          : sendMailSpy,
    },
  });

  return {
    app,
    store,
    savedEssays,
    savedSupportRequests,
    sendMailSpy,
    createCheckoutPreferenceSpy,
    generateContentMock,
    webhookSecret,
    setPaymentState: (nextStatus: string, nextAmountCents: number) => {
      paymentStatus = nextStatus;
      paymentAmount = nextAmountCents;
    },
  };
}

describe('Billing, Entitlements, Mercado Pago Webhook & Resend Email', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevResendKey = process.env.RESEND_API_KEY;
  const prevSmtpHost = process.env.SMTP_HOST;
  const prevProfessorSlots = process.env.PROFESSOR_MONTHLY_SLOTS;
  const prevFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-key';
  });

  afterEach(() => {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevResendKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevResendKey;
    if (prevSmtpHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = prevSmtpHost;
    if (prevProfessorSlots === undefined) delete process.env.PROFESSOR_MONTHLY_SLOTS;
    else process.env.PROFESSOR_MONTHLY_SLOTS = prevProfessorSlots;
    globalThis.fetch = prevFetch;
  });

  it('valida assinatura HMAC x-signature do Mercado Pago inclusive com data.id maiúsculo', () => {
    const secret = 'segredo-mp-123';
    const dataId = 'PAY123ABC';
    const reqId = 'req-uuid-1';
    const ts = '1742505638683';
    const header = signMpWebhook(secret, dataId, reqId, ts);

    expect(
      verifyMercadoPagoSignature(secret, {
        xSignature: header,
        xRequestId: reqId,
        dataId,
      })
    ).toBe(true);

    expect(
      verifyMercadoPagoSignature(secret, {
        xSignature: header,
        xRequestId: reqId,
        dataId: 'PAY_OUTRO',
      })
    ).toBe(false);

    expect(
      verifyMercadoPagoSignature(secret, {
        xSignature: 'ts=123,v1=0000',
        xRequestId: reqId,
        dataId,
      })
    ).toBe(false);
  });

  it('processa webhook Mercado Pago com idempotência, rejeita assinatura inválida e trata reembolso', async () => {
    const { app, store, sendMailSpy, webhookSecret, setPaymentState } = makeBillingTestApp();

    // 1. Cria checkout para human_5 (R$ 79,90)
    const checkoutRes = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', 'Bearer token-student')
      .send({ sku: 'human_5' });

    expect(checkoutRes.status).toBe(200);
    expect(checkoutRes.body.checkoutUrl).toContain('mercadopago.com.br');
    expect(checkoutRes.body.orderId).toMatch(/^ord_/);

    // 2. Assinatura inválida -> 401
    const badWebhook = await request(app)
      .post('/api/billing/webhook?data.id=999888&type=payment')
      .set('x-request-id', 'req-1')
      .set('x-signature', 'ts=1700000,v1=deadbeef')
      .send({ type: 'payment', data: { id: '999888' } });
    expect(badWebhook.status).toBe(401);

    // 3. Webhook válido aprovado -> credita +5 humanos
    const sig1 = signMpWebhook(webhookSecret, '999888', 'req-1', '1700000000');
    const okWebhook1 = await request(app)
      .post('/api/billing/webhook?data.id=999888&type=payment')
      .set('x-request-id', 'req-1')
      .set('x-signature', sig1)
      .send({ type: 'payment', data: { id: '999888' } });

    expect(okWebhook1.status).toBe(200);
    let billing = await store.getBilling('u-student');
    expect(billing.humanCreditsRemaining).toBe(5);
    expect(sendMailSpy).toHaveBeenCalledTimes(1);

    // 4. Segundo webhook duplicado do mesmo pagamento -> idempotente (não duplica para 10!)
    const sig2 = signMpWebhook(webhookSecret, '999888', 'req-2', '1700000100');
    const okWebhook2 = await request(app)
      .post('/api/billing/webhook?data.id=999888&type=payment')
      .set('x-request-id', 'req-2')
      .set('x-signature', sig2)
      .send({ type: 'payment', data: { id: '999888' } });

    expect(okWebhook2.status).toBe(200);
    billing = await store.getBilling('u-student');
    expect(billing.humanCreditsRemaining).toBe(5);
    expect(sendMailSpy).toHaveBeenCalledTimes(1);

    // 5. Reembolso -> estorna créditos concedidos
    setPaymentState('refunded', 7990);
    const sigRefund = signMpWebhook(webhookSecret, '999888', 'req-3', '1700000200');
    const refundWebhook = await request(app)
      .post('/api/billing/webhook?data.id=999888&type=payment')
      .set('x-request-id', 'req-3')
      .set('x-signature', sigRefund)
      .send({ type: 'payment', data: { id: '999888' } });

    expect(refundWebhook.status).toBe(200);
    billing = await store.getBilling('u-student');
    expect(billing.humanCreditsRemaining).toBe(0);
  });

  it('POST /api/billing/reconcile bloqueia pedido de outro aluno (403) e credita o dono apenas 1 vez', async () => {
    const { app, store } = makeBillingTestApp({ paymentAmountCents: 2490 });

    const checkoutRes = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', 'Bearer token-student')
      .send({ sku: 'pass_ai_30d' });
    expect(checkoutRes.status).toBe(200);

    // Outro aluno tentando conciliar pedido de u-student -> 403
    const forbiddenRes = await request(app)
      .post('/api/billing/reconcile')
      .set('Authorization', 'Bearer token-other')
      .send({ paymentId: '777111' });
    expect(forbiddenRes.status).toBe(403);

    // Dono concilia com sucesso -> libera 30 créditos (2 iniciais + 30)
    const ownerRes1 = await request(app)
      .post('/api/billing/reconcile')
      .set('Authorization', 'Bearer token-student')
      .send({ paymentId: '777111' });
    expect(ownerRes1.status).toBe(200);
    expect(ownerRes1.body.credited).toBe(true);
    expect(ownerRes1.body.billing.plan).toBe('ai_30d');
    expect(ownerRes1.body.billing.aiCreditsRemaining).toBe(32);

    // Repetição é idempotente
    const ownerRes2 = await request(app)
      .post('/api/billing/reconcile')
      .set('Authorization', 'Bearer token-student')
      .send({ paymentId: '777111' });
    expect(ownerRes2.status).toBe(200);
    expect(ownerRes2.body.credited).toBe(false);
    expect((await store.getBilling('u-student')).aiCreditsRemaining).toBe(32);
  });

  it('POST /api/essays/submit-instant debita crédito IA, bloqueia saldo 0 (402) e estorna em falha da IA', async () => {
    const essayText =
      'A Constituição Federal de 1988 assegura direitos fundamentais à cidadania brasileira.\n\n' +
      'Sob essa ótica, observa-se que o acesso à educação digital permanece desigual no país.\n\n' +
      'Portanto, cabe ao Ministério da Educação implementar oficinas digitais, por meio de parcerias escolares com acompanhamento pedagógico semestral, a fim de reduzir a desigualdade.';

    // 1. Saldo 1 -> sucesso, persiste redação e cai para 0
    const okApp = makeBillingTestApp({
      initialUsers: { 'u-student': { aiCreditsRemaining: 1, humanCreditsRemaining: 0 } },
    });
    const okRes = await request(okApp.app)
      .post('/api/essays/submit-instant')
      .set('Authorization', 'Bearer token-student')
      .send({
        themeId: 't1',
        themeTitle: 'Inclusão digital',
        themePrompt: 'Democratização do acesso digital',
        text: essayText,
      });

    expect(okRes.status).toBe(201);
    expect(okRes.body.resultado.nota_total).toBe(1000);
    expect(okRes.body.billing.aiCreditsRemaining).toBe(0);
    expect(okApp.savedEssays.size).toBe(1);

    // 2. Segunda tentativa com saldo 0 -> 402 sem chamar Gemini
    const emptyRes = await request(okApp.app)
      .post('/api/essays/submit-instant')
      .set('Authorization', 'Bearer token-student')
      .send({
        themeId: 't1',
        themeTitle: 'Inclusão digital',
        themePrompt: 'Democratização do acesso digital',
        text: essayText,
      });

    expect(emptyRes.status).toBe(402);
    expect(emptyRes.body.code).toBe('INSUFFICIENT_AI_CREDITS');
    expect(okApp.generateContentMock).toHaveBeenCalledTimes(1);

    // 3. Falha 503 do Gemini -> estorna automaticamente e não cria redação órfã
    const failApp = makeBillingTestApp({
      initialUsers: { 'u-student': { aiCreditsRemaining: 2, humanCreditsRemaining: 0 } },
      shouldAiFail: true,
    });
    const failRes = await request(failApp.app)
      .post('/api/essays/submit-instant')
      .set('Authorization', 'Bearer token-student')
      .send({
        themeId: 't1',
        themeTitle: 'Inclusão digital',
        themePrompt: 'Democratização do acesso digital',
        text: essayText,
      });

    expect(failRes.status).toBe(503);
    expect(failApp.savedEssays.size).toBe(0);
    expect((await failApp.store.getBilling('u-student')).aiCreditsRemaining).toBe(2);
  });

  it('POST /api/essays/submit-human bloqueia saldo humano 0 (402) e debita 1 quando há saldo', async () => {
    const { app, store, savedEssays } = makeBillingTestApp({
      initialUsers: { 'u-student': { aiCreditsRemaining: 2, humanCreditsRemaining: 0 } },
    });

    const denied = await request(app)
      .post('/api/essays/submit-human')
      .set('Authorization', 'Bearer token-student')
      .send({
        themeId: 't1',
        themeTitle: 'Tema',
        text: 'Minha redação completa com argumentos.',
      });

    expect(denied.status).toBe(402);
    expect(denied.body.code).toBe('INSUFFICIENT_HUMAN_CREDITS');
    expect(savedEssays.size).toBe(0);

    store.setUserBilling('u-student', { aiCreditsRemaining: 2, humanCreditsRemaining: 1 });
    const ok = await request(app)
      .post('/api/essays/submit-human')
      .set('Authorization', 'Bearer token-student')
      .send({
        themeId: 't1',
        themeTitle: 'Tema',
        text: 'Minha redação completa com argumentos.',
      });

    expect(ok.status).toBe(201);
    expect(ok.body.billing.humanCreditsRemaining).toBe(0);
    expect(savedEssays.size).toBe(1);
  });

  it('sendTransactionalEmail usa Resend HTTP API com Bearer e falha em produção sem provedor', async () => {
    process.env.RESEND_API_KEY = 're_test_123';
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({
      ok: true,
      json: async () => ({ id: 'resend_msg_42' }),
    }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const sent = await sendTransactionalEmail({
      from: 'Disserte <onboarding@resend.dev>',
      bcc: ['a@example.com', 'b@example.com'],
      subject: 'Novo tema',
      html: '<p>Olá</p>',
      idempotencyKey: 'key-1',
    });

    expect(sent.provider).toBe('resend');
    expect(sent.messageId).toBe('resend_msg_42');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_123');
    const parsedBody = JSON.parse(String(init.body));
    expect(parsedBody.to).toEqual(['onboarding@resend.dev']);
    expect(parsedBody.bcc).toEqual(['a@example.com', 'b@example.com']);

    // Em produção sem RESEND_API_KEY nem SMTP -> erro explícito e HTTP 503 na rota
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
    process.env.NODE_ENV = 'production';

    await expect(
      sendTransactionalEmail({
        from: 'Disserte <onboarding@resend.dev>',
        to: 'aluno@example.com',
        subject: 'Teste',
        html: '<p>Oi</p>',
      })
    ).rejects.toThrow('EMAIL_PROVIDER_NOT_CONFIGURED');

    const { app } = makeBillingTestApp({ mailShouldSucceed: false });
    const emailRes = await request(app)
      .post('/api/send-email')
      .set('Authorization', 'Bearer token-admin')
      .send({
        type: 'new_theme',
        bcc: ['a@example.com'],
        themeTitle: 'Tema',
      });
    expect(emailRes.status).toBe(503);
  });

  it('POST /api/essays/submit-human envia alerta por e-mail ao professor sem bloquear resposta se o envio falhar', async () => {
    const okApp = makeBillingTestApp({
      initialUsers: { 'u-student': { aiCreditsRemaining: 2, humanCreditsRemaining: 2 } },
      adminEmails: ['prof@example.com', 'admin2@example.com'],
    });

    const res = await request(okApp.app)
      .post('/api/essays/submit-human')
      .set('Authorization', 'Bearer token-student')
      .send({
        themeId: 't1',
        themeTitle: 'Desafios da educação',
        text: 'Minha redação completa com introdução, desenvolvimento e conclusão.',
      });

    expect(res.status).toBe(201);
    expect(okApp.sendMailSpy).toHaveBeenCalledTimes(1);
    const mailCall = (
      okApp.sendMailSpy.mock.calls as unknown as Array<
        [{ to: string; bcc?: string[]; subject: string; html: string }]
      >
    )[0]?.[0];
    expect(mailCall.to).toBe('prof@example.com');
    expect(mailCall.bcc).toEqual(['admin2@example.com']);
    expect(mailCall.subject).toContain('Desafios da educação');
    expect(mailCall.html).toContain(`/corrector/grade/${res.body.essayId}`);

    const failingMailApp = makeBillingTestApp({
      initialUsers: { 'u-student': { aiCreditsRemaining: 2, humanCreditsRemaining: 1 } },
      adminEmails: ['prof@example.com'],
      mailRejects: true,
    });

    const resWhenMailFails = await request(failingMailApp.app)
      .post('/api/essays/submit-human')
      .set('Authorization', 'Bearer token-student')
      .send({
        themeId: 't1',
        themeTitle: 'Desafios da educação',
        text: 'Texto dissertativo argumentativo completo para correção humana.',
      });

    expect(resWhenMailFails.status).toBe(201);
    expect(resWhenMailFails.body.billing.humanCreditsRemaining).toBe(0);
  });

  it('GET /api/billing/admin/overview exige role admin (403 para aluno, 200 para admin)', async () => {
    const { app } = makeBillingTestApp({
      adminOverview: {
        approvedRevenueCents: 12980,
        approvedOrdersCount: 2,
        pendingOrdersCount: 1,
        refundedOrdersCount: 0,
        pendingHumanQueueCount: 3,
        revenueBySku: {
          pack_human_5: { count: 1, revenueCents: 7990 },
          pass_ai_30d: { count: 1, revenueCents: 4990 },
        },
        aiUsage: {
          totalCalls: 14,
          totalTokens: 28000,
          estimatedCostUsd: 0.042,
          estimatedCostBrl: 0.24,
        },
      },
    });

    const forbiddenRes = await request(app)
      .get('/api/billing/admin/overview')
      .set('Authorization', 'Bearer token-student');
    expect(forbiddenRes.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/billing/admin/overview')
      .set('Authorization', 'Bearer token-admin');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.approvedRevenueCents).toBe(12980);
    expect(adminRes.body.pendingHumanQueueCount).toBe(3);
    expect(adminRes.body.aiUsage.totalCalls).toBe(14);
  });

  it('POST /api/billing/admin/grant restringe a admin (403), valida entrada (400) e concede créditos/passe (200)', async () => {
    const { app, store } = makeBillingTestApp({
      initialUsers: { 'u-student': { aiCreditsRemaining: 2, humanCreditsRemaining: 1 } },
    });

    const forbidden = await request(app)
      .post('/api/billing/admin/grant')
      .set('Authorization', 'Bearer token-student')
      .send({ uid: 'u-student', humanCreditsDelta: 2, reason: 'Cortesia aluno' });
    expect(forbidden.status).toBe(403);

    const badPayload = await request(app)
      .post('/api/billing/admin/grant')
      .set('Authorization', 'Bearer token-admin')
      .send({ uid: 'u-student', reason: 'ab' });
    expect(badPayload.status).toBe(400);

    const ok = await request(app)
      .post('/api/billing/admin/grant')
      .set('Authorization', 'Bearer token-admin')
      .send({
        uid: 'u-student',
        aiCreditsDelta: 5,
        humanCreditsDelta: 3,
        activateSku: 'pass_ai_30d',
        reason: 'Cortesia para aluno bolsista',
      });
    expect(ok.status).toBe(200);
    expect(ok.body.billing.plan).toBe('ai_30d');
    expect(ok.body.billing.aiCreditsRemaining).toBe(37);
    expect(ok.body.billing.humanCreditsRemaining).toBe(4);
    expect((await store.getBilling('u-student')).humanCreditsRemaining).toBe(4);
  });

  it('GET /api/billing/export-data retorna snapshot completo dos dados do aluno (LGPD)', async () => {
    const { app } = makeBillingTestApp({
      initialUsers: { 'u-student': { aiCreditsRemaining: 4, humanCreditsRemaining: 1 } },
    });

    const res = await request(app)
      .get('/api/billing/export-data')
      .set('Authorization', 'Bearer token-student');

    expect(res.status).toBe(200);
    expect(res.body.uid).toBe('u-student');
    expect(res.body.exportedAt).toEqual(expect.any(String));
    expect(res.body.billing.aiCreditsRemaining).toBe(4);
    expect(res.body.billing.humanCreditsRemaining).toBe(1);
    expect(Array.isArray(res.body.recentOrders)).toBe(true);
    expect(Array.isArray(res.body.essays)).toBe(true);
    expect(Array.isArray(res.body.corrections)).toBe(true);
  });

  it('POST /api/billing/support-request valida entrada (400), registra solicitação (201) e notifica administradores', async () => {
    const { app, savedSupportRequests, sendMailSpy } = makeBillingTestApp({
      adminEmails: ['prof@example.com'],
    });

    const invalid = await request(app)
      .post('/api/billing/support-request')
      .set('Authorization', 'Bearer token-student')
      .send({ category: 'reembolso', message: 'curta' });
    expect(invalid.status).toBe(400);
    expect(savedSupportRequests.size).toBe(0);

    const valid = await request(app)
      .post('/api/billing/support-request')
      .set('Authorization', 'Bearer token-student')
      .send({
        category: 'reembolso',
        message: 'Gostaria de solicitar cancelamento dentro dos 7 dias do CDC Art. 49.',
      });

    expect(valid.status).toBe(201);
    expect(valid.body.received).toBe(true);
    expect(valid.body.ticketId).toMatch(/^sup_/);
    expect(savedSupportRequests.size).toBe(1);
    const savedTicket = savedSupportRequests.get(valid.body.ticketId);
    expect(savedTicket?.category).toBe('reembolso');
    expect(savedTicket?.uid).toBe('u-student');
    expect(sendMailSpy).toHaveBeenCalledTimes(1);
    const mailCall = (
      sendMailSpy.mock.calls as unknown as Array<[{ to: string; subject: string; html: string }]>
    )[0]?.[0];
    expect(mailCall.to).toBe('prof@example.com');
    expect(mailCall.subject).toContain('reembolso');
    expect(mailCall.html).toContain(valid.body.ticketId);
  });

  it('CRUD de cupons exige admin (403) e valida cupom ativo, expirado, esgotado ou restrito a SKU (400/200)', async () => {
    const { app } = makeBillingTestApp();

    const studentCreate = await request(app)
      .post('/api/billing/admin/coupons')
      .set('Authorization', 'Bearer token-student')
      .send({ code: 'ENEM20', percentOff: 20, active: true });
    expect(studentCreate.status).toBe(403);

    const adminCreate = await request(app)
      .post('/api/billing/admin/coupons')
      .set('Authorization', 'Bearer token-admin')
      .send({
        code: 'enem20',
        percentOff: 20,
        active: true,
        maxUses: 1,
        applicableSkus: ['human_5'],
        description: 'Campanha ENEM',
      });
    expect(adminCreate.status).toBe(200);
    expect(adminCreate.body.coupon.code).toBe('ENEM20');

    const okValidate = await request(app)
      .post('/api/billing/coupons/validate')
      .set('Authorization', 'Bearer token-student')
      .send({ code: 'enem20', sku: 'human_5' });
    expect(okValidate.status).toBe(200);
    expect(okValidate.body.valid).toBe(true);
    expect(okValidate.body.originalAmountCents).toBe(7990);
    expect(okValidate.body.finalAmountCents).toBe(6392);
    expect(okValidate.body.discountCents).toBe(1598);

    const wrongSku = await request(app)
      .post('/api/billing/coupons/validate')
      .set('Authorization', 'Bearer token-student')
      .send({ code: 'ENEM20', sku: 'pass_ai_30d' });
    expect(wrongSku.status).toBe(400);

    // Expirado
    await request(app)
      .post('/api/billing/admin/coupons')
      .set('Authorization', 'Bearer token-admin')
      .send({
        code: 'EXPIRADO',
        percentOff: 15,
        active: true,
        expiresAt: '2020-01-01T00:00:00.000Z',
      });
    const expiredRes = await request(app)
      .post('/api/billing/coupons/validate')
      .set('Authorization', 'Bearer token-student')
      .send({ code: 'EXPIRADO' });
    expect(expiredRes.status).toBe(400);

    // Pausado
    await request(app)
      .post('/api/billing/admin/coupons')
      .set('Authorization', 'Bearer token-admin')
      .send({ code: 'ENEM20', percentOff: 20, active: false });
    const inactiveRes = await request(app)
      .post('/api/billing/coupons/validate')
      .set('Authorization', 'Bearer token-student')
      .send({ code: 'ENEM20' });
    expect(inactiveRes.status).toBe(400);

    // Listagem e exclusão admin
    const listRes = await request(app)
      .get('/api/billing/admin/coupons')
      .set('Authorization', 'Bearer token-admin');
    expect(listRes.status).toBe(200);
    expect(listRes.body.coupons.length).toBe(2);

    const delRes = await request(app)
      .delete('/api/billing/admin/coupons/EXPIRADO')
      .set('Authorization', 'Bearer token-admin');
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
  });

  it('POST /api/billing/checkout com cupom aplica desconto no Mercado Pago e webhook aprova e incrementa uso 1 vez', async () => {
    const {
      app,
      store,
      createCheckoutPreferenceSpy,
      webhookSecret,
      setPaymentState,
    } = makeBillingTestApp();

    await store.upsertCoupon({
      code: 'PROMO25',
      percentOff: 25,
      active: true,
      maxUses: 1,
      applicableSkus: ['human_5'],
    });

    // 25% OFF de 7990 = 5993 centavos
    setPaymentState('approved', 5993);

    const checkoutRes = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', 'Bearer token-student')
      .send({ sku: 'human_5', couponCode: 'promo25' });

    expect(checkoutRes.status).toBe(200);
    expect(checkoutRes.body.finalAmountCents).toBe(5993);
    expect(checkoutRes.body.discountCents).toBe(1997);
    expect(checkoutRes.body.couponCode).toBe('PROMO25');

    const prefArg = (
      createCheckoutPreferenceSpy.mock.calls as unknown as Array<[{ priceCents: number; title: string }]>
    )[0]?.[0];
    expect(prefArg.priceCents).toBe(5993);
    expect(prefArg.title).toContain('PROMO25');

    const sig1 = signMpWebhook(webhookSecret, '555001', 'req-cpn-1', '1700001000');
    const hook1 = await request(app)
      .post('/api/billing/webhook?data.id=555001&type=payment')
      .set('x-request-id', 'req-cpn-1')
      .set('x-signature', sig1)
      .send({ type: 'payment', data: { id: '555001' } });
    expect(hook1.status).toBe(200);

    // Repetição idempotente não pode somar uso extra nem créditos extras
    const hook2 = await request(app)
      .post('/api/billing/webhook?data.id=555001&type=payment')
      .set('x-request-id', 'req-cpn-1')
      .set('x-signature', sig1)
      .send({ type: 'payment', data: { id: '555001' } });
    expect(hook2.status).toBe(200);

    const billing = await store.getBilling('u-student');
    expect(billing.humanCreditsRemaining).toBe(5);
    const updatedCoupon = await store.getCoupon('PROMO25');
    expect(updatedCoupon?.usedCount).toBe(1);

    // Como maxUses = 1, segunda tentativa com o mesmo cupom falha com 400
    const depletedRes = await request(app)
      .post('/api/billing/coupons/validate')
      .set('Authorization', 'Bearer token-other')
      .send({ code: 'PROMO25', sku: 'human_5' });
    expect(depletedRes.status).toBe(400);
  });

  it('POST /api/billing/referral/claim bloqueia autoindicação, credita +1 IA para ambos e garante idempotência', async () => {
    const { app, store } = makeBillingTestApp({
      initialUsers: {
        'u-student': { aiCreditsRemaining: 2, humanCreditsRemaining: 0 },
        'u-other': { aiCreditsRemaining: 2, humanCreditsRemaining: 0 },
      },
    });

    const selfRes = await request(app)
      .post('/api/billing/referral/claim')
      .set('Authorization', 'Bearer token-student')
      .send({ referrerUid: 'u-student' });
    expect(selfRes.status).toBe(200);
    expect(selfRes.body.claimed).toBe(false);
    expect(selfRes.body.reason).toBe('self_referral');

    const claimOk = await request(app)
      .post('/api/billing/referral/claim')
      .set('Authorization', 'Bearer token-student')
      .send({ referrerUid: 'u-other' });
    expect(claimOk.status).toBe(200);
    expect(claimOk.body.claimed).toBe(true);
    expect(claimOk.body.referrerRewarded).toBe(true);
    expect(claimOk.body.billing.aiCreditsRemaining).toBe(3);
    expect((await store.getBilling('u-other')).aiCreditsRemaining).toBe(3);

    const repeatRes = await request(app)
      .post('/api/billing/referral/claim')
      .set('Authorization', 'Bearer token-student')
      .send({ referrerUid: 'u-other' });
    expect(repeatRes.status).toBe(200);
    expect(repeatRes.body.claimed).toBe(false);
    expect(repeatRes.body.reason).toBe('already_claimed');
    expect((await store.getBilling('u-student')).aiCreditsRemaining).toBe(3);
  });

  it('GET e PATCH /api/billing/admin/support-requests exigem admin e atualizam status e notas', async () => {
    const { app } = makeBillingTestApp();

    const created = await request(app)
      .post('/api/billing/support-request')
      .set('Authorization', 'Bearer token-student')
      .send({
        category: 'exclusao_conta',
        message: 'Solicito a exclusão completa da minha conta conforme a LGPD.',
      });
    expect(created.status).toBe(201);
    const ticketId = created.body.ticketId as string;

    const studentList = await request(app)
      .get('/api/billing/admin/support-requests')
      .set('Authorization', 'Bearer token-student');
    expect(studentList.status).toBe(403);

    const adminList = await request(app)
      .get('/api/billing/admin/support-requests')
      .set('Authorization', 'Bearer token-admin');
    expect(adminList.status).toBe(200);
    expect(adminList.body.tickets).toHaveLength(1);
    expect(adminList.body.tickets[0].status).toBe('open');

    const patchMissing = await request(app)
      .patch('/api/billing/admin/support-requests/sup_inexistente')
      .set('Authorization', 'Bearer token-admin')
      .send({ status: 'resolved', adminNotes: 'Teste' });
    expect(patchMissing.status).toBe(404);

    const patchOk = await request(app)
      .patch(`/api/billing/admin/support-requests/${ticketId}`)
      .set('Authorization', 'Bearer token-admin')
      .send({ status: 'resolved', adminNotes: 'Conta anonimizada e confirmada ao aluno.' });
    expect(patchOk.status).toBe(200);
    expect(patchOk.body.ticket.status).toBe('resolved');
    expect(patchOk.body.ticket.adminNotes).toContain('anonimizada');
    expect(patchOk.body.ticket.resolvedAt).toEqual(expect.any(String));
  });

  it('persiste checkoutUrl em pedido pendente e permite cancelar apenas pedidos pendentes do próprio usuário', async () => {
    const { app, store } = makeBillingTestApp();

    const checkoutRes = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', 'Bearer token-student')
      .send({ sku: 'pass_ai_annual' });
    expect(checkoutRes.status).toBe(200);
    const orderId = checkoutRes.body.orderId as string;
    expect(checkoutRes.body.checkoutUrl).toContain(orderId);

    const meRes = await request(app)
      .get('/api/billing/me')
      .set('Authorization', 'Bearer token-student');
    expect(meRes.status).toBe(200);
    expect(meRes.body.recentOrders[0].checkoutUrl).toBe(checkoutRes.body.checkoutUrl);

    // Outro usuário não pode cancelar o pedido
    const otherCancel = await request(app)
      .post(`/api/billing/orders/${orderId}/cancel`)
      .set('Authorization', 'Bearer token-other');
    expect(otherCancel.status).toBe(404);

    // Próprio usuário cancela o pedido pendente
    const cancelOk = await request(app)
      .post(`/api/billing/orders/${orderId}/cancel`)
      .set('Authorization', 'Bearer token-student');
    expect(cancelOk.status).toBe(200);
    expect(cancelOk.body.order.status).toBe('canceled');
    expect(cancelOk.body.order.canceledAt).toEqual(expect.any(String));

    // Pedido já aprovado não pode ser cancelado
    const checkout2 = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', 'Bearer token-student')
      .send({ sku: 'pass_ai_30d' });
    const order2Id = checkout2.body.orderId as string;
    await store.fulfillApprovedPayment({
      paymentId: 'pay_approved_cancel_test',
      orderId: order2Id,
      providerStatus: 'approved',
      rawAmountCents: 2990,
    });
    const cancelApproved = await request(app)
      .post(`/api/billing/orders/${order2Id}/cancel`)
      .set('Authorization', 'Bearer token-student');
    expect(cancelApproved.status).toBe(400);
  });

  it('combo_hybrid_30d concede 30 créditos IA (30 dias) + 3 correções humanas no checkout e fulfillment', async () => {
    const { app, store } = makeBillingTestApp();

    const checkoutRes = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', 'Bearer token-student')
      .send({ sku: 'combo_hybrid_30d' });
    expect(checkoutRes.status).toBe(200);
    expect(checkoutRes.body.finalAmountCents).toBe(5490);
    const orderId = checkoutRes.body.orderId as string;

    const fulfilled = await store.fulfillApprovedPayment({
      paymentId: 'pay_combo_hybrid_test',
      orderId,
      providerStatus: 'approved',
      rawAmountCents: 5490,
    });
    expect(fulfilled.alreadyProcessed).toBe(false);
    expect(fulfilled.aiAdded).toBe(30);
    expect(fulfilled.humanAdded).toBe(3);
    expect(fulfilled.billing.plan).toBe('combo_30d');
    expect(getPlanLabel('combo_30d')).toBe('Com Professor (30 dias)');
    expect(fulfilled.billing.status).toBe('active');
    expect(fulfilled.billing.aiCreditsRemaining).toBe(32); // 2 iniciais + 30 do combo
    expect(fulfilled.billing.humanCreditsRemaining).toBe(3);
    expect(fulfilled.billing.passExpiresAt).toEqual(expect.any(String));
  });

  it('GET /api/billing/availability é público, conta uids distintos nos últimos 30 dias e checkout bloqueia com 409 (PROFESSOR_SLOTS_FULL)', async () => {
    process.env.PROFESSOR_MONTHLY_SLOTS = '1';
    const { app, store } = makeBillingTestApp();

    // Inicialmente 1 vaga disponível (rota pública sem Authorization)
    const availBefore = await request(app).get('/api/billing/availability');
    expect(availBefore.status).toBe(200);
    expect(availBefore.body.professorSlots).toEqual({
      limit: 1,
      used: 0,
      available: 1,
      isFull: false,
    });

    // Pedido aprovado antigo (> 30 dias) não deve ocupar vaga
    const oldDate = new Date(Date.now() - 35 * 86400 * 1000).toISOString();
    await store.createPendingOrder({
      id: 'ord_old_combo',
      uid: 'u-old',
      sku: 'combo_hybrid_30d',
      amountCents: 5490,
      status: 'approved',
      provider: 'mercadopago',
      createdAt: oldDate,
      paidAt: oldDate,
    });

    const availStillOpen = await request(app).get('/api/billing/availability');
    expect(availStillOpen.status).toBe(200);
    expect(availStillOpen.body.professorSlots.used).toBe(0);
    expect(availStillOpen.body.professorSlots.isFull).toBe(false);

    // Aluno compra e tem pagamento aprovado -> ocupa 1/1 vaga
    const checkout1 = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', 'Bearer token-student')
      .send({ sku: 'combo_hybrid_30d' });
    expect(checkout1.status).toBe(200);
    await store.fulfillApprovedPayment({
      paymentId: 'pay_slot_1',
      orderId: checkout1.body.orderId,
      providerStatus: 'approved',
      rawAmountCents: 5490,
    });

    const availFull = await request(app).get('/api/billing/availability');
    expect(availFull.status).toBe(200);
    expect(availFull.body.professorSlots).toEqual({
      limit: 1,
      used: 1,
      available: 0,
      isFull: true,
    });

    // Novo checkout de combo_hybrid_30d deve retornar 409 PROFESSOR_SLOTS_FULL
    const blocked = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', 'Bearer token-other')
      .send({ sku: 'combo_hybrid_30d' });
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('PROFESSOR_SLOTS_FULL');

    // Outros planos continuam liberados
    const otherPlan = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', 'Bearer token-other')
      .send({ sku: 'pass_ai_30d' });
    expect(otherPlan.status).toBe(200);
  });

  it('POST /api/ai/rewrite-plan aplica cota diária e retorna 429 ao estourar o limite grátis', async () => {
    const { app, generateContentMock } = makeBillingTestApp();

    for (let i = 0; i < FREE_DAILY_REWRITE_PLAN_LIMIT; i += 1) {
      const ok = await request(app)
        .post('/api/ai/rewrite-plan')
        .set('Authorization', 'Bearer token-student')
        .send({
          text: 'Texto de redação para plano de reescrita.',
          themePrompt: 'Educação digital no Brasil',
        });
      expect(ok.status).toBe(200);
    }

    const callsBeforeLimit = generateContentMock.mock.calls.length;
    const blocked = await request(app)
      .post('/api/ai/rewrite-plan')
      .set('Authorization', 'Bearer token-student')
      .send({
        text: 'Texto de redação para plano de reescrita.',
        themePrompt: 'Educação digital no Brasil',
      });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('DAILY_LIMIT_REACHED');
    expect(generateContentMock).toHaveBeenCalledTimes(callsBeforeLimit);
  });
});
