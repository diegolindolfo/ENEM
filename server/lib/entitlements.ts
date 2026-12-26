import { randomUUID } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import {
  FREE_DAILY_ANALYZE_LIMIT,
  FREE_DAILY_DECISION_LIMIT,
  FREE_DAILY_REWRITE_PLAN_LIMIT,
  FREE_DAILY_TRANSCRIBE_LIMIT,
  FREE_DAILY_TUTOR_LIMIT,
  FREE_INITIAL_AI_CREDITS,
  PASS_DAILY_ANALYZE_LIMIT,
  PASS_DAILY_DECISION_LIMIT,
  PASS_DAILY_REWRITE_PLAN_LIMIT,
  PASS_DAILY_TRANSCRIBE_LIMIT,
  PASS_DAILY_TUTOR_LIMIT,
  PASS_MONTHLY_AI_CREDITS,
  getCatalogItem,
  type BillingSku,
  type PlanTier,
} from '../../src/lib/billing/catalog.js';
import type { BillingOrderSummary, Coupon, UserBilling } from '../../src/types.js';
import { getAdminDb, hasServiceAccountCredentials } from './firebaseAdmin.js';
import type { ServerUserRole } from '../middleware/auth.js';

export type QuotaBucket = 'analyze' | 'decision' | 'transcribe' | 'tutor' | 'rewrite_plan';
export type CreditKind = 'ai' | 'human';

export interface ProfessorSlotsAvailability {
  limit: number;
  used: number;
  available: number;
  isFull: boolean;
}

export function isPassPlan(plan: PlanTier): boolean {
  return plan === 'ai_30d' || plan === 'combo_30d' || plan === 'ai_annual';
}

export function getProfessorMonthlySlotsLimit(): number {
  const parsed = Number(process.env.PROFESSOR_MONTHLY_SLOTS) || 30;
  return Math.max(1, Math.floor(parsed));
}

function getOrderTimestampMs(
  order: Partial<BillingOrderSummary> & { approvedAt?: string | null; updatedAt?: string | null }
): number {
  const raw = order.approvedAt || order.paidAt || order.updatedAt || order.createdAt;
  if (!raw) return NaN;
  return new Date(raw).getTime();
}

export type EntitlementErrorCode =
  | 'INSUFFICIENT_AI_CREDITS'
  | 'INSUFFICIENT_HUMAN_CREDITS'
  | 'DAILY_LIMIT_REACHED'
  | 'BILLING_UNAVAILABLE'
  | 'ORDER_NOT_FOUND'
  | 'AMOUNT_MISMATCH';

export class EntitlementError extends Error {
  status: number;
  code: EntitlementErrorCode;

  constructor(status: number, code: EntitlementErrorCode, message: string) {
    super(message);
    this.name = 'EntitlementError';
    this.status = status;
    this.code = code;
  }
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

export function normalizeCouponCode(code: string): string {
  return (code || '').trim().toUpperCase();
}

export function calculateDiscountedPrice(
  baseCents: number,
  percentOff: number
): { finalAmountCents: number; discountCents: number } {
  const clamped = Math.min(90, Math.max(1, Math.round(percentOff)));
  const finalAmountCents = Math.max(100, Math.round((baseCents * (100 - clamped)) / 100));
  const discountCents = Math.max(0, baseCents - finalAmountCents);
  return { finalAmountCents, discountCents };
}

export function validateCouponForSku(
  coupon: Coupon | null,
  sku?: BillingSku,
  now = new Date()
): { valid: true; coupon: Coupon } | { valid: false; error: string } {
  if (!coupon) {
    return { valid: false, error: 'Cupom não encontrado ou inválido.' };
  }
  if (!coupon.active) {
    return { valid: false, error: 'Este cupom está inativo.' };
  }
  if (coupon.expiresAt) {
    const exp = new Date(coupon.expiresAt);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() <= now.getTime()) {
      return { valid: false, error: 'Este cupom expirou.' };
    }
  }
  if (
    typeof coupon.maxUses === 'number' &&
    coupon.maxUses > 0 &&
    coupon.usedCount >= coupon.maxUses
  ) {
    return { valid: false, error: 'Este cupom atingiu o limite máximo de usos.' };
  }
  if (
    sku &&
    Array.isArray(coupon.applicableSkus) &&
    coupon.applicableSkus.length > 0 &&
    !coupon.applicableSkus.includes(sku)
  ) {
    return {
      valid: false,
      error: 'Este cupom não se aplica ao plano ou pacote selecionado.',
    };
  }
  return { valid: true, coupon };
}

export function createDefaultFreeBilling(now = new Date()): UserBilling {
  return {
    plan: 'free',
    status: 'active',
    aiCreditsRemaining: FREE_INITIAL_AI_CREDITS,
    aiCreditsMonthlyLimit: FREE_INITIAL_AI_CREDITS,
    humanCreditsRemaining: 0,
    passExpiresAt: null,
    nextMonthlyResetAt: null,
    updatedAt: now.toISOString(),
  };
}

