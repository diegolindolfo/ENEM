import { auth } from '../firebase';
import {
  FREE_INITIAL_AI_CREDITS,
  type BillingSku,
  type CatalogItem,
} from '../lib/billing/catalog';
import type { EvaluateApiResponse } from '../lib/enem/rubricTypes';
import type {
  BillingOrderSummary,
  Coupon,
  SupportRequestTicket,
  UserBilling,
} from '../types';

export class ApiQuotaError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiQuotaError';
    this.status = status;
    this.code = code;
  }
}

export function resolveClientBilling(raw?: Partial<UserBilling> | null): UserBilling {
  if (!raw || typeof raw !== 'object' || Object.keys(raw).length === 0) {
    return {
      plan: 'free',
      status: 'active',
      aiCreditsRemaining: FREE_INITIAL_AI_CREDITS,
      aiCreditsMonthlyLimit: FREE_INITIAL_AI_CREDITS,
      humanCreditsRemaining: 0,
      passExpiresAt: null,
      nextMonthlyResetAt: null,
    };
  }
  const basePlan = raw.plan ?? 'free';
  const isExpiredPass =
    (basePlan === 'ai_30d' || (basePlan as string) === 'combo_30d' || basePlan === 'ai_annual') &&
    raw.passExpiresAt &&
    new Date(raw.passExpiresAt).getTime() <= Date.now();

  return {
    plan: isExpiredPass ? 'free' : basePlan,
    status: isExpiredPass ? 'expired' : raw.status === 'expired' ? 'expired' : 'active',
    aiCreditsRemaining: isExpiredPass
      ? 0
      : typeof raw.aiCreditsRemaining === 'number'
      ? Math.max(0, raw.aiCreditsRemaining)
      : FREE_INITIAL_AI_CREDITS,
    aiCreditsMonthlyLimit: isExpiredPass
      ? FREE_INITIAL_AI_CREDITS
      : typeof raw.aiCreditsMonthlyLimit === 'number'
      ? raw.aiCreditsMonthlyLimit
      : FREE_INITIAL_AI_CREDITS,
    humanCreditsRemaining:
      typeof raw.humanCreditsRemaining === 'number'
        ? Math.max(0, raw.humanCreditsRemaining)
        : 0,
    passExpiresAt: raw.passExpiresAt ?? null,
    nextMonthlyResetAt: raw.nextMonthlyResetAt ?? null,
    updatedAt: raw.updatedAt,
  };
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Faça login para continuar.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function parseApiError(response: Response, fallbackMessage: string): Promise<Error> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
    code?: string;
  } | null;
  const message = body?.error || fallbackMessage;
  if (response.status === 402 || response.status === 429 || response.status === 409) {
    return new ApiQuotaError(
      response.status,
      body?.code ||
        (response.status === 402
          ? 'INSUFFICIENT_CREDITS'
          : response.status === 409
          ? 'CONFLICT'
          : 'DAILY_LIMIT_REACHED'),
      message
    );
  }
  return new Error(message);
}

export interface ProfessorSlotsAvailability {
  limit: number;
  used: number;
  available: number;
  isFull: boolean;
}

export async function fetchBillingAvailability(): Promise<{
  professorSlots: ProfessorSlotsAvailability;
}> {
  const response = await fetch('/api/billing/availability', {
    method: 'GET',
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Falha ao consultar disponibilidade de vagas.');
  }
  return response.json();
}

export interface BillingMeResponse {
  billing: UserBilling;
  recentOrders: BillingOrderSummary[];
  catalog: CatalogItem[];
  paymentConfigured: boolean;
}

export async function fetchBillingMe(): Promise<BillingMeResponse> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/me', {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Falha ao consultar seu plano e créditos.');
  }
  return response.json();
}

export async function createCheckout(
  sku: BillingSku,
  couponCode?: string
): Promise<{ checkoutUrl: string; orderId: string }> {
  const headers = await getBearerHeaders();
  const body: { sku: BillingSku; couponCode?: string } = { sku };
  if (couponCode && couponCode.trim()) {
    body.couponCode = couponCode.trim().toUpperCase();
  }
  const response = await fetch('/api/billing/checkout', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível iniciar o pagamento.');
  }
  return response.json();
}

