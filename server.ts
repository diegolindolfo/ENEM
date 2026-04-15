import express, { Request, Response, NextFunction } from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import type admin from "firebase-admin";

dotenv.config({ path: '.env.local' });
dotenv.config();

// ===== Firebase Admin SDK =====
let firebaseAdmin: typeof admin | null = null;
async function getFirebaseAdmin() {
  if (!firebaseAdmin) {
    const adminModule = await import("firebase-admin");
    if (!adminModule.default.apps.length) {
      if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        // Vercel deployment: Parse JSON directly from environment variable
        try {
          const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
          adminModule.default.initializeApp({
            credential: adminModule.default.credential.cert(serviceAccount)
          });
        } catch (error) {
          console.error("Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:", error);
          adminModule.default.initializeApp();
        }
      } else {
        // Local/Cloud Run: Use GOOGLE_APPLICATION_CREDENTIALS or firebase-applet-config.json
        try {
          const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
          const fs = await import("fs");
          const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
          adminModule.default.initializeApp({ projectId: config.projectId });
        } catch {
          adminModule.default.initializeApp();
        }
      }
    }
    firebaseAdmin = adminModule.default;
  }
  return firebaseAdmin;
}

// Extend Express Request type for authenticated user
declare global {
  namespace Express {
    interface Request {
      uid?: string;
      email?: string;
    }
  }
}

// Lazy-load Gemini SDK (only on server)
async function getAI(req?: Request) {
  const { GoogleGenAI } = await import("@google/genai");
  const userKey = req?.headers['x-api-key'] as string;
  
  let apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
  if (userKey && userKey !== 'null' && userKey !== 'undefined' && userKey.trim() !== '') {
    apiKey = userKey;
  }
  
  if (!apiKey) {
    console.error("API key is missing! GEMINI_API_KEY and API_KEY are both undefined.");
    throw new Error("API key is missing");
  }
  return new GoogleGenAI({ apiKey });
}

