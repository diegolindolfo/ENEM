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
import { checkLocalPrefilters, runEnemEvaluation } from './ai.js';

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
}

export function createEssaysRouter(deps: EssaysRouterDeps = {}) {
  const router = Router();
  const getStore = deps.getStore ?? getDefaultEntitlementStore;
  const getAi = deps.getAiClient ?? getGeminiClient;
  const canUseDb = deps.canUseAdminDb ?? hasServiceAccountCredentials;
  const getDb = deps.getDb ?? getAdminDb;
  const sendMail = deps.sendMail ?? sendTransactionalEmail;
  const getAdminEmails = deps.getAdminEmails ?? getBootstrapAdminEmails;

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

  return router;
}
