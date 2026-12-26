export const FREE_INITIAL_AI_CREDITS = 2;
export const PASS_MONTHLY_AI_CREDITS = 30;
export const FREE_DAILY_ANALYZE_LIMIT = 5;
export const FREE_DAILY_DECISION_LIMIT = 25;
export const FREE_DAILY_TRANSCRIBE_LIMIT = 4;
export const FREE_DAILY_TUTOR_LIMIT = 15;
export const FREE_DAILY_REWRITE_PLAN_LIMIT = 3;
export const PASS_DAILY_ANALYZE_LIMIT = 40;
export const PASS_DAILY_DECISION_LIMIT = 150;
export const PASS_DAILY_TRANSCRIBE_LIMIT = 20;
export const PASS_DAILY_TUTOR_LIMIT = 60;
export const PASS_DAILY_REWRITE_PLAN_LIMIT = 25;
export const MAX_TUTOR_HISTORY_TURNS = 12;

export type PlanTier = 'free' | 'ai_30d' | 'combo_30d' | 'ai_annual';

export type BillingSku =
  | 'combo_hybrid_30d'
  | 'pass_ai_30d'
  | 'pass_ai_annual'
  | 'human_1'
  | 'human_5'
  | 'human_12';

export type BillingCategory = 'hybrid_combo' | 'ai_pass' | 'human_pack';

export interface CatalogItem {
  sku: BillingSku;
  category: BillingCategory;
  name: string;
  shortDescription: string;
  priceCents: number;
  priceFormatted: string;
  installmentsNote?: string;
  badge?: string;
  highlighted?: boolean;
  hiddenFromStorefront?: boolean;
  aiCreditsGrant: number;
  humanCreditsGrant: number;
  durationDays?: number;
  features: string[];
}

