import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import {
  BILLING_CATALOG,
  FREE_INITIAL_AI_CREDITS,
  formatBrl,
  getPlanLabel,
  type BillingSku,
} from '../lib/billing/catalog';
import { PROFESSOR_PROFILE } from '../lib/brand/professor';
import {
  createCheckout,
  fetchBillingMe,
  reconcilePayment,
  resolveClientBilling,
  validateCoupon,
  type ValidateCouponResponse,
} from '../services/billing';
import type { UserBilling } from '../types';
import { useToast } from '../components/Toast';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Alert } from '../components/ui/States';
import { buttonStyles, inputClassName } from '../lib/design/styles';

export default function Pricing() {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [billing, setBilling] = useState<UserBilling>(() =>
    resolveClientBilling(userProfile?.billing)
  );
  const [paymentConfigured, setPaymentConfigured] = useState(true);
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

  const checkoutState = searchParams.get('checkout');
  const cupomParam = (searchParams.get('cupom') || '').trim().toUpperCase();
  const paymentIdParam =
    searchParams.get('payment_id') || searchParams.get('collection_id') || '';

  useEffect(() => {
    setBilling(resolveClientBilling(userProfile?.billing));
  }, [userProfile?.billing]);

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
    if (currentUser && paymentIdParam && paymentIdParam !== 'null') {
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
    }
  }, [checkoutState, paymentIdParam, currentUser, searchParams, setSearchParams]);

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
    try {
      const couponToSend = appliedCoupon && isCouponApplicableToSku(sku) ? appliedCoupon.code : undefined;
      const { checkoutUrl } = await createCheckout(sku, couponToSend);
      window.location.href = checkoutUrl;
    } catch (error) {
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

  const aiSkus: BillingSku[] = ['pass_ai_30d', 'pass_ai_annual'];
  const humanSkus: BillingSku[] = ['human_1', 'human_5', 'human_12'];

  const dashboardPath =
    userProfile?.role === 'admin'
      ? '/admin'
      : userProfile?.role === 'corrector'
      ? '/corrector'
      : '/student';

  const faqs = [
    {
      q: 'Como funciona o Combo Híbrido ENEM · 30 dias?',
      a: 'Você recebe 30 correções com IA auditável (30 dias) para testar rascunhos e corrigir deslizes antes de enviar + 3 créditos de correção humana com o Prof. Diego Lindolfo (com áudio explicativo de até 90s). Os 3 créditos humanos valem por 12 meses.',
    },
    {
      q: 'Como funciona o áudio explicativo do professor?',
      a: 'Em toda correção humana (no Combo Híbrido ou nos pacotes avulsos), o professor grava um áudio curto de até 90 segundos comentando seus pontos fortes e o que ajustar na próxima versão. O player aparece dentro do espelho da redação com ajuste de velocidade (1x, 1.25x, 1.5x).',
    },
    {
      q: 'Como funciona o pagamento via Pix ou Cartão?',
      a: 'O checkout é processado com segurança pelo Mercado Pago. No Pix, o QR Code ou Pix Copia e Cola libera seus créditos na mesma hora. No cartão, você pode parcelar o passe anual ou os pacotes em até 12x.',
    },
    {
      q: 'O Passe ou o Combo renova automaticamente no meu cartão?',
      a: 'Não! Todos os planos funcionam como passe pré-pago sem cobrança recorrente surpresa. Quando quiser continuar, basta renovar com 1 clique.',
    },
    {
      q: 'Existe garantia de reembolso?',
      a: 'Sim. Conforme o Código de Defesa do Consumidor (Art. 49), você tem até 7 dias corridos após a compra para solicitar reembolso caso não fique satisfeito e não tenha consumido o pacote contratado.',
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
            Pix na hora · Cartão em até 12x · Sem fidelidade
          </Badge>
          <h1 className="mt-4 font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-slate-950">
            Escolha como evoluir sua redação rumo aos <span className="text-[#1d4ed8]">900+</span>
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
            Treine toda semana com correção rápida na hora e receba áudio de até 90s do{' '}
            {PROFESSOR_PROFILE.name} explicando exatamente o que melhorar nas suas redações.
          </p>

          {currentUser && (
            <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-white border border-slate-200 px-5 py-3 shadow-xs text-sm">
              <span className="font-semibold text-slate-700">
                Seu plano: <strong className="text-slate-950">{getPlanLabel(billing.plan)}</strong>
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
        <section aria-label="Como escolher seu plano" className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-4xl mx-auto text-sm">
          <div className="rounded-xl bg-white border border-blue-200/90 px-4 py-3">
            <p className="font-semibold text-[#1d4ed8]">Quer subir de nota mais rápido?</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Vá de <strong>Combo Híbrido (R$ 54,90)</strong> — IA para treinar + 3 revisões com áudio do professor.
            </p>
          </div>
          <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-3">
            <p className="font-semibold text-slate-900">Quer treinar muito gastando pouco?</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Vá de <strong>Passe IA (R$ 24,90)</strong> — 30 correções completas por 30 dias.
            </p>
          </div>
          <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-3">
            <p className="font-semibold text-emerald-800">Quer só o olhar do professor?</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Escolha um <strong>Pacote Humano</strong> — créditos que valem por 12 meses.
            </p>
          </div>
        </section>

        {/* Spotlight: Hybrid Combo */}
        <section aria-labelledby="hybrid-plan-heading">
          <Card
            padding="lg"
            className="border-[#1d4ed8] ring-2 ring-blue-100 shadow-md bg-white overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {hybridHasDiscount && appliedCoupon ? (
                    <Badge tone="emerald">
                      -{appliedCoupon.percentOff}% ({appliedCoupon.code})
                    </Badge>
                  ) : (
                    hybridItem.badge && (
                      <Badge tone="slate" className="bg-[#eff6ff] text-[#1d4ed8] border-blue-200">
                        {hybridItem.badge}
                      </Badge>
                    )
                  )}
                  <Badge tone="emerald" icon={<Mic className="w-3 h-3" />}>
                    Com áudio do professor
                  </Badge>
                </div>

                <div>
                  <h2
                    id="hybrid-plan-heading"
                    className="font-serif text-2xl sm:text-3xl font-semibold text-slate-950"
                  >
                    {hybridItem.name}
                  </h2>
                  <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
                    {hybridItem.shortDescription}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-700 bg-[#f7f8fa] border border-slate-200/80 rounded-xl px-3.5 py-2.5">
                  <span className="text-[#1d4ed8]">1. Treine rascunhos com IA na hora</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span className="text-emerald-700">2. Valide a versão final com o {PROFESSOR_PROFILE.shortName} + áudio 90s</span>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-slate-700">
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

              <div className="lg:col-span-5 rounded-2xl bg-[#f7f8fa] border border-slate-200/90 p-6 space-y-5 text-center lg:text-left">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Passe único · sem renovação automática
                  </p>
                  {hybridHasDiscount ? (
                    <div className="flex items-baseline justify-center lg:justify-start gap-2.5 flex-wrap">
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
                  <p className="text-xs text-slate-500 mt-1">{hybridItem.installmentsNote}</p>
                  <p className="text-xs text-[#1d4ed8] font-semibold mt-2">
                    Separados custariam R$ 84,60 (economia de R$ 29,70)
                  </p>
                </div>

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
                    ? 'Garantir Combo Híbrido'
                    : 'Entrar e garantir Combo'}
                </Button>
              </div>
            </div>
          </Card>
        </section>

        {/* Discreet expandable Coupon Box below main recommendation */}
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

        {/* Section 2: AI Plans */}
        <section aria-labelledby="ai-plans-heading" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1d4ed8] mb-1">
                Somente correção com IA
              </p>
              <h2
                id="ai-plans-heading"
                className="font-serif text-2xl sm:text-3xl font-semibold text-slate-950"
              >
                Planos para treinar toda semana com IA
              </h2>
            </div>
            <p className="text-sm text-slate-600">
              Nota imediata nas 5 competências, alerta contra clichês e Tutor IA 24h.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {/* Free Tier */}
            <Card padding="lg" className="flex flex-col justify-between bg-white">
              <div>
                <div className="mb-2 flex flex-col items-start gap-2">
                  <div className="min-h-[22px] flex items-center">
                    <Badge tone="slate">Para testar</Badge>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">Plano Gratuito</h3>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  Experimente o espelho oficial por competências sem cadastrar cartão.
                </p>
                <p className="text-3xl font-bold text-slate-950 tabular-nums">R$ 0</p>
                <p className="text-xs text-slate-500 mt-1">sem compromisso</p>

                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{FREE_INITIAL_AI_CREDITS} correções IA completas ao criar sua conta</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Alerta contra citações clichê e guia das 5 competências</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Banco de 27 repertórios em 9 eixos</span>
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

            {aiSkus.map((sku) => {
              const item = BILLING_CATALOG[sku];
              const hasDiscount = Boolean(appliedCoupon && isCouponApplicableToSku(sku));
              const finalCents = getDiscountedPriceCents(item.priceCents, sku);
              return (
                <Card
                  key={sku}
                  padding="lg"
                  className="flex flex-col justify-between bg-white"
                >
                  <div>
                    <div className="mb-2 flex flex-col items-start gap-2">
                      <div className="min-h-[22px] flex items-center">
                        {hasDiscount && appliedCoupon ? (
                          <Badge tone="emerald">
                            -{appliedCoupon.percentOff}% ({appliedCoupon.code})
                          </Badge>
                        ) : (
                          item.badge && (
                            <Badge
                              tone="slate"
                              className="bg-[#eff6ff] text-[#1d4ed8] border-blue-200"
                            >
                              {item.badge}
                            </Badge>
                          )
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
                      variant="secondary"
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
                        ? 'Ativar com Pix / Cartão'
                        : 'Entrar e ativar'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Section 3: Human Professor Packs */}
        <section aria-labelledby="human-plans-heading" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 mb-1">
                Correção Humana + Áudio (90s)
              </p>
              <h2
                id="human-plans-heading"
                className="font-serif text-2xl sm:text-3xl font-semibold text-slate-950 flex items-center gap-2.5"
              >
                <GraduationCap className="w-7 h-7 text-emerald-600 shrink-0" aria-hidden="true" />
                Pacotes avulsos com o {PROFESSOR_PROFILE.name}
              </h2>
            </div>
            <p className="text-sm text-slate-600">
              Créditos válidos por 12 meses. Mesmo professor em todas as redações.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {humanSkus.map((sku) => {
              const item = BILLING_CATALOG[sku];
              const hasDiscount = Boolean(appliedCoupon && isCouponApplicableToSku(sku));
              const finalCents = getDiscountedPriceCents(item.priceCents, sku);
              return (
                <Card
                  key={sku}
                  padding="lg"
                  className={`flex flex-col justify-between bg-white ${
                    item.highlighted ? 'border-emerald-500 ring-2 ring-emerald-100 shadow-md' : ''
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
                      variant={item.highlighted ? 'primary' : 'secondary'}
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
                        ? 'Comprar pacote'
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
              <p className="font-bold text-slate-900">Cartão em até 12x</p>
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
                Direito de arrependimento garantido pelo Art. 49 do CDC.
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
