import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PenTool,
  BrainCircuit,
  ArrowRight,
  CheckCircle2,
  MessageSquare,
  TrendingUp,
  Zap,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { COMPETENCIES } from '../lib/design/tokens';
import { buttonStyles } from '../lib/design/styles';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';

const PREVIEW_SCORES: Record<string, number> = {
  c1: 180,
  c2: 200,
  c3: 200,
  c4: 180,
  c5: 200,
};

export default function LandingPage() {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();

  const handleCTA = () => {
    if (currentUser && userProfile) {
      if (userProfile.role === 'student') navigate('/student');
      else if (userProfile.role === 'corrector') navigate('/corrector');
      else if (userProfile.role === 'admin') navigate('/admin');
    } else {
      navigate('/login');
    }
  };

  const features = [
    {
      title: 'Correção com Professor',
      description:
        'Professor de Língua Portuguesa avalia seu texto com marcações precisas, somado à auditoria determinística na matriz INEP.',
      icon: <Zap className="w-5 h-5 text-amber-600" aria-hidden="true" />,
      iconBg: 'bg-amber-50',
    },
    {
      title: 'Tutor IA 24/7',
      description:
        'Tire dúvidas sobre sua correção a qualquer momento com um tutor contextualizado no seu texto e nas cinco competências.',
      icon: <MessageSquare className="w-5 h-5 text-[#1d4ed8]" aria-hidden="true" />,
      iconBg: 'bg-[#eff6ff]',
    },
    {
      title: 'Plano de Reescrita',
      description:
        'Receba um roteiro objetivo passo a passo para corrigir desvios, fortalecer a argumentação e alcançar os 1000 pontos.',
      icon: <PenTool className="w-5 h-5 text-emerald-600" aria-hidden="true" />,
      iconBg: 'bg-emerald-50',
    },
    {
      title: 'Espelho por Competência',
      description:
        'Diagnóstico granular em C1, C2, C3, C4 e C5 com destaques no texto, detecção de cópia e histórico de evolução.',
      icon: <TrendingUp className="w-5 h-5 text-sky-600" aria-hidden="true" />,
      iconBg: 'bg-sky-50',
    },
  ];

  const steps = [
    {
      step: '01',
      title: 'Escreva ou fotografe sua redação',
      desc: 'Escolha um tema atualizado com textos motivadores e digite na plataforma ou envie foto/PDF manuscrito.',
    },
    {
      step: '02',
      title: 'Auditoria neuro-simbólica imediata',
      desc: 'O motor ENEM valida desvios, repertórios, conectivos e elementos da proposta sem alucinações.',
    },
    {
      step: '03',
      title: 'Validação de professor ou treino IA',
      desc: 'Opte pela correção por professor de Língua Portuguesa ou faça treinos com nota instantânea no mesmo espelho oficial.',
    },
    {
      step: '04',
      title: 'Reescreva com foco no que dá ponto',
      desc: 'Use o Tutor IA e o plano de reescrita guiado para transformar falhas recorrentes em evolução mensurável.',
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200/90">
        <nav
          aria-label="Navegação principal"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4"
        >
          <BrandLogo to="/" />

          <div className="hidden md:flex items-center gap-7">
            <a
              href="#features"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Recursos
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Como funciona
            </a>
            <a
              href="#pricing"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Planos
            </a>
          </div>

          <div className="flex items-center gap-3">
            {currentUser && userProfile ? (
              <Button variant="primary" size="sm" onClick={handleCTA}>
                Ir para o Painel
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-slate-700 hover:text-[#1d4ed8] transition-colors rounded-lg px-2.5 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                >
                  Entrar
                </Link>
                <Button variant="primary" size="sm" onClick={handleCTA}>
                  Começar Agora
                </Button>
              </>
            )}
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="py-16 sm:py-24 bg-[#f7f8fa] border-b border-slate-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-[#1d4ed8] mb-4">
                Motor Neuro-Simbólico · Matriz Oficial INEP
              </p>

              <div className="flex justify-center mb-6">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white border border-slate-200/90 shadow-xs p-2 flex items-center justify-center">
                  <img
                    src="/assets/escritor.png"
                    alt="Mascote Escritor do Enem AI"
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold text-slate-950 tracking-[-0.025em] leading-[1.08] mb-6">
                Sua jornada rumo à <span className="text-[#1d4ed8]">Nota 1000</span> começa aqui.
              </h1>

              <p className="text-base sm:text-xl text-slate-600 max-w-2xl mx-auto mb-9 leading-relaxed">
                Plataforma completa que combina a precisão pedagógica de corretores humanos à
                auditoria determinística nas 5 competências do ENEM.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={handleCTA}
                  className="w-full sm:w-auto"
                  iconRight={<ArrowRight className="w-4 h-4" />}
                >
                  {currentUser ? 'Acessar meu painel' : 'Começar gratuitamente'}
                </Button>
                <Link
                  to="/login"
                  className={buttonStyles({
                    variant: 'secondary',
                    size: 'lg',
                    className: 'w-full sm:w-auto',
                  })}
                >
                  Entrar na plataforma
                </Link>
              </div>
            </div>

            {/* Authentic Product Mirror Preview */}
            <div id="preview" className="mt-14 sm:mt-16 max-w-4xl mx-auto scroll-mt-24">
              <Card padding="md" className="shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Prévia do Espelho Oficial ENEM 2026
                    </p>
                    <p className="text-3xl sm:text-4xl font-black tracking-tight text-emerald-700 tabular-nums mt-1">
                      960
                      <span className="text-base font-semibold text-slate-500 ml-1">/1000</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="emerald" size="md" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                      Correção Validada
                    </Badge>
                    <Badge tone="indigo" size="md" icon={<Sparkles className="w-3.5 h-3.5" />}>
                      Auditoria C1–C5
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 py-5 border-b border-slate-100">
                  {COMPETENCIES.map((comp) => {
                    const score = PREVIEW_SCORES[comp.id] ?? 180;
                    return (
                      <div key={comp.id} className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-2">
                          <span>{comp.code}</span>
                          <span className="text-slate-900 tabular-nums">{score}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full ${comp.barClass}`}
                            style={{ width: `${(score / 200) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-8 rounded-xl bg-slate-50 border border-slate-200/80 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Trecho auditado com destaques
                    </p>
                    <p className="font-serif text-sm sm:text-base leading-relaxed text-slate-800">
                      “Conforme afirma{' '}
                      <mark className="bg-sky-100 text-sky-950 border-b-2 border-sky-500 px-0.5 box-decoration-clone rounded-xs">
                        Paulo Freire na obra Pedagogia da Autonomia
                      </mark>
                      , a educação transforma sujeitos críticos.{' '}
                      <mark className="bg-emerald-100 text-emerald-950 border-b-2 border-emerald-500 px-0.5 box-decoration-clone rounded-xs">
                        Portanto, cabe ao Ministério da Educação ampliar laboratórios públicos
                      </mark>{' '}
                      para reduzir a desigualdade digital.”
                    </p>
                  </div>

                  <div className="md:col-span-4 rounded-xl bg-[#eff6ff] border border-blue-200/80 p-4">
                    <div className="flex items-center gap-2 text-[#1d4ed8] font-semibold text-xs uppercase tracking-wider mb-1.5">
                      <BrainCircuit className="w-4 h-4 text-[#1d4ed8]" aria-hidden="true" />
                      Tutor IA
                    </div>
                    <p className="text-xs sm:text-sm text-slate-900 leading-relaxed">
                      Repertório legitimado (C2) e proposta com agente, ação e finalidade completos (C5).
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="py-16 sm:py-24 bg-white scroll-mt-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-[#1d4ed8] mb-2">
                Recursos da plataforma
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-slate-900">
                Tudo o que você precisa para evoluir na redação.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {features.map((feature) => (
                <Card key={feature.title} padding="md" className="flex flex-col">
                  <div
                    className={`${feature.iconBg} w-11 h-11 rounded-xl flex items-center justify-center mb-5`}
                  >
                    {feature.icon}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-2">{feature.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{feature.description}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* How it Works (Clean Slate-900 dark band, zero purple) */}
        <section id="how-it-works" className="py-16 sm:py-24 bg-slate-900 text-white scroll-mt-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-7">
                <p className="text-xs font-bold uppercase tracking-widest text-blue-300 mb-3">
                  Metodologia
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.025em] mb-10">
                  Do rascunho ao espelho completo em quatro etapas.
                </h2>

                <div className="space-y-6">
                  {steps.map((item) => (
                    <div key={item.step} className="flex items-start gap-4">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 text-sm font-extrabold text-blue-300 tabular-nums shrink-0">
                        {item.step}
                      </span>
                      <div>
                        <h3 className="text-base sm:text-lg font-bold text-white mb-1">
                          {item.title}
                        </h3>
                        <p className="text-slate-300 text-sm leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl bg-slate-800/90 border border-slate-700 p-6 sm:p-7">
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-300 mb-1">
                    Matriz de Avaliação
                  </p>
                  <h3 className="text-xl font-bold text-white mb-5">
                    As 5 Competências do ENEM
                  </h3>

                  <div className="space-y-3.5">
                    {COMPETENCIES.map((comp) => (
                      <div
                        key={comp.id}
                        className="rounded-xl bg-slate-900/80 border border-slate-700/80 p-3.5 flex items-start gap-3"
                      >
                        <span
                          className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${comp.dotClass}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-white">
                              {comp.code} · {comp.name}
                            </p>
                            <span className="text-xs font-semibold text-slate-300 tabular-nums shrink-0">
                              0–200 pts
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                            {comp.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Professor Authority Section */}
        <section id="professor" className="py-16 sm:py-20 bg-white border-t border-slate-200/80 scroll-mt-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <Card padding="lg" className="border-slate-200 bg-slate-50/70">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="indigo">Correção Humana</Badge>
                    <Badge tone="emerald">Língua Portuguesa</Badge>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-slate-900">
                    Quem corrige sua redação: Prof. Diego Lindolfo
                  </h2>
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                    Professor de Língua Portuguesa e corretor de redação no modelo ENEM. Nos planos
                    com correção humana, seu texto não recebe apenas notas automáticas: passa pela
                    leitura criteriosa de um professor especialista em conjunto com o espelho das 5
                    competências (C1 a C5), comentários diretamente nos parágrafos e orientação
                    prática do que ajustar para subir de nota na próxima reescrita.
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-sm text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Marcações linha a linha por competência</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Devolutiva humana em até 48h úteis</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Critérios oficiais da matriz INEP</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Créditos de professor válidos por 12 meses</span>
                    </li>
                  </ul>
                </div>

                <div className="lg:col-span-4 flex flex-col gap-3 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#1d4ed8]">
                    Fluxo Híbrido Inteligente
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    Treine quantas vezes quiser com a IA no Passe ENEM e reserve as correções
                    humanas para os seus simulados e textos decisivos.
                  </p>
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'primary', size: 'md', fullWidth: true })}
                  >
                    Ver pacotes com Professor
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Pricing Preview Section */}
        <section id="pricing" className="py-16 sm:py-24 bg-slate-50/80 border-t border-slate-200/80 scroll-mt-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-[#1d4ed8] mb-2">
                Planos transparentes · Pix ou Cartão em até 12x
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-slate-900">
                Comece grátis e pague só pelo ritmo que você precisa.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600">
                Treino rápido com o Motor Auditável INEP ou correção detalhada por professor de
                Língua Portuguesa, sem assinatura surpresa.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              <Card padding="lg" className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-lg font-bold text-slate-900">Grátis para testar</h3>
                    <Badge tone="slate">Sem cartão</Badge>
                  </div>
                  <p className="text-3xl font-black text-slate-950 tabular-nums mt-3">R$ 0</p>
                  <p className="text-xs text-slate-500 mt-1">2 correções completas com IA</p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Espelho completo nas 5 competências</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Guia de estudo e banco de repertórios</span>
                    </li>
                  </ul>
                </div>
                <div className="mt-7">
                  <Button variant="secondary" size="lg" fullWidth onClick={handleCTA}>
                    Criar conta grátis
                  </Button>
                </div>
              </Card>

              <Card padding="lg" className="flex flex-col justify-between border-[#1d4ed8] ring-2 ring-blue-100 shadow-md">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-lg font-bold text-slate-900">Passe ENEM IA</h3>
                    <Badge tone="indigo">Mais escolhido</Badge>
                  </div>
                  <p className="text-3xl font-black text-slate-950 tabular-nums mt-3">
                    R$ 24,90
                    <span className="text-sm font-semibold text-slate-500 ml-1">/ 30 dias</span>
                  </p>
                  <p className="text-xs text-[#1d4ed8] font-semibold mt-1">
                    Ou R$ 149,90 no Passe Anual 2027 (50% OFF)
                  </p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>30 correções IA/mês com plano de reescrita</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Tutor IA e OCR manuscrito por foto/PDF</span>
                    </li>
                  </ul>
                </div>
                <div className="mt-7">
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'primary', size: 'lg', fullWidth: true })}
                  >
                    Ver passes via Pix / Cartão
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </Card>

              <Card padding="lg" className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-lg font-bold text-slate-900">Professor Humano</h3>
                    <Badge tone="emerald">Letras</Badge>
                  </div>
                  <p className="text-3xl font-black text-slate-950 tabular-nums mt-3">
                    <span className="text-sm font-semibold text-slate-500 mr-1">a partir de</span>
                    R$ 19,90
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Pacotes de 1, 5 (R$ 79,90) ou 12 créditos (R$ 159,90)
                  </p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Correção por professor de Língua Portuguesa</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Devolutiva comentada em até 48h úteis</span>
                    </li>
                  </ul>
                </div>
                <div className="mt-7">
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'secondary', size: 'lg', fullWidth: true })}
                  >
                    Conhecer pacotes humanos
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" aria-labelledby="landing-faq-heading" className="py-16 sm:py-20 bg-white border-t border-slate-200/80 scroll-mt-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <p className="text-xs font-bold uppercase tracking-widest text-[#1d4ed8] mb-2">
                Dúvidas Frequentes
              </p>
              <h2 id="landing-faq-heading" className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-slate-900">
                Tudo claro antes de você começar
              </h2>
            </div>

            <div className="space-y-3">
              {[
                {
                  q: 'Como funciona o pagamento via Pix ou Cartão?',
                  a: 'O pagamento é processado com segurança pelo Mercado Pago. No Pix, o QR Code ou Pix Copia e Cola libera seus créditos automaticamente na hora; no cartão, você pode parcelar o Passe Anual ou pacotes em até 12x, sem renovação surpresa.',
                },
                {
                  q: 'Qual a diferença entre IA Auditável e Correção Humana com o Prof. Diego Lindolfo?',
                  a: 'Na IA Auditável, o motor analisa seu texto na hora pelas 5 competências da matriz INEP com foco em treino diário e plano de reescrita. Na Correção Humana, o Prof. Diego Lindolfo lê pessoalmente sua redação, marca trechos específicos e envia parecer detalhado.',
                },
                {
                  q: 'Qual o prazo de entrega da correção humana?',
                  a: 'O retorno da correção humana ocorre em até 48 horas úteis após o envio, com acompanhamento do SLA na fila e notificação por e-mail assim que o resultado ficar pronto.',
                },
                {
                  q: 'Os créditos comprados expiram ou têm assinatura automática?',
                  a: 'Não há cobrança recorrente automática no cartão. O Passe ENEM IA dura 30 dias (ou 12 meses no Passe Anual), e os créditos avulsos de Correção Humana têm validade ampla de 12 meses para você usar no seu ritmo.',
                },
                {
                  q: 'Posso solicitar reembolso caso não fique satisfeito?',
                  a: 'Sim. Conforme o Art. 49 do Código de Defesa do Consumidor, compras on-line possuem garantia de arrependimento em até 7 dias corridos (desde que os créditos não tenham sido consumidos), solicitável diretamente em /profile#suporte.',
                },
              ].map((item) => (
                <details
                  key={item.q}
                  className="group rounded-2xl border border-slate-200/90 bg-slate-50/70 px-5 py-4 open:bg-white open:shadow-xs transition-colors"
                >
                  <summary className="cursor-pointer list-none font-bold text-sm sm:text-base text-slate-900 flex items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <span
                      className="text-[#1d4ed8] text-lg font-bold transition-transform group-open:rotate-45 shrink-0"
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-16 sm:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-[#1d4ed8] px-6 py-12 sm:px-12 sm:py-16 text-center text-white">
              <h2 className="font-serif text-2xl sm:text-4xl font-semibold tracking-[-0.025em] mb-4 max-w-2xl mx-auto">
                Pronto para elevar sua nota na redação do ENEM?
              </h2>
              <p className="text-blue-100 text-base sm:text-lg mb-8 max-w-xl mx-auto leading-relaxed">
                Entre com sua conta Google, receba 2 correções gratuitas com o motor INEP e
                acompanhe sua evolução por competência.
              </p>
              <Button variant="inverted" size="lg" onClick={handleCTA}>
                {currentUser ? 'Ir para o meu painel' : 'Criar minha conta grátis'}
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-10 border-t border-slate-200/90 bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <BrandLogo to="/" size="sm" />

            <div className="flex flex-wrap items-center justify-center gap-6">
              <Link
                to="/planos"
                className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Planos
              </Link>
              <Link
                to="/termos"
                className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Termos de Uso
              </Link>
              <Link
                to="/privacidade"
                className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Privacidade
              </Link>
              <Link
                to="/profile#suporte"
                className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Suporte
              </Link>
            </div>

            <p className="text-sm text-slate-600">© 2026 Enem AI. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
