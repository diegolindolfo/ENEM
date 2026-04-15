import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyToken } from "../_lib/firebase-admin";
import { getAI, handleAIError } from "../_lib/gemini";
import { Type } from "@google/genai";
import type { Schema } from "@google/genai";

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
    if (!text) {
      return res.status(400).json({ error: "Text is required" });
    }

    const genai = getAI(req);

    const responseSchema: Schema = {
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
    res.status(200).json(result);
  } catch (error) {
    handleAIError(error, res, "Análise de redação");
  }
}
