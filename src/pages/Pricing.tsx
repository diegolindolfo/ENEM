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
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import {
  BILLING_CATALOG,
  FREE_INITIAL_AI_CREDITS,
  getPlanLabel,
  type BillingSku,
} from '../lib/billing/catalog';
import {
  createCheckout,
  fetchBillingMe,
  reconcilePayment,
  resolveClientBilling,
} from '../services/billing';
import type { UserBilling } from '../types';
import { useToast } from '../components/Toast';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Alert } from '../components/ui/States';
import { buttonStyles } from '../lib/design/styles';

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
  const [reconcileStatus, setReconcileStatus] = useState<{
    variant: 'success' | 'info' | 'warning' | 'error';
    message: string;
  } | null>(null);

  const checkoutState = searchParams.get('checkout');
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

  const handleBuy = async (sku: BillingSku) => {
    if (!currentUser) {
      navigate('/login?redirect=/planos');
      return;
    }
    setLoadingSku(sku);
    try {
      const { checkoutUrl } = await createCheckout(sku);
      window.location.href = checkoutUrl;
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Não foi possível abrir o checkout.',
        'error'
      );
      setLoadingSku(null);
    }
  };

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
      q: 'Como funciona o pagamento via Pix ou Cartão?',
      a: 'O checkout é processado com segurança pelo Mercado Pago. No Pix, o QR Code ou Pix Copia e Cola libera seus créditos na mesma hora. No cartão, você pode parcelar o passe anual ou os pacotes em até 12x.',
    },
    {
      q: 'Qual a diferença entre a Correção com IA e a Correção Humana?',
      a: 'Na IA Auditável, o motor extrai evidências do texto e calcula a nota deterministicamente pelas 5 competências do INEP em segundos — ideal para treinar e reescrever na hora. Na Correção Humana, um professor especialista em Língua Portuguesa lê sua redação, faz marcações no texto e entrega parecer completo em até 24h úteis.',
    },
    {
      q: 'O Passe de 30 dias renova automaticamente no meu cartão?',
      a: 'Não! Ele funciona como passe pré-pago de 30 dias sem surpresas na fatura. Quando quiser continuar, basta renovar com 1 clique.',
    },
    {
      q: 'Qual é a validade dos créditos de Correção Humana?',
      a: 'Os pacotes avulsos de 1, 5 ou 12 correções com professor têm validade de 12 meses para você usar no ritmo da sua preparação.',
    },
    {
      q: 'Existe garantia de reembolso?',
      a: 'Sim. Conforme o Código de Defesa do Consumidor (Art. 49), você tem até 7 dias corridos após a compra para solicitar reembolso caso não fique satisfeito e não tenha consumido o pacote contratado.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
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
                  className="text-sm font-semibold text-slate-700 hover:text-indigo-600 transition-colors px-2.5 py-1.5"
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
          <Badge tone="indigo" size="md" icon={<Sparkles className="w-3.5 h-3.5" />}>
            Pix na hora · Cartão em até 12x · Sem fidelidade
          </Badge>
          <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950">
            Escolha como evoluir sua redação rumo aos <span className="text-indigo-600">900+</span>
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
            Combine treinos ilimitados no ritmo da sua semana com IA auditável na matriz INEP e
            correções detalhadas feitas por professor de Língua Portuguesa.
          </p>

          {currentUser && (
            <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-white border border-slate-200 px-5 py-3 shadow-xs text-sm">
              <span className="font-semibold text-slate-700">
                Seu plano: <strong className="text-slate-950">{getPlanLabel(billing.plan)}</strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                |
              </span>
              <Badge tone="indigo" className="tabular-nums">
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

        {/* Section 1: AI Plans */}
        <section aria-labelledby="ai-plans-heading" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-1">
                Treino Instantâneo
              </p>
              <h2 id="ai-plans-heading" className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Planos com Motor Auditável INEP
              </h2>
            </div>
            <p className="text-sm text-slate-600">
              Resultado completo em segundos com plano de reescrita e Tutor IA.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {/* Free Tier */}
            <Card padding="lg" className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-lg font-bold text-slate-900">Plano Gratuito</h3>
                  <Badge tone="slate">Para testar</Badge>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  Experimente o espelho oficial por competências sem cadastrar cartão.
                </p>
                <p className="text-3xl font-black text-slate-950 tabular-nums">R$ 0</p>
                <p className="text-xs text-slate-500 mt-1">sem compromisso</p>

                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{FREE_INITIAL_AI_CREDITS} correções IA completas ao criar sua conta</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Acesso aos temas oficiais e guia C1–C5</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Banco de repertórios e material de estudo</span>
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
              return (
                <Card
                  key={sku}
                  padding="lg"
                  className={`flex flex-col justify-between ${
                    item.highlighted ? 'border-indigo-500 ring-2 ring-indigo-100 shadow-md' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-lg font-bold text-slate-900">{item.name}</h3>
                      {item.badge && <Badge tone="indigo">{item.badge}</Badge>}
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed mb-5">
                      {item.shortDescription}
                    </p>
                    <p className="text-3xl font-black text-slate-950 tabular-nums">
                      {item.priceFormatted}
                    </p>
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
                        ? 'Assinar com Pix / Cartão'
                        : 'Entrar e assinar'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Section 2: Human Professor Packs */}
        <section aria-labelledby="human-plans-heading" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-700 mb-1">
                Correção Humana Especializada
              </p>
              <h2
                id="human-plans-heading"
                className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2.5"
              >
                <GraduationCap className="w-7 h-7 text-emerald-600 shrink-0" aria-hidden="true" />
                Pacotes com Professor de Língua Portuguesa
              </h2>
            </div>
            <p className="text-sm text-slate-600">
              Créditos válidos por 12 meses. Ideal para validação estilo banca oficial.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {humanSkus.map((sku) => {
              const item = BILLING_CATALOG[sku];
              return (
                <Card
                  key={sku}
                  padding="lg"
                  className={`flex flex-col justify-between ${
                    item.highlighted ? 'border-emerald-500 ring-2 ring-emerald-100 shadow-md' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-lg font-bold text-slate-900">{item.name}</h3>
                      {item.badge && <Badge tone="emerald">{item.badge}</Badge>}
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed mb-5">
                      {item.shortDescription}
                    </p>
                    <p className="text-3xl font-black text-slate-950 tabular-nums">
                      {item.priceFormatted}
                    </p>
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
            <QrCode className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-slate-900">Pix instantâneo</p>
              <p className="text-slate-600 text-xs mt-0.5">
                Pagou, liberou na hora sem esperar compensação bancária.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CreditCard className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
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
          <h2 id="faq-heading" className="text-2xl font-extrabold text-slate-900 text-center mb-6">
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
