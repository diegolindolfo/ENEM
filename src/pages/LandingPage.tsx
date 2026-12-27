import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChevronDown, Mic, Star } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { usePageMeta } from '../lib/seo';
import { COMPETENCIES } from '../lib/design/tokens';
import { buttonStyles } from '../lib/design/styles';
import {
  PROFESSOR_PROFILE,
  SAMPLE_CORRECTION_AUDIO_URL,
  TESTIMONIALS,
} from '../lib/brand/professor';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '../lib/support';
import type { Annotation } from '../types';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { AnnotatedEssayText } from '../components/ui/AnnotatedEssayText';
import { PublicLeadMagnet } from '../components/PublicLeadMagnet';
import { LeadCaptureForm } from '../components/LeadCaptureForm';

const SAMPLE_ESSAY_TEXT =
  'A Constituição Federal de 1988, em seu artigo 215, assegura a proteção às culturas populares, indígenas e afro-brasileiras. Contudo, como aponta o pensador Sueli Carneiro, o apagamento desses saberes no currículo escolar ainda limita a valorização da herança africana no Brasil.';

interface SampleAnnotation extends Annotation {
  competency: string;
}

function makeSampleAnnotation(
  id: string,
  competency: string,
  snippet: string,
  comment: string
): SampleAnnotation {
  const start = SAMPLE_ESSAY_TEXT.indexOf(snippet);
  return {
    id,
    competency,
    start: Math.max(0, start),
    end: Math.max(0, start) + snippet.length,
    text: snippet,
    comment,
  };
}

const SAMPLE_ANNOTATIONS: SampleAnnotation[] = [
  makeSampleAnnotation(
    'sample-c2',
    'C2 · Repertório e tema',
    'em seu artigo 215',
    'Ótimo uso da Constituição: citar o artigo específico conecta a referência ao tema e evita o risco de citação decorada (repertório de bolso).'
  ),
  makeSampleAnnotation(
    'sample-c1',
    'C1 · Norma culta',
    'o pensador Sueli Carneiro',
    'Ajuste simples de concordância nominal: substitua por "a pensadora Sueli Carneiro" para manter a precisão gramatical na C1.'
  ),
];

const SAMPLE_SCORES: Record<string, number> = {
  c1: 180,
  c2: 200,
  c3: 180,
  c4: 200,
  c5: 180,
};

const SAMPLE_AUDIO_TRANSCRIPT =
  '"Ao especificar o artigo 215 da Constituição, você saiu do lugar-comum e garantiu produtividade na C2. Para subir ainda mais na próxima escrita, corrija \'a pensadora Sueli Carneiro\' na C1 e detalhe, na conclusão, quem fiscaliza a aplicação da lei nas escolas."';

function ProfessorMonogram() {
  if (PROFESSOR_PROFILE.photoUrl) {
    return (
      <img
        src={PROFESSOR_PROFILE.photoUrl}
        alt={PROFESSOR_PROFILE.name}
        className="w-14 h-14 rounded-xl object-cover border border-stone-200 shrink-0"
      />
    );
  }
  return (
    <div
      className="w-14 h-14 rounded-xl bg-[#1d4ed8] text-white font-serif text-xl font-semibold flex items-center justify-center shrink-0 select-none"
      aria-hidden="true"
    >
      {PROFESSOR_PROFILE.initials}
    </div>
  );
}

