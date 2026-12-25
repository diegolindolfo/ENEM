export type DecisionCheckStatus = 'ok' | 'partial' | 'missing';

export type DecisionCheckGroup = 'estrutura' | 'c5';

export interface DecisionCheckItem {
  id: string;
  group: DecisionCheckGroup;
  competency: 'C2' | 'C3' | 'C4' | 'C5';
  label: string;
  hint: string;
  status: DecisionCheckStatus;
  probability: number;
  confidence: number;
}

export interface DraftReadiness {
  level: 0 | 1 | 2 | 3;
  label: string;
  score: number;
  confidence: number;
}

export interface DecisionChecklistResponse {
  engine: 'gemini-decision-2' | 'gemini-flash-fallback';
  modelUsed: string;
  latencyMs: number;
  isAppropriate: boolean;
  readiness: DraftReadiness;
  items: DecisionCheckItem[];
  c5Count: number;
  summary: {
    hasTheme: boolean;
    hasThesis: boolean;
    hasArguments: boolean;
    hasProposal: boolean;
  };
}
