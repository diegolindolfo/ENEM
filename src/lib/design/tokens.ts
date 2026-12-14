import type { EssayStatus, UserRole } from '../../types';

export type CompetencyId = 'c1' | 'c2' | 'c3' | 'c4' | 'c5';
export type BadgeTone = 'slate' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky';

export interface CompetencyToken {
  id: CompetencyId;
  code: 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
  name: string;
  shortName: string;
  description: string;
  hex: string;
  barClass: string;
  bgSoftClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
  highlightClass: string;
}

export const COMPETENCIES: readonly CompetencyToken[] = [
  {
    id: 'c1',
    code: 'C1',
    name: 'Norma Culta',
    shortName: 'Norma Culta',
    description: 'Domínio da modalidade escrita formal da língua portuguesa',
    hex: '#e11d48',
    barClass: 'bg-rose-500',
    bgSoftClass: 'bg-rose-50',
    textClass: 'text-rose-700',
    borderClass: 'border-rose-200',
    dotClass: 'bg-rose-500',
    highlightClass: 'bg-rose-100/90 text-rose-950 border-b-2 border-rose-500',
  },
  {
    id: 'c2',
    code: 'C2',
    name: 'Tema & Repertório',
    shortName: 'Compreensão',
    description: 'Compreensão da proposta e aplicação de repertório sociocultural',
    hex: '#0284c7',
    barClass: 'bg-sky-500',
    bgSoftClass: 'bg-sky-50',
    textClass: 'text-sky-700',
    borderClass: 'border-sky-200',
    dotClass: 'bg-sky-500',
    highlightClass: 'bg-sky-100/90 text-sky-950 border-b-2 border-sky-500',
  },
  {
    id: 'c3',
    code: 'C3',
    name: 'Argumentação',
    shortName: 'Projeto de Texto',
    description: 'Seleção, organização e defesa de argumentos em projeto de texto',
    hex: '#4f46e5',
    barClass: 'bg-indigo-600',
    bgSoftClass: 'bg-indigo-50',
    textClass: 'text-indigo-700',
    borderClass: 'border-indigo-200',
    dotClass: 'bg-indigo-600',
    highlightClass: 'bg-indigo-100/90 text-indigo-950 border-b-2 border-indigo-500',
  },
  {
    id: 'c4',
    code: 'C4',
    name: 'Coesão',
    shortName: 'Conectivos',
    description: 'Conhecimento dos mecanismos linguísticos de articulação textual',
    hex: '#d97706',
    barClass: 'bg-amber-500',
    bgSoftClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    dotClass: 'bg-amber-500',
    highlightClass: 'bg-amber-100/90 text-amber-950 border-b-2 border-amber-500',
  },
  {
    id: 'c5',
    code: 'C5',
    name: 'Intervenção',
    shortName: 'Intervenção',
    description: 'Proposta de intervenção com os 5 elementos e respeito aos DH',
    hex: '#059669',
    barClass: 'bg-emerald-600',
    bgSoftClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    dotClass: 'bg-emerald-600',
    highlightClass: 'bg-emerald-100/90 text-emerald-950 border-b-2 border-emerald-500',
  },
] as const;

export const COMPETENCY_BY_ID: Record<CompetencyId, CompetencyToken> = {
  c1: COMPETENCIES[0],
  c2: COMPETENCIES[1],
  c3: COMPETENCIES[2],
  c4: COMPETENCIES[3],
  c5: COMPETENCIES[4],
};

export const SYNTAX_FAULT_HIGHLIGHT = {
  highlightClass: 'bg-rose-50 text-rose-950 border-b-2 border-dashed border-rose-500',
  dotClass: 'bg-rose-300 border border-dashed border-rose-600',
  badgeClass: 'bg-rose-50 text-rose-800 border border-dashed border-rose-300',
} as const;

export const ESSAY_STATUS_META: Record<
  EssayStatus,
  { label: string; badgeTone: BadgeTone; description: string }
> = {
  pending: {
    label: 'Aguardando',
    badgeTone: 'amber',
    description: 'Sua redação está na fila aguardando atribuição a um corretor.',
  },
  grading: {
    label: 'Em correção',
    badgeTone: 'sky',
    description: 'Um corretor já iniciou a análise do seu texto.',
  },
  review_requested: {
    label: 'Em revisão',
    badgeTone: 'rose',
    description: 'Encaminhada para verificação pedagógica da coordenação.',
  },
  graded: {
    label: 'Corrigida',
    badgeTone: 'emerald',
    description: 'Correção finalizada e disponível para leitura.',
  },
};

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    pluralLabel: string;
    badgeTone: BadgeTone;
    iconBgClass: string;
    iconTextClass: string;
  }
> = {
  student: {
    label: 'Aluno',
    pluralLabel: 'Alunos',
    badgeTone: 'emerald',
    iconBgClass: 'bg-emerald-50',
    iconTextClass: 'text-emerald-600',
  },
  corrector: {
    label: 'Corretor',
    pluralLabel: 'Corretores',
    badgeTone: 'sky',
    iconBgClass: 'bg-sky-50',
    iconTextClass: 'text-sky-600',
  },
  admin: {
    label: 'Coordenação',
    pluralLabel: 'Administradores',
    badgeTone: 'rose',
    iconBgClass: 'bg-rose-50',
    iconTextClass: 'text-rose-600',
  },
};

export const DIFFICULTY_META: Record<string, { label: string; tone: BadgeTone }> = {
  Fácil: { label: 'Fácil', tone: 'emerald' },
  Média: { label: 'Média', tone: 'amber' },
  Difícil: { label: 'Difícil', tone: 'rose' },
};

export const THEME_AXES = [
  'Educação',
  'Saúde',
  'Tecnologia',
  'Meio Ambiente',
  'Cultura',
  'Sociedade e Cidadania',
  'Trabalho e Economia',
  'Direitos Humanos',
  'Segurança',
] as const;

export function formatDatePtBr(
  value: unknown,
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }
): string {
  if (!value) return '—';
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('pt-BR', options);
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '—' : value.toLocaleDateString('pt-BR', options);
  }
  const maybeTimestamp = value as { toDate?: () => Date };
  if (typeof maybeTimestamp.toDate === 'function') {
    const date = maybeTimestamp.toDate();
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR', options);
  }
  return '—';
}
