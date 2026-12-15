import { createHmac, timingSafeEqual } from 'node:crypto';
import type {
  CreateCheckoutInput,
  CreateCheckoutResult,
  PaymentProvider,
  VerifiedPaymentInfo,
} from './types.js';

function parseSignatureHeader(header: string): { ts?: string; v1?: string } {
  const result: { ts?: string; v1?: string } = {};
  for (const part of header.split(',')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (key === 'ts') result.ts = val;
    if (key === 'v1') result.v1 = val;
  }
  return result;
}

export function buildMercadoPagoManifest(params: {
  dataId?: string;
  xRequestId?: string;
  ts?: string;
}): string {
  const parts: string[] = [];
  if (params.dataId) {
    parts.push(`id:${params.dataId.toLowerCase()};`);
  }
  if (params.xRequestId) {
    parts.push(`request-id:${params.xRequestId};`);
  }
  if (params.ts) {
    parts.push(`ts:${params.ts};`);
  }
  return parts.join('');
}

export function verifyMercadoPagoSignature(
  webhookSecret: string,
  params: { xSignature?: string; xRequestId?: string; dataId?: string }
): boolean {
  if (!webhookSecret || !params.xSignature) return false;
  const { ts, v1 } = parseSignatureHeader(params.xSignature);
  if (!ts || !v1) return false;

  const manifest = buildMercadoPagoManifest({
    dataId: params.dataId,
    xRequestId: params.xRequestId,
    ts,
  });
  if (!manifest) return false;

  const expectedHex = createHmac('sha256', webhookSecret).update(manifest).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const receivedBuf = Buffer.from(v1.toLowerCase(), 'utf8');

  if (expectedBuf.length !== receivedBuf.length) return false;
  return timingSafeEqual(expectedBuf, receivedBuf);
}

export class MercadoPagoProvider implements PaymentProvider {
  private accessToken: string;
  private webhookSecret: string;
  private sandbox: boolean;

  constructor(options?: {
    accessToken?: string;
    webhookSecret?: string;
    sandbox?: boolean;
  }) {
    this.accessToken =
      options?.accessToken ?? process.env.MERCADOPAGO_ACCESS_TOKEN?.trim() ?? '';
    this.webhookSecret =
      options?.webhookSecret ?? process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim() ?? '';
    this.sandbox = options?.sandbox ?? process.env.MERCADOPAGO_SANDBOX === 'true';
  }

  isConfigured(): boolean {
    return this.accessToken.length > 0;
  }

  hasWebhookSecret(): boolean {
    return this.webhookSecret.length > 0;
  }

  verifyWebhookSignature(params: {
    xSignature?: string;
    xRequestId?: string;
    dataId?: string;
  }): boolean {
    return verifyMercadoPagoSignature(this.webhookSecret, params);
  }

  async createCheckoutPreference(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    if (!this.accessToken) {
      throw new Error('MERCADOPAGO_NOT_CONFIGURED');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          external_reference: input.orderId,
          items: [
            {
              id: input.sku,
              title: input.title,
              description: input.description,
              quantity: 1,
              currency_id: 'BRL',
              unit_price: Number((input.priceCents / 100).toFixed(2)),
            },
          ],
          payer: {
            email: input.payerEmail,
            name: input.payerName,
          },
          back_urls: {
            success: input.successUrl,
            failure: input.failureUrl,
            pending: input.pendingUrl,
          },
          auto_return: 'approved',
          notification_url: input.notificationUrl,
          payment_methods: {
            installments: 12,
          },
          statement_descriptor: 'ENEM AI',
        }),
      });

      if (!response.ok) {
        const bodyText = await response.text().catch(() => '');
        throw new Error(`Mercado Pago preference error (${response.status}): ${bodyText}`);
      }

      const data = (await response.json()) as {
        id?: string;
        init_point?: string;
        sandbox_init_point?: string;
      };
      const checkoutUrl = this.sandbox
        ? data.sandbox_init_point || data.init_point
        : data.init_point || data.sandbox_init_point;

      if (!checkoutUrl || !data.id) {
        throw new Error('Mercado Pago não retornou URL de checkout.');
      }

      return { checkoutUrl, preferenceId: data.id };
    } finally {
      clearTimeout(timer);
    }
  }

  async fetchPayment(paymentId: string): Promise<VerifiedPaymentInfo> {
    if (!this.accessToken) {
      throw new Error('MERCADOPAGO_NOT_CONFIGURED');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(
        `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
          },
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        const bodyText = await response.text().catch(() => '');
        throw new Error(`Mercado Pago payment lookup error (${response.status}): ${bodyText}`);
      }

      const data = (await response.json()) as {
        id?: number | string;
        status?: string;
        external_reference?: string;
        transaction_amount?: number;
        payer?: { email?: string };
      };

      return {
        paymentId: String(data.id ?? paymentId),
        status: String(data.status ?? ''),
        externalReference: String(data.external_reference ?? ''),
        transactionAmountCents: Math.round(Number(data.transaction_amount ?? 0) * 100),
        payerEmail: data.payer?.email,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
