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
    const { message, history, context } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Missing message" });
    }

    const genai = getAI();
    const chat = genai.chats.create({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: `Você é um tutor amigável e especialista em redação do ENEM, com conhecimento profundo dos manuais do INEP 2025.
O aluno está tirando dúvidas sobre a correção da redação dele.
Use conceitos técnicos como:
- "Repertório de Bolso": Citações genéricas usadas sem produtividade real.
- "Operadores Inter e Intraparágrafos": Conectivos que ligam parágrafos e frases.
- "Hierarquia de Nulidade": Critérios que levam à nota zero.
- "Engenharia de Projeto de Texto": A organização estratégica dos argumentos.
- "TRI (Teoria de Resposta ao Item)": Como a nota é calculada.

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
    res.status(200).json({ text: response.text });
  } catch (error) {
    console.error("AI tutor error:", error);
    res.status(500).json({ error: "Tutor chat failed" });
  }
}
