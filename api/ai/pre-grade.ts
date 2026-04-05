import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyToken } from "../_lib/firebase-admin";
import { getAI } from "../_lib/gemini";
import { Type, ThinkingLevel } from "@google/genai";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyToken(req.headers.authorization as string);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const { text, themePrompt } = req.body;
    if (!text || !themePrompt) {
      return res.status(400).json({ error: "Missing text or themePrompt" });
    }

    const genai = getAI();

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
    res.status(200).json(JSON.parse(response.text));
  } catch (error) {
    console.error("AI pre-grade error:", error);
    res.status(500).json({ error: "AI analysis failed" });
  }
}
