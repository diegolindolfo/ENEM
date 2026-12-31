import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Sparkles,
  GraduationCap,
  ShieldCheck,
  ArrowRight,
  CreditCard,
  QrCode,
  ArrowLeft,
  Tag,
  X,
  Mic,
  Star,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { usePageMeta } from '../lib/seo';
import {
  BILLING_CATALOG,
  FREE_INITIAL_AI_CREDITS,
  PASS_MONTHLY_AI_CREDITS,
  formatBrl,
  getPlanLabel,
  type BillingSku,
} from '../lib/billing/catalog';
import { track } from '../lib/analytics';
import { PROFESSOR_PROFILE } from '../lib/brand/professor';
import {
  ApiQuotaError,
  createCheckout,
  fetchBillingAvailability,
  fetchBillingMe,
  reconcilePayment,
  resolveClientBilling,
  validateCoupon,
  type ProfessorSlotsAvailability,
  type ValidateCouponResponse,
} from '../services/billing';
import type { UserBilling } from '../types';
import { useToast } from '../components/Toast';
import { LeadCaptureForm } from '../components/LeadCaptureForm';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Alert } from '../components/ui/States';
import { buttonStyles, inputClassName } from '../lib/design/styles';

const LAST_CHECKOUT_SKU_KEY = 'enem_last_checkout_sku';

function readLastCheckoutSku(): string | undefined {
  try {
    return window.sessionStorage.getItem(LAST_CHECKOUT_SKU_KEY) || undefined;
  } catch {
    return undefined;
  }
}

function saveLastCheckoutSku(sku: BillingSku): void {
  try {
    window.sessionStorage.setItem(LAST_CHECKOUT_SKU_KEY, sku);
  } catch {
    // Ignore storage errors
  }
}

function clearLastCheckoutSku(): void {
  try {
    window.sessionStorage.removeItem(LAST_CHECKOUT_SKU_KEY);
  } catch {
    // Ignore storage errors
  }
}

function markPurchaseTracked(key: string): boolean {
  try {
    const storageKey = `enem_purchase_tracked_${key}`;
    if (window.sessionStorage.getItem(storageKey)) return false;
    window.sessionStorage.setItem(storageKey, '1');
    return true;
  } catch {
    return true;
  }
}