export async function cancelPendingOrder(
  orderId: string
): Promise<{ order: BillingOrderSummary }> {
  const headers = await getBearerHeaders();
  const response = await fetch(`/api/billing/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
    headers,
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível cancelar o pedido.');
  }
  return response.json();
}

export async function reconcilePayment(paymentId: string): Promise<{
  status: string;
  billing: UserBilling;
  credited: boolean;
}> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/reconcile', {
    method: 'POST',
    headers,
    body: JSON.stringify({ paymentId }),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível verificar o pagamento.');
  }
  return response.json();
}

export async function submitHumanEssay(params: {
  themeId: string;
  themeTitle: string;
  text: string;
  rewriteOf?: string | null;
  timeSpent?: number;
}): Promise<{ essayId: string; billing: UserBilling }> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/essays/submit-human', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Erro ao enviar redação para correção.');
  }
  return response.json();
}

export async function submitInstantEssay(params: {
  themeId: string;
  themeTitle: string;
  themePrompt: string;
  motivatingTexts?: string;
  text: string;
  rewriteOf?: string | null;
  timeSpent?: number;
}): Promise<EvaluateApiResponse & { essayId: string; billing: UserBilling }> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/essays/submit-instant', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Erro ao corrigir redação com IA.');
  }
  return response.json();
}

export interface AdminBillingOverview {
  approvedRevenueCents: number;
  approvedOrdersCount: number;
  pendingOrdersCount: number;
  refundedOrdersCount: number;
  pendingHumanQueueCount: number;
  revenueBySku: Record<string, { count: number; revenueCents: number }>;
  aiUsage: {
    totalCalls: number;
    totalTokens: number;
    estimatedCostUsd: number;
    estimatedCostBrl: number;
  };
}

export async function fetchAdminBillingOverview(): Promise<AdminBillingOverview> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/admin/overview', {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível carregar métricas financeiras.');
  }
  return response.json();
}

export async function adminGrantCredits(params: {
  uid: string;
  aiCreditsDelta?: number;
  humanCreditsDelta?: number;
  activateSku?: BillingSku;
  reason: string;
}): Promise<{ billing: UserBilling }> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/admin/grant', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível conceder os créditos.');
  }
  return response.json();
}

export async function exportMyAccountData(): Promise<Record<string, unknown>> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/export-data', {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível exportar seus dados.');
  }
  return response.json();
}

export type SupportCategory = 'suporte' | 'reembolso' | 'exclusao_conta' | 'duvida_correcao';

export async function submitSupportRequest(params: {
  category: SupportCategory;
  message: string;
}): Promise<{ ticketId: string; received: boolean }> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/support-request', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível enviar sua solicitação.');
  }
  return response.json();
}

export interface ValidateCouponResponse {
  valid: boolean;
  coupon: Pick<Coupon, 'code' | 'percentOff' | 'description' | 'applicableSkus'>;
  originalAmountCents?: number;
  discountCents?: number;
  finalAmountCents?: number;
}

export async function validateCoupon(
  code: string,
  sku?: BillingSku
): Promise<ValidateCouponResponse> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/coupons/validate', {
    method: 'POST',
    headers,
    body: JSON.stringify({ code: code.trim().toUpperCase(), ...(sku ? { sku } : {}) }),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Cupom inválido ou indisponível.');
  }
  return response.json();
}

export async function claimReferral(referrerUid: string): Promise<{
  claimed: boolean;
  billing: UserBilling;
  reason?: string;
  referrerRewarded?: boolean;
}> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/referral/claim', {
    method: 'POST',
    headers,
    body: JSON.stringify({ referrerUid }),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível processar o convite.');
  }
  return response.json();
}

export async function fetchAdminCoupons(): Promise<Coupon[]> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/admin/coupons', {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível carregar os cupons.');
  }
  const data = (await response.json()) as { coupons: Coupon[] };
  return data.coupons || [];
}

export async function upsertAdminCoupon(params: {
  code: string;
  percentOff: number;
  active: boolean;
  maxUses?: number | null;
  applicableSkus?: BillingSku[] | null;
  expiresAt?: string | null;
  description?: string;
}): Promise<Coupon> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/admin/coupons', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível salvar o cupom.');
  }
  const data = (await response.json()) as { coupon: Coupon };
  return data.coupon;
}

export async function deleteAdminCoupon(code: string): Promise<void> {
  const headers = await getBearerHeaders();
  const response = await fetch(`/api/billing/admin/coupons/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers,
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível excluir o cupom.');
  }
}

export async function fetchAdminSupportRequests(): Promise<SupportRequestTicket[]> {
  const headers = await getBearerHeaders();
  const response = await fetch('/api/billing/admin/support-requests', {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível carregar solicitações de suporte.');
  }
  const data = (await response.json()) as { tickets: SupportRequestTicket[] };
  return data.tickets || [];
}

export async function updateAdminSupportRequest(
  id: string,
  params: {
    status: 'open' | 'in_progress' | 'resolved';
    adminNotes?: string;
  }
): Promise<SupportRequestTicket> {
  const headers = await getBearerHeaders();
  const response = await fetch(`/api/billing/admin/support-requests/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw await parseApiError(response, 'Não foi possível atualizar a solicitação.');
  }
  const data = (await response.json()) as { ticket: SupportRequestTicket };
  return data.ticket;
}
