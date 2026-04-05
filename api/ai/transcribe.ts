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
    const { base64Data, mimeType } = req.body;
    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: "Missing image data" });
    }

    const genai = getAI();
    const prompt = "Transcreva o texto desta redação manuscrita com a maior precisão possível. Mantenha os parágrafos e a pontuação original. Retorne apenas o texto transcrito, sem comentários adicionais.";

    const response = await genai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: [{ inlineData: { data: base64Data, mimeType } }, prompt]
    });

    res.status(200).json({ text: response.text });
  } catch (error) {
    console.error("AI transcribe error:", error);
    res.status(500).json({ error: "Transcription failed" });
  }
}
