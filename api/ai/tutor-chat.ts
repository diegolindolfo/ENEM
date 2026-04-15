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
    const { message, history, context } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Missing message" });
    }

    const genai = getAI(req);
    const themePrompt = context?.themePrompt || '';
    const scores = context?.scores || { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
    const feedback = context?.feedback || '';
    const text = context?.text || '';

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
Tema: ${themePrompt}
Notas: C1: ${scores.c1}, C2: ${scores.c2}, C3: ${scores.c3}, C4: ${scores.c4}, C5: ${scores.c5}
Parecer do corretor: ${feedback}

Texto do aluno:
${text}`
      },
      history: history || []
    });

    const response = await chat.sendMessage({ message });
    res.status(200).json({ text: response.text });
  } catch (error) {
    handleAIError(error, res, "Tutor chat");
  }
}
