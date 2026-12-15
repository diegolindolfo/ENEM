import type { GradingResult } from './lib/enem/rubricTypes.js';
import type { BillingSku, PlanTier } from './lib/billing/catalog.js';

export type UserRole = 'student' | 'corrector' | 'admin';

export interface UserBilling {
  plan: PlanTier;
  status: 'active' | 'expired';
  aiCreditsRemaining: number;
  aiCreditsMonthlyLimit: number;
  humanCreditsRemaining: number;
  passExpiresAt?: string | null;
  nextMonthlyResetAt?: string | null;
  updatedAt?: string;
}

export interface BillingOrderSummary {
  id: string;
  uid: string;
  sku: BillingSku;
  amountCents: number;
  status: 'pending' | 'approved' | 'refunded' | 'canceled';
  provider: 'mercadopago';
  paymentId?: string | null;
  createdAt: string;
  paidAt?: string | null;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  photoURL?: string | null;
  dreamCourse?: string;
  goalScore?: string;
  billing?: UserBilling;
  createdAt: string;
  updatedAt?: string;
}

export interface Theme {
  id: string;
  title: string;
  prompt: string;
  motivatingTexts?: string;
  axis?: string;
  year?: number;
  source?: 'oficial' | 'inedito';
  active: boolean;
  difficulty?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Scores {
  c1: number;
  c2: number;
  c3: number;
  c4: number;
  c5: number;
}

export interface AIIntervention {
  acao: string;
  agente: string;
  modoMeio: string;
  efeito: string;
  detalhamento: string;
}

export interface AIAnalysis {
  thesis: string;
  competencies: Scores;
  intervention: AIIntervention;
  feedback: string;
  gradingResult?: GradingResult;
}

export type GradingMode = 'human' | 'ai_instant';
export type EssayStatus = 'pending' | 'grading' | 'graded' | 'review_requested';

export interface Annotation {
  id: string;
  start: number;
  end: number;
  text: string;
  comment: string;
}

export interface Essay {
  id: string;
  studentId: string;
  studentName: string;
  themeId: string;
  themeTitle: string;
  text: string;
  status: EssayStatus;
  gradingMode?: GradingMode;
  gradedBy?: 'human' | 'ai';
  submittedAt: string;
  rewriteOf?: string | null;
  timeSpent?: number;
  aiAnalysis?: AIAnalysis;
  gradingResult?: GradingResult;
  draftScores?: Scores;
  draftFeedback?: string;
  draftAnnotations?: Annotation[];
  totalScore?: number;
  scores?: Scores;
  feedback?: string;
  annotations?: Annotation[];
  rewritePlan?: string;
  correctorId?: string;
  correctorName?: string;
  gradedAt?: string;
}

export interface Correction {
  id: string;
  essayId: string;
  studentId?: string;
  correctorId: string;
  correctorName: string;
  gradedBy?: 'human' | 'ai';
  scores: Scores;
  totalScore: number;
  feedback: string;
  annotations?: Annotation[];
  gradingResult?: GradingResult;
  createdAt: string;
  updatedAt?: string;
}

export interface GrammarMatch {
  message: string;
  shortMessage?: string;
  offset: number;
  length: number;
  replacements: Array<{ value: string }>;
  context?: {
    text: string;
    offset: number;
    length: number;
  };
  rule?: {
    id: string;
    description: string;
    category: {
      id: string;
      name: string;
    };
  };
}

export interface RepertoireSource {
  title: string;
  uri: string;
}
