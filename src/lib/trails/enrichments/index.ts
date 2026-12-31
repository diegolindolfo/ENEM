import type { CompetencyId } from '../../design/tokens';
import type { TrailEnrichment } from './types';
import { C1_ENRICHMENT } from './c1';
import { C2_ENRICHMENT } from './c2';
import { C3_ENRICHMENT } from './c3';
import { C4_ENRICHMENT } from './c4';
import { C5_ENRICHMENT } from './c5';

export const TRAIL_ENRICHMENTS: Record<CompetencyId, TrailEnrichment> = {
  c1: C1_ENRICHMENT,
  c2: C2_ENRICHMENT,
  c3: C3_ENRICHMENT,
  c4: C4_ENRICHMENT,
  c5: C5_ENRICHMENT,
};

export type { InepRubricLevel, StepVisualMeta, TrailEnrichment } from './types';
