import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyToken } from "../_lib/firebase-admin";
import { getAI } from "../_lib/gemini";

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

    const genai = getAI();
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

    res.status(200).json({ plan: response.text });
  } catch (error) {
    console.error("AI rewrite plan error:", error);
    res.status(500).json({ error: "Plan generation failed" });
  }
}
