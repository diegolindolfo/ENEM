import { Router, type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  buildEssayGradedEmail,
  buildNewThemeEmail,
  chunkArray,
} from '../lib/emailTemplates';
import { requireRole } from '../middleware/auth';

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
  sendMail?: (options: {
    from: string;
    to?: string;
    bcc?: string[];
    subject: string;
    html: string;
  }) => Promise<{ messageId: string }>;
  enableRateLimit?: boolean;
}

async function defaultSendMail(options: {
  from: string;
  to?: string;
  bcc?: string[];
  subject: string;
  html: string;
}) {
  let transporter;
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
  }

  const info = await transporter.sendMail(options);
  return { messageId: info.messageId };
}

export function createEmailRouter(deps: EmailRouterDeps = {}) {
  const router = Router();
  const sendMail = deps.sendMail ?? defaultSendMail;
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
      const appUrl = process.env.APP_URL || 'http://localhost:3000';
      const from = process.env.SMTP_FROM || '"Enem AI" <noreply@enemai.com>';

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

        const { subject, html } = buildEssayGradedEmail({
          studentName: payload.studentName,
          themeTitle: payload.themeTitle,
          totalScore: payload.totalScore,
          essayId: payload.essayId,
          appUrl,
        });

        const info = await sendMail({
          from,
          to: payload.to,
          subject,
          html,
        });

        return res.json({ success: true, messageId: info.messageId });
      } catch (error) {
        console.error('Error sending email:', error);
        return res.status(500).json({ error: 'Falha ao enviar notificação por e-mail.' });
      }
    }
  );

  return router;
}
