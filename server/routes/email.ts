import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  buildEssayGradedEmail,
  buildNewThemeEmail,
  chunkArray,
} from '../lib/emailTemplates.js';
import {
  getAppBaseUrl,
  getEmailFrom,
  sendTransactionalEmail,
  type EmailSenderFn,
} from '../lib/emailSender.js';
import { getAdminDb, hasServiceAccountCredentials } from '../lib/firebaseAdmin.js';
import { requireRole } from '../middleware/auth.js';

const emailPayloadSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('essay_graded'),
    to: z.string().email(),
    studentName: z.string().min(1).max(120),
    themeTitle: z.string().min(1).max(300),
    totalScore: z.number().min(0).max(1000),
    essayId: z.string().min(1).max(128),
  }),
  z.object({
    type: z.literal('new_theme'),
    bcc: z.array(z.string().email()).min(1).max(1000),
    themeTitle: z.string().min(1).max(300),
  }),
]);

export interface EmailRouterDeps {
  sendMail?: EmailSenderFn;
  enableRateLimit?: boolean;
}

export function createEmailRouter(deps: EmailRouterDeps = {}) {
  const router = Router();
  const sendMail = deps.sendMail ?? sendTransactionalEmail;
  const useRateLimit = deps.enableRateLimit ?? true;

  const emailLimiter = useRateLimit
    ? rateLimit({
        windowMs: 60 * 1000,
        max: 10,
        keyGenerator: (req: Request) => req.authUser?.uid || req.ip || 'anon',
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Muitas solicitações de e-mail. Aguarde um minuto.' },
      })
    : (_req: Request, _res: Response, next: () => void) => next();

  router.post(
    '/',
    requireRole('corrector', 'admin'),
    emailLimiter,
    async (req, res) => {
      const parsed = emailPayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Payload de e-mail inválido. Apenas notificações padronizadas são permitidas.',
        });
      }

      const payload = parsed.data;
      const appUrl = getAppBaseUrl();
      const from = getEmailFrom();

      try {
        if (payload.type === 'new_theme') {
          if (req.authUser?.role !== 'admin') {
            return res.status(403).json({
              error: 'Apenas administradores podem disparar notificações de novo tema.',
            });
          }

          const { subject, html } = buildNewThemeEmail({
            themeTitle: payload.themeTitle,
            appUrl,
          });
          const batches = chunkArray(payload.bcc, 50);
          const messageIds: string[] = [];

          for (const batch of batches) {
            const info = await sendMail({
              from,
              bcc: batch,
              subject,
              html,
            });
            messageIds.push(info.messageId);
          }

          return res.json({ success: true, batchesSent: batches.length, messageIds });
        }

        let recipientEmail = payload.to;

        if (hasServiceAccountCredentials()) {
          const db = getAdminDb();
          const essaySnap = await db.collection('essays').doc(payload.essayId).get();
          if (essaySnap.exists) {
            const essayData = essaySnap.data() as { studentId?: string } | undefined;
            if (essayData?.studentId) {
              const studentSnap = await db.collection('users').doc(essayData.studentId).get();
              const studentData = studentSnap.exists
                ? (studentSnap.data() as { email?: string } | undefined)
                : undefined;
              const realEmail =
                typeof studentData?.email === 'string' ? studentData.email.trim().toLowerCase() : '';

              if (realEmail && req.authUser?.role === 'corrector') {
                if (payload.to.trim().toLowerCase() !== realEmail) {
                  return res.status(403).json({
                    error: 'Destinatário não corresponde ao aluno dono desta redação.',
                  });
                }
                recipientEmail = realEmail;
              }
            }
          }
        }

        const { subject, html } = buildEssayGradedEmail({
          studentName: payload.studentName,
          themeTitle: payload.themeTitle,
          totalScore: payload.totalScore,
          essayId: payload.essayId,
          appUrl,
        });

        const info = await sendMail({
          from,
          to: recipientEmail,
          subject,
          html,
          idempotencyKey: `essay-graded/${payload.essayId}`,
        });

        return res.json({ success: true, messageId: info.messageId });
      } catch (error) {
        const msg = error instanceof Error ? error.message : '';
        if (msg === 'EMAIL_PROVIDER_NOT_CONFIGURED') {
          return res.status(503).json({
            error: 'Serviço de e-mail não configurado no servidor (defina RESEND_API_KEY).',
          });
        }
        console.error('Error sending email:', error);
        return res.status(500).json({ error: 'Falha ao enviar notificação por e-mail.' });
      }
    }
  );

  return router;
}
