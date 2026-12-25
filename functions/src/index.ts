import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { createApp } from '../../server/app.js';

const geminiApiKey = defineSecret('GEMINI_API_KEY');
const resendApiKey = defineSecret('RESEND_API_KEY');
const mpAccessToken = defineSecret('MERCADOPAGO_ACCESS_TOKEN');
const mpWebhookSecret = defineSecret('MERCADOPAGO_WEBHOOK_SECRET');

const app = createApp();

export const api = onRequest(
  {
    region: 'southamerica-east1',
    memory: '512MiB',
    timeoutSeconds: 60,
    maxInstances: 20,
    invoker: 'public',
    secrets: [geminiApiKey, resendApiKey, mpAccessToken, mpWebhookSecret],
  },
  app
);