export function normalizeBillingState(
  raw: Partial<UserBilling> | undefined | null,
  now = new Date()
): UserBilling {
  if (!raw || typeof raw !== 'object' || Object.keys(raw).length === 0) {
    return createDefaultFreeBilling(now);
  }

  const humanCredits =
    typeof raw.humanCreditsRemaining === 'number' && Number.isFinite(raw.humanCreditsRemaining)
      ? Math.max(0, Math.floor(raw.humanCreditsRemaining))
      : 0;
  let aiCredits =
    typeof raw.aiCreditsRemaining === 'number' && Number.isFinite(raw.aiCreditsRemaining)
      ? Math.max(0, Math.floor(raw.aiCreditsRemaining))
      : FREE_INITIAL_AI_CREDITS;
  let plan: PlanTier = raw.plan ?? 'free';
  let status: 'active' | 'expired' = raw.status === 'expired' ? 'expired' : 'active';
  let aiMonthlyLimit =
    typeof raw.aiCreditsMonthlyLimit === 'number' && Number.isFinite(raw.aiCreditsMonthlyLimit)
      ? raw.aiCreditsMonthlyLimit
      : plan === 'free'
      ? FREE_INITIAL_AI_CREDITS
      : PASS_MONTHLY_AI_CREDITS;
  const passExpiresAt = raw.passExpiresAt ?? null;
  let nextMonthlyResetAt = raw.nextMonthlyResetAt ?? null;

  if (isPassPlan(plan) && passExpiresAt) {
    const expiresDate = new Date(passExpiresAt);
    if (!Number.isNaN(expiresDate.getTime()) && expiresDate.getTime() <= now.getTime()) {
      plan = 'free';
      status = 'expired';
      aiCredits = 0;
      aiMonthlyLimit = FREE_INITIAL_AI_CREDITS;
      nextMonthlyResetAt = null;
    } else if (plan === 'ai_annual' && nextMonthlyResetAt) {
      let resetDate = new Date(nextMonthlyResetAt);
      if (!Number.isNaN(resetDate.getTime()) && resetDate.getTime() <= now.getTime()) {
        aiCredits = Math.max(aiCredits, PASS_MONTHLY_AI_CREDITS);
        aiMonthlyLimit = PASS_MONTHLY_AI_CREDITS;
        let guard = 0;
        while (resetDate.getTime() <= now.getTime() && guard < 15) {
          resetDate = addDays(resetDate, 30);
          guard += 1;
        }
        nextMonthlyResetAt =
          resetDate.getTime() < expiresDate.getTime() ? resetDate.toISOString() : null;
      }
    }
  }

  return {
    plan,
    status,
    aiCreditsRemaining: aiCredits,
    aiCreditsMonthlyLimit: aiMonthlyLimit,
    humanCreditsRemaining: humanCredits,
    passExpiresAt,
    nextMonthlyResetAt,
    updatedAt: raw.updatedAt || now.toISOString(),
  };
}

export function applySkuGrant(
  current: UserBilling,
  sku: BillingSku,
  now = new Date()
): { next: UserBilling; aiAdded: number; humanAdded: number } {
  const item = getCatalogItem(sku);
  if (!item) {
    throw new Error(`Invalid SKU: ${sku}`);
  }

  const next: UserBilling = {
    ...current,
    updatedAt: now.toISOString(),
  };

  if (sku === 'combo_hybrid_30d') {
    const currentExpiry =
      current.passExpiresAt && new Date(current.passExpiresAt).getTime() > now.getTime()
        ? new Date(current.passExpiresAt)
        : now;
    const newExpiry = addDays(currentExpiry, item.durationDays || 30);
    next.plan = current.plan === 'ai_annual' ? 'ai_annual' : 'combo_30d';
    next.status = 'active';
    next.aiCreditsRemaining = Math.max(0, current.aiCreditsRemaining) + item.aiCreditsGrant;
    next.aiCreditsMonthlyLimit = PASS_MONTHLY_AI_CREDITS;
    next.passExpiresAt = newExpiry.toISOString();
    next.humanCreditsRemaining =
      Math.max(0, current.humanCreditsRemaining) + item.humanCreditsGrant;
    return {
      next,
      aiAdded: item.aiCreditsGrant,
      humanAdded: item.humanCreditsGrant,
    };
  }

  if (sku === 'pass_ai_30d') {
    const currentExpiry =
      current.passExpiresAt && new Date(current.passExpiresAt).getTime() > now.getTime()
        ? new Date(current.passExpiresAt)
        : now;
    const newExpiry = addDays(currentExpiry, item.durationDays || 30);
    next.plan =
      current.plan === 'ai_annual'
        ? 'ai_annual'
        : current.plan === 'combo_30d' && current.status === 'active'
        ? 'combo_30d'
        : 'ai_30d';
    next.status = 'active';
    next.aiCreditsRemaining = Math.max(0, current.aiCreditsRemaining) + item.aiCreditsGrant;
    next.aiCreditsMonthlyLimit = PASS_MONTHLY_AI_CREDITS;
    next.passExpiresAt = newExpiry.toISOString();
    return { next, aiAdded: item.aiCreditsGrant, humanAdded: 0 };
  }

  if (sku === 'pass_ai_annual') {
    const newExpiry = addDays(now, item.durationDays || 365);
    const nextReset = addDays(now, 30);
    next.plan = 'ai_annual';
    next.status = 'active';
    next.aiCreditsRemaining = Math.max(0, current.aiCreditsRemaining) + item.aiCreditsGrant;
    next.aiCreditsMonthlyLimit = PASS_MONTHLY_AI_CREDITS;
    next.passExpiresAt = newExpiry.toISOString();
    next.nextMonthlyResetAt = nextReset.toISOString();
    return { next, aiAdded: item.aiCreditsGrant, humanAdded: 0 };
  }

  // Pacotes de correção humana acumulam saldo independente do plano IA
  next.humanCreditsRemaining = Math.max(0, current.humanCreditsRemaining) + item.humanCreditsGrant;
  return { next, aiAdded: 0, humanAdded: item.humanCreditsGrant };
}

function getDailyQuotaLimit(bucket: QuotaBucket, billing: UserBilling): number {
  const hasPaidPass = isPassPlan(billing.plan) && billing.status === 'active';
  switch (bucket) {
    case 'analyze':
      return hasPaidPass ? PASS_DAILY_ANALYZE_LIMIT : FREE_DAILY_ANALYZE_LIMIT;
    case 'decision':
      return hasPaidPass ? PASS_DAILY_DECISION_LIMIT : FREE_DAILY_DECISION_LIMIT;
    case 'transcribe':
      return hasPaidPass ? PASS_DAILY_TRANSCRIBE_LIMIT : FREE_DAILY_TRANSCRIBE_LIMIT;
    case 'tutor':
      return hasPaidPass ? PASS_DAILY_TUTOR_LIMIT : FREE_DAILY_TUTOR_LIMIT;
    case 'rewrite_plan':
      return hasPaidPass ? PASS_DAILY_REWRITE_PLAN_LIMIT : FREE_DAILY_REWRITE_PLAN_LIMIT;
  }
}

export interface ReserveResult {
  reservationId: string;
  billing: UserBilling;
  bypassed: boolean;
}

export interface FulfillResult {
  alreadyProcessed: boolean;
  uid: string;
  sku: BillingSku;
  billing: UserBilling;
  aiAdded: number;
  humanAdded: number;
}

export interface AdminGrantInput {
  uid: string;
  adminUid: string;
  aiCreditsDelta?: number;
  humanCreditsDelta?: number;
  activateSku?: BillingSku;
  reason: string;
}

export interface CouponUpsertInput {
  code: string;
  percentOff: number;
  active: boolean;
  maxUses?: number | null;
  applicableSkus?: BillingSku[] | null;
  expiresAt?: string | null;
  description?: string;
}

