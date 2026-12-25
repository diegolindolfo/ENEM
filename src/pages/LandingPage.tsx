import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Mic,
  ShieldCheck,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { COMPETENCIES } from '../lib/design/tokens';
import { buttonStyles } from '../lib/design/styles';
import { PROFESSOR_PROFILE } from '../lib/brand/professor';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { PublicLeadMagnet } from '../components/PublicLeadMagnet';

function ProfessorAvatar({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dims = size === 'sm' ? 'w-12 h-12 text-base' : 'w-20 h-20 text-2xl';
  if (PROFESSOR_PROFILE.photoUrl) {
    return (
      <img
        src={PROFESSOR_PROFILE.photoUrl}
        alt={PROFESSOR_PROFILE.name}
        className={`${dims} rounded-2xl object-cover border border-slate-200 shadow-xs shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${dims} rounded-2xl bg-[#1d4ed8] text-white font-serif font-semibold flex items-center justify-center shadow-xs shrink-0 select-none`}
      aria-hidden="true"
    >
      {PROFESSOR_PROFILE.initials}
    </div>
  );
}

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
      title: 'Correção do Professor + Áudio (90s)',
      description:
        'Treine rascunhos com correção rápida na hora e mande sua versão final para o Prof. Diego corrigir linha a linha com áudio explicativo.',
      icon: <Mic className="w-5 h-5 text-emerald-700" aria-hidden="true" />,
      iconBg: 'bg-emerald-50',
    },
    {
      title: 'Assistente enquanto você escreve',
      description:
        'Corrija erros de português em 1 clique e veja na hora se falta tese, conectivo ou algum dos 5 elementos da conclusão.',
      icon: <RefreshCw className="w-5 h-5 text-[#1d4ed8]" aria-hidden="true" />,
      iconBg: 'bg-[#eff6ff]',
    },
    {
      title: 'Alerta contra citações clichê',
      description:
        'Identifica citações decoradas ("repertório de bolso") sem ligação com o tema e protege sua nota na Competência 2.',
      icon: <Sparkles className="w-5 h-5 text-amber-700" aria-hidden="true" />,
      iconBg: 'bg-amber-50',
    },
    {
      title: 'O mesmo professor te acompanhando',
      description:
        'Sem corretores anônimos que mudam toda semana. O Prof. Diego conhece sua evolução e mostra exatamente o que ajustar até os 900+.',
      icon: <ShieldCheck className="w-5 h-5 text-sky-700" aria-hidden="true" />,
      iconBg: 'bg-sky-50',
    },
  ];

  const steps = [
    {
      step: '01',
      title: 'Escolha um tema e comece a escrever',
      desc: 'Digite direto na plataforma ou envie uma foto da sua folha escrita à mão. O assistente corrige português em 1 clique enquanto você escreve.',
    },
    {
      step: '02',
      title: 'Cheque sua estrutura antes de enviar',
      desc: 'Sem gastar crédito de correção, o checklist avisa na hora se falta tese, conectivo, repertório bem ligado ao tema ou os 5 elementos da proposta.',
    },
    {
      step: '03',
      title: 'Receba sua nota na hora ou mande para o professor',
      desc: 'Use a correção rápida com IA para treinar toda semana e reserve os envios humanos para receber marcações linha a linha + áudio de 90s do Prof. Diego.',
    },
    {
      step: '04',
      title: 'Reescreva e veja sua nota subir',
      desc: 'Compare a 1ª versão com a reescrita lado a lado e tire dúvidas a qualquer hora com o Tutor IA.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200/90">
        <nav
          aria-label="Navegação principal"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4"
        >
          <BrandLogo to="/" />

          <div className="hidden md:flex items-center gap-7">
            <a
              href="#diagnostico"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Testar grátis
            </a>
            <a
              href="#features"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Diferenciais
            </a>
            <a
              href="#professor"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Professor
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
        <section className="py-14 sm:py-20 bg-[#f7f8fa] border-b border-slate-200/80">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center">
              <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-widest text-[#1d4ed8] mb-4">
                {PROFESSOR_PROFILE.shortTagline}
              </p>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold text-slate-950 tracking-tight leading-[1.1] mb-6">
                Treine redação do ENEM sem achismo: correção na hora e{' '}
                <span className="text-[#1d4ed8]">áudio do professor</span> na versão final.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto mb-8 leading-relaxed">
                Escreva com corretor de português em 1 clique e checklist automático antes de
                enviar. Na versão final, o{' '}
                <strong className="text-slate-900 font-semibold">{PROFESSOR_PROFILE.name}</strong>{' '}
                corrige linha a linha e grava um áudio de até 90s explicando exatamente como subir
                sua nota.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={handleCTA}
                  className="w-full sm:w-auto"
                  iconRight={<ArrowRight className="w-4 h-4" />}
                >
                  {currentUser ? 'Acessar meu painel' : 'Começar grátis (2 correções)'}
                </Button>
                <a
                  href="#diagnostico"
                  className={buttonStyles({
                    variant: 'secondary',
                    size: 'lg',
                    className: 'w-full sm:w-auto',
                  })}
                >
                  Testar 1 parágrafo sem login
                </a>
              </div>

              {!currentUser && (
                <p className="mt-3 text-xs text-slate-500">
                  Sem cartão de crédito · entre em 10 segundos com sua conta Google
                </p>
              )}

              {/* Authority Strip */}
              <div className="mt-10 inline-flex flex-col sm:flex-row items-center gap-3.5 rounded-2xl bg-white border border-slate-200/90 px-4 py-3 shadow-xs text-left max-w-xl mx-auto">
                <ProfessorAvatar size="sm" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 leading-tight">
                    {PROFESSOR_PROFILE.name}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                    {PROFESSOR_PROFILE.role} · Correção linha a linha + áudio de 90s + notas fiéis ao ENEM
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Public Lead Magnet & Interactive Sample */}
        <PublicLeadMagnet />

        {/* Features */}
        <section id="features" className="py-16 sm:py-22 bg-[#f7f8fa] scroll-mt-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1d4ed8] mb-2">
                Por que é diferente
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                Tudo o que você precisa para sair do rascunho e passar dos 900.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {features.map((feature) => (
                <Card key={feature.title} padding="md" className="flex flex-col bg-white">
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

        {/* How it Works (Clean Slate-900 dark band) */}
        <section id="how-it-works" className="py-16 sm:py-24 bg-slate-900 text-white scroll-mt-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-widest text-blue-300 mb-3">
                  Método Híbrido
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight mb-10">
                  Do rascunho ao áudio do professor em quatro etapas.
                </h2>

                <div className="space-y-6">
                  {steps.map((item) => (
                    <div key={item.step} className="flex items-start gap-4">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 text-sm font-bold text-blue-300 tabular-nums shrink-0">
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
                  <h3 className="font-serif text-xl font-semibold text-white mb-5">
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
            <Card padding="lg" className="border-slate-200 bg-[#f7f8fa]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex items-center gap-4">
                    <ProfessorAvatar size="md" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Badge
                          tone="slate"
                          className="bg-[#eff6ff] text-[#1d4ed8] border-blue-200"
                        >
                          Correção Humana + Áudio
                        </Badge>
                        <Badge tone="emerald">Língua Portuguesa</Badge>
                      </div>
                      <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950">
                        {PROFESSOR_PROFILE.name}
                      </h2>
                    </div>
                  </div>
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                    {PROFESSOR_PROFILE.bio}
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-sm text-slate-700">
                    {PROFESSOR_PROFILE.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-4 flex flex-col gap-3 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#1d4ed8]">
                    Combo Híbrido 30 dias · R$ 54,90
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    Treine toda semana com 30 correções rápidas e reserve 3 envios decisivos para o{' '}
                    {PROFESSOR_PROFILE.shortName} corrigir com áudio explicativo.
                  </p>
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'primary', size: 'md', fullWidth: true })}
                  >
                    Conhecer o Combo Híbrido
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Pricing Preview Section */}
        <section id="pricing" className="py-16 sm:py-24 bg-[#f7f8fa] border-t border-slate-200/80 scroll-mt-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1d4ed8] mb-2">
                Planos transparentes · Pix na hora ou Cartão em até 12x
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                Comece grátis e escolha o ritmo certo até a prova.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600">
                Sem assinatura surpresa no cartão. Os créditos humanos valem por 12 meses.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              <Card padding="lg" className="flex flex-col justify-between bg-white">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-lg font-bold text-slate-900">Grátis para testar</h3>
                    <Badge tone="slate">Sem cartão</Badge>
                  </div>
                  <p className="text-3xl font-bold text-slate-950 tabular-nums mt-3">R$ 0</p>
                  <p className="text-xs text-slate-500 mt-1">2 correções completas com IA</p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Nota detalhada nas 5 competências + alerta de clichês</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Guia de estudo e 27 repertórios por eixo</span>
                    </li>
                  </ul>
                </div>
                <div className="mt-7">
                  <Button variant="secondary" size="lg" fullWidth onClick={handleCTA}>
                    Criar conta grátis
                  </Button>
                </div>
              </Card>

              <Card
                padding="lg"
                className="flex flex-col justify-between bg-white border-[#1d4ed8] ring-2 ring-blue-100 shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-lg font-bold text-slate-900">Combo Híbrido 30 dias</h3>
                    <Badge tone="slate" className="bg-[#eff6ff] text-[#1d4ed8] border-blue-200">
                      Recomendado
                    </Badge>
                  </div>
                  <p className="text-3xl font-bold text-slate-950 tabular-nums mt-3">
                    R$ 54,90
                    <span className="text-sm font-medium text-slate-500 ml-1">/ passe único</span>
                  </p>
                  <p className="text-xs text-[#1d4ed8] font-semibold mt-1">
                    30 correções IA + 3 humanas com áudio (90s)
                  </p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Corretor de português em 1 clique + checklist ENEM</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Rascunho na IA + versão final no {PROFESSOR_PROFILE.shortName}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Áudio de 90s + alerta contra repertório de bolso</span>
                    </li>
                  </ul>
                </div>
                <div className="mt-7">
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'primary', size: 'lg', fullWidth: true })}
                  >
                    Garantir Combo via Pix / Cartão
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </Card>

              <Card padding="lg" className="flex flex-col justify-between bg-white">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-lg font-bold text-slate-900">Pacotes Humanos</h3>
                    <Badge tone="emerald">Com áudio</Badge>
                  </div>
                  <p className="text-3xl font-bold text-slate-950 tabular-nums mt-3">
                    <span className="text-sm font-medium text-slate-500 mr-1">a partir de</span>
                    R$ 19,90
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Pacotes de 1, 5 (R$ 79,90) ou 12 créditos (R$ 159,90)
                  </p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Avaliação do {PROFESSOR_PROFILE.name} + áudio 90s</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Validade de 12 meses · entrega em 48h úteis</span>
                    </li>
                  </ul>
                </div>
                <div className="mt-7">
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'secondary', size: 'lg', fullWidth: true })}
                  >
                    Ver todos os planos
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
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1d4ed8] mb-2">
                Dúvidas Frequentes
              </p>
              <h2
                id="landing-faq-heading"
                className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950"
              >
                Tudo claro antes de você começar
              </h2>
            </div>

            <div className="space-y-3">
              {[
                {
                  q: 'Como funciona o Combo Híbrido de R$ 54,90?',
                  a: 'Ele junta os dois mundos em um passe único de 30 dias sem renovação automática: 30 correções rápidas com a IA auditável para limpar rascunhos e 3 correções humanas com o Prof. Diego Lindolfo (com áudio explicativo de até 90 segundos). Os créditos humanos ficam válidos por 12 meses.',
                },
                {
                  q: 'Como recebo o áudio explicativo do professor?',
                  a: 'Assim que o Prof. Diego finalizar a avaliação, o player de áudio aparece diretamente dentro do espelho da sua redação (com controle de velocidade 1x, 1.25x e 1.5x), junto às marcações inline e ao parecer escrito.',
                },
                {
                  q: 'O que é o Selo Anti-Repertório de Bolso?',
                  a: 'Nas Cartilhas 2025 e 2026, o INEP reforçou o alerta contra citações coringa/decoradas inseridas sem ligação com o tema. Nosso motor identifica esse risco na C2 e sinaliza quando o seu repertório está realmente autoral e produtivo.',
                },
                {
                  q: 'Como funciona o pagamento via Pix ou Cartão?',
                  a: 'O pagamento é processado com segurança pelo Mercado Pago. No Pix, o QR Code libera seus créditos na mesma hora; no cartão, você pode parcelar em até 12x, sem assinatura automática surpresa.',
                },
                {
                  q: 'Posso solicitar reembolso caso não fique satisfeito?',
                  a: 'Sim. Conforme o Art. 49 do Código de Defesa do Consumidor, compras on-line possuem garantia de arrependimento em até 7 dias corridos (desde que os créditos não tenham sido consumidos), solicitável em /profile#suporte.',
                },
              ].map((item) => (
                <details
                  key={item.q}
                  className="group rounded-2xl border border-slate-200/90 bg-[#f7f8fa] px-5 py-4 open:bg-white open:shadow-xs transition-colors"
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
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight mb-4 max-w-2xl mx-auto">
                Pronto para descobrir sua nota real e evoluir a cada redação?
              </h2>
              <p className="text-blue-100 text-base sm:text-lg mb-8 max-w-xl mx-auto leading-relaxed">
                Entre com sua conta Google em 10 segundos e ganhe 2 correções gratuitas nas 5
                competências do ENEM — sem precisar de cartão.
              </p>
              <Button variant="inverted" size="lg" onClick={handleCTA}>
                {currentUser ? 'Ir para o meu painel' : 'Criar minha conta grátis'}
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-10 border-t border-slate-200/90 bg-[#f7f8fa]">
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

            <p className="text-sm text-slate-600">
              © 2026 Enem AI · {PROFESSOR_PROFILE.name}. Todos os direitos reservados.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
