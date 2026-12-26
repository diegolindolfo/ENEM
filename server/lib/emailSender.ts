import nodemailer from 'nodemailer';

export interface EmailSendOptions {
  from: string;
  to?: string;
  bcc?: string[];
  subject: string;
  html: string;
  idempotencyKey?: string;
}

export type EmailSenderFn = (options: EmailSendOptions) => Promise<{
  messageId: string;
  provider?: 'resend' | 'smtp' | 'ethereal';
}>;

export function getAppBaseUrl(): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return `https://${vercelUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  return 'http://localhost:3000';
}

export function getEmailFrom(): string {
  return (
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_FROM?.trim() ||
    'Disserte <onboarding@resend.dev>'
  );
}

function extractEmailAddress(fromHeader: string): string {
  const match = fromHeader.match(/<([^>]+)>/);
  return (match?.[1] || fromHeader).trim();
}

async function sendViaResend(options: EmailSendOptions): Promise<{
  messageId: string;
  provider: 'resend';
}> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('RESEND_API_KEY_MISSING');
  }

  const toList = options.to ? [options.to] : [extractEmailAddress(options.from)];
  const body: Record<string, unknown> = {
    from: options.from,
    to: toList,
    subject: options.subject,
    html: options.html,
  };
  if (options.bcc && options.bcc.length > 0) {
    body.bcc = options.bcc;
  }

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      };
      if (options.idempotencyKey) {
        headers['Idempotency-Key'] = options.idempotencyKey;
      }

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (response.ok) {
        const data = (await response.json()) as { id?: string };
        return {
          messageId: data.id || `resend_${Date.now()}`,
          provider: 'resend',
        };
      }

      const text = await response.text().catch(() => '');
      lastError = new Error(`Resend HTTP ${response.status}: ${text}`);
      if ((response.status === 429 || response.status >= 500) && attempt === 0) {
        await new Promise((r) => setTimeout(r, 800));
        continue;
      }
      throw lastError;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt === 0 && (lastError.name === 'AbortError' || lastError.message.includes('fetch'))) {
        await new Promise((r) => setTimeout(r, 800));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('Resend send failed');
}

export async function sendTransactionalEmail(options: EmailSendOptions): Promise<{
  messageId: string;
  provider: 'resend' | 'smtp' | 'ethereal';
}> {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0) {
    return sendViaResend(options);
  }

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      connectionTimeout: 10_000,
      socketTimeout: 10_000,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    const info = await transporter.sendMail(options);
    return { messageId: info.messageId, provider: 'smtp' };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
  }

  const testAccount = await nodemailer.createTestAccount();
  const transporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
  const info = await transporter.sendMail(options);
  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.info('[DEV Email Preview]', previewUrl);
  }
  return { messageId: info.messageId, provider: 'ethereal' };
}
