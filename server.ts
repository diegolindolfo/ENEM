import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";

dotenv.config({ path: '.env.local' });
dotenv.config();

// ===== Firebase Admin SDK =====
let firebaseAdmin: any = null;
async function getFirebaseAdmin() {
  if (!firebaseAdmin) {
    const admin = await import("firebase-admin");
    if (!admin.default.apps.length) {
      // If GOOGLE_APPLICATION_CREDENTIALS is set, use it.
      // Otherwise, try the firebase-applet-config.json for project ID.
      try {
        const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
        const fs = await import("fs");
        const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
        admin.default.initializeApp({ projectId: config.projectId });
      } catch {
        admin.default.initializeApp();
      }
    }
    firebaseAdmin = admin.default;
  }
  return firebaseAdmin;
}

// Lazy-load Gemini SDK (only on server)
let ai: any = null;
async function getAI() {
  if (!ai) {
    const { GoogleGenAI } = await import("@google/genai");
    ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return ai;
}

// Auth middleware: validates Firebase ID token with Admin SDK
async function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const admin = await getFirebaseAdmin();
    const decoded = await admin.auth().verifyIdToken(token);
    (req as any).uid = decoded.uid;
    (req as any).email = decoded.email;
    next();
  } catch (error) {
    console.error("Token verification failed:", error);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  app.use(express.json({ limit: '10mb' }));

  // Rate limiting for AI endpoints (20 requests per minute per IP)
  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please wait a moment.' },
  });

  // Rate limiting for email endpoint (5 per minute)
  const emailLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many email requests, please wait.' },
  });

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Email sending endpoint (protected + rate limited)
  app.post("/api/send-email", emailLimiter, requireAuth, async (req, res) => {
    try {
      const { to, bcc, subject, html } = req.body;

      if ((!to && !bcc) || !subject || !html) {
        return res.status(400).json({ error: "Missing required fields" });
      }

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
          host: "smtp.ethereal.email",
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass,
          },
        });
      }

      const info = await transporter.sendMail({
        from: process.env.SMTP_FROM || '"Enem AI" <noreply@enemai.com>',
        to: to || undefined,
        bcc: bcc || undefined,
        subject,
        html,
      });

      console.log("Message sent: %s", info.messageId);
      if (!process.env.SMTP_HOST) {
        console.log("Preview URL: %s", nodemailer.getTestMessageUrl(info));
      }

      res.json({ success: true, messageId: info.messageId });
    } catch (error) {
      console.error("Error sending email:", error);
      res.status(500).json({ error: "Failed to send email" });
    }
  });

  // ===== AI ENDPOINTS (all protected + rate limited) =====

  // Pre-grade essay with Gemini
  app.post("/api/ai/pre-grade", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { text, themePrompt } = req.body;
      if (!text || !themePrompt) return res.status(400).json({ error: "Missing text or themePrompt" });

      const genai = await getAI();
      const { Type, ThinkingLevel } = await import("@google/genai");

      const prompt = `
Você é um assistente de correção de redação do ENEM altamente qualificado, treinado com os manuais oficiais de correção do INEP.
Analise a seguinte redação com base no tema proposto e atribua notas de 0 a 200 (em múltiplos de 40) para cada uma das 5 competências.

Tema: ${themePrompt}

Redação:
${text}

Forneça uma pré-análise detalhada. Extraia a tese, avalie as 5 competências, e extraia os elementos da proposta de intervenção (ação, agente, modo/meio, efeito, detalhamento).
`;

      const response = await genai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              thesis: { type: Type.STRING },
              competencies: {
                type: Type.OBJECT,
                properties: {
                  c1: { type: Type.NUMBER }, c2: { type: Type.NUMBER },
                  c3: { type: Type.NUMBER }, c4: { type: Type.NUMBER }, c5: { type: Type.NUMBER }
                }
              },
              intervention: {
                type: Type.OBJECT,
                properties: {
                  acao: { type: Type.STRING }, agente: { type: Type.STRING },
                  modoMeio: { type: Type.STRING }, efeito: { type: Type.STRING },
                  detalhamento: { type: Type.STRING }
                }
              },
              feedback: { type: Type.STRING }
            },
            required: ["thesis", "competencies", "intervention", "feedback"]
          }
        }
      });

      if (!response.text) throw new Error("No response from AI");
      res.json(JSON.parse(response.text));
    } catch (error) {
      console.error("AI pre-grade error:", error);
      res.status(500).json({ error: "AI analysis failed" });
    }
  });

  // Transcribe handwritten essay image
  app.post("/api/ai/transcribe", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { base64Data, mimeType } = req.body;
      if (!base64Data || !mimeType) return res.status(400).json({ error: "Missing image data" });

      const genai = await getAI();
      const prompt = "Transcreva o texto desta redação manuscrita com a maior precisão possível. Mantenha os parágrafos e a pontuação original. Retorne apenas o texto transcrito, sem comentários adicionais.";

      const response = await genai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: [{ inlineData: { data: base64Data, mimeType } }, prompt]
      });

      res.json({ text: response.text });
    } catch (error) {
      console.error("AI transcribe error:", error);
      res.status(500).json({ error: "Transcription failed" });
    }
  });

  // Verify repertoire facts
  app.post("/api/ai/verify-repertoire", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { text } = req.body;
      if (!text) return res.status(400).json({ error: "Missing text" });

      const genai = await getAI();
      const prompt = `Verifique se os dados, fatos históricos ou citações (repertório sociocultural) mencionados neste trecho de redação são verídicos e precisos:\n\n${text}`;

      const response = await genai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: { tools: [{ googleSearch: {} }] }
      });

      res.json({ result: response.text });
    } catch (error) {
      console.error("AI verify error:", error);
      res.status(500).json({ error: "Verification failed" });
    }
  });

  // Generate quick comment
  app.post("/api/ai/quick-comment", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { text, issue } = req.body;
      if (!text || !issue) return res.status(400).json({ error: "Missing text or issue" });

      const genai = await getAI();
      const prompt = `Gere um comentário curto, didático e direto (máx 2 frases) para o aluno sobre este trecho da redação, focando no problema: ${issue}.\nTrecho: "${text}"`;

      const response = await genai.models.generateContent({
        model: "gemini-3.1-flash-lite-preview",
        contents: prompt,
      });

      res.json({ comment: response.text });
    } catch (error) {
      console.error("AI comment error:", error);
      res.status(500).json({ error: "Comment generation failed" });
    }
  });

  // Generate rewrite plan
  app.post("/api/ai/rewrite-plan", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { text, themePrompt, feedback, scores } = req.body;
      if (!text || !themePrompt) return res.status(400).json({ error: "Missing required fields" });

      const genai = await getAI();
      const prompt = `Atue como um tutor de redação do ENEM.
Baseado na redação, no tema, nas notas e no feedback do corretor, crie um plano de reescrita prático e acionável em tópicos (bullet points) para o aluno.

Tema: ${themePrompt}
Notas: C1: ${scores.c1}, C2: ${scores.c2}, C3: ${scores.c3}, C4: ${scores.c4}, C5: ${scores.c5}
Feedback do corretor: ${feedback}

Redação original:
${text}

Retorne apenas o plano de reescrita em formato Markdown.`;

      const response = await genai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: prompt,
      });

      res.json({ plan: response.text });
    } catch (error) {
      console.error("AI rewrite plan error:", error);
      res.status(500).json({ error: "Plan generation failed" });
    }
  });

  // Tutor chat
  app.post("/api/ai/tutor-chat", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { message, history, context } = req.body;
      if (!message) return res.status(400).json({ error: "Missing message" });

      const genai = await getAI();
      const chat = genai.chats.create({
        model: "gemini-3-flash-preview",
        config: {
          systemInstruction: `Você é um tutor amigável e especialista em redação do ENEM.
O aluno está tirando dúvidas sobre a correção da redação dele.
Seja encorajador, didático e direto. Ajude o aluno a entender seus erros e como melhorar, mas NÃO escreva a redação por ele.

Contexto da Redação:
Tema: ${context.themePrompt}
Notas: C1: ${context.scores.c1}, C2: ${context.scores.c2}, C3: ${context.scores.c3}, C4: ${context.scores.c4}, C5: ${context.scores.c5}
Parecer do corretor: ${context.feedback}

Texto do aluno:
${context.text}`
        },
        history: history || []
      });

      const response = await chat.sendMessage({ message });
      res.json({ text: response.text });
    } catch (error) {
      console.error("AI tutor error:", error);
      res.status(500).json({ error: "Tutor chat failed" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
