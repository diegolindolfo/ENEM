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
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ error: "Missing text" });
    }

    const genai = getAI();
    const prompt = `Verifique se os dados, fatos históricos ou citações (repertório sociocultural) mencionados neste trecho de redação são verídicos e precisos:\n\n${text}`;

    const response = await genai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: { tools: [{ googleSearch: {} }] }
    });

    res.status(200).json({ result: response.text });
  } catch (error) {
    console.error("AI verify error:", error);
    res.status(500).json({ error: "Verification failed" });
  }
}
