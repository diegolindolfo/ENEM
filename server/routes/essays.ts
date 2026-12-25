import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import type { GoogleGenAI } from '@google/genai';
import { getGeminiClient, handleAIError } from '../lib/gemini.js';
import {
  EntitlementError,
  getDefaultEntitlementStore,
  type EntitlementStore,
} from '../lib/entitlements.js';
import {
  getAppBaseUrl,
  getEmailFrom,
  sendTransactionalEmail,
  type EmailSenderFn,
} from '../lib/emailSender.js';
import { buildNewHumanEssayAlertEmail } from '../lib/emailTemplates.js';
import {
  getAdminDb,
  getBootstrapAdminEmails,
  hasServiceAccountCredentials,
} from '../lib/firebaseAdmin.js';
import type { EssayAudioFeedback } from '../../src/types.js';
import { checkLocalPrefilters, runEnemEvaluation } from './ai.js';

const ESSAY_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;
const AUDIO_MIME_REGEX =
  /^audio\/(webm|mp4|mpeg|ogg|wav|x-m4a|mp3)(;\s*codecs=[a-zA-Z0-9._-]+)?$/i;
const AUDIO_BASE64_REGEX = /^[A-Za-z0-9+/=\s]+$/;

const uploadAudioSchema = z.object({
  mimeType: z
    .string()
    .trim()
    .regex(AUDIO_MIME_REGEX, 'Formato de áudio inválido. Use webm, mp4, mp3, m4a, ogg ou wav.'),
  audioBase64: z
    .string()
    .trim()
    .min(16, 'Áudio vazio ou muito curto.')
    .max(950_000, 'Áudio muito grande (máximo aproximado de 700 KB / 90 segundos).')
    .regex(AUDIO_BASE64_REGEX, 'Conteúdo de áudio codificado inválido.'),
  durationSeconds: z
    .number()
    .finite()
    .min(1, 'Duração mínima de 1 segundo.')
    .max(120, 'Áudio excede o limite de 2 minutos.'),
});

export interface EssayAudioStore {
  getEssayMeta: (essayId: string) => Promise<{ exists: boolean; studentId?: string }>;
  getAudio: (essayId: string) => Promise<EssayAudioFeedback | null>;
  saveAudio: (essayId: string, record: EssayAudioFeedback) => Promise<void>;
  deleteAudio: (essayId: string) => Promise<void>;
}

const submitHumanSchema = z.object({
  themeId: z.string().trim().min(1).max(128),
  themeTitle: z.string().trim().min(1).max(300),
  text: z.string().trim().min(1, 'Escreva sua redação antes de enviar.').max(15000),
  rewriteOf: z.string().max(128).nullable().optional().default(null),
  timeSpent: z.number().min(0).max(86400).optional().default(0),
});

const submitInstantSchema = z.object({
  themeId: z.string().trim().min(1).max(128),
  themeTitle: z.string().trim().min(1).max(300),
  themePrompt: z.string().trim().min(1).max(5000),
  motivatingTexts: z.string().max(15000).optional().default(''),
  text: z.string().trim().min(1, 'Escreva sua redação antes de enviar.').max(15000),
  rewriteOf: z.string().max(128).nullable().optional().default(null),
  timeSpent: z.number().min(0).max(86400).optional().default(0),
});

export interface EssaysRouterDeps {
  getStore?: () => EntitlementStore;
  getAiClient?: (req: Request) => GoogleGenAI;
  canUseAdminDb?: () => boolean;
  getDb?: () => ReturnType<typeof getAdminDb>;
  saveEssay?: (essayId: string, data: Record<string, unknown>) => Promise<void>;
  getStudentName?: (uid: string, fallback: string) => Promise<string>;
  sendMail?: EmailSenderFn;
  getAdminEmails?: () => string[];
  audioStore?: EssayAudioStore;
}

