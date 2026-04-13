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
Você é um sistema de IA de elite para correção de redação do ENEM, operando sob uma arquitetura de modelagem semântica profunda.
Sua análise deve seguir rigorosamente os manuais do INEP 2025 e a lógica de processamento técnico:

1. HIERARQUIA DE NULIDADE (Processamento Prioritário): Antes de atribuir qualquer nota, verifique se há:
   - Texto Insuficiente (≤ 7 linhas autorais).
   - Cópia integral dos textos motivadores.
   - Fuga total ao tema.
   - Parte Desconectada (orações religiosas, mensagens ao corretor, desenhos, impropérios).
   - Desrespeito aos Direitos Humanos (apenas se houver incitação direta à violência).
   - Se houver nulidade, retorne nota 0 em todas as competências e explique o motivo técnico no feedback.

2. COMPETÊNCIA 1 (Norma Culta): Avalie a "Estrutura Sintática" (Excelente, Boa, Regular, Deficitária). 
   - Excelente: Máx 1 falha estrutural (justaposição ou excesso de fragmentação) + máx 2 desvios.

3. COMPETÊNCIA 2 (Repertório): Identifique se o repertório é Legitimado, Pertinente e PRODUTIVO.
   - ALERTA "Repertório de Bolso": Identifique citações genéricas (ex: Bauman, Utopia, Constituição) usadas sem vínculo lógico-argumentativo real. Se for "de bolso", a nota não pode ser 200.

4. COMPETÊNCIA 3 (Projeto de Texto): Verifique se o projeto é Estratégico e se há indícios de autoria. 
   - Avalie a "Engenharia de Projeto": A tese deve ser desdobrada em argumentos claros nos desenvolvimentos e retomada na conclusão.

5. COMPETÊNCIA 4 (Coesão): Analise a presença de:
   - Operadores Interparágrafos: Pelo menos 2 parágrafos (D1, D2 ou Conclusão) devem começar com conectivos de valor semântico.
   - Operadores Intraparágrafos: Coesão constante dentro de todos os parágrafos.

6. COMPETÊNCIA 5 (Intervenção): Verifique os 5 elementos (Agente, Ação, Meio/Modo, Efeito, Detalhamento).

Tema: ${themePrompt}
Redação:
${text}

Retorne um JSON com a análise técnica detalhada.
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
