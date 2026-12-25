export type CompetencyKey = 'c1' | 'c2' | 'c3' | 'c4' | 'c5';
export type TrailId = 'c5-intervencao' | 'c2-repertorio';

export interface CompetencyScoresInput {
  c1?: number;
  c2?: number;
  c3?: number;
  c4?: number;
  c5?: number;
}

export interface CompetencyDiagnosis {
  weakestKey: CompetencyKey;
  weakestScore: number;
  recommendedTrailId: TrailId;
  exactMatch: boolean;
  headline: string;
  reason: string;
}

const PRIORITY_ORDER: readonly CompetencyKey[] = ['c5', 'c2', 'c3', 'c4', 'c1'];

const COMPETENCY_LABELS: Record<CompetencyKey, { code: string; name: string }> = {
  c1: { code: 'C1', name: 'Norma Culta' },
  c2: { code: 'C2', name: 'Tema e Repertório' },
  c3: { code: 'C3', name: 'Argumentação' },
  c4: { code: 'C4', name: 'Coesão' },
  c5: { code: 'C5', name: 'Proposta de intervenção' },
};

function normalizeScore(value: number | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(200, Math.round(value)));
}

/**
 * Analisa as notas nas competências C1-C5 e recomenda a trilha prioritária.
 * Em caso de empate na menor nota, prioriza: c5 > c2 > c3 > c4 > c1.
 */
export function diagnoseCompetencies(scores: CompetencyScoresInput): CompetencyDiagnosis {
  let weakestKey: CompetencyKey = 'c5';
  let weakestScore = Number.POSITIVE_INFINITY;
  let validCount = 0;

  for (const key of PRIORITY_ORDER) {
    const val = normalizeScore(scores[key]);
    if (val === null) continue;
    validCount += 1;
    if (val < weakestScore) {
      weakestScore = val;
      weakestKey = key;
    }
  }

  if (validCount === 0) {
    return {
      weakestKey: 'c5',
      weakestScore: 0,
      recommendedTrailId: 'c5-intervencao',
      exactMatch: true,
      headline: 'Comece pela trilha de C5: Proposta de intervenção',
      reason:
        'A Competência 5 segue critérios objetivos com 5 elementos obrigatórios e costuma ser o caminho mais direto para ganhar pontos consistentes.',
    };
  }

  const allMaxed = validCount === 5 && weakestScore >= 200;
  if (allMaxed) {
    return {
      weakestKey: 'c5',
      weakestScore: 200,
      recommendedTrailId: 'c5-intervencao',
      exactMatch: true,
      headline: 'Você atingiu 200/200 em todas as competências',
      reason:
        'Excelente constância. Use as trilhas de C5 e C2 como revisão rápida para manter esse padrão em temas mais difíceis.',
    };
  }

  const label = COMPETENCY_LABELS[weakestKey];

  if (weakestKey === 'c5') {
    return {
      weakestKey: 'c5',
      weakestScore,
      recommendedTrailId: 'c5-intervencao',
      exactMatch: true,
      headline: `Seu maior potencial de ganho está na C5 (${weakestScore}/200)`,
      reason:
        'Cada elemento completo na proposta de intervenção vale 40 pontos na matriz do INEP. Pratique os 5 elementos e o detalhamento nesta trilha guiada.',
    };
  }

  if (weakestKey === 'c2') {
    return {
      weakestKey: 'c2',
      weakestScore,
      recommendedTrailId: 'c2-repertorio',
      exactMatch: true,
      headline: `Seu maior potencial de ganho está na C2 (${weakestScore}/200)`,
      reason:
        'Trocar citações genéricas por repertório específico, pertinente e produtivo eleva a C2 e fortalece toda a sua argumentação.',
    };
  }

  const c5Val = normalizeScore(scores.c5) ?? 200;
  const c2Val = normalizeScore(scores.c2) ?? 200;
  const recommendC5 = c5Val <= c2Val;
  const recommendedTrailId: TrailId = recommendC5 ? 'c5-intervencao' : 'c2-repertorio';

  if (recommendC5) {
    return {
      weakestKey,
      weakestScore,
      recommendedTrailId,
      exactMatch: false,
      headline: `Sua menor nota foi na ${label.code} (${weakestScore}/200)`,
      reason: `Enquanto preparamos a trilha específica de ${label.code} (${label.name}), comece pela trilha de C5: ajustar os 5 elementos da intervenção é o ganho mais rápido de pontos.`,
    };
  }

  return {
    weakestKey,
    weakestScore,
    recommendedTrailId,
    exactMatch: false,
    headline: `Sua menor nota foi na ${label.code} (${weakestScore}/200)`,
    reason: `Enquanto preparamos a trilha específica de ${label.code} (${label.name}), comece pela trilha de C2 (Repertório), que ajuda a sustentar melhor o seu projeto de texto.`,
  };
}
