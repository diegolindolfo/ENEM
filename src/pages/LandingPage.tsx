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
      title: 'Correção Híbrida',
      description:
        'A sensibilidade pedagógica de corretores humanos combinada à auditoria instantânea pela matriz oficial INEP 2025.',
      icon: <Zap className="w-5 h-5 text-amber-600" aria-hidden="true" />,
      iconBg: 'bg-amber-50',
    },
    {
      title: 'Tutor IA 24/7',
      description:
        'Tire dúvidas sobre sua correção a qualquer momento com um tutor contextualizado no seu texto e nas cinco competências.',
      icon: <MessageSquare className="w-5 h-5 text-indigo-600" aria-hidden="true" />,
      iconBg: 'bg-indigo-50',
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
      desc: 'O motor ENEM 2025 valida desvios, repertórios, conectivos e elementos da proposta sem alucinações.',
    },
    {
      step: '03',
      title: 'Validação de corretor ou treino IA',
      desc: 'Opte pela fila de correção humana certificada ou faça treinos com nota instantânea no mesmo espelho oficial.',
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
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Recursos
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Como funciona
            </a>
            <a
              href="#preview"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Espelho INEP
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
                  className="text-sm font-semibold text-slate-700 hover:text-indigo-600 transition-colors rounded-lg px-2.5 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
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
        <section className="py-16 sm:py-24 bg-slate-50/70 border-b border-slate-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-4">
                Motor Neuro-Simbólico · Matriz INEP 2025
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

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-950 tracking-tight leading-[1.08] mb-6">
                Sua jornada rumo à <span className="text-indigo-600">Nota 1000</span> começa aqui.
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
                      Prévia do Espelho Oficial ENEM 2025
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

                  <div className="md:col-span-4 rounded-xl bg-indigo-50 border border-indigo-200/80 p-4">
                    <div className="flex items-center gap-2 text-indigo-800 font-semibold text-xs uppercase tracking-wider mb-1.5">
                      <BrainCircuit className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                      Tutor IA
                    </div>
                    <p className="text-xs sm:text-sm text-indigo-950 leading-relaxed">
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
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-2">
                Recursos da plataforma
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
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
                <p className="text-xs font-bold uppercase tracking-widest text-indigo-300 mb-3">
                  Metodologia
                </p>
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-10">
                  Do rascunho ao espelho completo em quatro etapas.
                </h2>

                <div className="space-y-6">
                  {steps.map((item) => (
                    <div key={item.step} className="flex items-start gap-4">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 text-sm font-extrabold text-indigo-300 tabular-nums shrink-0">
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
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-1">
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

        {/* CTA Section */}
        <section className="py-16 sm:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-indigo-700 px-6 py-12 sm:px-12 sm:py-16 text-center text-white">
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight mb-4 max-w-2xl mx-auto">
                Pronto para elevar sua nota na redação do ENEM?
              </h2>
              <p className="text-indigo-100 text-base sm:text-lg mb-8 max-w-xl mx-auto leading-relaxed">
                Entre com sua conta Google, escolha um tema oficial e receba seu diagnóstico
                detalhado por competência.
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
                to="/termos"
                className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Termos de Uso
              </Link>
              <Link
                to="/privacidade"
                className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Privacidade
              </Link>
              <a
                href="mailto:contato@enemai.com"
                className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Contato
              </a>
            </div>

            <p className="text-sm text-slate-600">© 2026 Enem AI. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