export default function LandingPage() {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(SAMPLE_ANNOTATIONS[0].id);

  usePageMeta({
    title: 'Disserte · Redação do ENEM corrigida pelo mesmo professor',
    description:
      'Não é curso de vídeo. É prática guiada de redação do ENEM com correção instantânea com IA e versão final corrigida pelo Prof. Diego com áudio de até 90s seguindo a matriz oficial do INEP (C1–C5). Comece grátis.',
    canonicalPath: '/',
  });

  const isLoggedIn = Boolean(currentUser && userProfile);

  const renderSupportLink = (label: string, className: string) => {
    if (isLoggedIn) {
      return (
        <Link to="/profile#suporte" className={className}>
          {label}
        </Link>
      );
    }
    if (SUPPORT_WHATSAPP_URL) {
      return (
        <a
          href={SUPPORT_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={className}
        >
          {label}
        </a>
      );
    }
    if (SUPPORT_EMAIL) {
      return (
        <a href={`mailto:${SUPPORT_EMAIL}`} className={className}>
          {label}
        </a>
      );
    }
    return (
      <Link to="/login" className={className}>
        {label}
      </Link>
    );
  };

  const handleCTA = () => {
    if (currentUser && userProfile) {
      if (userProfile.role === 'student') navigate('/student');
      else if (userProfile.role === 'corrector') navigate('/corrector');
      else if (userProfile.role === 'admin') navigate('/admin');
    } else {
      navigate('/login');
    }
  };

  const activeSampleAnnotation =
    SAMPLE_ANNOTATIONS.find((a) => a.id === selectedAnnId) || SAMPLE_ANNOTATIONS[0];

  const steps = [
    {
      number: '1',
      title: 'Diagnóstico grátis na 1ª redação',
      description:
        'Envie seu texto e receba nota nas 5 competências (C1–C5), alerta de citação decorada e plano de estudo.',
    },
    {
      number: '2',
      title: 'Pratique com trilhas e correção na hora',
      description:
        'Corrija rascunhos em segundos com a IA e treine repertório, coesão e conclusão sem esperar dias.',
    },
    {
      number: '3',
      title: `Versão final com o ${PROFESSOR_PROFILE.shortName}`,
      description:
        'O mesmo professor revisa linha a linha e grava um áudio de até 90s em até 48h úteis.',
    },
  ];

  const professorPoints = [
    'O mesmo professor acompanha sua evolução em cada redação',
    'Correção seguindo a matriz oficial do INEP (C1–C5)',
    'Áudio explicativo de até 90s entregue em até 48h úteis',
  ];

  const faqItems: Array<{ q: string; a: React.ReactNode }> = [
    {
      q: 'Qual a diferença entre os planos Prática e Com Professor?',
      a: `O plano Prática (R$ 24,90 por 30 dias) libera trilhas de prática e 30 correções com IA. O plano Com Professor (R$ 54,90 por 30 dias) inclui tudo isso mais 3 correções feitas pelo ${PROFESSOR_PROFILE.name} com marcações no texto e áudio de até 90 segundos. Créditos humanos valem por 12 meses.`,
    },
    {
      q: `Como recebo o áudio do ${PROFESSOR_PROFILE.shortName}?`,
      a: `Quando você envia sua versão final para correção humana, o ${PROFESSOR_PROFILE.shortName} avalia na matriz oficial do INEP (C1–C5), comenta direto nos trechos e grava um áudio de até 90s. Tudo chega no seu painel em até 48h úteis.`,
    },
    {
      q: 'Existe assinatura ou renovação automática?',
      a: 'Não. Você escolhe um passe de 30 dias ou correções avulsas e paga pelo Mercado Pago via Pix (liberação na hora) ou cartão em até 12x, sem cobrança recorrente.',
    },
    {
      q: 'Como funciona a garantia de 7 dias?',
      a: (
        <>
          Se não gostar, devolvemos seu dinheiro em até 7 dias, desde que os créditos não tenham
          sido usados. Basta{' '}
          {renderSupportLink(
            'falar com o suporte',
            'font-semibold text-[#1d4ed8] underline underline-offset-4 hover:text-[#1e40af] transition-colors'
          )}
          .
        </>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-slate-900">
      {/* Header compacto em linha única */}
      <header className="sticky top-0 z-40 bg-[#f6f4ef]/90 backdrop-blur-md border-b border-stone-200/70">
        <nav
          aria-label="Navegação principal"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3"
        >
          <BrandLogo to="/" />

          <div className="hidden md:flex items-center gap-7">
            <a
              href="#como-funciona"
              className="text-sm font-medium text-slate-700 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Como funciona
            </a>
            <Link
              to="/temas"
              className="text-sm font-medium text-slate-700 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Temas
            </Link>
            <a
              href="#planos"
              className="text-sm font-medium text-slate-700 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Planos
            </a>
            <a
              href="/conheca/"
              className="text-sm font-medium text-slate-700 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Tour visual
            </a>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isLoggedIn ? (
              <Button variant="primary" size="sm" onClick={handleCTA}>
                Meu painel
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-slate-700 hover:text-[#1d4ed8] transition-colors rounded-lg px-2 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                >
                  Entrar
                </Link>
                <span className="hidden sm:inline-flex">
                  <Button variant="primary" size="sm" onClick={handleCTA}>
                    Começar grátis
                  </Button>
                </span>
              </>
            )}
          </div>
        </nav>
      </header>

      <main>
        {/* 1. Hero full-bleed com atmosfera visual sutil da identidade Disserte */}
        <section className="relative overflow-hidden bg-[#f6f4ef] pt-7 pb-10 sm:pt-14 sm:pb-24 lg:pt-16 lg:pb-28">
          {/* Ilustração editorial da escrivaninha (mesmo universo visual de /conheca/) */}
          <div className="pointer-events-none absolute inset-0 select-none" aria-hidden="true">
            <picture>
              <source media="(min-width: 768px)" srcSet="/assets/home/hero-desk-1600.webp" />
              <img
                src="/assets/home/hero-desk-960.webp"
                alt=""
                width={1600}
                height={900}
                fetchPriority="high"
                className="w-full h-full object-cover object-bottom opacity-45 sm:opacity-55"
              />
            </picture>
            <div className="absolute inset-0 bg-gradient-to-b from-[#f6f4ef] via-[#f6f4ef]/88 to-[#f6f4ef]/30" />
          </div>

          <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="font-serif text-[2rem] sm:text-5xl lg:text-[3.35rem] font-semibold text-slate-950 tracking-[-0.025em] leading-[1.1] max-w-3xl mx-auto text-balance">
              Redação corrigida pelo mesmo professor, com áudio explicando o que mudar.
            </h1>

            <p className="mt-3.5 sm:mt-5 text-base text-slate-700 leading-relaxed max-w-[50ch] mx-auto">
              Prática guiada com correção na hora pela IA e versão final revisada pelo{' '}
              {PROFESSOR_PROFILE.shortName} em até 48h úteis.
            </p>

            <div className="mt-5 sm:mt-7 flex flex-col items-center">
              <Button
                variant="primary"
                size="lg"
                onClick={handleCTA}
                className="w-full sm:w-auto min-h-[48px] px-7"
                iconRight={<ArrowRight className="w-4 h-4" />}
              >
                {isLoggedIn ? 'Ir para o painel' : 'Começar grátis'}
              </Button>

              {!isLoggedIn && (
                <p className="mt-2.5 text-sm text-slate-700 max-w-md mx-auto">
                  2 correções completas com IA grátis (a 1ª já entrega seu diagnóstico C1–C5) · acesso com Google em 10s, sem cartão
                </p>
              )}
            </div>

            {/* Testador interativo: recolhido por padrão no mobile, aberto no desktop */}
            <div className="mt-5 sm:mt-10 max-w-2xl mx-auto">
              <PublicLeadMagnet collapsibleOnMobile />
            </div>
          </div>
        </section>

        {/* 2. Como funciona + Exemplo compacto de devolutiva */}
        <section
          id="como-funciona"
          className="py-12 sm:py-18 bg-white border-t border-stone-200/80 scroll-mt-16"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8 sm:mb-10">
              <h2 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                Como funciona na prática
              </h2>
              <p className="mt-2 text-base text-slate-600 leading-relaxed">
                Treine rascunhos na hora e reserve a versão final para o olhar do{' '}
                {PROFESSOR_PROFILE.shortName}.
              </p>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
              {steps.map((step, index) => (
                <li
                  key={step.number}
                  className={`border-t-2 pt-4 ${
                    index === 2 ? 'border-[#1d4ed8]' : 'border-stone-200'
                  }`}
                >
                  <p
                    className={`text-sm font-semibold tabular-nums mb-1 ${
                      index === 2 ? 'text-[#1d4ed8]' : 'text-slate-500'
                    }`}
                  >
                    Passo {step.number}
                  </p>
                  <h3 className="text-base font-semibold text-slate-950 mb-1.5">{step.title}</h3>
                  <p className="text-base text-slate-600 leading-relaxed">{step.description}</p>
                </li>
              ))}
            </ol>

            {/* Amostra compacta de correção */}
            <div
              id="amostra"
              className="mt-10 sm:mt-12 rounded-2xl bg-[#faf9f6] border border-stone-200/90 overflow-hidden scroll-mt-20"
            >
              {/* Barra de nota + 5 competências legíveis no mobile */}
              <div className="p-4 sm:p-6 border-b border-stone-200/90 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-slate-600">
                    Exemplo de devolutiva · Herança africana no Brasil
                  </p>
                  <p className="mt-0.5 font-serif text-3xl font-semibold text-slate-950 tabular-nums">
                    940{' '}
                    <span className="font-sans text-sm font-normal text-slate-500">/ 1000</span>
                  </p>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 lg:min-w-[400px]">
                  {COMPETENCIES.map((comp) => {
                    const score = SAMPLE_SCORES[comp.id] ?? 180;
                    return (
                      <div key={comp.id}>
                        <div className="flex items-baseline justify-between text-sm">
                          <span className="font-medium text-slate-600">{comp.code}</span>
                          <span className="font-semibold text-slate-950 tabular-nums">{score}</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-stone-200/90 overflow-hidden">
                          <div
                            className={`h-full ${comp.barClass}`}
                            style={{ width: `${(score / 200) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Trecho curto clicável + comentário + áudio recolhível */}
              <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-stone-200/90">
                <div className="lg:col-span-7 p-4 sm:p-6 space-y-3 bg-white">
                  <p className="text-sm text-slate-600">
                    Toque nos trechos marcados para ver o comentário:
                  </p>
                  <AnnotatedEssayText
                    text={SAMPLE_ESSAY_TEXT}
                    annotations={SAMPLE_ANNOTATIONS}
                    selectedAnnotationId={selectedAnnId}
                    onSelectAnnotation={setSelectedAnnId}
                  />
                </div>

                <div className="lg:col-span-5 p-4 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-sm font-semibold text-[#1d4ed8]">
                      {activeSampleAnnotation.competency}
                    </p>
                    <p className="text-sm text-slate-600 italic">
                      “{activeSampleAnnotation.text}”
                    </p>
                    <p className="text-sm sm:text-base text-slate-900 leading-relaxed">
                      {activeSampleAnnotation.comment}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-stone-200/90">
                    {SAMPLE_CORRECTION_AUDIO_URL ? (
                      <div className="space-y-2">
                        <p className="text-sm font-semibold text-slate-950 flex items-center gap-2">
                          <Mic className="w-4 h-4 text-[#1d4ed8]" aria-hidden="true" />
                          Áudio do {PROFESSOR_PROFILE.shortName}
                        </p>
                        <audio
                          controls
                          preload="metadata"
                          src={SAMPLE_CORRECTION_AUDIO_URL}
                          className="w-full"
                        >
                          Seu navegador não suporta reprodução de áudio.
                        </audio>
                      </div>
                    ) : (
                      <details className="group">
                        <summary className="cursor-pointer list-none flex items-center justify-between gap-2 min-h-[40px] text-sm font-semibold text-slate-950 [&::-webkit-details-marker]:hidden">
                          <span className="inline-flex items-center gap-2">
                            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#eff6ff] text-[#1d4ed8] shrink-0">
                              <Mic className="w-4 h-4" aria-hidden="true" />
                            </span>
                            <span>
                              Áudio do {PROFESSOR_PROFILE.shortName}{' '}
                              <span className="font-normal text-slate-600 tabular-nums">
                                · 01:18
                              </span>
                            </span>
                          </span>
                          <ChevronDown
                            className="w-4 h-4 text-[#1d4ed8] shrink-0 transition-transform duration-200 group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <blockquote className="mt-3 border-l-2 border-[#1d4ed8] pl-3 text-sm text-slate-700 leading-relaxed">
                          {SAMPLE_AUDIO_TRANSCRIPT}
                        </blockquote>
                      </details>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Quem corrige (Prof. Diego + visual sutil do estúdio de áudio) */}
        <section
          id="professor"
          className="py-12 sm:py-18 bg-[#f6f4ef] border-t border-stone-200/80 scroll-mt-16"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-7 space-y-4">
                <h2 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                  Quem corrige a sua redação
                </h2>

                <div className="flex items-center gap-3.5 pt-1">
                  <ProfessorMonogram />
                  <div>
                    <p className="text-base font-semibold text-slate-950">
                      {PROFESSOR_PROFILE.name}
                    </p>
                    <p className="text-sm text-slate-600">{PROFESSOR_PROFILE.role}</p>
                  </div>
                </div>

                <p className="text-base text-slate-700 leading-relaxed max-w-[58ch]">
                  Desenvolvedor de ferramentas digitais para o ensino e criador de conteúdo sobre
                  redação do ENEM. Une 15 anos de sala de aula com tecnologia para acompanhar cada
                  estudante de perto, sem rodízio de corretores anônimos.
                </p>

                <ul className="space-y-2.5 pt-1 text-base text-slate-800">
                  {professorPoints.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-[#1d4ed8] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <p className="pt-1 text-sm text-slate-600">
                  Só 10 redações tiraram nota 1000 no ENEM 2025.{' '}
                  <a
                    href="/conheca/"
                    className="font-semibold text-[#1d4ed8] underline underline-offset-4 hover:text-[#1e40af] transition-colors"
                  >
                    Veja o porquê no tour visual
                  </a>
                </p>
              </div>

              <figure className="lg:col-span-5 overflow-hidden rounded-2xl border border-stone-200/90 bg-slate-900">
                <img
                  src="/assets/home/professor-studio-960.webp"
                  alt="Microfone de estúdio e folha de redação comentada da identidade Disserte"
                  width={960}
                  height={776}
                  loading="lazy"
                  className="w-full aspect-[16/10] sm:aspect-[5/4] object-cover"
                />
                <figcaption className="px-4 py-3 text-sm text-slate-200 bg-slate-950/90">
                  Devolutiva em áudio de até 90s gravada sobre o seu texto, sem respostas genéricas.
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* 4. Planos enxutos (Com Professor primeiro no mobile, centro no desktop) */}
        <section
          id="planos"
          className="py-12 sm:py-18 bg-white border-t border-stone-200/80 scroll-mt-16"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8 sm:mb-10">
              <h2 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                Comece grátis e evolua no seu ritmo
              </h2>
              <p className="mt-2 text-base text-slate-600 leading-relaxed">
                Pix na hora ou cartão em até 12x, sem assinatura automática.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 items-stretch">
              {/* Grátis (3º no mobile, 1º no desktop) */}
              <div className="order-3 md:order-1 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-950">Grátis</h3>
                  <p className="mt-2 font-serif text-3xl font-semibold text-slate-950 tabular-nums">
                    R$ 0
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">Sem cartão de crédito</p>

                  <ul className="mt-4 space-y-2 text-sm sm:text-base text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>2 correções completas com IA</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>Diagnóstico C1–C5 logo na 1ª redação e plano de estudo</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>Alerta de citação decorada</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-5">
                  <Button variant="secondary" size="md" fullWidth onClick={handleCTA}>
                    {isLoggedIn ? 'Ir para o painel' : 'Começar grátis'}
                  </Button>
                </div>
              </div>

              {/* Com Professor (1º no mobile, centro no desktop) */}
              <div className="order-1 md:order-2 rounded-2xl border-2 border-[#1d4ed8] bg-[#f8faff] p-5 sm:p-6 flex flex-col justify-between shadow-sm">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-950 inline-flex items-center gap-1.5">
                      <Star
                        className="w-4 h-4 text-[#1d4ed8] fill-[#1d4ed8]"
                        aria-hidden="true"
                      />
                      Com Professor
                    </h3>
                    <span className="text-sm font-semibold text-[#1d4ed8]">Mais escolhido</span>
                  </div>
                  <p className="mt-2 font-serif text-3xl font-semibold text-slate-950 tabular-nums">
                    R$ 54,90
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">Passe de 30 dias</p>

                  <ul className="mt-4 space-y-2 text-sm sm:text-base text-slate-800">
                    <li className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-[#1d4ed8] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>Trilhas + 30 correções com IA</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-[#1d4ed8] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>3 correções do {PROFESSOR_PROFILE.shortName} com áudio</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-[#1d4ed8] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>Créditos humanos válidos por 12 meses</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-5">
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'primary', size: 'md', fullWidth: true })}
                  >
                    Escolher Com Professor
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Prática (2º no mobile, 3º no desktop) */}
              <div className="order-2 md:order-3 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-950">Prática</h3>
                  <p className="mt-2 font-serif text-3xl font-semibold text-slate-950 tabular-nums">
                    R$ 24,90
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">Passe de 30 dias</p>

                  <ul className="mt-4 space-y-2 text-sm sm:text-base text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>Trilhas de prática guiada</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>30 correções com IA</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>Nota C1–C5 e alerta de citação decorada</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-5">
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'secondary', size: 'md', fullWidth: true })}
                  >
                    Escolher Prática
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-600">
              <p>
                Prefere só o olhar do professor?{' '}
                <Link
                  to="/planos"
                  className="font-semibold text-[#1d4ed8] underline underline-offset-4 hover:text-[#1e40af] transition-colors"
                >
                  Correção avulsa a partir de R$ 19,90
                </Link>
              </p>
              <p>Garantia de 7 dias se os créditos não forem usados.</p>
            </div>
          </div>
        </section>

        {/* Depoimentos reais (exibido automaticamente quando houver depoimentos cadastrados) */}
        {TESTIMONIALS.length > 0 && (
          <section
            id="depoimentos"
            className="py-12 sm:py-16 bg-[#f6f4ef] border-t border-stone-200/80 scroll-mt-16"
          >
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
              <h2 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-slate-950 mb-8">
                Quem já treinou na Disserte
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {TESTIMONIALS.map((item) => (
                  <figure
                    key={`${item.name}-${item.context}`}
                    className="border-t border-stone-300 pt-4 flex flex-col justify-between gap-3"
                  >
                    <blockquote className="text-base text-slate-700 leading-relaxed">
                      “{item.quote}”
                    </blockquote>
                    <figcaption className="text-sm text-slate-600">
                      <p className="font-semibold text-slate-950">{item.name}</p>
                      <p>{item.context}</p>
                      {typeof item.scoreBefore === 'number' &&
                        typeof item.scoreAfter === 'number' && (
                          <p className="mt-1 font-semibold text-[#1d4ed8] tabular-nums">
                            {item.scoreBefore} → {item.scoreAfter} pts
                          </p>
                        )}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 5. FAQ enxuto + Captura leve do Tema da semana */}
        <section
          id="faq"
          aria-labelledby="landing-faq-heading"
          className="py-12 sm:py-18 bg-[#f6f4ef] border-t border-stone-200/80 scroll-mt-16"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto">
              <h2
                id="landing-faq-heading"
                className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-slate-950 mb-6"
              >
                Perguntas frequentes
              </h2>

              <div className="divide-y divide-stone-200 border-t border-b border-stone-200">
                {faqItems.map((item) => (
                  <details key={item.q} className="group py-4">
                    <summary className="cursor-pointer list-none font-semibold text-base text-slate-950 flex items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                      <span>{item.q}</span>
                      <span
                        className="text-[#1d4ed8] text-xl font-normal transition-transform duration-200 group-open:rotate-45 shrink-0"
                        aria-hidden="true"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed pr-6">
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            </div>

            {/* Captura de leads sem login — Tema da semana */}
            <div
              id="tema-da-semana"
              className="mt-12 pt-10 border-t border-stone-200/90 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center scroll-mt-20"
            >
              <div className="lg:col-span-6 space-y-2.5">
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950">
                  Ainda não quer criar conta? Receba o tema da semana.
                </h2>
                <p className="text-base text-slate-600 leading-relaxed">
                  Toda semana, uma proposta no formato do ENEM com repertórios atuais direto no seu
                  e-mail ou WhatsApp.
                </p>
              </div>
              <div className="lg:col-span-6">
                <LeadCaptureForm
                  interest="tema_semana"
                  title="Receber o tema da semana grátis"
                  description="Sem spam e com cancelamento a qualquer momento."
                  buttonLabel="Quero receber grátis"
                  compact
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer enxuto */}
      <footer className="py-8 border-t border-stone-200/90 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-5">
            <BrandLogo to="/" size="sm" />

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <a
                href="/conheca/"
                className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Tour visual
              </a>
              <Link
                to="/temas"
                className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Temas
              </Link>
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
              {renderSupportLink(
                'Suporte',
                'text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]'
              )}
            </div>

            <p className="text-sm text-slate-600">
              © 2026 Disserte · {PROFESSOR_PROFILE.name}.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
