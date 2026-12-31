import type { CompetencyId } from '../../design/tokens';

export interface InepRubricLevel {
  score: 120 | 160 | 200;
  label: string;
  criteria: string;
}

export interface StepVisualMeta {
  visualId: string;
  title: string;
  caption: string;
  sourceNote: string;
  inepTip?: string;
}

export interface TrailEnrichment {
  competency: CompetencyId;
  sourceLabel: string;
  rubricLadder: readonly [InepRubricLevel, InepRubricLevel, InepRubricLevel];
  stepVisuals: Record<string, StepVisualMeta>;
}
