export interface PocketAlert {
  id: string;
  label: string;
  matchedText: string;
  severity: 'alto' | 'atencao';
  tip: string;
}

export interface QuickDiagnosticResult {
  wordCount: number;
  estimatedLines: number;
  paragraphCount: number;
  pocketAlerts: PocketAlert[];
  connectivesFound: string[];
  c5Signals: {
    hasAgentSignal: boolean;
    nullAgentMatches: string[];
    hasMeansSignal: boolean;
    hasEffectSignal: boolean;
  };
  verdict: {
    tone: 'emerald' | 'amber' | 'rose';
    headline: string;
    summary: string;
  };
}

interface PatternRule {
  id: string;
  label: string;
  regex: RegExp;
  severity: 'alto' | 'atencao';
  tip: string;
}

const POCKET_RULES: PatternRule[] = [
  {
    id: 'thomas_more',
    label: 'Utopia de Thomas More (coringa)',
    regex: /(?:thomas\s+more|obra\s+["“]?utopia["”]?|\butopia\b[^.]{0,60}sociedade\s+perfeita)/i,
    severity: 'alto',
    tip: 'Muito usado como abertura pronta em qualquer tema. Só mantenha se conectar explicitamente o contraste da obra a uma causa concreta do recorte temático.',
  },
  {
    id: 'bauman',
    label: 'Bauman / Modernidade líquida (coringa)',
    regex: /(?:zygmunt\s+bauman|\bbauman\b|modernidade\s+l[ií]quida|institui[çc][oõ]es\s+zumbi)/i,
    severity: 'alto',
    tip: 'A Cartilha INEP alerta para citações de bolso repetidas sem vínculo real. Explique exatamente qual relação ou instituição do tema se fragilizou.',
  },
  {
    id: 'desde_antiguidade',
    label: 'Abertura vaga ("desde a antiguidade / sempre")',
    regex: /(?:desde\s+a\s+antiguidade|desde\s+os\s+prim[oó]rdios|desde\s+sempre|ao\s+longo\s+da\s+hist[oó]ria\s+da\s+humanidade)/i,
    severity: 'atencao',
    tip: 'Substitua expressões temporais genéricas por um marco histórico real e específico (lei, década, fato ou obra).',
  },
  {
    id: 'cf88_generica',
    label: 'Constituição Federal sem artigo ou recorte',
    regex: /constitui[çc][aã]o\s+(?:federal(?:\s+de\s+1988)?|cidad[aã])(?!.{0,55}(?:art\.?|artigo\s+\d|inciso))/i,
    severity: 'atencao',
    tip: 'Citar a Constituição de forma vaga virou clichê. Especifique o artigo (ex.: Art. 6º, Art. 205, Art. 215) e prove por que ele é descumprido no tema.',
  },
  {
    id: 'filosofo_generico',
    label: 'Fórmula filosófica coringa',
    regex: /(?:segundo\s+(?:arist[oó]teles|plat[aã]o|kant|foucault|sartre|habermas|durkheim)\b[^.]{0,40}(?:homem|sociedade|mundo|estado))/i,
    severity: 'atencao',
    tip: 'Atenção: citar pensadores clássicos exige demonstrar o conceito exato aplicado ao problema atual — evite frases soltas de efeito.',
  },
  {
    id: 'na_contemporaneidade',
    label: 'Expressão pronta ("na contemporaneidade / hodierno")',
    regex: /(?:na\s+contemporaneidade|no\s+cen[aá]rio\s+hodierno|no\s+contexto\s+atual\s+em\s+que\s+vivemos|diante\s+desse\s+cen[aá]rio\s+ca[oó]tico)/i,
    severity: 'atencao',
    tip: 'Evite aberturas "esqueleto pronto". Comece direto pelo dado, conceito ou recorte concreto do tema.',
  },
  {
    id: 'fecho_generico',
    label: 'Fecho genérico sem diagnóstico',
    regex: /(?:medidas\s+s[aã]o\s+necess[aá]rias\s+para\s+resolver\s+o\s+impasse|urge\s+que\s+medidas\s+sejam\s+tomadas|é\s+preciso\s+mudar\s+essa\s+realidade)/i,
    severity: 'atencao',
    tip: 'Troque frases genéricas por uma tese clara anunciando os dois problemas que você vai desenvolver em D1 e D2.',
  },
  {
    id: 'nesse_vies_pronto',
    label: 'Conectivo engessado ("nesse viés, cabe pontuar")',
    regex: /(?:nesse\s+vi[eé]s,\s*cabe\s+pontuar|sob\s+esse\s+vi[eé]s,\s*em\s+primeira\s+an[aá]lise\s+impende)/i,
    severity: 'atencao',
    tip: 'Conectivos naturais e precisos soam mais autorais do que fórmulas repetidas de modelo pronto.',
  },
];

const CONNECTIVE_PATTERNS = [
  'em primeira análise',
  'primeiramente',
  'de início',
  'sob essa ótica',
  'sob esse prisma',
  'ademais',
  'outrossim',
  'além disso',
  'por outro lado',
  'em contrapartida',
  'no entanto',
  'entretanto',
  'contudo',
  'portanto',
  'dessa forma',
  'em síntese',
  'logo',
];

