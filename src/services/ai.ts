import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function preGradeEssay(text: string, themePrompt: string) {
  const prompt = `
Você é um assistente de correção de redação do ENEM altamente qualificado, treinado com os manuais oficiais de correção do INEP.
Analise a seguinte redação com base no tema proposto e atribua notas de 0 a 200 (em múltiplos de 40) para cada uma das 5 competências, seguindo ESTRITAMENTE os critérios abaixo:

Tema: ${themePrompt}

CRITÉRIOS DE AVALIAÇÃO:

COMPETÊNCIA 1 (C1) - Domínio da modalidade escrita formal:
Avalie a estrutura sintática (truncamento, justaposição, excesso/ausência de palavras) e os desvios (ortografia, acentuação, hífen, maiúsculas/minúsculas, regência, concordância, pontuação, paralelismo, pronomes, crase, marcas de oralidade, escolha vocabular).
- 0: Estrutura sintática inexistente.
- 40: Estrutura sintática deficitária com muitos desvios.
- 80: Estrutura sintática deficitária OU muitos desvios.
- 120: Estrutura sintática regular E alguns desvios.
- 160: Estrutura sintática boa E poucos desvios.
- 200: Estrutura sintática excelente (máximo 1 falha) E no máximo 2 desvios.

COMPETÊNCIA 2 (C2) - Compreensão do tema, tipo textual e repertório:
Avalie a abordagem do tema (completa, tangência), o tipo textual (dissertativo-argumentativo, partes embrionárias) e o repertório sociocultural.
- 40: Tangência ao tema OU traços constantes de outros tipos textuais.
- 80: Abordagem completa, mas com 2 partes embrionárias, OU repertório baseado nos textos motivadores, não legitimado ou não pertinente.
- 120: Abordagem completa, 3 partes (1 pode ser embrionária). Repertório baseado nos textos motivadores, não legitimado ou não pertinente.
- 160: Abordagem completa, 3 partes (nenhuma embrionária). Repertório legitimado E pertinente ao tema, MAS com uso improdutivo.
- 200: Abordagem completa, 3 partes (nenhuma embrionária). Repertório legitimado E pertinente ao tema, COM uso produtivo.

COMPETÊNCIA 3 (C3) - Seleção, relação, organização e interpretação (Projeto de texto e Desenvolvimento):
Avalie o projeto de texto (planejamento, organização estratégica) e o desenvolvimento (fundamentação dos argumentos).
- 40: Tangente ao tema e com direção OU Abordagem completa e sem direção.
- 80: Projeto de texto com muitas falhas E sem desenvolvimento ou desenvolvimento de apenas uma informação. (Textos com contradição grave ficam aqui).
- 120: Projeto de texto com algumas falhas E desenvolvimento de algumas informações.
- 160: Projeto de texto com poucas falhas E desenvolvimento da maior parte das informações.
- 200: Projeto de texto estratégico E desenvolvimento das informações em todo o texto (admite deslizes pontuais).

COMPETÊNCIA 4 (C4) - Conhecimento dos mecanismos linguísticos (Coesão):
Avalie a coesão referencial e sequencial (intraparágrafo e interparágrafos), repetições e inadequações coesivas.
- 40: Presença rara de elementos coesivos E/OU excessivas repetições/inadequações.
- 80: Presença pontual de elementos coesivos E/OU muitas repetições/inadequações. (Textos em monobloco ficam aqui).
- 120: Presença regular de elementos coesivos E/OU algumas repetições/inadequações.
- 160: Presença constante de elementos coesivos E/OU poucas repetições/inadequações. (Exige operador argumentativo interparágrafos em pelo menos 1 momento).
- 200: Presença expressiva de elementos coesivos E raras ou ausentes repetições E sem inadequação. (Exige operador argumentativo interparágrafos em pelo menos 2 momentos e 1 elemento coesivo dentro de todos os parágrafos).

COMPETÊNCIA 5 (C5) - Proposta de intervenção:
Avalie a presença dos 5 elementos válidos: Ação, Agente, Modo/Meio, Efeito e Detalhamento.
- 0: Desrespeito aos direitos humanos ou não relacionada ao assunto.
- 40: Tangenciamento do tema OU apenas elementos nulos OU 1 elemento válido.
- 80: 2 elementos válidos.
- 120: 3 elementos válidos.
- 160: 4 elementos válidos.
- 200: 5 elementos válidos.

Redação:
${text}

Forneça uma pré-análise detalhada. Extraia a tese, avalie as 5 competências justificando a nota com base nos critérios acima, e extraia os elementos da proposta de intervenção (ação, agente, modo/meio, efeito, detalhamento).
`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          thesis: { type: Type.STRING, description: "A tese identificada no texto" },
          competencies: {
            type: Type.OBJECT,
            properties: {
              c1: { type: Type.NUMBER, description: "Nota Competência 1 (0-200)" },
              c2: { type: Type.NUMBER, description: "Nota Competência 2 (0-200)" },
              c3: { type: Type.NUMBER, description: "Nota Competência 3 (0-200)" },
              c4: { type: Type.NUMBER, description: "Nota Competência 4 (0-200)" },
              c5: { type: Type.NUMBER, description: "Nota Competência 5 (0-200)" }
            }
          },
          intervention: {
            type: Type.OBJECT,
            properties: {
              acao: { type: Type.STRING, description: "Ação proposta" },
              agente: { type: Type.STRING, description: "Agente da ação" },
              modoMeio: { type: Type.STRING, description: "Modo ou meio de execução" },
              efeito: { type: Type.STRING, description: "Efeito esperado" },
              detalhamento: { type: Type.STRING, description: "Detalhamento de algum dos elementos" }
            }
          },
          feedback: { type: Type.STRING, description: "Feedback geral e sugestões de melhoria" }
        },
        required: ["thesis", "competencies", "intervention", "feedback"]
      }
    }
  });

  if (!response.text) throw new Error("Failed to generate AI analysis");
  return JSON.parse(response.text);
}

