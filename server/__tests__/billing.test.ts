import { createHmac } from 'node:crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { InMemoryEntitlementStore } from '../lib/entitlements';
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
} = {}) {
  const store = new InMemoryEntitlementStore(
    options.initialUsers ?? {
      'u-student': { aiCreditsRemaining: 2, humanCreditsRemaining: 0 },
      'u-other': { aiCreditsRemaining: 2, humanCreditsRemaining: 0 },
    }
  );
  const savedEssays = new Map<string, Record<string, unknown>>();
  const sendMailSpy = vi.fn(async () => ({ messageId: 'mail-1' }));

  const webhookSecret = options.webhookSecret ?? 'mp-test-secret';
  let paymentAmount = options.paymentAmountCents ?? 7990;
  let paymentStatus = options.paymentStatus ?? 'approved';

  const mockProvider: PaymentProvider = {
    isConfigured: () => true,
    hasWebhookSecret: () => Boolean(webhookSecret),
    verifyWebhookSignature: (params) => verifyMercadoPagoSignature(webhookSecret, params),
    createCheckoutPreference: async (input) => ({
      checkoutUrl: `https://mercadopago.com.br/checkout/pref_${input.orderId}`,
      preferenceId: `pref_${input.orderId}`,
    }),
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
      getAiClient: () =>
        ({
          models: { generateContent: generateContentMock },
        }) as never,
    },
    billingDeps: {
      getStore: () => store,
      getPaymentProvider: () => mockProvider,
      sendMail: sendMailSpy,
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
    sendMailSpy,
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
      from: 'Enem AI <onboarding@resend.dev>',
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
        from: 'Enem AI <onboarding@resend.dev>',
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
});
