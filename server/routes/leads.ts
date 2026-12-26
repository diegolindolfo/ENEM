import { createHash } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { getAdminDb, hasServiceAccountCredentials } from '../lib/firebaseAdmin.js';

export const ALLOWED_LEAD_INTERESTS = [
  'tema_semana',
  'repertorios_pdf',
  'diagnostico',
  'com_professor_waitlist',
] as const;

export type LeadInterest = (typeof ALLOWED_LEAD_INTERESTS)[number];

const ALLOWED_ACQUISITION_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'ref',
  'cupom',
  'landing',
  'referrer',
  'at',
] as const;

export type AcquisitionTouch = Partial<Record<(typeof ALLOWED_ACQUISITION_KEYS)[number], string>>;

export interface SanitizedAcquisition {
  first?: AcquisitionTouch;
  last?: AcquisitionTouch;
}

const MAX_ACQ_VALUE_LEN = 200;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function sanitizeAcquisitionTouch(raw: unknown): AcquisitionTouch | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const out: AcquisitionTouch = {};
  let count = 0;

  for (const key of ALLOWED_ACQUISITION_KEYS) {
    const val = src[key];
    if (typeof val === 'string') {
      const cleaned = val.trim().slice(0, MAX_ACQ_VALUE_LEN);
      if (cleaned.length > 0) {
        out[key] = cleaned;
        count += 1;
      }
    }
  }

  return count > 0 ? out : undefined;
}

export function sanitizeAcquisitionPayload(raw: unknown): SanitizedAcquisition | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const first = sanitizeAcquisitionTouch(src.first);
  const last = sanitizeAcquisitionTouch(src.last);
  if (!first && !last) return undefined;

  const result: SanitizedAcquisition = {};
  if (first) result.first = first;
  if (last) result.last = last;
  return result;
}

export function normalizeLeadEmail(raw: unknown): { provided: boolean; value?: string; valid: boolean } {
  if (raw === undefined || raw === null) return { provided: false, valid: true };
  if (typeof raw !== 'string') return { provided: true, valid: false };
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return { provided: false, valid: true };
  if (trimmed.length > 180 || !EMAIL_REGEX.test(trimmed)) {
    return { provided: true, valid: false };
  }
  return { provided: true, value: trimmed, valid: true };
}

export function normalizeLeadWhatsapp(raw: unknown): { provided: boolean; value?: string; valid: boolean } {
  if (raw === undefined || raw === null) return { provided: false, valid: true };
  if (typeof raw !== 'string') return { provided: true, valid: false };
  const trimmed = raw.trim();
  if (!trimmed) return { provided: false, valid: true };
  if (/[a-zA-Z]/.test(trimmed)) return { provided: true, valid: false };
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) {
    return { provided: true, valid: false };
  }
  return { provided: true, value: digits, valid: true };
}

export function computeLeadDocId(email?: string, whatsappDigits?: string): string {
  if (email) {
    return createHash('sha256').update(email).digest('hex');
  }
  return `wa:${whatsappDigits}`;
}

export interface LeadsRouterDeps {
  getDb?: () => ReturnType<typeof getAdminDb>;
  canUseAdminDb?: () => boolean;
  enableRateLimit?: boolean;
  now?: () => Date;
}

const leadBodySchema = z.object({
  website: z.unknown().optional(),
  consent: z.unknown().optional(),
  interest: z.unknown().optional(),
  email: z.unknown().optional(),
  whatsapp: z.unknown().optional(),
  name: z.unknown().optional(),
  acquisition: z.unknown().optional(),
});

const leadUnsubscribeSchema = z
  .object({
    email: z.string().optional(),
    whatsapp: z.string().optional(),
  })
  .refine(
    (data) =>
      (typeof data.email === 'string' && data.email.trim().length > 0) ||
      (typeof data.whatsapp === 'string' && data.whatsapp.trim().length > 0),
    { message: 'Informe um e-mail ou WhatsApp para cancelar o recebimento.' }
  );