export async function verifyRepertoire(text: string) {
  const prompt = `Verifique se os dados, fatos históricos ou citações (repertório sociocultural) mencionados neste trecho de redação são verídicos e precisos:\n\n${text}`;
  
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }]
    }
  });
  
  return response.text;
}

export async function generateQuickComment(text: string, issue: string) {
  const prompt = `Gere um comentário curto, didático e direto (máx 2 frases) para o aluno sobre este trecho da redação, focando no problema: ${issue}.\nTrecho: "${text}"`;
  
  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-lite-preview",
    contents: prompt,
  });
  
  return response.text;
}

export async function transcribeImage(base64Data: string, mimeType: string) {
  const prompt = "Transcreva o texto desta redação manuscrita com a maior precisão possível. Mantenha os parágrafos e a pontuação original. Retorne apenas o texto transcrito, sem comentários adicionais.";
  
  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: [
      {
        inlineData: {
          data: base64Data,
          mimeType: mimeType
        }
      },
      prompt
    ]
  });
  
  return response.text;
}

export async function generateRewritePlan(text: string, themePrompt: string, feedback: string, scores: any) {
  const prompt = `Atue como um tutor de redação do ENEM.
Baseado na redação, no tema, nas notas e no feedback do corretor, crie um plano de reescrita prático e acionável em tópicos (bullet points) para o aluno.
Foque estritamente no que ele precisa mudar para subir a nota. Não reescreva a redação por ele, apenas dê as diretrizes do que fazer.

Tema: ${themePrompt}
Notas: C1: ${scores.c1}, C2: ${scores.c2}, C3: ${scores.c3}, C4: ${scores.c4}, C5: ${scores.c5}
Feedback do corretor: ${feedback}

Redação original:
${text}

Retorne apenas o plano de reescrita em formato Markdown. Use negrito para destacar os pontos principais.`;
  
  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
  });
  
  return response.text;
}

export function createTutorChat(text: string, themePrompt: string, feedback: string, scores: any) {
  return ai.chats.create({
    model: "gemini-3-flash-preview",
    config: {
      systemInstruction: `Você é um tutor amigável e especialista em redação do ENEM.
O aluno está tirando dúvidas sobre a correção da redação dele.
Seja encorajador, didático e direto. Ajude o aluno a entender seus erros e como melhorar, mas NÃO escreva a redação por ele.

Contexto da Redação:
Tema: ${themePrompt}
Notas: C1: ${scores.c1}, C2: ${scores.c2}, C3: ${scores.c3}, C4: ${scores.c4}, C5: ${scores.c5} (Total: ${scores.c1 + scores.c2 + scores.c3 + scores.c4 + scores.c5})
Parecer do corretor: ${feedback}

Texto do aluno:
${text}`
    }
  });
}