const NULL_AGENT_REGEX =
  /\b(todos\s+n[oó]s|a\s+gente|devemos|precisamos|temos\s+que|cada\s+um\s+de\s+n[oó]s|a\s+sociedade\s+como\s+um\s+todo)\b/gi;

const VALID_AGENT_REGEX =
  /\b(minist[eé]rio\s+d[aeo]|governo\s+federal|estado|prefeituras?|secretarias?\s+estaduais?|escolas?|universidades?|congresso\s+nacional|poder\s+(?:p[uú]blico|legislativo|executivo)|m[ií]dia|ong|conselho\s+nacional|ibge|mec|sus)\b/i;

const MEANS_REGEX =
  /\b(por\s+meio\s+d[aeo]|mediante|atrav[eé]s\s+d[aeo]|com\s+o\s+uso\s+d[aeo]|a\s+partir\s+d[aeo])\b/i;

const EFFECT_REGEX =
  /\b(a\s+fim\s+de|para\s+que|com\s+o\s+objetivo\s+de|com\s+a\s+finalidade\s+de|de\s+modo\s+a|para\s+reduzir|para\s+garantir|para\s+assegurar|para\s+promover)\b/i;

export function scanEssayQuickDiagnostics(rawText: string): QuickDiagnosticResult {
  const cleanText = (rawText || '').replace(/\r\n/g, '\n').trim();
  const words = cleanText ? cleanText.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const estimatedLines = wordCount === 0 ? 0 : Math.ceil(wordCount / 11);
  const paragraphCount = cleanText
    ? cleanText
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean).length
    : 0;

  const pocketAlerts: PocketAlert[] = [];
  for (const rule of POCKET_RULES) {
    const match = cleanText.match(rule.regex);
    if (match?.[0]) {
      pocketAlerts.push({
        id: rule.id,
        label: rule.label,
        matchedText: match[0].trim(),
        severity: rule.severity,
        tip: rule.tip,
      });
    }
  }

  const lower = cleanText.toLowerCase();
  const connectivesFound = CONNECTIVE_PATTERNS.filter((conn) => {
    const escaped = conn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[\\s.,;:"“(])${escaped}(?:[\\s.,;:!?"”)]|$)`, 'i').test(lower);
  });

  const nullMatchesRaw = cleanText.match(NULL_AGENT_REGEX) || [];
  const nullAgentMatches = Array.from(new Set(nullMatchesRaw.map((m) => m.trim().toLowerCase())));
  const hasAgentSignal = VALID_AGENT_REGEX.test(cleanText);
  const hasMeansSignal = MEANS_REGEX.test(cleanText);
  const hasEffectSignal = EFFECT_REGEX.test(cleanText);

  const highAlerts = pocketAlerts.filter((a) => a.severity === 'alto').length;

  let verdict: QuickDiagnosticResult['verdict'];
  if (highAlerts > 0) {
    verdict = {
      tone: 'rose',
      headline: `Atenção: ${highAlerts} sinal(is) forte(s) de repertório de bolso`,
      summary:
        'Encontramos expressões ou referências coringa muito visadas pela Cartilha INEP 2025/2026. Conecte a citação à causa real do tema ou troque por repertório específico.',
    };
  } else if (pocketAlerts.length > 0 || nullAgentMatches.length > 0) {
    verdict = {
      tone: 'amber',
      headline: 'Bom começo, mas há pontos genéricos para lapidar',
      summary:
        'Algumas fórmulas prontas ou agentes indeterminados podem custar pontos na C2 ou na C5. Revise os destaques abaixo antes de enviar para correção completa.',
    };
  } else {
    verdict = {
      tone: 'emerald',
      headline: 'Nenhum sinal óbvio de repertório de bolso detectado',
      summary:
        'O trecho evitou clichês prontos clássicos. Para validar argumentação profunda (C3), gramática (C1) e nota 0–1000, faça a auditoria completa grátis na plataforma.',
    };
  }

  return {
    wordCount,
    estimatedLines,
    paragraphCount,
    pocketAlerts,
    connectivesFound,
    c5Signals: {
      hasAgentSignal,
      nullAgentMatches,
      hasMeansSignal,
      hasEffectSignal,
    },
    verdict,
  };
}

export const PUBLIC_SCANNER_SAMPLES = {
  cliche: `Desde a antiguidade, a obra Utopia de Thomas More idealiza uma sociedade perfeita. Porém, na contemporaneidade, conforme Zygmunt Bauman na modernidade líquida, a Constituição Federal não é cumprida e medidas são necessárias para resolver o impasse. Nesse sentido, todos nós devemos refletir e mudar essa realidade.`,
  authorial: `A Constituição Federal de 1988, em seu artigo 215, assegura a proteção às manifestações culturais afro-brasileiras, mas a baixa execução da Lei nº 10.639/2003 mantém esse patrimônio invisibilizado nas escolas. Sob essa ótica, cabe ao Ministério da Educação ampliar o financiamento de acervos didáticos regionais, por meio de editais anuais e formação docente obrigatória, a fim de garantir representatividade curricular qualificada.`,
} as const;
