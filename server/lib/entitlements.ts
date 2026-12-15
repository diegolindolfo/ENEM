import { randomUUID } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import {
  FREE_DAILY_ANALYZE_LIMIT,
  FREE_DAILY_TRANSCRIBE_LIMIT,
  FREE_DAILY_TUTOR_LIMIT,
  FREE_INITIAL_AI_CREDITS,
  PASS_DAILY_ANALYZE_LIMIT,
  PASS_DAILY_TRANSCRIBE_LIMIT,
  PASS_DAILY_TUTOR_LIMIT,
  PASS_MONTHLY_AI_CREDITS,
  getCatalogItem,
  type BillingSku,
  type PlanTier,
} from '../../src/lib/billing/catalog.js';
import type { BillingOrderSummary, UserBilling } from '../../src/types.js';
import { getAdminDb, hasServiceAccountCredentials } from './firebaseAdmin.js';
import type { ServerUserRole } from '../middleware/auth.js';

export type QuotaBucket = 'analyze' | 'transcribe' | 'tutor';
export type CreditKind = 'ai' | 'human';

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

  if ((plan === 'ai_30d' || plan === 'ai_annual') && passExpiresAt) {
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
        aiCredits = PASS_MONTHLY_AI_CREDITS;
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

  if (sku === 'pass_ai_30d') {
    const currentExpiry =
      current.passExpiresAt && new Date(current.passExpiresAt).getTime() > now.getTime()
        ? new Date(current.passExpiresAt)
        : now;
    const newExpiry = addDays(currentExpiry, item.durationDays || 30);
    next.plan = current.plan === 'ai_annual' ? 'ai_annual' : 'ai_30d';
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
  const hasPaidPass =
    (billing.plan === 'ai_30d' || billing.plan === 'ai_annual') && billing.status === 'active';
  switch (bucket) {
    case 'analyze':
      return hasPaidPass ? PASS_DAILY_ANALYZE_LIMIT : FREE_DAILY_ANALYZE_LIMIT;
    case 'transcribe':
      return hasPaidPass ? PASS_DAILY_TRANSCRIBE_LIMIT : FREE_DAILY_TRANSCRIBE_LIMIT;
    case 'tutor':
      return hasPaidPass ? PASS_DAILY_TUTOR_LIMIT : FREE_DAILY_TUTOR_LIMIT;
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
  getOrder(orderId: string): Promise<BillingOrderSummary | null>;
  fulfillApprovedPayment(params: {
    paymentId: string;
    orderId: string;
    providerStatus: string;
    rawAmountCents: number;
  }): Promise<FulfillResult>;
  handleRefundedPayment(params: { paymentId: string; orderId?: string }): Promise<void>;
  adminGrantCredits(input: AdminGrantInput): Promise<UserBilling>;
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

  async getOrder(orderId: string): Promise<BillingOrderSummary | null> {
    return this.orders.get(orderId) || null;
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
    if (!item || params.rawAmountCents + 1 < item.priceCents) {
      throw new EntitlementError(
        400,
        'AMOUNT_MISMATCH',
        'Valor pago diverge do valor do plano selecionado.'
      );
    }

    const current = await this.getBilling(order.uid);
    const { next, aiAdded, humanAdded } = applySkuGrant(current, order.sku);
    this.users.set(order.uid, next);
    this.orders.set(order.id, {
      ...order,
      status: 'approved',
      paymentId: params.paymentId,
      paidAt: new Date().toISOString(),
    });
    this.transactions.set(params.paymentId, {
      status: 'approved',
      orderId: order.id,
      uid: order.uid,
      sku: order.sku,
    });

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
      console.warn('Could not commit credit reservation:', err);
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

  async getOrder(orderId: string): Promise<BillingOrderSummary | null> {
    const snap = await this.db.collection('billingOrders').doc(orderId).get();
    if (!snap.exists) return null;
    return { id: snap.id, ...(snap.data() as Omit<BillingOrderSummary, 'id'>) };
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
      if (!item || params.rawAmountCents + 1 < item.priceCents) {
        throw new EntitlementError(
          400,
          'AMOUNT_MISMATCH',
          'Valor pago diverge do valor do plano selecionado.'
        );
      }

      const now = new Date();
      const userRef = this.db.collection('users').doc(order.uid);
      const userSnap = await tx.get(userRef);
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
          paidAt: now.toISOString(),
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
        processedAt: now.toISOString(),
      });
      tx.set(this.db.collection('creditLedger').doc(`grant_${params.paymentId}`), {
        uid: order.uid,
        kind: item.category === 'ai_pass' ? 'ai' : 'human',
        delta: aiAdded || humanAdded,
        status: 'granted',
        reason: `purchase:${order.sku}`,
        paymentId: params.paymentId,
        createdAt: now.toISOString(),
      });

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