export function createLeadsRouters(deps: LeadsRouterDeps = {}) {
  const publicLeadsRouter = Router();
  const meAcquisitionRouter = Router();

  const getDb = deps.getDb ?? getAdminDb;
  const canUseDb =
    deps.canUseAdminDb ?? (deps.getDb ? () => true : hasServiceAccountCredentials);
  const useRateLimit = deps.enableRateLimit ?? true;
  const now = deps.now ?? (() => new Date());

  const leadsLimiter = useRateLimit
    ? rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 10,
        keyGenerator: (req: Request) => req.ip || 'anon',
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
      })
    : (_req: Request, _res: Response, next: () => void) => next();

  const acquisitionLimiter = useRateLimit
    ? rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 20,
        keyGenerator: (req: Request) => req.authUser?.uid || req.ip || 'anon',
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Muitas requisições. Tente novamente em instantes.' },
      })
    : (_req: Request, _res: Response, next: () => void) => next();

  // POST /api/leads — captura pública de leads sem login
  publicLeadsRouter.post('/', leadsLimiter, async (req: Request, res: Response) => {
    const bodyCheck = leadBodySchema.safeParse(req.body);
    if (!bodyCheck.success || !req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Dados inválidos.' });
    }

    const payload = bodyCheck.data;

    // Honeypot anti-bot: responde 200 silenciosamente sem gravar nada
    if (typeof payload.website === 'string' && payload.website.trim().length > 0) {
      return res.status(200).json({ ok: true });
    }

    // Consentimento LGPD obrigatório
    if (payload.consent !== true) {
      return res.status(400).json({
        error: 'É necessário aceitar o recebimento de conteúdos para continuar.',
      });
    }

    // Interesse válido obrigatório
    if (
      typeof payload.interest !== 'string' ||
      !(ALLOWED_LEAD_INTERESTS as readonly string[]).includes(payload.interest)
    ) {
      return res.status(400).json({ error: 'Interesse informado é inválido.' });
    }
    const interest = payload.interest as LeadInterest;

    const emailCheck = normalizeLeadEmail(payload.email);
    if (!emailCheck.valid) {
      return res.status(400).json({ error: 'Informe um e-mail válido.' });
    }

    const whatsappCheck = normalizeLeadWhatsapp(payload.whatsapp);
    if (!whatsappCheck.valid) {
      return res.status(400).json({
        error: 'Informe um WhatsApp válido com DDD (10 a 13 dígitos).',
      });
    }

    if (!emailCheck.value && !whatsappCheck.value) {
      return res.status(400).json({
        error: 'Informe um e-mail ou WhatsApp válido.',
      });
    }

    const name =
      typeof payload.name === 'string' && payload.name.trim().length > 0
        ? payload.name.trim().slice(0, 120)
        : undefined;

    const acquisition = sanitizeAcquisitionPayload(payload.acquisition);

    if (!canUseDb()) {
      return res.status(503).json({
        error: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
      });
    }

    try {
      const db = getDb();
      const docId = computeLeadDocId(emailCheck.value, whatsappCheck.value);
      const leadRef = db.collection('leads').doc(docId);
      const nowIso = now().toISOString();

      const buildWriteData = (existingData?: Record<string, unknown>) => {
        const data: Record<string, unknown> = {
          interests: FieldValue.arrayUnion(interest),
          consent: true,
          consentAt: nowIso,
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (emailCheck.value) data.email = emailCheck.value;
        if (whatsappCheck.value) data.whatsapp = whatsappCheck.value;
        if (name) data.name = name;
        if (!existingData) {
          data.createdAt = FieldValue.serverTimestamp();
        }
        if (acquisition && (!existingData || existingData.acquisition == null)) {
          data.acquisition = acquisition;
        }
        return data;
      };

      if (typeof db.runTransaction === 'function') {
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(leadRef);
          const existing = snap.exists ? (snap.data() as Record<string, unknown>) : undefined;
          tx.set(leadRef, buildWriteData(existing), { merge: true });
        });
      } else {
        const snap = await leadRef.get();
        const existing = snap.exists ? (snap.data() as Record<string, unknown>) : undefined;
        await leadRef.set(buildWriteData(existing), { merge: true });
      }

      return res.status(200).json({ ok: true });
    } catch (error) {
      console.error('Error saving lead:', error);
      return res.status(500).json({ error: 'Não foi possível salvar seu cadastro. Tente novamente.' });
    }
  });

  // POST /api/leads/unsubscribe — descadastro LGPD público (não vaza se o contato existe)
  publicLeadsRouter.post('/unsubscribe', leadsLimiter, async (req: Request, res: Response) => {
    const parsed = leadUnsubscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Informe um e-mail ou WhatsApp válido.',
      });
    }

    const emailCheck = normalizeLeadEmail(parsed.data.email);
    if (!emailCheck.valid) {
      return res.status(400).json({ error: 'Informe um e-mail válido.' });
    }

    const whatsappCheck = normalizeLeadWhatsapp(parsed.data.whatsapp);
    if (!whatsappCheck.valid) {
      return res.status(400).json({
        error: 'Informe um WhatsApp válido com DDD (10 a 13 dígitos).',
      });
    }

    if (!emailCheck.value && !whatsappCheck.value) {
      return res.status(400).json({
        error: 'Informe um e-mail ou WhatsApp para cancelar o recebimento.',
      });
    }

    if (!canUseDb()) {
      return res.status(503).json({
        error: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
      });
    }

    try {
      const db = getDb();
      const nowIso = now().toISOString();
      const docIds = new Set<string>();
      if (emailCheck.value) docIds.add(computeLeadDocId(emailCheck.value));
      if (whatsappCheck.value) docIds.add(computeLeadDocId(undefined, whatsappCheck.value));

      for (const docId of docIds) {
        const leadRef = db.collection('leads').doc(docId);
        const snap = await leadRef.get();
        if (snap.exists) {
          await leadRef.set(
            {
              unsubscribedAt: nowIso,
              consent: false,
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      }

      return res.status(200).json({ ok: true, unsubscribed: true });
    } catch (error) {
      console.error('Error unsubscribing lead:', error);
      return res.status(500).json({ error: 'Não foi possível processar sua solicitação agora.' });
    }
  });

  // POST /api/me/acquisition — grava atribuição de aquisição no perfil do usuário (apenas 1ª vez)
  meAcquisitionRouter.post('/', acquisitionLimiter, async (req: Request, res: Response) => {
    const uid = req.authUser?.uid;
    if (!uid) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ error: 'Payload de aquisição inválido.' });
    }

    const sanitized = sanitizeAcquisitionPayload(body);
    if (!sanitized) {
      return res.status(200).json({ ok: true, saved: false });
    }

    if (!canUseDb()) {
      return res.status(503).json({ error: 'Banco de dados indisponível no momento.' });
    }

    try {
      const db = getDb();
      const userRef = db.collection('users').doc(uid);
      const record = {
        ...sanitized,
        savedAt: now().toISOString(),
      };

      let saved = false;
      if (typeof db.runTransaction === 'function') {
        saved = await db.runTransaction(async (tx) => {
          const snap = await tx.get(userRef);
          const existing = snap.exists ? (snap.data() as Record<string, unknown>) : undefined;
          if (existing && existing.acquisition != null) {
            return false;
          }
          tx.set(userRef, { acquisition: record }, { merge: true });
          return true;
        });
      } else {
        const snap = await userRef.get();
        const existing = snap.exists ? (snap.data() as Record<string, unknown>) : undefined;
        if (!existing || existing.acquisition == null) {
          await userRef.set({ acquisition: record }, { merge: true });
          saved = true;
        }
      }

      return res.status(200).json({ ok: true, saved });
    } catch (error) {
      console.error('Error saving user acquisition:', error);
      return res.status(500).json({ error: 'Erro ao registrar dados de aquisição.' });
    }
  });

  return { publicLeadsRouter, meAcquisitionRouter };
}