export function formatBrl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export const BILLING_CATALOG: Record<BillingSku, CatalogItem> = {
  combo_hybrid_30d: {
    sku: 'combo_hybrid_30d',
    category: 'hybrid_combo',
    name: 'Com Professor',
    shortDescription:
      'Passe único de 30 dias com trilhas de prática, 30 correções com IA e 3 correções do Prof. Diego com áudio de até 90s.',
    priceCents: 5490,
    priceFormatted: 'R$ 54,90',
    installmentsNote: 'passe único de 30 dias · sem renovação automática',
    badge: 'Recomendado',
    highlighted: true,
    aiCreditsGrant: PASS_MONTHLY_AI_CREDITS,
    humanCreditsGrant: 3,
    durationDays: 30,
    features: [
      'Trilhas de prática + 30 correções com IA por 30 dias',
      '3 correções com o Prof. Diego + áudio de até 90s (retorno em até 48h úteis)',
      'Nota nas 5 competências, como no ENEM, e plano de estudo',
      'Alerta de citação decorada (repertório de bolso) + corretor em 1 clique',
      'Créditos com o professor válidos por 12 meses',
    ],
  },
  pass_ai_30d: {
    sku: 'pass_ai_30d',
    category: 'ai_pass',
    name: 'Prática',
    shortDescription:
      'Passe único de 30 dias com trilhas de prática e 30 correções com IA — sem renovação automática.',
    priceCents: 2490,
    priceFormatted: 'R$ 24,90',
    installmentsNote: 'passe único de 30 dias · sem renovação automática',
    badge: '30 dias',
    aiCreditsGrant: PASS_MONTHLY_AI_CREDITS,
    humanCreditsGrant: 0,
    durationDays: 30,
    features: [
      'Trilhas de prática + 30 correções com IA por 30 dias',
      'Nota nas 5 competências, como no ENEM',
      'Corretor de português em 1 clique + checklist enquanto escreve',
      'Alerta de citação decorada (repertório de bolso)',
      'Plano de estudo e envio por foto da folha escrita à mão',
    ],
  },
  pass_ai_annual: {
    sku: 'pass_ai_annual',
    category: 'ai_pass',
    name: 'Prática Anual · 12 meses',
    shortDescription:
      'Preparação de 12 meses com trilhas de prática e renovação mensal de 30 correções com IA.',
    priceCents: 14990,
    priceFormatted: 'R$ 149,90',
    installmentsNote: 'ou até 12x no cartão · Pix na hora',
    badge: '50% OFF',
    highlighted: false,
    hiddenFromStorefront: true,
    aiCreditsGrant: PASS_MONTHLY_AI_CREDITS,
    humanCreditsGrant: 0,
    durationDays: 365,
    features: [
      '30 correções com IA por mês durante 12 meses (360/ano)',
      'Trilhas de prática + corretor de português em 1 clique',
      'Nota nas 5 competências, como no ENEM',
      'Alerta de citação decorada (repertório de bolso)',
      'Garantia de 7 dias se os créditos não forem usados',
    ],
  },
  human_1: {
    sku: 'human_1',
    category: 'human_pack',
    name: '1 Correção com o Professor',
    shortDescription:
      'Ideal para testar o olhar detalhado do Prof. Diego em uma redação avulsa, sem compromisso.',
    priceCents: 1990,
    priceFormatted: 'R$ 19,90',
    installmentsNote: 'crédito válido por 12 meses',
    badge: '1ª correção · R$ 19,90',
    aiCreditsGrant: 0,
    humanCreditsGrant: 1,
    durationDays: 365,
    features: [
      '1 correção detalhada com o Prof. Diego Lindolfo',
      'Áudio explicativo do professor (até 90s)',
      'Anotações direto no texto e nota nas 5 competências, como no ENEM',
      'Retorno em até 48 horas úteis',
    ],
  },
  human_5: {
    sku: 'human_5',
    category: 'human_pack',
    name: '5 Correções com o Professor',
    shortDescription:
      'Ideal para manter ritmo semanal com acompanhamento do mesmo professor.',
    priceCents: 7990,
    priceFormatted: 'R$ 79,90',
    installmentsNote: 'Pix ou parcelado no cartão',
    badge: 'R$ 15,98 / redação',
    highlighted: false,
    aiCreditsGrant: 0,
    humanCreditsGrant: 5,
    durationDays: 365,
    features: [
      '5 créditos de correção com o Prof. Diego Lindolfo',
      'Áudio explicativo do professor (até 90s) em cada redação',
      'Retorno em até 48 horas úteis por redação',
      'Validade de 12 meses para enviar no seu ritmo',
    ],
  },
  human_12: {
    sku: 'human_12',
    category: 'human_pack',
    name: '12 Correções com o Professor',
    shortDescription:
      'Melhor custo por correção para acompanhamento contínuo com o professor.',
    priceCents: 15990,
    priceFormatted: 'R$ 159,90',
    installmentsNote: 'ou até 12x no cartão · Pix na hora',
    badge: 'R$ 13,32 / redação',
    aiCreditsGrant: 0,
    humanCreditsGrant: 12,
    durationDays: 365,
    features: [
      '12 créditos de correção com o Prof. Diego Lindolfo',
      'Áudio explicativo do professor (até 90s) em cada redação',
      'Economia de 33% em relação à unidade avulsa',
      'Retorno em até 48 horas úteis · validade de 12 meses',
    ],
  },
};

export const BILLING_SKUS = Object.keys(BILLING_CATALOG) as BillingSku[];

export function isBillingSku(value: string): value is BillingSku {
  return Object.prototype.hasOwnProperty.call(BILLING_CATALOG, value);
}

export function getCatalogItem(sku: string): CatalogItem | null {
  return isBillingSku(sku) ? BILLING_CATALOG[sku] : null;
}

export function getPlanLabel(plan: PlanTier): string {
  switch (plan) {
    case 'ai_annual':
      return 'Prática Anual (12 meses)';
    case 'combo_30d':
      return 'Com Professor (30 dias)';
    case 'ai_30d':
      return 'Prática (30 dias)';
    case 'free':
    default:
      return 'Grátis';
  }
}
