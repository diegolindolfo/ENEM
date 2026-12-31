import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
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
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Alert } from '../components/ui/States';
import { buttonStyles, inputClassName } from '../lib/design/styles';

const LAST_CHECKOUT_SKU_KEY = 'enem_last_checkout_sku';

type HumanPackSku = 'human_1' | 'human_5' | 'human_12';

const HUMAN_PACK_OPTIONS: ReadonlyArray<{
  sku: HumanPackSku;
  title: string;
  meta: string;
  ctaLabel: string;
  discountBadge?: string;
}> = [
  {
    sku: 'human_1',
    title: '1 correção avulsa',
    meta: 'Válida por 12 meses',
    ctaLabel: 'Comprar 1 correção avulsa',
  },
  {
    sku: 'human_5',
    title: '5 correções',
    meta: 'R$ 15,98 / redação',
    ctaLabel: 'Comprar pacote de 5 correções',
    discountBadge: '-20%',
  },
  {
    sku: 'human_12',
    title: '12 correções',
    meta: 'R$ 13,32 / redação',
    ctaLabel: 'Comprar pacote de 12 correções',
    discountBadge: '-33%',
  },
];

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
  const location = useLocation();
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
  const [selectedHumanSku, setSelectedHumanSku] = useState<HumanPackSku>('human_1');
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
    const hashId = location.hash.replace(/^#/, '');
    if (['plano-gratis', 'plano-pratica', 'plano-professor', 'avulsas'].includes(hashId)) {
      requestAnimationFrame(() => {
        document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [location.hash]);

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

  const selectedHumanOption =
    HUMAN_PACK_OPTIONS.find((opt) => opt.sku === selectedHumanSku) || HUMAN_PACK_OPTIONS[0];

  const dashboardPath =
    userProfile?.role === 'admin'
      ? '/admin'
      : userProfile?.role === 'corrector'
      ? '/corrector'
      : '/student';

  const comparisonTable = (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-left text-xs sm:text-[13px] border-collapse">
        <thead>
          <tr className="bg-stone-50 border-b border-stone-200 text-slate-700">
            <th className="py-2.5 px-4 font-semibold w-44">Recurso</th>
            <th className="py-2.5 px-4 font-semibold">Grátis</th>
            <th className="py-2.5 px-4 font-semibold">Prática</th>
            <th className="py-2.5 px-4 font-semibold text-[#1d4ed8] bg-[#eff6ff]/60">
              Com Professor
            </th>
            <th className="py-2.5 px-4 font-semibold">Avulsa</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 text-slate-700">
          <tr>
            <th scope="row" className="py-2.5 px-4 font-medium text-slate-900">
              Correções com IA
            </th>
            <td className="py-2.5 px-4 tabular-nums">{FREE_INITIAL_AI_CREDITS}</td>
            <td className="py-2.5 px-4 tabular-nums">{PASS_MONTHLY_AI_CREDITS}</td>
            <td className="py-2.5 px-4 bg-[#eff6ff]/40 font-semibold text-slate-900 tabular-nums">
              {PASS_MONTHLY_AI_CREDITS}
            </td>
            <td className="py-2.5 px-4 text-slate-400">—</td>
          </tr>
          <tr>
            <th scope="row" className="py-2.5 px-4 font-medium text-slate-900">
              Prof. Diego + áudio 90s
            </th>
            <td className="py-2.5 px-4 text-slate-400">—</td>
            <td className="py-2.5 px-4 text-slate-400">—</td>
            <td className="py-2.5 px-4 bg-[#eff6ff]/40 font-semibold text-slate-900 tabular-nums">
              3 (em até 48h úteis)
            </td>
            <td className="py-2.5 px-4 tabular-nums">1, 5 ou 12</td>
          </tr>
          <tr>
            <th scope="row" className="py-2.5 px-4 font-medium text-slate-900">
              5 trilhas de prática
            </th>
            <td className="py-2.5 px-4">1ª etapa</td>
            <td className="py-2.5 px-4">Todas</td>
            <td className="py-2.5 px-4 bg-[#eff6ff]/40 font-semibold text-slate-900">Todas</td>
            <td className="py-2.5 px-4 text-slate-400">—</td>
          </tr>
          <tr>
            <th scope="row" className="py-2.5 px-4 font-medium text-slate-900">
              Foto, checklist e corretor
            </th>
            <td className="py-2.5 px-4">Sim</td>
            <td className="py-2.5 px-4">Sim</td>
            <td className="py-2.5 px-4 bg-[#eff6ff]/40 font-semibold text-slate-900">Sim</td>
            <td className="py-2.5 px-4">Envio por foto</td>
          </tr>
          <tr>
            <th scope="row" className="py-2.5 px-4 font-medium text-slate-900">
              Validade
            </th>
            <td className="py-2.5 px-4">Sem expirar</td>
            <td className="py-2.5 px-4">30 dias</td>
            <td className="py-2.5 px-4 bg-[#eff6ff]/40">
              30 dias (créd. prof. 12 meses)
            </td>
            <td className="py-2.5 px-4">12 meses</td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  const faqs = [
    {
      q: 'O que acontece depois dos 30 dias?',
      a: 'Nada é cobrado ou renovado automaticamente. Ao fim dos 30 dias, o acesso completo às trilhas e o saldo mensal de IA são encerrados, mas todas as suas redações, notas e correções continuam salvas. Créditos com o Prof. Diego seguem válidos por 12 meses.',
    },
    {
      q: 'Como funciona o áudio explicativo do professor?',
      a: `Em toda correção com o professor (no plano Com Professor ou nos pacotes avulsos), o ${PROFESSOR_PROFILE.name} corrige na matriz oficial do INEP (C1–C5) e grava um áudio curto de até 90 segundos explicando seus acertos e o que ajustar. O retorno chega em até 48 horas úteis.`,
    },
    {
      q: 'Como funciona o pagamento via Pix ou cartão?',
      a: 'O checkout é processado com segurança pelo Mercado Pago. No Pix, seus créditos são liberados na mesma hora. No cartão de crédito, você pode pagar à vista ou parcelar em até 12x.',
    },
    {
      q: 'Os planos renovam automaticamente?',
      a: 'Não. Todos os planos são pré-pagos e sem cobrança recorrente. Quando quiser continuar, basta escolher novamente.',
    },
    {
      q: 'Como funciona a garantia de reembolso?',
      a: 'Você tem direito a reembolso integral em até 7 dias corridos após a compra, caso os créditos não tenham sido usados (Art. 49 do CDC).',
    },
  ];

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-stone-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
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

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-12 sm:pt-9 sm:pb-16 space-y-5 sm:space-y-10">
        {/* Hero compacto para os cards entrarem na 1ª dobra do desktop */}
        <section className="text-center max-w-2xl mx-auto">
          <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-slate-950">
            Escolha como evoluir sua redação no ENEM
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
            Acesso pré-pago sem renovação automática · Pix na hora ou cartão em até 12x.
          </p>

          {currentUser && (
            <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2.5 rounded-full bg-white border border-stone-200 px-4 py-1.5 text-xs sm:text-sm">
              <span className="font-medium text-slate-700">
                Plano atual:{' '}
                <strong className="text-slate-950">{getPlanLabel(billing.plan)}</strong>
              </span>
              <span className="text-stone-300" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-[#1d4ed8] tabular-nums">
                IA {billing.aiCreditsRemaining}
              </span>
              <span className="text-stone-300" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                Prof. {billing.humanCreditsRemaining}
              </span>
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

        {/* Resumo clicável das 4 opções no mobile para ver tudo na 1ª dobra */}
        <nav
          aria-label="Opções de planos"
          className="md:hidden grid grid-cols-2 gap-2"
        >
          {[
            { href: '#plano-gratis', label: 'Grátis', price: 'R$ 0', accent: false },
            { href: '#plano-pratica', label: 'Prática', price: 'R$ 24,90', accent: false },
            { href: '#plano-professor', label: 'Com Prof.', price: 'R$ 54,90', accent: true },
            { href: '#avulsas', label: 'Avulsa', price: 'R$ 19,90', accent: false },
          ].map((opt) => (
            <a
              key={opt.href}
              href={opt.href}
              onClick={(e) => {
                e.preventDefault();
                const id = opt.href.slice(1);
                document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                opt.accent
                  ? 'border-[#1d4ed8]/60 bg-[#f8faff] text-[#1e40af]'
                  : 'border-stone-200 bg-white text-slate-800 hover:border-stone-300'
              }`}
            >
              <span className="font-semibold truncate">{opt.label}</span>
              <span className="font-serif text-sm font-semibold tabular-nums shrink-0 text-slate-950">
                {opt.price}
              </span>
            </a>
          ))}
        </nav>

        {/* Bloco 1: Planos de 30 dias em ordem crescente (Grátis → Prática → Com Professor) */}
        <section aria-labelledby="main-plans-heading">
          <h2 id="main-plans-heading" className="sr-only">
            Planos principais
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 items-stretch">
            {/* 1. Grátis */}
            <div
              id="plano-gratis"
              className="scroll-mt-20 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 flex flex-col justify-between"
            >
              <div>
                <h3 className="text-base font-semibold text-slate-950">Grátis</h3>
                <p className="mt-0.5 text-sm text-slate-600">Para testar a plataforma</p>

                <p className="mt-3 sm:mt-4 font-serif text-3xl sm:text-4xl font-semibold text-slate-950 tabular-nums">
                  R$ 0
                </p>
                <p className="mt-0.5 sm:mt-1 text-xs text-slate-500">Sem cartão de crédito</p>

                <ul className="mt-4 sm:mt-5 space-y-1.5 sm:space-y-2 text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{FREE_INITIAL_AI_CREDITS} correções completas com IA</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>Diagnóstico nas 5 competências (C1–C5) e plano de estudo</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>1ª etapa grátis de cada uma das 5 trilhas</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>Alerta de citação decorada</span>
                  </li>
                </ul>
              </div>

              <div className="mt-5 sm:mt-6">
                <Link
                  to={currentUser ? '/student/new-essay' : '/login'}
                  className={buttonStyles({ variant: 'secondary', size: 'lg', fullWidth: true })}
                >
                  {currentUser ? 'Escrever redação' : 'Começar grátis'}
                </Link>
              </div>
            </div>

            {/* 2. Prática */}
            <div
              id="plano-pratica"
              className="scroll-mt-20 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-950">{practiceItem.name}</h3>
                  {practiceHasDiscount && appliedCoupon && (
                    <Badge tone="emerald">
                      -{appliedCoupon.percentOff}% ({appliedCoupon.code})
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 sm:mt-1 text-sm text-slate-600">
                  Para treinar volume toda semana gastando pouco
                </p>

                <div className="mt-3 sm:mt-4 flex items-baseline gap-2.5 flex-wrap">
                  {practiceHasDiscount ? (
                    <>
                      <span className="text-base font-semibold text-slate-400 line-through tabular-nums">
                        {practiceItem.priceFormatted}
                      </span>
                      <p className="font-serif text-3xl sm:text-4xl font-semibold text-emerald-700 tabular-nums">
                        {formatBrl(practiceFinalCents)}
                      </p>
                    </>
                  ) : (
                    <p className="font-serif text-3xl sm:text-4xl font-semibold text-slate-950 tabular-nums">
                      {practiceItem.priceFormatted}
                    </p>
                  )}
                </div>
                <p className="mt-0.5 sm:mt-1 text-xs text-slate-500">
                  {practiceItem.installmentsNote || 'Passe de 30 dias · sem renovação automática'}
                </p>

                <ul className="mt-4 sm:mt-5 space-y-1.5 sm:space-y-2 text-sm text-slate-700">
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

              <div className="mt-5 sm:mt-6 space-y-2.5">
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
                    : 'Escolher Prática'}
                </Button>
                {!currentUser && (
                  <p className="text-center text-xs text-slate-500">
                    Acesso rápido com Google
                  </p>
                )}
              </div>
            </div>

            {/* 3. Com Professor (único destaque editorial) */}
            <div
              id="plano-professor"
              className="scroll-mt-20 rounded-2xl border-2 border-[#1d4ed8] bg-[#f8faff] p-5 sm:p-6 flex flex-col justify-between shadow-sm"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-950 inline-flex items-center gap-1.5">
                    <Star
                      className="w-4 h-4 text-[#1d4ed8] fill-[#1d4ed8] shrink-0"
                      aria-hidden="true"
                    />
                    {hybridItem.name}
                  </h3>
                  {hybridHasDiscount && appliedCoupon ? (
                    <Badge tone="emerald">
                      -{appliedCoupon.percentOff}% ({appliedCoupon.code})
                    </Badge>
                  ) : (
                    <span className="text-xs font-semibold text-[#1d4ed8]">
                      {hybridItem.badge || 'Mais escolhido'}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 sm:mt-1 text-sm text-slate-600">
                  Treine com IA e valide com o {PROFESSOR_PROFILE.shortName}
                </p>

                <div className="mt-3 sm:mt-4 flex items-baseline gap-2.5 flex-wrap">
                  {hybridHasDiscount ? (
                    <>
                      <span className="text-base font-semibold text-slate-400 line-through tabular-nums">
                        {hybridItem.priceFormatted}
                      </span>
                      <p className="font-serif text-3xl sm:text-4xl font-semibold text-emerald-700 tabular-nums">
                        {formatBrl(hybridFinalCents)}
                      </p>
                    </>
                  ) : (
                    <p className="font-serif text-3xl sm:text-4xl font-semibold text-slate-950 tabular-nums">
                      {hybridItem.priceFormatted}
                    </p>
                  )}
                </div>
                <p className="mt-0.5 sm:mt-1 text-xs text-slate-600">
                  {hybridItem.installmentsNote || 'Passe de 30 dias · sem renovação automática'}
                </p>

                <p className="mt-3 rounded-xl bg-[#eff6ff] border border-blue-200/70 px-3 py-2 text-xs text-[#1e40af] tabular-nums">
                  <span className="whitespace-nowrap">Prática (R$&nbsp;24,90)</span> +{' '}
                  <span className="whitespace-nowrap">3 avulsas (R$&nbsp;59,70)</span> ={' '}
                  <span className="whitespace-nowrap">R$&nbsp;84,60</span> ·{' '}
                  <strong className="whitespace-nowrap">Economize R$&nbsp;29,70</strong>
                </p>

                <ul className="mt-4 space-y-1.5 sm:space-y-2 text-sm text-slate-800">
                  {hybridItem.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-[#1d4ed8] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 sm:mt-6 space-y-2.5">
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
                  <>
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
                        : 'Escolher Com Professor'}
                    </Button>
                    {!currentUser && (
                      <p className="text-center text-xs text-slate-500">
                        Acesso rápido com Google
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Oferta anual opcional (apenas via ?anual=1 ou ?sku=pass_ai_annual) */}
        {showAnnualOffer && (
          <section aria-labelledby="annual-plan-heading">
            <div className="rounded-2xl border border-stone-300 bg-white p-6">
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

                <div className="lg:col-span-4 rounded-2xl bg-[#f6f4ef] border border-stone-200 p-5 space-y-4 text-center lg:text-left">
                  <div>
                    {annualHasDiscount ? (
                      <div className="flex items-baseline justify-center lg:justify-start gap-2.5 flex-wrap">
                        <span className="text-base font-semibold text-slate-400 line-through tabular-nums">
                          {annualItem.priceFormatted}
                        </span>
                        <p className="font-serif text-3xl font-semibold text-emerald-700 tabular-nums">
                          {formatBrl(annualFinalCents)}
                        </p>
                      </div>
                    ) : (
                      <p className="font-serif text-3xl font-semibold text-slate-950 tabular-nums">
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
                      : 'Ativar plano anual'}
                  </Button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Bloco 2: Correções avulsas com o Prof. Diego (card unificado com seletor 1 / 5 / 12) */}
        <section
          id="avulsas"
          aria-labelledby="human-plans-heading"
          className="scroll-mt-20 rounded-2xl bg-white border border-stone-200 p-5 sm:p-7"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-6 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                Áudio explicativo de até 90s
              </div>
              <h2
                id="human-plans-heading"
                className="font-serif text-2xl font-semibold tracking-tight text-slate-950"
              >
                Prefere só a correção do professor?
              </h2>
              <ul className="space-y-2 text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>Correção linha a linha na matriz INEP (C1–C5)</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Áudio do {PROFESSOR_PROFILE.shortName} em até 48h úteis
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>Créditos válidos por 12 meses</span>
                </li>
              </ul>
              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                Não inclui trilhas nem correções com IA — ideal para testar o professor ou reforçar
                seu saldo.
              </p>
            </div>

            <div className="lg:col-span-6 space-y-3.5">
              <div
                role="radiogroup"
                aria-label="Quantidade de correções avulsas com o professor"
                className="space-y-2"
              >
                {HUMAN_PACK_OPTIONS.map((opt) => {
                  const item = BILLING_CATALOG[opt.sku];
                  const selected = selectedHumanSku === opt.sku;
                  const hasDiscount = Boolean(appliedCoupon && isCouponApplicableToSku(opt.sku));
                  const finalCents = getDiscountedPriceCents(item.priceCents, opt.sku);

                  return (
                    <button
                      key={opt.sku}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSelectedHumanSku(opt.sku)}
                      className={`w-full rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                        selected
                          ? 'border-[#1d4ed8] bg-[#eff6ff]/60'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            selected ? 'border-[#1d4ed8]' : 'border-stone-300'
                          }`}
                        >
                          {selected && <span className="w-2 h-2 rounded-full bg-[#1d4ed8]" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-950">
                              {opt.title}
                            </span>
                            {opt.discountBadge && (
                              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 rounded-full px-2 py-0.5 tabular-nums">
                                {opt.discountBadge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 tabular-nums">{opt.meta}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {hasDiscount ? (
                          <div className="flex flex-col items-end">
                            <span className="text-[11px] text-slate-400 line-through tabular-nums">
                              {item.priceFormatted}
                            </span>
                            <span className="font-serif text-lg font-semibold text-emerald-700 tabular-nums">
                              {formatBrl(finalCents)}
                            </span>
                          </div>
                        ) : (
                          <span className="font-serif text-lg font-semibold text-slate-950 tabular-nums">
                            {item.priceFormatted}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <Button
                variant="secondary"
                size="lg"
                fullWidth
                loading={loadingSku === selectedHumanSku}
                disabled={Boolean(loadingSku && loadingSku !== selectedHumanSku)}
                onClick={() => handleBuy(selectedHumanSku)}
                iconRight={<ArrowRight className="w-4 h-4" />}
              >
                {loadingSku === selectedHumanSku
                  ? 'Abrindo Mercado Pago...'
                  : selectedHumanOption.ctaLabel}
              </Button>
            </div>
          </div>
        </section>

        {/* Cupom de desconto discreto */}
        <section aria-label="Cupom de desconto" className="text-center">
          {!showCouponBox && !appliedCoupon ? (
            <button
              type="button"
              onClick={() => setShowCouponBox(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1d4ed8] transition-colors cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              Tem um cupom de desconto?
            </button>
          ) : (
            <div className="max-w-xl mx-auto rounded-2xl bg-white border border-stone-200 p-4 text-left">
              <form
                onSubmit={handleApplyCoupon}
                className="flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 shrink-0">
                  <Tag className="w-4 h-4 text-[#1d4ed8]" aria-hidden="true" />
                  <span>Cupom</span>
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
                    Cupom <strong>{appliedCoupon.code}</strong> ativo: -{appliedCoupon.percentOff}%
                    {appliedCoupon.description ? ` · ${appliedCoupon.description}` : ''}.
                  </span>
                </div>
              )}

              {!currentUser && cupomParam && !appliedCoupon && !couponError && (
                <p className="mt-2.5 text-xs font-medium text-[#1d4ed8]">
                  Entre com sua conta Google para aplicar o cupom <strong>{cupomParam}</strong>.
                </p>
              )}

              {couponError && (
                <p className="mt-2.5 text-xs font-semibold text-rose-700" role="alert">
                  {couponError}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Bloco 3: Tabela comparativa após os cards (recolhível no mobile) */}
        <section aria-labelledby="compare-plans-heading">
          <div className="hidden md:block rounded-2xl bg-white border border-stone-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stone-100">
              <h2 id="compare-plans-heading" className="text-sm font-semibold text-slate-950">
                Compare o que está incluído
              </h2>
            </div>
            {comparisonTable}
          </div>

          <details className="md:hidden group rounded-2xl bg-white border border-stone-200 overflow-hidden">
            <summary className="cursor-pointer list-none px-5 py-4 font-semibold text-sm text-slate-950 flex items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <span>Comparar todos os planos</span>
              <span
                className="text-[#1d4ed8] text-xl font-normal transition-transform duration-200 group-open:rotate-45 shrink-0"
                aria-hidden="true"
              >
                +
              </span>
            </summary>
            <div className="border-t border-stone-100">{comparisonTable}</div>
          </details>
        </section>

        {/* Bloco 4: Faixa de confiança + FAQ em acordeão */}
        <section className="rounded-2xl bg-white border border-stone-200 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="flex items-start gap-3">
            <QrCode className="w-5 h-5 text-[#1d4ed8] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-slate-900">Pix na hora</p>
              <p className="text-slate-600 text-xs mt-0.5">
                Liberação imediata sem esperar compensação.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CreditCard className="w-5 h-5 text-[#1d4ed8] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-slate-900">Cartão em até 12x</p>
              <p className="text-slate-600 text-xs mt-0.5">
                Checkout seguro pelo Mercado Pago.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-slate-900">Garantia de 7 dias</p>
              <p className="text-slate-600 text-xs mt-0.5">
                Reembolso integral em até 7 dias corridos caso os créditos não tenham sido usados
                (Art. 49 do CDC).
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="faq-heading" className="max-w-3xl mx-auto pt-2">
          <h2
            id="faq-heading"
            className="font-serif text-2xl font-semibold tracking-tight text-slate-950 mb-4"
          >
            Perguntas frequentes
          </h2>
          <div className="divide-y divide-stone-200 border-t border-b border-stone-200">
            {faqs.map((faq) => (
              <details key={faq.q} className="group py-4">
                <summary className="cursor-pointer list-none font-semibold text-sm sm:text-base text-slate-950 flex items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                  <span>{faq.q}</span>
                  <span
                    className="text-[#1d4ed8] text-xl font-normal transition-transform duration-200 group-open:rotate-45 shrink-0"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed pr-6">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
