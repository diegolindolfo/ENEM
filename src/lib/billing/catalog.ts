export const FREE_INITIAL_AI_CREDITS = 2;
export const PASS_MONTHLY_AI_CREDITS = 30;
export const FREE_DAILY_ANALYZE_LIMIT = 5;
export const FREE_DAILY_DECISION_LIMIT = 25;
export const FREE_DAILY_TRANSCRIBE_LIMIT = 4;
export const FREE_DAILY_TUTOR_LIMIT = 15;
export const PASS_DAILY_ANALYZE_LIMIT = 40;
export const PASS_DAILY_DECISION_LIMIT = 150;
export const PASS_DAILY_TRANSCRIBE_LIMIT = 20;
export const PASS_DAILY_TUTOR_LIMIT = 60;
export const MAX_TUTOR_HISTORY_TURNS = 12;

export type PlanTier = 'free' | 'ai_30d' | 'ai_annual';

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
    name: 'Combo Híbrido ENEM · 30 dias',
    shortDescription:
      'Treine seus rascunhos com correção rápida na hora e mande 3 versões finais para o Prof. Diego corrigir com áudio.',
    priceCents: 5490,
    priceFormatted: 'R$ 54,90',
    installmentsNote: 'à vista no Pix ou parcelado no cartão · sem renovação automática',
    badge: 'Mais recomendado · Método Híbrido',
    highlighted: true,
    aiCreditsGrant: PASS_MONTHLY_AI_CREDITS,
    humanCreditsGrant: 3,
    durationDays: 30,
    features: [
      '30 correções rápidas com IA por 30 dias para treinar',
      '3 correções humanas com o Prof. Diego + áudio de até 90s',
      'Corretor de português em 1 clique + checklist ENEM enquanto escreve',
      'Alerta contra citações clichê (repertório de bolso)',
      'Créditos humanos válidos por 12 meses para usar no seu ritmo',
    ],
  },
  pass_ai_30d: {
    sku: 'pass_ai_30d',
    category: 'ai_pass',
    name: 'Passe ENEM IA · 30 dias',
    shortDescription:
      'Para treinar no ritmo da prova sem assinatura automática nem fidelidade.',
    priceCents: 2490,
    priceFormatted: 'R$ 24,90',
    installmentsNote: 'à vista no Pix ou cartão',
    aiCreditsGrant: PASS_MONTHLY_AI_CREDITS,
    humanCreditsGrant: 0,
    durationDays: 30,
    features: [
      '30 correções completas com nota fiel às 5 competências do ENEM',
      'Corretor de português em 1 clique + checklist ENEM enquanto escreve',
      'Alerta contra citações clichê (repertório de bolso)',
      'Plano passo a passo de reescrita para subir sua nota',
      'Tutor IA 24h (até 60 msgs/dia) + envio por foto da folha escrita à mão',
    ],
  },
  pass_ai_annual: {
    sku: 'pass_ai_annual',
    category: 'ai_pass',
    name: 'Passe ENEM 2027 · 12 meses',
    shortDescription:
      'Preparação completa até o ENEM com renovação mensal de 30 créditos IA.',
    priceCents: 14990,
    priceFormatted: 'R$ 149,90',
    installmentsNote: 'ou até 12x no cartão · Pix na hora',
    badge: '50% OFF no IA',
    highlighted: false,
    aiCreditsGrant: PASS_MONTHLY_AI_CREDITS,
    humanCreditsGrant: 0,
    durationDays: 365,
    features: [
      '30 correções IA/mês durante 12 meses (360/ano)',
      'Corretor de português em 1 clique + checklist ENEM enquanto escreve',
      'Alerta contra citações clichê (repertório de bolso)',
      'Economia de 50% comparado ao passe de 30 dias',
      'Garantia incondicional de 7 dias (Art. 49 CDC)',
    ],
  },
  human_1: {
    sku: 'human_1',
    category: 'human_pack',
    name: '1 Correção com Professor',
    shortDescription:
      'Avaliação humana avulsa por professor de Língua Portuguesa.',
    priceCents: 1990,
    priceFormatted: 'R$ 19,90',
    installmentsNote: 'crédito válido por 12 meses',
    aiCreditsGrant: 0,
    humanCreditsGrant: 1,
    durationDays: 365,
    features: [
      '1 correção detalhada com o Prof. Diego Lindolfo',
      'Áudio explicativo do professor (até 90s)',
      'Anotações direto no texto e notas oficiais C1–C5',
      'Retorno em até 48 horas úteis',
    ],
  },
  human_5: {
    sku: 'human_5',
    category: 'human_pack',
    name: 'Pacote 5 Correções Humanas',
    shortDescription:
      'Ideal para manter ritmo semanal com revisão de professor.',
    priceCents: 7990,
    priceFormatted: 'R$ 79,90',
    installmentsNote: 'Pix ou parcelado no cartão',
    badge: 'R$ 15,98 / redação',
    highlighted: true,
    aiCreditsGrant: 0,
    humanCreditsGrant: 5,
    durationDays: 365,
    features: [
      '5 créditos de correção com o Prof. Diego Lindolfo',
      'Áudio explicativo do professor (até 90s) em cada redação',
      'Validade ampla de 12 meses para enviar no seu ritmo',
      'Marcações linha a linha + notificação por e-mail',
    ],
  },
  human_12: {
    sku: 'human_12',
    category: 'human_pack',
    name: 'Pacote 12 Correções Humanas',
    shortDescription:
      'Melhor valor por correção humana para quem busca 900+ consistente.',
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
      'Validade de 12 meses para usar quando quiser',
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
      return 'Passe ENEM 2027 (Anual)';
    case 'ai_30d':
      return 'Passe ENEM IA (30 dias)';
    case 'free':
    default:
      return 'Plano Gratuito';
  }
}
