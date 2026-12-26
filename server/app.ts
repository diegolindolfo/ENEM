import express, { type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import { createAuthMiddleware, type AuthMiddlewareDeps } from './middleware/auth.js';
import { createAiRouter, type AiRoutesDeps } from './routes/ai.js';
import { createGrammarRouter, type GrammarRouterDeps } from './routes/grammar.js';
import { createEmailRouter, type EmailRouterDeps } from './routes/email.js';
import { createBillingRouters, type BillingRouterDeps } from './routes/billing.js';
import { createEssaysRouter, type EssaysRouterDeps } from './routes/essays.js';
import { createLeadsRouters, type LeadsRouterDeps } from './routes/leads.js';
import {
  createProgressShareRouters,
  type ProgressShareRouterDeps,
} from './routes/progressShare.js';

export interface CreateAppOptions {
  authDeps?: AuthMiddlewareDeps;
  aiDeps?: AiRoutesDeps;
  grammarDeps?: GrammarRouterDeps;
  emailDeps?: EmailRouterDeps;
  billingDeps?: BillingRouterDeps;
  essaysDeps?: EssaysRouterDeps;
  leadsDeps?: LeadsRouterDeps;
  progressShareDeps?: ProgressShareRouterDeps;
}

function resolveFirebaseProjectIdFromEnv(): string | null {
  const direct = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || '').trim();
  if (direct) return direct;
  const rawConfig = process.env.FIREBASE_CONFIG;
  if (rawConfig && rawConfig.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawConfig) as { projectId?: unknown };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    } catch {
      // Ignore malformed FIREBASE_CONFIG
    }
  }
  return null;
}

function getAllowedOrigins(): string[] {
  const configured = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (process.env.APP_URL) configured.push(process.env.APP_URL.trim());
  if (process.env.VERCEL_URL) configured.push(`https://${process.env.VERCEL_URL.trim()}`);
  const fbProjectId = resolveFirebaseProjectIdFromEnv();
  if (fbProjectId) {
    configured.push(`https://${fbProjectId}.web.app`);
    configured.push(`https://${fbProjectId}.firebaseapp.com`);
  }
  return Array.from(new Set(configured));
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );

  const allowedOrigins = getAllowedOrigins();
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      const host = req.headers.host;
      const isSameHost =
        Boolean(host) && (origin === `https://${host}` || origin === `http://${host}`);
      if (isSameHost || allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,x-api-key');
      }
      if (req.method === 'OPTIONS') {
        return res.status(204).end();
      }
    }
    return next();
  });

  app.use(express.json({ limit: '6mb' }));

  // Health check mínimo sem vazar informações de segredos
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  const { webhookRouter, publicRouter, protectedRouter } = createBillingRouters(options.billingDeps);
  const { publicLeadsRouter, meAcquisitionRouter } = createLeadsRouters(options.leadsDeps);
  const { publicShareRouter, protectedShareRouter } = createProgressShareRouters(
    options.progressShareDeps
  );

  // Webhook público (verificado por assinatura HMAC do Mercado Pago)
  app.use('/api/billing/webhook', webhookRouter);

  // Rotas públicas de billing (disponibilidade de vagas)
  app.use('/api/billing', publicRouter);

  // Captura de leads pública (rate limit + honeypot + consentimento LGPD)
  app.use('/api/leads', publicLeadsRouter);

  // Painel público de evolução para responsáveis (somente leitura via token)
  app.use('/api/progress-share/view', publicShareRouter);

  const requireAuth = createAuthMiddleware(options.authDeps);

  app.use('/api/me/acquisition', requireAuth, meAcquisitionRouter);
  app.use('/api/progress-share', requireAuth, protectedShareRouter);
  app.use('/api/billing', requireAuth, protectedRouter);
  app.use('/api/essays', requireAuth, createEssaysRouter(options.essaysDeps));
  app.use('/api/ai', requireAuth, createAiRouter(options.aiDeps));
  app.use('/api/grammar', requireAuth, createGrammarRouter(options.grammarDeps));
  app.use('/api/send-email', requireAuth, createEmailRouter(options.emailDeps));

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number; type?: string })?.status;
    const type = (err as { type?: string })?.type;
    if (type === 'entity.too.large' || status === 413) {
      return res.status(413).json({
        error: 'Arquivo muito grande para envio. Reduza o tamanho da imagem ou PDF (máx. 3,2 MB).',
      });
    }
    console.error('Unhandled server error:', err);
    return res.status(500).json({ error: 'Erro interno do servidor.' });
  });

  return app;
}
