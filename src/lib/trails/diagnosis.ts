export type CompetencyKey = 'c1' | 'c2' | 'c3' | 'c4' | 'c5';
export type TrailId =
  | 'c1-norma'
  | 'c2-repertorio'
  | 'c3-argumentacao'
  | 'c4-coesao'
  | 'c5-intervencao';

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

export const PRIORITY_ORDER: readonly CompetencyKey[] = ['c5', 'c2', 'c3', 'c4', 'c1'];

const COMPETENCY_TO_TRAIL: Record<CompetencyKey, TrailId> = {
  c1: 'c1-norma',
  c2: 'c2-repertorio',
  c3: 'c3-argumentacao',
  c4: 'c4-coesao',
  c5: 'c5-intervencao',
};

const COMPETENCY_REASONS: Record<CompetencyKey, string> = {
  c1: 'Elimine erros de crase, regência, concordância e vírgula entre sujeito e verbo para proteger seus pontos na norma culta.',
  c2: 'Trocar citações genéricas por repertório específico, pertinente e produtivo eleva a C2 e fortalece toda a sua argumentação.',
  c3: 'Estruture uma tese com dois recortes claros, aprofunde causas e consequências e feche cada parágrafo sem cair no senso comum.',
  c4: 'Domine operadores interparágrafos, conectivos intraparágrafo e referenciação para garantir fluidez sem repetições.',
  c5: 'Cada elemento completo na proposta de intervenção vale 40 pontos na matriz do INEP. Pratique os 5 elementos e o detalhamento nesta trilha guiada.',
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
        'Excelente constância. Use as trilhas de C1 a C5 como revisão rápida para manter esse padrão em temas mais difíceis.',
    };
  }

  const code = weakestKey.toUpperCase();
  return {
    weakestKey,
    weakestScore,
    recommendedTrailId: COMPETENCY_TO_TRAIL[weakestKey],
    exactMatch: true,
    headline: `Seu maior potencial de ganho está na ${code} (${weakestScore}/200)`,
    reason: COMPETENCY_REASONS[weakestKey],
  };
}