export interface ReferralClaimResult {
  claimed: boolean;
  billing: UserBilling;
  reason?: 'self_referral' | 'already_claimed' | 'referrer_not_found' | 'claimed';
  referrerRewarded?: boolean;
}

export interface EntitlementStore {
  getBilling(uid: string): Promise<UserBilling>;
  getRecentOrders(uid: string, limit?: number): Promise<BillingOrderSummary[]>;
  reserveCredit(
    uid: string,
    kind: CreditKind,
    reason: string,
    role?: ServerUserRole
  ): Promise<ReserveResult>;
  refundCredit(
    uid: string,
    kind: CreditKind,
    reservationId: string,
    reason: string
  ): Promise<void>;
  commitReservation(reservationId: string, refId?: string): Promise<void>;
  checkAndIncrementDailyQuota(
    uid: string,
    bucket: QuotaBucket,
    role?: ServerUserRole
  ): Promise<void>;
  createPendingOrder(order: BillingOrderSummary): Promise<void>;
  updateOrderCheckoutUrl(orderId: string, checkoutUrl: string): Promise<void>;
  cancelPendingOrder(uid: string, orderId: string): Promise<BillingOrderSummary>;
  getOrder(orderId: string): Promise<BillingOrderSummary | null>;
  getProfessorSlotsAvailability(): Promise<ProfessorSlotsAvailability>;
  fulfillApprovedPayment(params: {
    paymentId: string;
    orderId: string;
    providerStatus: string;
    rawAmountCents: number;
  }): Promise<FulfillResult>;
  handleRefundedPayment(params: { paymentId: string; orderId?: string }): Promise<void>;
  adminGrantCredits(input: AdminGrantInput): Promise<UserBilling>;
  getCoupon(code: string): Promise<Coupon | null>;
  listCoupons(): Promise<Coupon[]>;
  upsertCoupon(input: CouponUpsertInput): Promise<Coupon>;
  deleteCoupon(code: string): Promise<void>;
  claimReferral(params: {
    uid: string;
    referrerUid: string;
    maxReferrerBonuses?: number;
  }): Promise<ReferralClaimResult>;
}

function todayKeyUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export class InMemoryEntitlementStore implements EntitlementStore {
  private users = new Map<string, UserBilling>();
  private ledger = new Map<
    string,
    { uid: string; kind: CreditKind; status: 'reserved' | 'committed' | 'refunded'; refId?: string }
  >();
  private dailyQuotas = new Map<string, number>();
  private orders = new Map<string, BillingOrderSummary>();
  private transactions = new Map<
    string,
    { status: string; orderId: string; uid: string; sku: BillingSku }
  >();
  private coupons = new Map<string, Coupon>();
  private referrals = new Map<string, { uid: string; referrerUid: string; createdAt: string }>();
  private referralBonusCounts = new Map<string, number>();

  constructor(initialUsers?: Record<string, Partial<UserBilling>>) {
    if (initialUsers) {
      for (const [uid, partial] of Object.entries(initialUsers)) {
        this.users.set(uid, normalizeBillingState(partial));
      }
    }
  }

  setUserBilling(uid: string, partial: Partial<UserBilling>) {
    const current = this.users.get(uid);
    this.users.set(uid, normalizeBillingState({ ...current, ...partial }));
  }

  async getBilling(uid: string): Promise<UserBilling> {
    const normalized = normalizeBillingState(this.users.get(uid));
    this.users.set(uid, normalized);
    return normalized;
  }

  async getRecentOrders(uid: string, limit = 10): Promise<BillingOrderSummary[]> {
    return Array.from(this.orders.values())
      .filter((o) => o.uid === uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async reserveCredit(
    uid: string,
    kind: CreditKind,
    _reason: string,
    role: ServerUserRole = 'student'
  ): Promise<ReserveResult> {
    const current = await this.getBilling(uid);
    if (role === 'admin' || role === 'corrector') {
      return { reservationId: `bypass_${randomUUID()}`, billing: current, bypassed: true };
    }

    if (kind === 'ai') {
      if (current.aiCreditsRemaining < 1) {
        throw new EntitlementError(
          402,
          'INSUFFICIENT_AI_CREDITS',
          'Seus créditos de correção com IA acabaram. Escolha um passe para continuar treinando.'
        );
      }
      const next = {
        ...current,
        aiCreditsRemaining: current.aiCreditsRemaining - 1,
        updatedAt: new Date().toISOString(),
      };
      this.users.set(uid, next);
      const reservationId = `res_${randomUUID()}`;
      this.ledger.set(reservationId, { uid, kind, status: 'reserved' });
      return { reservationId, billing: next, bypassed: false };
    }

    if (current.humanCreditsRemaining < 1) {
      throw new EntitlementError(
        402,
        'INSUFFICIENT_HUMAN_CREDITS',
        'Você não possui créditos de correção com professor disponíveis.'
      );
    }
    const next = {
      ...current,
      humanCreditsRemaining: current.humanCreditsRemaining - 1,
      updatedAt: new Date().toISOString(),
    };
    this.users.set(uid, next);
    const reservationId = `res_${randomUUID()}`;
    this.ledger.set(reservationId, { uid, kind, status: 'reserved' });
    return { reservationId, billing: next, bypassed: false };
  }

  async refundCredit(
    uid: string,
    kind: CreditKind,
    reservationId: string,
    _reason: string
  ): Promise<void> {
    const entry = this.ledger.get(reservationId);
    if (!entry || entry.status !== 'reserved') return;
    entry.status = 'refunded';
    const current = await this.getBilling(uid);
    const next: UserBilling = {
      ...current,
      aiCreditsRemaining:
        kind === 'ai' ? current.aiCreditsRemaining + 1 : current.aiCreditsRemaining,
      humanCreditsRemaining:
        kind === 'human' ? current.humanCreditsRemaining + 1 : current.humanCreditsRemaining,
      updatedAt: new Date().toISOString(),
    };
    this.users.set(uid, next);
  }

  async commitReservation(reservationId: string, refId?: string): Promise<void> {
    const entry = this.ledger.get(reservationId);
    if (entry && entry.status === 'reserved') {
      entry.status = 'committed';
      entry.refId = refId;
    }
  }

  async checkAndIncrementDailyQuota(
    uid: string,
    bucket: QuotaBucket,
    role: ServerUserRole = 'student'
  ): Promise<void> {
    if (role === 'admin' || role === 'corrector') return;
    const billing = await this.getBilling(uid);
    const limit = getDailyQuotaLimit(bucket, billing);
    const key = `${uid}_${bucket}_${todayKeyUtc()}`;
    const count = this.dailyQuotas.get(key) || 0;
    if (count >= limit) {
      throw new EntitlementError(
        429,
        'DAILY_LIMIT_REACHED',
        'Você atingiu o limite diário deste recurso de apoio. Tente novamente amanhã ou ative um passe.'
      );
    }
    this.dailyQuotas.set(key, count + 1);
  }

  async createPendingOrder(order: BillingOrderSummary): Promise<void> {
    this.orders.set(order.id, order);
  }

  async updateOrderCheckoutUrl(orderId: string, checkoutUrl: string): Promise<void> {
    const existing = this.orders.get(orderId);
    if (existing) {
      this.orders.set(orderId, { ...existing, checkoutUrl });
    }
  }

  async cancelPendingOrder(uid: string, orderId: string): Promise<BillingOrderSummary> {
    const existing = this.orders.get(orderId);
    if (!existing || existing.uid !== uid) {
      throw new EntitlementError(404, 'ORDER_NOT_FOUND', 'Pedido de pagamento não encontrado.');
    }
    if (existing.status === 'canceled') {
      return existing;
    }
    if (existing.status !== 'pending') {
      throw new EntitlementError(
        400,
        'AMOUNT_MISMATCH',
        'Apenas pedidos pendentes podem ser cancelados.'
      );
    }
    const updated: BillingOrderSummary = {
      ...existing,
      status: 'canceled',
      canceledAt: new Date().toISOString(),
    };
    this.orders.set(orderId, updated);
    return updated;
  }

  async getOrder(orderId: string): Promise<BillingOrderSummary | null> {
    return this.orders.get(orderId) || null;
  }

  async getProfessorSlotsAvailability(): Promise<ProfessorSlotsAvailability> {
    const limit = getProfessorMonthlySlotsLimit();
    const cutoffMs = Date.now() - 30 * 86400 * 1000;
    const distinctUids = new Set<string>();
    for (const order of this.orders.values()) {
      if (order.sku !== 'combo_hybrid_30d' || order.status !== 'approved' || !order.uid) continue;
      const ts = getOrderTimestampMs(order);
      if (Number.isFinite(ts) && ts >= cutoffMs) {
        distinctUids.add(order.uid);
      }
    }
    const used = distinctUids.size;
    const available = Math.max(0, limit - used);
    return { limit, used, available, isFull: used >= limit };
  }

  async fulfillApprovedPayment(params: {
    paymentId: string;
    orderId: string;
    providerStatus: string;
    rawAmountCents: number;
  }): Promise<FulfillResult> {
    const existingTx = this.transactions.get(params.paymentId);
    if (existingTx && existingTx.status === 'approved') {
      const billing = await this.getBilling(existingTx.uid);
      return {
        alreadyProcessed: true,
        uid: existingTx.uid,
        sku: existingTx.sku,
        billing,
        aiAdded: 0,
        humanAdded: 0,
      };
    }

    const order = this.orders.get(params.orderId);
    if (!order) {
      throw new EntitlementError(404, 'ORDER_NOT_FOUND', 'Pedido de pagamento não encontrado.');
    }

    const item = getCatalogItem(order.sku);
    const expectedAmountCents =
      typeof order.amountCents === 'number' && order.amountCents > 0
        ? order.amountCents
        : item?.priceCents || 0;
    if (!item || params.rawAmountCents + 1 < expectedAmountCents) {
      throw new EntitlementError(
        400,
        'AMOUNT_MISMATCH',
        'Valor pago diverge do valor do plano selecionado.'
      );
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const current = await this.getBilling(order.uid);
    const { next, aiAdded, humanAdded } = applySkuGrant(current, order.sku, now);
    this.users.set(order.uid, next);
    this.orders.set(order.id, {
      ...order,
      status: 'approved',
      paymentId: params.paymentId,
      paidAt: nowIso,
    });
    this.transactions.set(params.paymentId, {
      status: 'approved',
      orderId: order.id,
      uid: order.uid,
      sku: order.sku,
    });

    if (order.couponCode) {
      const codeKey = normalizeCouponCode(order.couponCode);
      const coupon = this.coupons.get(codeKey);
      if (coupon) {
        this.coupons.set(codeKey, {
          ...coupon,
          usedCount: coupon.usedCount + 1,
          updatedAt: nowIso,
        });
      }
    }

    return {
      alreadyProcessed: false,
      uid: order.uid,
      sku: order.sku,
      billing: next,
      aiAdded,
      humanAdded,
    };
  }

  async handleRefundedPayment(params: { paymentId: string; orderId?: string }): Promise<void> {
    const tx = this.transactions.get(params.paymentId);
    if (!tx || tx.status === 'refunded') return;
    tx.status = 'refunded';
    const order = this.orders.get(tx.orderId);
    if (order) {
      this.orders.set(order.id, { ...order, status: 'refunded' });
    }
    const current = await this.getBilling(tx.uid);
    const item = getCatalogItem(tx.sku);
    if (!item) return;

    const next = { ...current, updatedAt: new Date().toISOString() };
    if (item.category === 'ai_pass') {
      next.plan = 'free';
      next.status = 'expired';
      next.aiCreditsRemaining = 0;
      next.passExpiresAt = null;
      next.nextMonthlyResetAt = null;
    } else if (item.humanCreditsGrant > 0) {
      next.humanCreditsRemaining = Math.max(
        0,
        next.humanCreditsRemaining - item.humanCreditsGrant
      );
    }
    this.users.set(tx.uid, next);
  }

  async adminGrantCredits(input: AdminGrantInput): Promise<UserBilling> {
    const now = new Date();
    const current = normalizeBillingState(this.users.get(input.uid), now);
    let next: UserBilling = { ...current };

    if (input.activateSku) {
      const granted = applySkuGrant(next, input.activateSku, now);
      next = granted.next;
    }

    if (typeof input.aiCreditsDelta === 'number' && Number.isFinite(input.aiCreditsDelta)) {
      next.aiCreditsRemaining = Math.max(
        0,
        next.aiCreditsRemaining + Math.trunc(input.aiCreditsDelta)
      );
    }
    if (typeof input.humanCreditsDelta === 'number' && Number.isFinite(input.humanCreditsDelta)) {
      next.humanCreditsRemaining = Math.max(
        0,
        next.humanCreditsRemaining + Math.trunc(input.humanCreditsDelta)
      );
    }

    next.updatedAt = now.toISOString();
    this.users.set(input.uid, next);
    return next;
  }

  async getCoupon(code: string): Promise<Coupon | null> {
    return this.coupons.get(normalizeCouponCode(code)) || null;
  }

  async listCoupons(): Promise<Coupon[]> {
    return Array.from(this.coupons.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  async upsertCoupon(input: CouponUpsertInput): Promise<Coupon> {
    const code = normalizeCouponCode(input.code);
    const nowIso = new Date().toISOString();
    const existing = this.coupons.get(code);
    const coupon: Coupon = {
      code,
      percentOff: Math.min(90, Math.max(5, Math.trunc(input.percentOff))),
      active: Boolean(input.active),
      maxUses:
        typeof input.maxUses === 'number' && Number.isFinite(input.maxUses)
          ? Math.max(1, Math.trunc(input.maxUses))
          : null,
      usedCount: existing?.usedCount ?? 0,
      applicableSkus:
        Array.isArray(input.applicableSkus) && input.applicableSkus.length > 0
          ? input.applicableSkus
          : null,
      expiresAt: input.expiresAt ? input.expiresAt : null,
      description: input.description?.trim() || '',
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    this.coupons.set(code, coupon);
    return coupon;
  }

  async deleteCoupon(code: string): Promise<void> {
    this.coupons.delete(normalizeCouponCode(code));
  }

  async claimReferral(params: {
    uid: string;
    referrerUid: string;
    maxReferrerBonuses?: number;
  }): Promise<ReferralClaimResult> {
    const current = await this.getBilling(params.uid);
    if (params.uid === params.referrerUid) {
      return { claimed: false, billing: current, reason: 'self_referral', referrerRewarded: false };
    }
    if (this.referrals.has(params.uid)) {
      return {
        claimed: false,
        billing: current,
        reason: 'already_claimed',
        referrerRewarded: false,
      };
    }
    if (!this.users.has(params.referrerUid)) {
      return {
        claimed: false,
        billing: current,
        reason: 'referrer_not_found',
        referrerRewarded: false,
      };
    }

    const nowIso = new Date().toISOString();
    const nextStudent: UserBilling = {
      ...current,
      aiCreditsRemaining: current.aiCreditsRemaining + 1,
      updatedAt: nowIso,
    };
    this.users.set(params.uid, nextStudent);
    this.referrals.set(params.uid, {
      uid: params.uid,
      referrerUid: params.referrerUid,
      createdAt: nowIso,
    });

    let referrerRewarded = false;
    const maxBonuses = params.maxReferrerBonuses ?? 10;
    const prevCount = this.referralBonusCounts.get(params.referrerUid) || 0;
    if (prevCount < maxBonuses) {
      const refBilling = await this.getBilling(params.referrerUid);
      this.users.set(params.referrerUid, {
        ...refBilling,
        aiCreditsRemaining: refBilling.aiCreditsRemaining + 1,
        updatedAt: nowIso,
      });
      this.referralBonusCounts.set(params.referrerUid, prevCount + 1);
      referrerRewarded = true;
    }

    return {
      claimed: true,
      billing: nextStudent,
      reason: 'claimed',
      referrerRewarded,
    };
  }
}

export class FirestoreEntitlementStore implements EntitlementStore {
  private get db() {
    return getAdminDb();
  }

  async getBilling(uid: string): Promise<UserBilling> {
    const userRef = this.db.collection('users').doc(uid);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      const data = snap.exists ? (snap.data() as { billing?: UserBilling } | undefined) : undefined;
      const now = new Date();
      const normalized = normalizeBillingState(data?.billing, now);

      const rawStr = JSON.stringify(data?.billing || null);
      const normStr = JSON.stringify(normalized);
      if (snap.exists && rawStr !== normStr) {
        tx.set(userRef, { billing: normalized }, { merge: true });
      }
      return normalized;
    });
  }

  async getRecentOrders(uid: string, limit = 10): Promise<BillingOrderSummary[]> {
    const snap = await this.db
      .collection('billingOrders')
      .where('uid', '==', uid)
      .limit(25)
      .get();

    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BillingOrderSummary, 'id'>) }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, limit);
  }

  async reserveCredit(
    uid: string,
    kind: CreditKind,
    reason: string,
    role: ServerUserRole = 'student'
  ): Promise<ReserveResult> {
    if (role === 'admin' || role === 'corrector') {
      const billing = await this.getBilling(uid);
      return { reservationId: `bypass_${randomUUID()}`, billing, bypassed: true };
    }

    const userRef = this.db.collection('users').doc(uid);
    const reservationId = `res_${randomUUID()}`;
    const ledgerRef = this.db.collection('creditLedger').doc(reservationId);

    return this.db.runTransaction(async (tx) => {
      const now = new Date();
      const snap = await tx.get(userRef);
      const data = snap.exists ? (snap.data() as { billing?: UserBilling } | undefined) : undefined;
      const current = normalizeBillingState(data?.billing, now);

      if (kind === 'ai' && current.aiCreditsRemaining < 1) {
        throw new EntitlementError(
          402,
          'INSUFFICIENT_AI_CREDITS',
          'Seus créditos de correção com IA acabaram. Escolha um passe para continuar treinando.'
        );
      }

      if (kind === 'human' && current.humanCreditsRemaining < 1) {
        throw new EntitlementError(
          402,
          'INSUFFICIENT_HUMAN_CREDITS',
          'Você não possui créditos de correção com professor disponíveis.'
        );
      }

      const next: UserBilling = {
        ...current,
        aiCreditsRemaining:
          kind === 'ai' ? current.aiCreditsRemaining - 1 : current.aiCreditsRemaining,
        humanCreditsRemaining:
          kind === 'human' ? current.humanCreditsRemaining - 1 : current.humanCreditsRemaining,
        updatedAt: now.toISOString(),
      };

      tx.set(userRef, { billing: next }, { merge: true });
      tx.set(ledgerRef, {
        uid,
        kind,
        delta: -1,
        status: 'reserved',
        reason,
        createdAt: now.toISOString(),
      });

      return { reservationId, billing: next, bypassed: false };
    });
  }

  async refundCredit(
    uid: string,
    kind: CreditKind,
    reservationId: string,
    reason: string
  ): Promise<void> {
    if (!reservationId || reservationId.startsWith('bypass_')) return;
    const userRef = this.db.collection('users').doc(uid);
    const ledgerRef = this.db.collection('creditLedger').doc(reservationId);

    await this.db.runTransaction(async (tx) => {
      const ledgerSnap = await tx.get(ledgerRef);
      if (!ledgerSnap.exists) return;
      const ledgerData = ledgerSnap.data() as { status?: string; uid?: string } | undefined;
      if (ledgerData?.status !== 'reserved' || ledgerData?.uid !== uid) return;

      const userSnap = await tx.get(userRef);
      const userData = userSnap.exists
        ? (userSnap.data() as { billing?: UserBilling } | undefined)
        : undefined;
      const now = new Date();
      const current = normalizeBillingState(userData?.billing, now);

      const next: UserBilling = {
        ...current,
        aiCreditsRemaining:
          kind === 'ai' ? current.aiCreditsRemaining + 1 : current.aiCreditsRemaining,
        humanCreditsRemaining:
          kind === 'human' ? current.humanCreditsRemaining + 1 : current.humanCreditsRemaining,
        updatedAt: now.toISOString(),
      };

      tx.set(userRef, { billing: next }, { merge: true });
      tx.update(ledgerRef, {
        status: 'refunded',
        refundReason: reason,
        refundedAt: now.toISOString(),
      });
    });
  }

  async commitReservation(reservationId: string, refId?: string): Promise<void> {
    if (!reservationId || reservationId.startsWith('bypass_')) return;
    try {
      await this.db.collection('creditLedger').doc(reservationId).update({
        status: 'committed',
        refId: refId || null,
        committedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          event: 'credit_reservation_commit_failed',
          reservationId,
          refId: refId || null,
          error: err instanceof Error ? err.message : 'unknown_error',
        })
      );
    }
  }

  async checkAndIncrementDailyQuota(
    uid: string,
    bucket: QuotaBucket,
    role: ServerUserRole = 'student'
  ): Promise<void> {
    if (role === 'admin' || role === 'corrector') return;

    const now = new Date();
    const billing = await this.getBilling(uid);
    const limit = getDailyQuotaLimit(bucket, billing);
    const docId = `${uid}_${bucket}_${todayKeyUtc(now)}`;
    const rateRef = this.db.collection('rateLimits').doc(docId);

    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(rateRef);
      const currentCount = snap.exists ? Number(snap.data()?.count || 0) : 0;
      if (currentCount >= limit) {
        throw new EntitlementError(
          429,
          'DAILY_LIMIT_REACHED',
          'Você atingiu o limite diário deste recurso de apoio. Tente novamente amanhã ou ative um passe.'
        );
      }
      if (snap.exists) {
        tx.update(rateRef, {
          count: FieldValue.increment(1),
          updatedAt: now.toISOString(),
        });
      } else {
        tx.set(rateRef, {
          uid,
          bucket,
          date: todayKeyUtc(now),
          count: 1,
          updatedAt: now.toISOString(),
        });
      }
    });
  }

  async createPendingOrder(order: BillingOrderSummary): Promise<void> {
    await this.db.collection('billingOrders').doc(order.id).set(order);
  }

  async updateOrderCheckoutUrl(orderId: string, checkoutUrl: string): Promise<void> {
    await this.db.collection('billingOrders').doc(orderId).set({ checkoutUrl }, { merge: true });
  }

  async cancelPendingOrder(uid: string, orderId: string): Promise<BillingOrderSummary> {
    const orderRef = this.db.collection('billingOrders').doc(orderId);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists) {
        throw new EntitlementError(404, 'ORDER_NOT_FOUND', 'Pedido de pagamento não encontrado.');
      }
      const order = {
        id: snap.id,
        ...(snap.data() as Omit<BillingOrderSummary, 'id'>),
      };
      if (order.uid !== uid) {
        throw new EntitlementError(404, 'ORDER_NOT_FOUND', 'Pedido de pagamento não encontrado.');
      }
      if (order.status === 'canceled') {
        return order;
      }
      if (order.status !== 'pending') {
        throw new EntitlementError(
          400,
          'AMOUNT_MISMATCH',
          'Apenas pedidos pendentes podem ser cancelados.'
        );
      }
      const canceledAt = new Date().toISOString();
      tx.set(orderRef, { status: 'canceled', canceledAt }, { merge: true });
      return {
        ...order,
        status: 'canceled',
        canceledAt,
      };
    });
  }

  async getOrder(orderId: string): Promise<BillingOrderSummary | null> {
    const snap = await this.db.collection('billingOrders').doc(orderId).get();
    if (!snap.exists) return null;
    return { id: snap.id, ...(snap.data() as Omit<BillingOrderSummary, 'id'>) };
  }

  async getProfessorSlotsAvailability(): Promise<ProfessorSlotsAvailability> {
    const limit = getProfessorMonthlySlotsLimit();
    const cutoffMs = Date.now() - 30 * 86400 * 1000;
    const snap = await this.db
      .collection('billingOrders')
      .where('sku', '==', 'combo_hybrid_30d')
      .get();
    const distinctUids = new Set<string>();
    for (const docSnap of snap.docs) {
      const order = docSnap.data() as Partial<BillingOrderSummary> & {
        approvedAt?: string | null;
        updatedAt?: string | null;
      };
      if (order.status !== 'approved' || !order.uid) continue;
      const ts = getOrderTimestampMs(order);
      if (Number.isFinite(ts) && ts >= cutoffMs) {
        distinctUids.add(order.uid);
      }
    }
    const used = distinctUids.size;
    const available = Math.max(0, limit - used);
    return { limit, used, available, isFull: used >= limit };
  }

  async fulfillApprovedPayment(params: {
    paymentId: string;
    orderId: string;
    providerStatus: string;
    rawAmountCents: number;
  }): Promise<FulfillResult> {
    const txRef = this.db.collection('billingTransactions').doc(params.paymentId);
    const orderRef = this.db.collection('billingOrders').doc(params.orderId);

    return this.db.runTransaction(async (tx) => {
      const txSnap = await tx.get(txRef);
      if (txSnap.exists) {
        const txData = txSnap.data() as {
          status?: string;
          uid: string;
          sku: BillingSku;
        };
        if (txData.status === 'approved') {
          const userSnap = await tx.get(this.db.collection('users').doc(txData.uid));
          const uData = userSnap.data() as { billing?: UserBilling } | undefined;
          return {
            alreadyProcessed: true,
            uid: txData.uid,
            sku: txData.sku,
            billing: normalizeBillingState(uData?.billing),
            aiAdded: 0,
            humanAdded: 0,
          };
        }
      }

      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) {
        throw new EntitlementError(404, 'ORDER_NOT_FOUND', 'Pedido de pagamento não encontrado.');
      }
      const order = {
        id: orderSnap.id,
        ...(orderSnap.data() as Omit<BillingOrderSummary, 'id'>),
      };

      const item = getCatalogItem(order.sku);
      const expectedAmountCents =
        typeof order.amountCents === 'number' && order.amountCents > 0
          ? order.amountCents
          : item?.priceCents || 0;
      if (!item || params.rawAmountCents + 1 < expectedAmountCents) {
        throw new EntitlementError(
          400,
          'AMOUNT_MISMATCH',
          'Valor pago diverge do valor do plano selecionado.'
        );
      }

      const now = new Date();
      const nowIso = now.toISOString();
      const userRef = this.db.collection('users').doc(order.uid);
      const couponCodeKey = order.couponCode ? normalizeCouponCode(order.couponCode) : null;
      const couponRef = couponCodeKey ? this.db.collection('coupons').doc(couponCodeKey) : null;

      const [userSnap, couponSnap] = await Promise.all([
        tx.get(userRef),
        couponRef ? tx.get(couponRef) : Promise.resolve(null),
      ]);

      const uData = userSnap.exists
        ? (userSnap.data() as { billing?: UserBilling } | undefined)
        : undefined;
      const current = normalizeBillingState(uData?.billing, now);
      const { next, aiAdded, humanAdded } = applySkuGrant(current, order.sku, now);

      tx.set(userRef, { billing: next }, { merge: true });
      tx.set(
        orderRef,
        {
          status: 'approved',
          paymentId: params.paymentId,
          paidAt: nowIso,
        },
        { merge: true }
      );
      tx.set(txRef, {
        paymentId: params.paymentId,
        orderId: order.id,
        uid: order.uid,
        sku: order.sku,
        amountCents: params.rawAmountCents,
        status: 'approved',
        provider: 'mercadopago',
        providerStatus: params.providerStatus,
        processedAt: nowIso,
      });
      tx.set(this.db.collection('creditLedger').doc(`grant_${params.paymentId}`), {
        uid: order.uid,
        kind: item.category === 'ai_pass' ? 'ai' : 'human',
        delta: aiAdded || humanAdded,
        status: 'granted',
        reason: order.couponCode ? `purchase:${order.sku}:${couponCodeKey}` : `purchase:${order.sku}`,
        paymentId: params.paymentId,
        createdAt: nowIso,
      });
      if (couponRef && couponSnap && couponSnap.exists) {
        tx.update(couponRef, {
          usedCount: FieldValue.increment(1),
          updatedAt: nowIso,
        });
      }

      return {
        alreadyProcessed: false,
        uid: order.uid,
        sku: order.sku,
        billing: next,
        aiAdded,
        humanAdded,
      };
    });
  }

  async handleRefundedPayment(params: { paymentId: string; orderId?: string }): Promise<void> {
    const txRef = this.db.collection('billingTransactions').doc(params.paymentId);
    await this.db.runTransaction(async (tx) => {
      const txSnap = await tx.get(txRef);
      if (!txSnap.exists) return;
      const txData = txSnap.data() as {
        status?: string;
        uid: string;
        sku: BillingSku;
        orderId: string;
      };
      if (txData.status === 'refunded') return;

      const now = new Date();
      const item = getCatalogItem(txData.sku);
      const userRef = this.db.collection('users').doc(txData.uid);
      const userSnap = await tx.get(userRef);
      const uData = userSnap.data() as { billing?: UserBilling } | undefined;
      const current = normalizeBillingState(uData?.billing, now);

      const next: UserBilling = { ...current, updatedAt: now.toISOString() };
      if (item?.category === 'ai_pass') {
        next.plan = 'free';
        next.status = 'expired';
        next.aiCreditsRemaining = 0;
        next.passExpiresAt = null;
        next.nextMonthlyResetAt = null;
      } else if (item && item.humanCreditsGrant > 0) {
        next.humanCreditsRemaining = Math.max(
          0,
          next.humanCreditsRemaining - item.humanCreditsGrant
        );
      }

      tx.set(userRef, { billing: next }, { merge: true });
      tx.update(txRef, { status: 'refunded', refundedAt: now.toISOString() });
      tx.set(
        this.db.collection('billingOrders').doc(txData.orderId || params.orderId || params.paymentId),
        { status: 'refunded' },
        { merge: true }
      );
    });
  }

  async adminGrantCredits(input: AdminGrantInput): Promise<UserBilling> {
    const userRef = this.db.collection('users').doc(input.uid);
    const ledgerRef = this.db.collection('creditLedger').doc(`grant_${randomUUID()}`);

    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists) {
        throw new EntitlementError(404, 'ORDER_NOT_FOUND', 'Usuário não encontrado.');
      }

      const data = snap.data() as { billing?: UserBilling } | undefined;
      const now = new Date();
      let next = normalizeBillingState(data?.billing, now);

      if (input.activateSku) {
        next = applySkuGrant(next, input.activateSku, now).next;
      }
      if (typeof input.aiCreditsDelta === 'number' && Number.isFinite(input.aiCreditsDelta)) {
        next.aiCreditsRemaining = Math.max(
          0,
          next.aiCreditsRemaining + Math.trunc(input.aiCreditsDelta)
        );
      }
      if (typeof input.humanCreditsDelta === 'number' && Number.isFinite(input.humanCreditsDelta)) {
        next.humanCreditsRemaining = Math.max(
          0,
          next.humanCreditsRemaining + Math.trunc(input.humanCreditsDelta)
        );
      }

      next.updatedAt = now.toISOString();
      tx.set(userRef, { billing: next }, { merge: true });
      tx.set(ledgerRef, {
        type: 'admin_grant',
        uid: input.uid,
        adminUid: input.adminUid,
        aiCreditsDelta: Math.trunc(input.aiCreditsDelta || 0),
        humanCreditsDelta: Math.trunc(input.humanCreditsDelta || 0),
        activateSku: input.activateSku || null,
        reason: input.reason,
        createdAt: now.toISOString(),
      });

      return next;
    });
  }

  async getCoupon(code: string): Promise<Coupon | null> {
    const key = normalizeCouponCode(code);
    if (!key) return null;
    const snap = await this.db.collection('coupons').doc(key).get();
    if (!snap.exists) return null;
    const data = snap.data() as Omit<Coupon, 'code'>;
    return { code: snap.id, ...data };
  }

  async listCoupons(): Promise<Coupon[]> {
    const snap = await this.db
      .collection('coupons')
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();
    return snap.docs.map((d) => ({ code: d.id, ...(d.data() as Omit<Coupon, 'code'>) }));
  }

  async upsertCoupon(input: CouponUpsertInput): Promise<Coupon> {
    const code = normalizeCouponCode(input.code);
    const ref = this.db.collection('coupons').doc(code);
    const nowIso = new Date().toISOString();

    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const existing = snap.exists ? (snap.data() as Partial<Coupon>) : undefined;
      const coupon: Coupon = {
        code,
        percentOff: Math.min(90, Math.max(5, Math.trunc(input.percentOff))),
        active: Boolean(input.active),
        maxUses:
          typeof input.maxUses === 'number' && Number.isFinite(input.maxUses)
            ? Math.max(1, Math.trunc(input.maxUses))
            : null,
        usedCount: typeof existing?.usedCount === 'number' ? existing.usedCount : 0,
        applicableSkus:
          Array.isArray(input.applicableSkus) && input.applicableSkus.length > 0
            ? input.applicableSkus
            : null,
        expiresAt: input.expiresAt ? input.expiresAt : null,
        description: input.description?.trim() || '',
        createdAt:
          typeof existing?.createdAt === 'string' && existing.createdAt
            ? existing.createdAt
            : nowIso,
        updatedAt: nowIso,
      };
      tx.set(ref, coupon);
      return coupon;
    });
  }

  async deleteCoupon(code: string): Promise<void> {
    const key = normalizeCouponCode(code);
    if (!key) return;
    await this.db.collection('coupons').doc(key).delete();
  }

  async claimReferral(params: {
    uid: string;
    referrerUid: string;
    maxReferrerBonuses?: number;
  }): Promise<ReferralClaimResult> {
    if (params.uid === params.referrerUid) {
      const billing = await this.getBilling(params.uid);
      return {
        claimed: false,
        billing,
        reason: 'self_referral',
        referrerRewarded: false,
      };
    }

    const studentRef = this.db.collection('users').doc(params.uid);
    const referrerRef = this.db.collection('users').doc(params.referrerUid);
    const referralRef = this.db.collection('referrals').doc(params.uid);

    return this.db.runTransaction(async (tx) => {
      const [studentSnap, referralSnap, referrerSnap] = await Promise.all([
        tx.get(studentRef),
        tx.get(referralRef),
        tx.get(referrerRef),
      ]);

      const now = new Date();
      const nowIso = now.toISOString();
      const studentData = studentSnap.exists
        ? (studentSnap.data() as { billing?: UserBilling; referredBy?: string | null })
        : undefined;
      const studentBilling = normalizeBillingState(studentData?.billing, now);

      if (referralSnap.exists || studentData?.referredBy) {
        return {
          claimed: false,
          billing: studentBilling,
          reason: 'already_claimed',
          referrerRewarded: false,
        };
      }

      if (!referrerSnap.exists) {
        return {
          claimed: false,
          billing: studentBilling,
          reason: 'referrer_not_found',
          referrerRewarded: false,
        };
      }

      const nextStudentBilling: UserBilling = {
        ...studentBilling,
        aiCreditsRemaining: studentBilling.aiCreditsRemaining + 1,
        updatedAt: nowIso,
      };

      const referrerData = referrerSnap.data() as
        | { billing?: UserBilling; referralBonusCount?: number }
        | undefined;
      const prevBonusCount =
        typeof referrerData?.referralBonusCount === 'number' ? referrerData.referralBonusCount : 0;
      const maxBonuses = params.maxReferrerBonuses ?? 10;
      const shouldRewardReferrer = prevBonusCount < maxBonuses;

      tx.set(
        studentRef,
        {
          billing: nextStudentBilling,
          referredBy: params.referrerUid,
          updatedAt: nowIso,
        },
        { merge: true }
      );
      tx.set(referralRef, {
        uid: params.uid,
        referrerUid: params.referrerUid,
        createdAt: nowIso,
      });
      tx.set(this.db.collection('creditLedger').doc(`ref_in_${params.uid}`), {
        type: 'referral_welcome',
        uid: params.uid,
        referrerUid: params.referrerUid,
        kind: 'ai',
        delta: 1,
        createdAt: nowIso,
      });

      if (shouldRewardReferrer) {
        const refBilling = normalizeBillingState(referrerData?.billing, now);
        const nextRefBilling: UserBilling = {
          ...refBilling,
          aiCreditsRemaining: refBilling.aiCreditsRemaining + 1,
          updatedAt: nowIso,
        };
        tx.set(
          referrerRef,
          {
            billing: nextRefBilling,
            referralBonusCount: prevBonusCount + 1,
            updatedAt: nowIso,
          },
          { merge: true }
        );
        tx.set(this.db.collection('creditLedger').doc(`ref_out_${params.uid}`), {
          type: 'referral_reward',
          uid: params.referrerUid,
          referredUid: params.uid,
          kind: 'ai',
          delta: 1,
          createdAt: nowIso,
        });
      }

      return {
        claimed: true,
        billing: nextStudentBilling,
        reason: 'claimed',
        referrerRewarded: shouldRewardReferrer,
      };
    });
  }
}

let devFallbackStore: InMemoryEntitlementStore | null = null;
let warnedDevStore = false;

export function getDefaultEntitlementStore(): EntitlementStore {
  if (hasServiceAccountCredentials()) {
    return new FirestoreEntitlementStore();
  }

  if (process.env.NODE_ENV === 'production') {
    throw new EntitlementError(
      503,
      'BILLING_UNAVAILABLE',
      'Sistema de créditos e faturamento indisponível: credenciais administrativas do Firebase não configuradas.'
    );
  }

  if (!devFallbackStore) {
    devFallbackStore = new InMemoryEntitlementStore();
  }
  if (!warnedDevStore && process.env.NODE_ENV !== 'test') {
    warnedDevStore = true;
    console.warn(
      '[DEV] FIREBASE_SERVICE_ACCOUNT_JSON ausente: usando InMemoryEntitlementStore apenas para desenvolvimento local.'
    );
  }
  return devFallbackStore;
}