export default function Pricing() {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  usePageMeta({
    title: 'Planos e Preços · Correção de Redação ENEM | Disserte',
    description:
      'Escolha como evoluir sua redação do ENEM: plano grátis com 2 correções com IA, plano Prática (30 dias) ou Com Professor com áudio explicativo de até 90s.',
    canonicalPath: '/planos',
  });

  const [billing, setBilling] = useState<UserBilling>(() =>
    resolveClientBilling(userProfile?.billing)
  );
  const [paymentConfigured, setPaymentConfigured] = useState(true);
  const [professorSlots, setProfessorSlots] = useState<ProfessorSlotsAvailability | null>(null);
  const [loadingSku, setLoadingSku] = useState<BillingSku | null>(null);
  const [couponInput, setCouponInput] = useState(() =>
    (searchParams.get('cupom') || '').trim().toUpperCase()
  );
  const [showCouponBox, setShowCouponBox] = useState(() =>
    Boolean((searchParams.get('cupom') || '').trim())
  );
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<ValidateCouponResponse['coupon'] | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [reconcileStatus, setReconcileStatus] = useState<{
    variant: 'success' | 'info' | 'warning' | 'error';
    message: string;
  } | null>(null);
  const trackedPurchaseRef = useRef(false);

  const checkoutState = searchParams.get('checkout');
  const cupomParam = (searchParams.get('cupom') || '').trim().toUpperCase();
  const skuParam = (searchParams.get('sku') || '').trim();
  const anualParam = (searchParams.get('anual') || '').trim();
  const paymentIdParam =
    searchParams.get('payment_id') || searchParams.get('collection_id') || '';

  const annualItem = BILLING_CATALOG.pass_ai_annual;
  const showAnnualOffer =
    !annualItem.hiddenFromStorefront ||
    anualParam === '1' ||
    skuParam === 'pass_ai_annual';

  useEffect(() => {
    setBilling(resolveClientBilling(userProfile?.billing));
  }, [userProfile?.billing]);

  useEffect(() => {
    let active = true;
    fetchBillingAvailability()
      .then((res) => {
        if (!active || !res?.professorSlots) return;
        setProfessorSlots(res.professorSlots);
      })
      .catch(() => {
        // Fallback silencioso caso a API não responda
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    fetchBillingMe()
      .then((res) => {
        if (!active) return;
        setBilling(res.billing);
        setPaymentConfigured(res.paymentConfigured);
      })
      .catch(() => {
        // Fallback silencioso para estado local do perfil
      });
    return () => {
      active = false;
    };
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !cupomParam || appliedCoupon?.code === cupomParam) return;
    let active = true;
    setCouponInput(cupomParam);
    setValidatingCoupon(true);
    setCouponError(null);
    validateCoupon(cupomParam)
      .then((res) => {
        if (!active) return;
        setAppliedCoupon(res.coupon);
      })
      .catch((err) => {
        if (!active) return;
        setAppliedCoupon(null);
        setCouponError(err instanceof Error ? err.message : 'Cupom inválido.');
      })
      .finally(() => {
        if (active) setValidatingCoupon(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser, cupomParam, appliedCoupon?.code]);

  useEffect(() => {
    if (!checkoutState) return;
    if (checkoutState === 'failure') {
      setReconcileStatus({
        variant: 'warning',
        message:
          'O pagamento não foi concluído. Se preferir, tente novamente via Pix na hora ou cartão.',
      });
      return;
    }
    if (checkoutState === 'pending') {
      setReconcileStatus({
        variant: 'info',
        message:
          'Seu pagamento está pendente de compensação. Assim que o Pix ou boleto confirmar, seus créditos serão liberados automaticamente.',
      });
    }
    const hasPaymentId = Boolean(paymentIdParam && paymentIdParam !== 'null');
    if (currentUser && hasPaymentId) {
      reconcilePayment(paymentIdParam)
        .then((res) => {
          setBilling(res.billing);
          if (res.status === 'approved') {
            setReconcileStatus({
              variant: 'success',
              message: res.credited
                ? 'Pagamento aprovado! Seus novos créditos já foram liberados na sua conta.'
                : 'Pagamento confirmado! Seus créditos já estão ativos.',
            });
            if (!trackedPurchaseRef.current && markPurchaseTracked(paymentIdParam)) {
              trackedPurchaseRef.current = true;
              const purchasedSku = skuParam || readLastCheckoutSku();
              track('purchase', { sku: purchasedSku });
              clearLastCheckoutSku();
            }
            const nextParams = new URLSearchParams(searchParams);
            nextParams.delete('payment_id');
            nextParams.delete('collection_id');
            setSearchParams(nextParams, { replace: true });
          }
        })
        .catch(() => {
          // Webhook processa em segundo plano mesmo se conciliação imediata falhar
        });
    } else if (checkoutState === 'success') {
      setReconcileStatus({
        variant: 'success',
        message:
          'Recebemos o retorno do seu pagamento! Seus créditos serão atualizados automaticamente em instantes.',
      });
      if (!hasPaymentId && !trackedPurchaseRef.current && markPurchaseTracked(`return_${skuParam || 'default'}`)) {
        trackedPurchaseRef.current = true;
        const purchasedSku = skuParam || readLastCheckoutSku();
        track('purchase', { sku: purchasedSku });
        clearLastCheckoutSku();
      }
    }
  }, [checkoutState, paymentIdParam, skuParam, currentUser, searchParams, setSearchParams]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    if (!currentUser) {
      navigate(`/login?redirect=${encodeURIComponent(`/planos?cupom=${code}`)}`);
      return;
    }
    setValidatingCoupon(true);
    setCouponError(null);
    try {
      const res = await validateCoupon(code);
      setAppliedCoupon(res.coupon);
      setCouponInput(res.coupon.code);
      showToast(`Cupom ${res.coupon.code} (-${res.coupon.percentOff}%) aplicado!`, 'success');
    } catch (error) {
      setAppliedCoupon(null);
      setCouponError(error instanceof Error ? error.message : 'Cupom inválido ou expirado.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError(null);
    setCouponInput('');
    if (searchParams.has('cupom')) {
      const next = new URLSearchParams(searchParams);
      next.delete('cupom');
      setSearchParams(next, { replace: true });
    }
  };

  const isCouponApplicableToSku = (sku: BillingSku) => {
    if (!appliedCoupon) return false;
    if (!appliedCoupon.applicableSkus || appliedCoupon.applicableSkus.length === 0) return true;
    return appliedCoupon.applicableSkus.includes(sku);
  };

  const getDiscountedPriceCents = (baseCents: number, sku: BillingSku) => {
    if (!appliedCoupon || !isCouponApplicableToSku(sku)) return baseCents;
    return Math.max(100, Math.round((baseCents * (100 - appliedCoupon.percentOff)) / 100));
  };

  const handleBuy = async (sku: BillingSku) => {
    if (!currentUser) {
      const suffix = couponInput.trim()
        ? `?cupom=${encodeURIComponent(couponInput.trim().toUpperCase())}`
        : '';
      navigate(`/login?redirect=${encodeURIComponent(`/planos${suffix}`)}`);
      return;
    }
    setLoadingSku(sku);
    track('checkout_open', { sku, has_coupon: Boolean(appliedCoupon) });
    saveLastCheckoutSku(sku);
    try {
      const couponToSend = appliedCoupon && isCouponApplicableToSku(sku) ? appliedCoupon.code : undefined;
      const { checkoutUrl } = await createCheckout(sku, couponToSend);
      window.location.href = checkoutUrl;
    } catch (error) {
      if (error instanceof ApiQuotaError && error.code === 'PROFESSOR_SLOTS_FULL') {
        setProfessorSlots((prev) =>
          prev
            ? { ...prev, available: 0, used: prev.limit, isFull: true }
            : { limit: 30, used: 30, available: 0, isFull: true }
        );
        fetchBillingAvailability()
          .then((res) => {
            if (res?.professorSlots) setProfessorSlots(res.professorSlots);
          })
          .catch(() => {
            // Ignora falha no refresh
          });
      }
      showToast(
        error instanceof Error ? error.message : 'Não foi possível abrir o checkout.',
        'error'
      );
      setLoadingSku(null);
    }
  };

  const hybridItem = BILLING_CATALOG.combo_hybrid_30d;
  const hybridHasDiscount = Boolean(appliedCoupon && isCouponApplicableToSku('combo_hybrid_30d'));
  const hybridFinalCents = getDiscountedPriceCents(hybridItem.priceCents, 'combo_hybrid_30d');

  const practiceItem = BILLING_CATALOG.pass_ai_30d;
  const practiceHasDiscount = Boolean(appliedCoupon && isCouponApplicableToSku('pass_ai_30d'));
  const practiceFinalCents = getDiscountedPriceCents(practiceItem.priceCents, 'pass_ai_30d');

  const annualHasDiscount = Boolean(appliedCoupon && isCouponApplicableToSku('pass_ai_annual'));
  const annualFinalCents = getDiscountedPriceCents(annualItem.priceCents, 'pass_ai_annual');

  const humanSkus: BillingSku[] = ['human_1', 'human_5', 'human_12'];

  const dashboardPath =
    userProfile?.role === 'admin'
      ? '/admin'
      : userProfile?.role === 'corrector'
      ? '/corrector'
      : '/student';

  const faqs = [
    {
      q: 'Como funciona o plano Com Professor (30 dias)?',
      a: 'É um plano único de 30 dias sem renovação automática: você recebe trilhas de prática, 30 correções com IA para treinar seus rascunhos e 3 correções feitas pelo Prof. Diego Lindolfo com áudio explicativo de até 90 segundos. Os 3 créditos com o professor valem por 12 meses.',
    },
    {
      q: 'Como funciona o áudio explicativo do professor?',
      a: 'Em toda correção com o professor (no plano Com Professor ou na correção avulsa), o Prof. Diego corrige seguindo a matriz oficial do INEP (C1–C5) e grava um áudio curto de até 90 segundos explicando seus pontos fortes e o que ajustar na próxima versão. O retorno chega em até 48 horas úteis com player de áudio (1x, 1.25x, 1.5x).',
    },
    {
      q: 'Como funciona o pagamento via Pix ou Cartão?',
      a: 'O checkout é processado com segurança pelo Mercado Pago. No Pix, o QR Code ou Pix Copia e Cola libera seus créditos na mesma hora. No cartão de crédito, você pode pagar à vista ou parcelar.',
    },
    {
      q: 'Os planos renovam automaticamente no meu cartão?',
      a: 'Não! Todos os planos funcionam com acesso pré-pago, sem cobrança recorrente surpresa. Quando quiser continuar, basta escolher novamente.',
    },
    {
      q: 'Como funciona a garantia de reembolso?',
      a: 'Não gostou? Devolvemos seu dinheiro em até 7 dias, desde que os créditos não tenham sido usados (garantido também pelo Art. 49 do CDC).',
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <BrandLogo to="/" />
          <div className="flex items-center gap-3">
            {currentUser ? (
              <Link
                to={dashboardPath}
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Voltar ao painel
              </Link>
            ) : (
              <>
                <Link
                  to="/login?redirect=/planos"
                  className="text-sm font-semibold text-slate-700 hover:text-[#1d4ed8] transition-colors px-2.5 py-1.5"
                >
                  Entrar
                </Link>
                <Link
                  to="/login?redirect=/planos"
                  className={buttonStyles({ variant: 'primary', size: 'sm' })}
                >
                  Criar conta grátis
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-14">
        {/* Hero */}
        <section className="text-center max-w-3xl mx-auto">
          <Badge
            tone="slate"
            size="md"
            icon={<Sparkles className="w-3.5 h-3.5" />}
            className="bg-[#eff6ff] text-[#1d4ed8] border-blue-200"
          >
            Pix na hora · Cartão · Sem renovação automática
          </Badge>
          <h1 className="mt-4 font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-slate-950">
            Escolha como evoluir sua redação <span className="text-[#1d4ed8]">para o ENEM</span>
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
            Treine toda semana com correção instantânea e receba áudio de até 90s do{' '}
            {PROFESSOR_PROFILE.name} explicando exatamente o que melhorar nas suas redações.
          </p>

          {currentUser && (
            <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-white border border-slate-200 px-5 py-3 shadow-xs text-sm">
              <span className="font-semibold text-slate-700">
                Seu plano:{' '}
                <strong className="text-slate-950">
                  {(billing.plan as string) === 'combo_30d' ||
                  (billing.plan === 'ai_30d' && billing.humanCreditsRemaining > 0)
                    ? 'Com Professor (30 dias)'
                    : getPlanLabel(billing.plan)}
                </strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                |
              </span>
              <Badge tone="slate" className="tabular-nums bg-[#eff6ff] text-[#1d4ed8] border-blue-200">
                IA: {billing.aiCreditsRemaining} créditos
              </Badge>
              <Badge tone="emerald" className="tabular-nums">
                Professor: {billing.humanCreditsRemaining} créditos
              </Badge>
            </div>
          )}
        </section>

        {reconcileStatus && (
          <Alert variant={reconcileStatus.variant}>{reconcileStatus.message}</Alert>
        )}

        {!paymentConfigured && (
          <Alert variant="warning" title="Checkout em modo de configuração">
            As chaves do Mercado Pago ainda não foram configuradas neste servidor. Assim que
            forem adicionadas nas variáveis de ambiente, o botão abrirá o pagamento por Pix e
            cartão normalmente.
          </Alert>
        )}

        {/* Quick decision helper */}
        <section
          aria-label="Como escolher seu plano"
          className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-4xl mx-auto text-sm"
        >
          <div className="rounded-xl bg-white border border-blue-200/90 px-4 py-3">
            <p className="font-semibold text-[#1d4ed8]">Quer evoluir mais rápido?</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Vá de <strong>Com Professor (R$ 54,90)</strong> — trilhas + 30 correções com IA + 3 correções com áudio do professor.
            </p>
          </div>
          <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-3">
            <p className="font-semibold text-slate-900">Quer treinar bastante gastando pouco?</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Vá de <strong>Prática (R$ 24,90)</strong> — trilhas de prática + 30 correções com IA por 30 dias.
            </p>
          </div>
          <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-3">
            <p className="font-semibold text-emerald-800">Quer testar o áudio do professor?</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Comece na <strong>Correção avulsa (R$ 19,90)</strong> — 1ª correção com o professor, crédito válido por 12 meses.
            </p>
          </div>
        </section>

        {/* Compact 10-second comparison table */}
        <section
          aria-labelledby="compare-plans-heading"
          className="max-w-5xl mx-auto rounded-2xl bg-white border border-slate-200/90 overflow-hidden"
        >
          <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="compare-plans-heading" className="text-sm sm:text-base font-semibold text-slate-950">
              Compare em 10 segundos
            </h2>
            <p className="text-xs text-slate-600">
              <span className="md:hidden font-medium text-[#1d4ed8]">Deslize para ver todos → · </span>
              Sem renovação automática · Pix ou cartão
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs sm:text-[13px] border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-700">
                  <th className="py-2.5 px-4 font-semibold w-36">Critério</th>
                  <th className="py-2.5 px-4 font-semibold">Grátis</th>
                  <th className="py-2.5 px-4 font-semibold text-[#1d4ed8] bg-[#eff6ff]/60">
                    {BILLING_CATALOG.combo_hybrid_30d.name}
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    {BILLING_CATALOG.pass_ai_30d.name}
                  </th>
                  <th className="py-2.5 px-4 font-semibold">Avulsa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <th scope="row" className="py-2.5 px-4 font-medium text-slate-900">
                    Para quem é
                  </th>
                  <td className="py-2.5 px-4">Testar a plataforma</td>
                  <td className="py-2.5 px-4 bg-[#eff6ff]/40 font-medium text-slate-900">
                    Evoluir com IA + Prof. Diego
                  </td>
                  <td className="py-2.5 px-4">Treinar volume gastando pouco</td>
                  <td className="py-2.5 px-4">Testar o áudio do professor</td>
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 font-medium text-slate-900">
                    Correções incluídas
                  </th>
                  <td className="py-2.5 px-4 tabular-nums">
                    {FREE_INITIAL_AI_CREDITS} com IA
                  </td>
                  <td className="py-2.5 px-4 bg-[#eff6ff]/40 tabular-nums font-medium text-slate-900">
                    {BILLING_CATALOG.combo_hybrid_30d.aiCreditsGrant} com IA +{' '}
                    {BILLING_CATALOG.combo_hybrid_30d.humanCreditsGrant} com professor + 5 trilhas
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    {PASS_MONTHLY_AI_CREDITS} com IA + 5 trilhas
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    {BILLING_CATALOG.human_1.humanCreditsGrant} com professor
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 font-medium text-slate-900">
                    Prazo de retorno
                  </th>
                  <td className="py-2.5 px-4">~30s (IA)</td>
                  <td className="py-2.5 px-4 bg-[#eff6ff]/40">
                    ~30s (IA) · até 48h úteis (Prof.)
                  </td>
                  <td className="py-2.5 px-4">~30s (IA)</td>
                  <td className="py-2.5 px-4">Até 48h úteis + áudio 90s</td>
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 font-medium text-slate-900">
                    Preço e validade
                  </th>
                  <td className="py-2.5 px-4 tabular-nums font-semibold text-slate-900">
                    R$ 0 · sem cartão
                  </td>
                  <td className="py-2.5 px-4 bg-[#eff6ff]/40 tabular-nums">
                    <span className="font-semibold text-[#1d4ed8]">
                      {BILLING_CATALOG.combo_hybrid_30d.priceFormatted}
                    </span>{' '}
                    · passe 30 dias (créd. prof. 12 meses)
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {BILLING_CATALOG.pass_ai_30d.priceFormatted}
                    </span>{' '}
                    · passe 30 dias
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {BILLING_CATALOG.human_1.priceFormatted}
                    </span>{' '}
                    · crédito válido 12 meses
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Main 3-Plan Storefront: Grátis · Com Professor · Prática */}
        <section aria-labelledby="main-plans-heading" className="space-y-6">
          <div className="sr-only">
            <h2 id="main-plans-heading">Planos principais</h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {/* 1. Grátis */}
            <Card padding="lg" className="flex flex-col justify-between bg-white">
              <div>
                <div className="mb-3 flex flex-col items-start gap-2">
                  <div className="min-h-[24px] flex items-center">
                    <Badge tone="slate">Para começar</Badge>
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-slate-950">Grátis</h3>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  2 correções com IA + diagnóstico das 5 competências e plano de estudo.
                </p>
                <p className="text-4xl font-bold text-slate-950 tabular-nums">R$ 0</p>
                <p className="text-xs text-slate-500 mt-1">sem cartão de crédito · entra em 10s</p>

                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{FREE_INITIAL_AI_CREDITS} correções com IA ao criar sua conta</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Diagnóstico nas 5 competências, como no ENEM</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Plano de estudo personalizado para a próxima redação</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Alerta de citação decorada (repertório de bolso)</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8">
                <Link
                  to={currentUser ? '/student/new-essay' : '/login'}
                  className={buttonStyles({ variant: 'secondary', size: 'lg', fullWidth: true })}
                >
                  {currentUser ? 'Escrever redação' : 'Começar grátis'}
                </Link>
              </div>
            </Card>

            {/* 2. Com Professor (Recomendado) */}
            <Card
              padding="lg"
              className="flex flex-col justify-between border-[#1d4ed8] ring-2 ring-blue-100 shadow-md bg-white"
            >
              <div>
                <div className="mb-3 flex flex-col items-start gap-2">
                  <div className="min-h-[24px] flex flex-wrap items-center gap-2">
                    {hybridHasDiscount && appliedCoupon ? (
                      <Badge tone="emerald">
                        -{appliedCoupon.percentOff}% ({appliedCoupon.code})
                      </Badge>
                    ) : (
                      <Badge
                        tone="slate"
                        icon={<Star className="w-3 h-3 fill-current" />}
                        className="bg-[#eff6ff] text-[#1d4ed8] border-blue-200"
                      >
                        {hybridItem.badge || 'Recomendado'}
                      </Badge>
                    )}
                    <Badge tone="emerald" icon={<Mic className="w-3 h-3" />}>
                      Áudio até 90s
                    </Badge>
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-slate-950">
                    {hybridItem.name}
                  </h3>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  {hybridItem.shortDescription}
                </p>

                {hybridHasDiscount ? (
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-lg font-semibold text-slate-400 line-through tabular-nums">
                      {hybridItem.priceFormatted}
                    </span>
                    <p className="text-4xl font-bold text-emerald-700 tabular-nums">
                      {formatBrl(hybridFinalCents)}
                    </p>
                  </div>
                ) : (
                  <p className="text-4xl font-bold text-slate-950 tabular-nums">
                    {hybridItem.priceFormatted}
                  </p>
                )}
                {hybridItem.installmentsNote && (
                  <p className="text-xs text-slate-500 mt-1">{hybridItem.installmentsNote}</p>
                )}

                <div className="mt-3 rounded-xl bg-[#eff6ff] px-3.5 py-2.5 space-y-0.5">
                  <p className="text-xs font-semibold text-[#1d4ed8]">
                    Separados custariam R$ 84,60 — economia de R$ 29,70
                  </p>
                  <p className="text-xs font-medium text-slate-600">
                    Menos que 1 aula particular
                  </p>
                </div>

                <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                  {hybridItem.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 space-y-3">
                {professorSlots && !professorSlots.isFull && professorSlots.available <= 8 && (
                  <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-3 py-1.5 text-center tabular-nums">
                    Restam {professorSlots.available} de {professorSlots.limit} vagas este mês
                  </p>
                )}

                {professorSlots?.isFull ? (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-amber-50 border border-amber-200/90 px-3.5 py-2.5 text-center">
                      <p className="text-sm font-semibold text-amber-900 tabular-nums">
                        Vagas do mês preenchidas ({professorSlots.used}/{professorSlots.limit})
                      </p>
                    </div>
                    <LeadCaptureForm
                      interest="com_professor_waitlist"
                      title="Entrar na lista de espera"
                      description="Avisamos por e-mail ou WhatsApp assim que abrir vaga no Com Professor."
                      buttonLabel="Entrar na lista de espera"
                      compact
                    />
                  </div>
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={loadingSku === 'combo_hybrid_30d'}
                    disabled={Boolean(loadingSku && loadingSku !== 'combo_hybrid_30d')}
                    onClick={() => handleBuy('combo_hybrid_30d')}
                    iconRight={<ArrowRight className="w-4 h-4" />}
                  >
                    {loadingSku === 'combo_hybrid_30d'
                      ? 'Abrindo Mercado Pago...'
                      : currentUser
                      ? 'Escolher Com Professor'
                      : 'Entrar e ativar'}
                  </Button>
                )}
              </div>
            </Card>

            {/* 3. Prática */}
            <Card padding="lg" className="flex flex-col justify-between bg-white">
              <div>
                <div className="mb-3 flex flex-col items-start gap-2">
                  <div className="min-h-[24px] flex items-center">
                    {practiceHasDiscount && appliedCoupon ? (
                      <Badge tone="emerald">
                        -{appliedCoupon.percentOff}% ({appliedCoupon.code})
                      </Badge>
                    ) : (
                      <Badge tone="slate">Plano de 30 dias</Badge>
                    )}
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-slate-950">
                    {practiceItem.name}
                  </h3>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  {practiceItem.shortDescription}
                </p>

                {practiceHasDiscount ? (
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-lg font-semibold text-slate-400 line-through tabular-nums">
                      {practiceItem.priceFormatted}
                    </span>
                    <p className="text-4xl font-bold text-emerald-700 tabular-nums">
                      {formatBrl(practiceFinalCents)}
                    </p>
                  </div>
                ) : (
                  <p className="text-4xl font-bold text-slate-950 tabular-nums">
                    {practiceItem.priceFormatted}
                  </p>
                )}
                {practiceItem.installmentsNote && (
                  <p className="text-xs text-slate-500 mt-1">{practiceItem.installmentsNote}</p>
                )}

                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  {practiceItem.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  loading={loadingSku === 'pass_ai_30d'}
                  disabled={Boolean(loadingSku && loadingSku !== 'pass_ai_30d')}
                  onClick={() => handleBuy('pass_ai_30d')}
                  iconRight={<ArrowRight className="w-4 h-4" />}
                >
                  {loadingSku === 'pass_ai_30d'
                    ? 'Abrindo Mercado Pago...'
                    : currentUser
                    ? 'Escolher Prática'
                    : 'Entrar e ativar'}
                </Button>
              </div>
            </Card>
          </div>
        </section>

        {/* Optional Campaign Card: Annual Pass (only via ?anual=1 or ?sku=pass_ai_annual) */}
        {showAnnualOffer && (
          <section aria-labelledby="annual-plan-heading">
            <Card padding="lg" className="border-slate-300 bg-white shadow-xs">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {annualHasDiscount && appliedCoupon ? (
                      <Badge tone="emerald">
                        -{appliedCoupon.percentOff}% ({appliedCoupon.code})
                      </Badge>
                    ) : (
                      annualItem.badge && (
                        <Badge tone="slate" className="bg-[#eff6ff] text-[#1d4ed8] border-blue-200">
                          {annualItem.badge}
                        </Badge>
                      )
                    )}
                    <Badge tone="slate">Oferta anual</Badge>
                  </div>
                  <h2
                    id="annual-plan-heading"
                    className="font-serif text-2xl font-semibold text-slate-950"
                  >
                    {annualItem.name}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {annualItem.shortDescription}
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700 pt-1">
                    {annualItem.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-4 rounded-2xl bg-[#f7f8fa] border border-slate-200/90 p-5 space-y-4 text-center lg:text-left">
                  <div>
                    {annualHasDiscount ? (
                      <div className="flex items-baseline justify-center lg:justify-start gap-2.5 flex-wrap">
                        <span className="text-base font-semibold text-slate-400 line-through tabular-nums">
                          {annualItem.priceFormatted}
                        </span>
                        <p className="text-3xl font-bold text-emerald-700 tabular-nums">
                          {formatBrl(annualFinalCents)}
                        </p>
                      </div>
                    ) : (
                      <p className="text-3xl font-bold text-slate-950 tabular-nums">
                        {annualItem.priceFormatted}
                      </p>
                    )}
                    {annualItem.installmentsNote && (
                      <p className="text-xs text-slate-500 mt-1">{annualItem.installmentsNote}</p>
                    )}
                  </div>
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={loadingSku === 'pass_ai_annual'}
                    disabled={Boolean(loadingSku && loadingSku !== 'pass_ai_annual')}
                    onClick={() => handleBuy('pass_ai_annual')}
                    iconRight={<ArrowRight className="w-4 h-4" />}
                  >
                    {loadingSku === 'pass_ai_annual'
                      ? 'Abrindo Mercado Pago...'
                      : currentUser
                      ? 'Ativar plano anual'
                      : 'Entrar e ativar'}
                  </Button>
                </div>
              </div>
            </Card>
          </section>
        )}

        {/* Discreet expandable Coupon Box */}
        <section aria-label="Cupom de desconto" className="text-center">
          {!showCouponBox && !appliedCoupon ? (
            <button
              type="button"
              onClick={() => setShowCouponBox(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1d4ed8] transition-colors cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              Tem um cupom de desconto? Aplicar aqui
            </button>
          ) : (
            <Card padding="md" className="max-w-2xl mx-auto text-left">
              <form
                onSubmit={handleApplyCoupon}
                className="flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-slate-800 shrink-0">
                  <Tag className="w-4 h-4 text-[#1d4ed8]" aria-hidden="true" />
                  <span>Cupom de desconto</span>
                </div>
                <div className="flex flex-1 gap-2">
                  <input
                    id="promo-coupon-code"
                    name="couponCode"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Ex: ENEM20"
                    aria-label="Código do cupom promocional"
                    disabled={validatingCoupon || Boolean(appliedCoupon)}
                    maxLength={24}
                    className={`${inputClassName} flex-1 uppercase`}
                  />
                  {appliedCoupon ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleRemoveCoupon}
                      iconLeft={<X className="w-4 h-4" />}
                    >
                      Remover
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      variant="primary"
                      loading={validatingCoupon}
                      disabled={!couponInput.trim()}
                    >
                      Aplicar
                    </Button>
                  )}
                </div>
              </form>

              {appliedCoupon && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>
                    Cupom <strong>{appliedCoupon.code}</strong> ativo: -{appliedCoupon.percentOff}% de
                    desconto
                    {appliedCoupon.description ? ` · ${appliedCoupon.description}` : ''}.
                  </span>
                </div>
              )}

              {!currentUser && cupomParam && !appliedCoupon && !couponError && (
                <p className="mt-2.5 text-xs font-medium text-[#1d4ed8]">
                  Entre com sua conta Google para validar e aplicar o cupom{' '}
                  <strong>{cupomParam}</strong> no checkout.
                </p>
              )}

              {couponError && (
                <p className="mt-2.5 text-xs font-semibold text-rose-700" role="alert">
                  {couponError}
                </p>
              )}
            </Card>
          )}
        </section>

        {/* Section 2: Correção avulsa com o professor */}
        <section aria-labelledby="human-plans-heading" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 mb-1">
                Áudio explicativo de até 90s · Retorno em até 48h úteis
              </p>
              <h2
                id="human-plans-heading"
                className="font-serif text-2xl sm:text-3xl font-semibold text-slate-950 flex items-center gap-2.5"
              >
                <GraduationCap className="w-7 h-7 text-emerald-600 shrink-0" aria-hidden="true" />
                Correção avulsa com o professor
              </h2>
            </div>
            <p className="text-sm text-slate-600">
              {PROFESSOR_PROFILE.name} corrige seguindo a matriz oficial do INEP (C1–C5). Créditos válidos por 12 meses.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {humanSkus.map((sku) => {
              const item = BILLING_CATALOG[sku];
              const isEntryDoor = sku === 'human_1';
              const hasDiscount = Boolean(appliedCoupon && isCouponApplicableToSku(sku));
              const finalCents = getDiscountedPriceCents(item.priceCents, sku);
              return (
                <Card
                  key={sku}
                  padding="lg"
                  className={`flex flex-col justify-between bg-white ${
                    isEntryDoor ? 'border-emerald-500 ring-2 ring-emerald-100 shadow-md' : ''
                  }`}
                >
                  <div>
                    <div className="mb-2 flex flex-col items-start gap-2">
                      <div className="min-h-[22px] flex items-center">
                        {hasDiscount && appliedCoupon ? (
                          <Badge tone="emerald">
                            -{appliedCoupon.percentOff}% ({appliedCoupon.code})
                          </Badge>
                        ) : (
                          item.badge && <Badge tone="emerald">{item.badge}</Badge>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{item.name}</h3>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed mb-5">
                      {item.shortDescription}
                    </p>
                    {hasDiscount ? (
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <span className="text-base font-semibold text-slate-400 line-through tabular-nums">
                          {item.priceFormatted}
                        </span>
                        <p className="text-3xl font-bold text-emerald-700 tabular-nums">
                          {formatBrl(finalCents)}
                        </p>
                      </div>
                    ) : (
                      <p className="text-3xl font-bold text-slate-950 tabular-nums">
                        {item.priceFormatted}
                      </p>
                    )}
                    {item.installmentsNote && (
                      <p className="text-xs text-slate-500 mt-1">{item.installmentsNote}</p>
                    )}

                    {isEntryDoor && (
                      <p className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200/80 px-3 py-2 text-xs font-semibold text-emerald-800">
                        1ª correção com o professor por R$ 19,90 — experimente o áudio de até 90s
                      </p>
                    )}

                    <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                      {item.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8">
                    <Button
                      variant={isEntryDoor ? 'primary' : 'secondary'}
                      size="lg"
                      fullWidth
                      loading={loadingSku === sku}
                      disabled={Boolean(loadingSku && loadingSku !== sku)}
                      onClick={() => handleBuy(sku)}
                      iconRight={<ArrowRight className="w-4 h-4" />}
                    >
                      {loadingSku === sku
                        ? 'Abrindo Mercado Pago...'
                        : currentUser
                        ? isEntryDoor
                          ? 'Garantir 1ª correção'
                          : 'Comprar pacote'
                        : 'Entrar e comprar'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Trust strip */}
        <section className="rounded-2xl bg-white border border-slate-200/90 p-6 grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
          <div className="flex items-start gap-3">
            <QrCode className="w-5 h-5 text-[#1d4ed8] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-slate-900">Pix instantâneo</p>
              <p className="text-slate-600 text-xs mt-0.5">
                Pagou, liberou na hora sem esperar compensação bancária.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CreditCard className="w-5 h-5 text-[#1d4ed8] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-slate-900">Cartão de crédito</p>
              <p className="text-slate-600 text-xs mt-0.5">
                Checkout seguro processado diretamente pelo Mercado Pago.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-slate-900">Garantia de 7 dias</p>
              <p className="text-slate-600 text-xs mt-0.5">
                Não gostou? Devolvemos seu dinheiro em até 7 dias, desde que os créditos não tenham sido usados.
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq-heading" className="max-w-3xl mx-auto space-y-4">
          <h2 id="faq-heading" className="font-serif text-2xl sm:text-3xl font-semibold text-slate-950 text-center mb-6">
            Dúvidas frequentes sobre planos e pagamento
          </h2>
          <div className="space-y-3">
            {faqs.map((faq) => (
              <Card key={faq.q} padding="md">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">{faq.q}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{faq.a}</p>
              </Card>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
