import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyToken } from "../_lib/firebase-admin";
import { getAI, handleAIError } from "../_lib/gemini";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyToken(req.headers.authorization as string);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const { text, themePrompt, feedback, scores } = req.body;
    if (!text || !themePrompt) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const genai = getAI(req);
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

    res.status(200).json({ plan: response.text });
  } catch (error) {
    handleAIError(error, res, "Geração de plano de reescrita");
  }
}
