export type UserRole = 'student' | 'corrector' | 'admin';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  createdAt: string;
}

export interface Theme {
  id: string;
  title: string;
  prompt: string;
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
}

export interface Essay {
  id: string;
  studentId: string;
  studentName: string;
  themeId: string;
  themeTitle: string;
  text: string;
  status: 'pending' | 'grading' | 'graded' | 'review_requested';
  submittedAt: string;
  rewriteOf?: string | null;
  timeSpent?: number;
  aiAnalysis?: AIAnalysis;
  draftScores?: Scores;
  draftFeedback?: string;
  draftAnnotations?: Annotation[];
  totalScore?: number;
  scores?: Scores;
}

export interface Annotation {
  id: string;
  start: number;
  end: number;
  text: string;
  comment: string;
}

export interface Correction {
  id: string;
  essayId: string;
  correctorId: string;
  correctorName: string;
  scores: Scores;
  totalScore: number;
  feedback: string;
  annotations?: Annotation[];
  createdAt: string;
}
