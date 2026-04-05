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
    const { text, issue } = req.body;
    if (!text || !issue) {
      return res.status(400).json({ error: "Missing text or issue" });
    }

    const genai = getAI();
    const prompt = `Gere um comentário curto, didático e direto (máx 2 frases) para o aluno sobre este trecho da redação, focando no problema: ${issue}.\nTrecho: "${text}"`;

    const response = await genai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: prompt,
    });

    res.status(200).json({ comment: response.text });
  } catch (error) {
    console.error("AI comment error:", error);
    res.status(500).json({ error: "Comment generation failed" });
  }
}