export function createEssaysRouter(deps: EssaysRouterDeps = {}) {
  const router = Router();
  const getStore = deps.getStore ?? getDefaultEntitlementStore;
  const getAi = deps.getAiClient ?? getGeminiClient;
  const canUseDb = deps.canUseAdminDb ?? hasServiceAccountCredentials;
  const getDb = deps.getDb ?? getAdminDb;
  const sendMail = deps.sendMail ?? sendTransactionalEmail;
  const getAdminEmails = deps.getAdminEmails ?? getBootstrapAdminEmails;

  const audioStore: EssayAudioStore = deps.audioStore ?? {
    async getEssayMeta(essayId) {
      if (!canUseDb()) {
        throw new EntitlementError(
          503,
          'BILLING_UNAVAILABLE',
          'Banco de dados administrativo não configurado.'
        );
      }
      const snap = await getDb().collection('essays').doc(essayId).get();
      if (!snap.exists) return { exists: false };
      const data = snap.data() as { studentId?: string } | undefined;
      return { exists: true, studentId: data?.studentId };
    },
    async getAudio(essayId) {
      if (!canUseDb()) {
        throw new EntitlementError(
          503,
          'BILLING_UNAVAILABLE',
          'Banco de dados administrativo não configurado.'
        );
      }
      const snap = await getDb().collection('essayAudioFeedback').doc(essayId).get();
      if (!snap.exists) return null;
      return snap.data() as EssayAudioFeedback;
    },
    async saveAudio(essayId, record) {
      if (!canUseDb()) {
        throw new EntitlementError(
          503,
          'BILLING_UNAVAILABLE',
          'Banco de dados administrativo não configurado.'
        );
      }
      const db = getDb();
      await db.collection('essayAudioFeedback').doc(essayId).set(record);
      await db
        .collection('essays')
        .doc(essayId)
        .set(
          {
            hasAudioFeedback: true,
            audioDurationSeconds: record.durationSeconds,
          },
          { merge: true }
        );
      const corrRef = db.collection('corrections').doc(essayId);
      const corrSnap = await corrRef.get();
      if (corrSnap.exists) {
        await corrRef.set(
          {
            hasAudioFeedback: true,
            audioDurationSeconds: record.durationSeconds,
          },
          { merge: true }
        );
      }
    },
    async deleteAudio(essayId) {
      if (!canUseDb()) {
        throw new EntitlementError(
          503,
          'BILLING_UNAVAILABLE',
          'Banco de dados administrativo não configurado.'
        );
      }
      const db = getDb();
      await db.collection('essayAudioFeedback').doc(essayId).delete();
      await db
        .collection('essays')
        .doc(essayId)
        .set({ hasAudioFeedback: false, audioDurationSeconds: 0 }, { merge: true });
      const corrRef = db.collection('corrections').doc(essayId);
      const corrSnap = await corrRef.get();
      if (corrSnap.exists) {
        await corrRef.set(
          { hasAudioFeedback: false, audioDurationSeconds: 0 },
          { merge: true }
        );
      }
    },
  };

  async function persistEssay(essayId: string, payload: Record<string, unknown>) {
    if (deps.saveEssay) {
      await deps.saveEssay(essayId, payload);
      return;
    }
    if (canUseDb()) {
      await getDb().collection('essays').doc(essayId).set(payload);
      return;
    }
    if (process.env.NODE_ENV === 'production') {
      throw new EntitlementError(
        503,
        'BILLING_UNAVAILABLE',
        'Banco de dados administrativo não configurado em produção.'
      );
    }
  }

  async function resolveStudentName(uid: string, email: string): Promise<string> {
    const fallback = (email.split('@')[0] || 'Estudante').slice(0, 120);
    if (deps.getStudentName) {
      return deps.getStudentName(uid, fallback);
    }
    if (!canUseDb()) return fallback;
    try {
      const snap = await getDb().collection('users').doc(uid).get();
      const name = (snap.data() as { name?: string } | undefined)?.name;
      return (name || fallback).slice(0, 120);
    } catch {
      return fallback;
    }
  }

  router.post('/submit-human', async (req: Request, res: Response) => {
    const uid = req.authUser?.uid;
    if (!uid) return res.status(401).json({ error: 'Não autorizado.' });
    const role = req.authUser?.role;

    const parsed = submitHumanSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Dados inválidos para envio.',
      });
    }

    const store = getStore();
    let reservation: { reservationId: string; billing: unknown; bypassed: boolean } | null = null;

    try {
      reservation = await store.reserveCredit(uid, 'human', 'submit_human', role);
      const essayId = `essay_${randomUUID()}`;
      const studentName = await resolveStudentName(uid, req.authUser?.email || '');
      const submittedAt = new Date().toISOString();

      await persistEssay(essayId, {
        studentId: uid,
        studentName,
        themeId: parsed.data.themeId,
        themeTitle: parsed.data.themeTitle,
        text: parsed.data.text,
        status: 'pending',
        gradingMode: 'human',
        submittedAt,
        rewriteOf: parsed.data.rewriteOf,
        timeSpent: parsed.data.timeSpent,
      });

      if (!reservation.bypassed) {
        await store.commitReservation(reservation.reservationId, essayId);
      }

      const adminEmails = getAdminEmails();
      if (adminEmails.length > 0) {
        const { subject, html } = buildNewHumanEssayAlertEmail({
          studentName,
          themeTitle: parsed.data.themeTitle,
          essayId,
          submittedAt,
          appUrl: getAppBaseUrl(),
        });
        sendMail({
          from: getEmailFrom(),
          to: adminEmails[0],
          ...(adminEmails.length > 1 ? { bcc: adminEmails.slice(1) } : {}),
          subject,
          html,
          idempotencyKey: `human-essay-alert/${essayId}`,
        }).catch((err) => {
          console.warn('Could not send new human essay alert:', err);
        });
      }

      return res.status(201).json({
        essayId,
        billing: reservation.billing,
      });
    } catch (error) {
      if (reservation && !reservation.bypassed) {
        await store.refundCredit(uid, 'human', reservation.reservationId, 'submit_human_failed').catch(() => {});
      }
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('POST /api/essays/submit-human error:', error);
      return res.status(500).json({ error: 'Não foi possível enviar sua redação para correção.' });
    }
  });

  router.post('/submit-instant', async (req: Request, res: Response) => {
    const uid = req.authUser?.uid;
    if (!uid) return res.status(401).json({ error: 'Não autorizado.' });
    const role = req.authUser?.role;

    const parsed = submitInstantSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Dados inválidos para avaliação.',
      });
    }

    const store = getStore();
    const essayId = `essay_${randomUUID()}`;

    // Pré-filtro custo-zero antes de debitar crédito
    const localPrefilter = checkLocalPrefilters({
      redacaoId: essayId,
      modalidade: 'text',
      text: parsed.data.text,
      themePrompt: parsed.data.themePrompt,
      motivatingTexts: parsed.data.motivatingTexts,
    });

    if (localPrefilter?.kind === 'blank') {
      return res.status(400).json({ error: 'Escreva sua redação antes de enviar.' });
    }

    if (localPrefilter?.kind === 'massive_copy') {
      try {
        const studentName = await resolveStudentName(uid, req.authUser?.email || '');
        const nowIso = new Date().toISOString();
        const evalPayload = localPrefilter.payload;

        await persistEssay(essayId, {
          studentId: uid,
          studentName,
          themeId: parsed.data.themeId,
          themeTitle: parsed.data.themeTitle,
          text: parsed.data.text,
          status: 'graded',
          gradingMode: 'ai_instant',
          gradedBy: 'ai',
          scores: evalPayload.legacyAnalysis.competencies,
          totalScore: evalPayload.resultado.nota_total,
          feedback: evalPayload.legacyAnalysis.feedback,
          aiAnalysis: JSON.parse(JSON.stringify(evalPayload.legacyAnalysis)),
          gradingResult: JSON.parse(JSON.stringify(evalPayload.resultado)),
          submittedAt: nowIso,
          gradedAt: nowIso,
          rewriteOf: parsed.data.rewriteOf,
          timeSpent: parsed.data.timeSpent,
        });

        const billing = await store.getBilling(uid);
        return res.status(201).json({
          essayId,
          ...evalPayload,
          persistedByServer: true,
          billing,
        });
      } catch (error) {
        if (error instanceof EntitlementError) {
          return res.status(error.status).json({ error: error.message, code: error.code });
        }
        console.error('POST /api/essays/submit-instant copy-prefilter error:', error);
        return res.status(500).json({ error: 'Falha ao salvar avaliação da redação.' });
      }
    }

    let reservation: { reservationId: string; billing: unknown; bypassed: boolean } | null = null;
    try {
      reservation = await store.reserveCredit(uid, 'ai', 'submit_instant', role);

      const evalPayload = await runEnemEvaluation({
        req,
        redacaoId: essayId,
        modalidade: 'text',
        text: parsed.data.text,
        themeTitle: parsed.data.themeTitle,
        themePrompt: parsed.data.themePrompt,
        motivatingTexts: parsed.data.motivatingTexts,
        getAi,
        canUseDb: canUseDb(),
      });

      const studentName = await resolveStudentName(uid, req.authUser?.email || '');
      const nowIso = new Date().toISOString();

      await persistEssay(essayId, {
        studentId: uid,
        studentName,
        themeId: parsed.data.themeId,
        themeTitle: parsed.data.themeTitle,
        text: parsed.data.text,
        status: 'graded',
        gradingMode: 'ai_instant',
        gradedBy: 'ai',
        scores: evalPayload.legacyAnalysis.competencies,
        totalScore: evalPayload.resultado.nota_total,
        feedback: evalPayload.legacyAnalysis.feedback,
        aiAnalysis: JSON.parse(JSON.stringify(evalPayload.legacyAnalysis)),
        gradingResult: JSON.parse(JSON.stringify(evalPayload.resultado)),
        submittedAt: nowIso,
        gradedAt: nowIso,
        rewriteOf: parsed.data.rewriteOf,
        timeSpent: parsed.data.timeSpent,
      });

      if (!reservation.bypassed) {
        await store.commitReservation(reservation.reservationId, essayId);
      }

      return res.status(201).json({
        essayId,
        ...evalPayload,
        persistedByServer: true,
        billing: reservation.billing,
      });
    } catch (error) {
      if (reservation && !reservation.bypassed) {
        await store
          .refundCredit(uid, 'ai', reservation.reservationId, 'submit_instant_failed')
          .catch(() => {});
      }
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      return handleAIError(error, res, 'Avaliação instantânea');
    }
  });

  router.post('/:essayId/audio', async (req: Request, res: Response) => {
    const uid = req.authUser?.uid;
    const role = req.authUser?.role;
    if (!uid) return res.status(401).json({ error: 'Não autorizado.' });
    if (role !== 'corrector' && role !== 'admin') {
      return res.status(403).json({
        error: 'Apenas professores corretores ou administradores podem enviar áudio.',
      });
    }

    const essayId = req.params.essayId;
    if (!ESSAY_ID_REGEX.test(essayId)) {
      return res.status(400).json({ error: 'Identificador de redação inválido.' });
    }

    const parsed = uploadAudioSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Dados de áudio inválidos.',
      });
    }

    try {
      const meta = await audioStore.getEssayMeta(essayId);
      if (!meta.exists) {
        return res.status(404).json({ error: 'Redação não encontrada.' });
      }

      const correctorName = await resolveStudentName(uid, req.authUser?.email || 'Professor');
      const updatedAt = new Date().toISOString();
      const normalizedBase64 = parsed.data.audioBase64.replace(/\s+/g, '');
      const durationSeconds = Math.round(parsed.data.durationSeconds);

      await audioStore.saveAudio(essayId, {
        essayId,
        mimeType: parsed.data.mimeType,
        audioBase64: normalizedBase64,
        durationSeconds,
        correctorName,
        updatedAt,
      });

      return res.status(200).json({
        ok: true,
        essayId,
        durationSeconds,
        updatedAt,
      });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('POST /api/essays/:essayId/audio error:', error);
      return res.status(500).json({ error: 'Não foi possível salvar o áudio explicativo.' });
    }
  });

  router.get('/:essayId/audio', async (req: Request, res: Response) => {
    const uid = req.authUser?.uid;
    const role = req.authUser?.role;
    if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

    const essayId = req.params.essayId;
    if (!ESSAY_ID_REGEX.test(essayId)) {
      return res.status(400).json({ error: 'Identificador de redação inválido.' });
    }

    try {
      const meta = await audioStore.getEssayMeta(essayId);
      if (!meta.exists) {
        return res.status(404).json({ error: 'Redação não encontrada.' });
      }

      if (meta.studentId !== uid && role !== 'corrector' && role !== 'admin') {
        return res.status(403).json({
          error: 'Você não tem permissão para ouvir o áudio desta redação.',
        });
      }

      const record = await audioStore.getAudio(essayId);
      if (!record) {
        return res.status(404).json({ error: 'Esta redação ainda não possui áudio explicativo.' });
      }

      return res.status(200).json(record);
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('GET /api/essays/:essayId/audio error:', error);
      return res.status(500).json({ error: 'Não foi possível carregar o áudio explicativo.' });
    }
  });

  router.delete('/:essayId/audio', async (req: Request, res: Response) => {
    const uid = req.authUser?.uid;
    const role = req.authUser?.role;
    if (!uid) return res.status(401).json({ error: 'Não autorizado.' });
    if (role !== 'corrector' && role !== 'admin') {
      return res.status(403).json({
        error: 'Apenas professores corretores ou administradores podem remover o áudio.',
      });
    }

    const essayId = req.params.essayId;
    if (!ESSAY_ID_REGEX.test(essayId)) {
      return res.status(400).json({ error: 'Identificador de redação inválido.' });
    }

    try {
      const meta = await audioStore.getEssayMeta(essayId);
      if (!meta.exists) {
        return res.status(404).json({ error: 'Redação não encontrada.' });
      }

      await audioStore.deleteAudio(essayId);
      return res.status(200).json({ ok: true });
    } catch (error) {
      if (error instanceof EntitlementError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('DELETE /api/essays/:essayId/audio error:', error);
      return res.status(500).json({ error: 'Não foi possível remover o áudio explicativo.' });
    }
  });

  return router;
}