// Auth middleware: validates Firebase ID token with Admin SDK
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const adminApp = await getFirebaseAdmin();
    const decoded = await adminApp.auth().verifyIdToken(token);
    req.uid = decoded.uid;
    req.email = decoded.email;
    next();
  } catch (error) {
    console.error("Token verification failed:", error);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

const app = express();
app.set('trust proxy', 1);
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
    const geminiKey = process.env.GEMINI_API_KEY || "";
    res.json({ 
      status: "ok", 
      timestamp: new Date().toISOString(),
      hasGeminiKey: !!process.env.GEMINI_API_KEY,
      geminiKeyPrefix: geminiKey.substring(0, 5),
      hasApiKey: !!process.env.API_KEY
    });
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

  const handleAIError = (error: unknown, res: Response, context: string) => {
    const message = error instanceof Error ? error.message : "";
    const status = (error as { status?: number }).status || 500;

    if (message.includes("API key not valid") || status === 400) {
      console.warn(`AI ${context} warning: Invalid API key provided.`);
      return res.status(400).json({
        error: "Chave da API do Gemini inválida. Por favor, configure uma chave válida nas configurações do seu Perfil."
      });
    }

    if (message.includes("quota") || message.includes("limit") || status === 429) {
      console.warn(`AI ${context} warning: Quota exceeded.`);
      return res.status(429).json({
        error: "Limite de uso da IA atingido (Quota Exceeded). Por favor, tente novamente em alguns minutos ou configure sua própria chave de API no seu Perfil para uso ilimitado."
      });
    }

    console.error(`AI ${context} error:`, error);
    res.status(500).json({ error: `${context} failed` });
  };

  // ===== AI ENDPOINTS (all protected + rate limited) =====

  // Analyze essay draft with Gemini Flash Lite
  app.post("/api/ai/analyze-essay", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { text, themePrompt } = req.body as { text?: string; themePrompt?: string };
      if (typeof text !== 'string' || text.trim().length === 0) {
        return res.status(400).json({ error: "Text is required and must be a non-empty string" });
      }
      if (text.length > 50000) {
        return res.status(400).json({ error: "Text exceeds maximum length of 50000 characters" });
      }

      const genai = await getAI(req);
      const { Type } = await import("@google/genai");

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          isAppropriate: {
            type: Type.BOOLEAN,
            description: "False se o texto contiver linguagem imprópria, palavrões, ofensas ou incitação ao ódio. True caso contrário."
          },
          checklist: {
            type: Type.OBJECT,
            properties: {
              hasTheme: { type: Type.BOOLEAN, description: "O texto aborda o tema proposto?" },
              hasThesis: { type: Type.BOOLEAN, description: "O texto apresenta uma tese clara na introdução?" },
              hasArguments: { type: Type.BOOLEAN, description: "O texto apresenta argumentos desenvolvidos?" },
              hasProposal: { type: Type.BOOLEAN, description: "O texto apresenta uma proposta de intervenção?" }
            },
            required: ["hasTheme", "hasThesis", "hasArguments", "hasProposal"]
          },
          highlights: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: {
                  type: Type.STRING,
                  description: "Tipo do elemento: 'tese', 'repertorio', 'argumento', 'intervencao'"
                },
                text: {
                  type: Type.STRING,
                  description: "O trecho exato do texto que corresponde ao elemento."
                }
              },
              required: ["type", "text"]
            },
            description: "Lista de trechos identificados para marcação."
          }
        },
        required: ["isAppropriate", "checklist", "highlights"]
      };

      const prompt = `Analise o seguinte rascunho de redação do ENEM.
Tema: ${themePrompt || 'Não especificado'}

Texto:
${text}

Identifique a estrutura do texto, verifique se há linguagem imprópria e extraia os trechos exatos que representam a tese, repertório sociocultural, argumentos principais e proposta de intervenção.
Retorne os trechos EXATAMENTE como estão no texto original.`;

      const response = await genai.models.generateContent({
        model: 'gemini-3.1-flash-lite-preview',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: responseSchema,
          temperature: 0.2,
        }
      });

      const result = JSON.parse(response.text || '{}');
      res.json(result);
    } catch (error) {
      handleAIError(error, res, "Analysis");
    }
  });

  // Pre-grade essay with Gemini
  app.post("/api/ai/pre-grade", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { text, themePrompt } = req.body as { text?: string; themePrompt?: string };
      if (typeof text !== 'string' || text.trim().length === 0) {
        return res.status(400).json({ error: "Text is required and must be a non-empty string" });
      }
      if (typeof themePrompt !== 'string' || themePrompt.trim().length === 0) {
        return res.status(400).json({ error: "Theme prompt is required" });
      }

      const genai = await getAI(req);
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
      handleAIError(error, res, "Pre-grade");
    }
  });

  // Transcribe handwritten essay image
  app.post("/api/ai/transcribe", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { base64Data, mimeType } = req.body as { base64Data?: string; mimeType?: string };
      if (typeof base64Data !== 'string' || typeof mimeType !== 'string') {
        return res.status(400).json({ error: "Missing image data or mimeType" });
      }
      if (!(/^image\/[a-zA-Z0-9.+-]+$/.test(mimeType))) {
        return res.status(400).json({ error: "Invalid mimeType. Must be an image type." });
      }

      const genai = await getAI(req);
      const prompt = "Transcreva o texto desta redação manuscrita com a maior precisão possível. Mantenha os parágrafos e a pontuação original. Retorne apenas o texto transcrito, sem comentários adicionais.";

      const response = await genai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: [{ inlineData: { data: base64Data, mimeType } }, prompt]
      });

      res.json({ text: response.text });
    } catch (error) {
      handleAIError(error, res, "Transcription");
    }
  });

  // Verify repertoire facts
  app.post("/api/ai/verify-repertoire", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { text } = req.body as { text?: string };
      if (typeof text !== 'string' || text.trim().length === 0) {
        return res.status(400).json({ error: "Text is required" });
      }

      const genai = await getAI(req);
      const prompt = `Verifique se os dados, fatos históricos ou citações (repertório sociocultural) mencionados neste trecho de redação são verídicos e precisos:\n\n${text}`;

      const response = await genai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: { tools: [{ googleSearch: {} }] }
      });

      res.json({ result: response.text });
    } catch (error) {
      handleAIError(error, res, "Verification");
    }
  });

  // Generate quick comment
  app.post("/api/ai/quick-comment", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { text, issue } = req.body as { text?: string; issue?: string };
      if (typeof text !== 'string' || typeof issue !== 'string') {
        return res.status(400).json({ error: "Missing text or issue" });
      }

      const genai = await getAI(req);
      const prompt = `Gere um comentário curto, didático e direto (máx 2 frases) para o aluno sobre este trecho da redação, focando no problema: ${issue}.\nTrecho: "${text}"`;

      const response = await genai.models.generateContent({
        model: "gemini-3.1-flash-lite-preview",
        contents: prompt,
      });

      res.json({ comment: response.text });
    } catch (error) {
      handleAIError(error, res, "Comment generation");
    }
  });

  // Generate rewrite plan
  app.post("/api/ai/rewrite-plan", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { text, themePrompt, feedback, scores } = req.body as { text?: string; themePrompt?: string; feedback?: string; scores?: { c1: number; c2: number; c3: number; c4: number; c5: number } };
      if (typeof text !== 'string' || typeof themePrompt !== 'string') {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const genai = await getAI(req);
      const s = scores || { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
      const prompt = `Atue como um tutor de redação do ENEM.
Baseado na redação, no tema, nas notas e no feedback do corretor, crie um plano de reescrita prático e acionável em tópicos (bullet points) para o aluno.

Tema: ${themePrompt}
Notas: C1: ${s.c1}, C2: ${s.c2}, C3: ${s.c3}, C4: ${s.c4}, C5: ${s.c5}
Feedback do corretor: ${feedback || 'Não fornecido'}

Redação original:
${text}

Retorne apenas o plano de reescrita em formato Markdown.`;

      const response = await genai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: prompt,
      });

      res.json({ plan: response.text });
    } catch (error) {
      handleAIError(error, res, "Plan generation");
    }
  });

  // Tutor chat
  app.post("/api/ai/tutor-chat", aiLimiter, requireAuth, async (req, res) => {
    try {
      const { message, history = [], context } = req.body as { message?: string; history?: { role: string; parts: { text: string }[] }[]; context?: { themePrompt?: string; scores?: { c1: number; c2: number; c3: number; c4: number; c5: number }; text?: string; feedback?: string } };
      if (typeof message !== 'string' || message.trim().length === 0) {
        return res.status(400).json({ error: "Missing message" });
      }
      if (!context) {
        return res.status(400).json({ error: "Missing context" });
      }

      const themePrompt = context.themePrompt || '';
      const scores = context.scores || { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
      const text = context.text || '';
      const feedback = context.feedback || '';

      const genai = await getAI(req);
      const chat = genai.chats.create({
        model: "gemini-3-flash-preview",
        config: {
          systemInstruction: `Você é um tutor amigável e especialista em redação do ENEM.
O aluno está tirando dúvidas sobre a correção da redação dele.
Seja encorajador, didático e direto. Ajude o aluno a entender seus erros e como melhorar, mas NÃO escreva a redação por ele.

Contexto da Redação:
Tema: ${themePrompt}
Notas: C1: ${scores.c1}, C2: ${scores.c2}, C3: ${scores.c3}, C4: ${scores.c4}, C5: ${scores.c5}
Parecer do corretor: ${feedback}

Texto do aluno:
${text}`
        },
        history: history
      });

      const response = await chat.sendMessage({ message });
      res.json({ text: response.text });
    } catch (error) {
      handleAIError(error, res, "Tutor chat");
    }
  });

  // Vite middleware for development
  if (!process.env.VERCEL) {
    async function startDevOrProd() {
      const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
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
    startDevOrProd();
  }

export default app;
