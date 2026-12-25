import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Mic, Star } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { COMPETENCIES } from '../lib/design/tokens';
import { buttonStyles } from '../lib/design/styles';
import {
  PROFESSOR_PROFILE,
  SAMPLE_CORRECTION_AUDIO_URL,
  TESTIMONIALS,
} from '../lib/brand/professor';
import type { Annotation } from '../types';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { AnnotatedEssayText } from '../components/ui/AnnotatedEssayText';
import { PublicLeadMagnet } from '../components/PublicLeadMagnet';
import { LeadCaptureForm } from '../components/LeadCaptureForm';

const SAMPLE_ESSAY_TEXT = `A Constituição Federal de 1988, em seu artigo 215, assegura a proteção às manifestações das culturas populares, indígenas e afro-brasileiras. No entanto, observa-se que os desafios para a valorização da herança africana no Brasil permanecem enraizados na estrutura social contemporânea. Sob essa ótica, cumpre analisar o apagamento epistemológico no ensino e o racismo institucional contra expressões culturais negras.

Em primeira análise, a deficiência na aplicação da Lei nº 10.639/2003 perpetua a invisibilização histórica da matriz africana. Segundo o pensador Sueli Carneiro, o epistemicídio desvaloriza sistematicamente os saberes produzidos por populações negras, reduzindo contribuições científicas e artísticas a notas periféricas no currículo.`;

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
  '"Sua evolução da primeira versão para esta já aparece na introdução: ao especificar o artigo 215 da Constituição, você saiu do lugar-comum e garantiu produtividade na C2. Para subir ainda mais na próxima escrita, corrija a concordância em \'a pensadora Sueli Carneiro\' na C1 e detalhe, na conclusão, quem fiscaliza a aplicação da lei nas escolas."';

const INEP_METRICS = [
  {
    value: '660',
    label: 'Média nacional no ENEM 2024',
    detail: 'Entre 3,18 milhões de participantes presentes.',
  },
  {
    value: '12',
    label: 'Notas 1000 no ENEM 2024',
    detail: 'Apenas 1 redação de escola pública em todo o país.',
  },
  {
    value: '10',
    label: 'Notas 1000 no ENEM 2025',
    detail: 'Menor marca da série histórica divulgada pelo INEP.',
  },
  {
    value: '211.859',
    label: 'Redações zeradas em 2025',
    detail: 'Fuga ao tema, texto insuficiente ou falhas estruturais.',
  },
];

function ProfessorAvatar() {
  if (PROFESSOR_PROFILE.photoUrl) {
    return (
      <img
        src={PROFESSOR_PROFILE.photoUrl}
        alt={PROFESSOR_PROFILE.name}
        className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shrink-0"
      />
    );
  }
  return (
    <div
      className="w-20 h-20 rounded-2xl bg-[#1d4ed8] text-white font-serif text-2xl font-semibold flex items-center justify-center shrink-0 select-none"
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

  const isLoggedIn = Boolean(currentUser && userProfile);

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
        'Envie seu texto e receba nota nas 5 competências, como no ENEM, alerta de citação decorada (repertório de bolso) e um plano de estudo para atacar o que mais tira pontos.',
    },
    {
      number: '2',
      title: 'Pratique com trilhas e correção na hora',
      description:
        'Use as trilhas de prática e a correção instantânea com IA para treinar argumentos, melhorar conectivos e limpar rascunhos sem esperar dias por retorno.',
    },
    {
      number: '3',
      title: `Versão final com o ${PROFESSOR_PROFILE.shortName} + áudio de 90s`,
      description:
        'Com o texto maduro, o mesmo professor corrige linha a linha seguindo a matriz oficial do INEP (C1–C5) e grava um áudio explicativo de até 90s, entregue em até 48h úteis.',
    },
  ];

  const parentHighlights = [
    {
      title: 'O mesmo professor o ano todo',
      description: `Sem rodízio de corretores anônimos. O ${PROFESSOR_PROFILE.shortName} acompanha o histórico do estudante e sabe exatamente quais vícios precisam sair da escrita.`,
    },
    {
      title: 'Evolução clara por competência',
      description:
        'Cada redação mostra a nota detalhada nas 5 competências do ENEM, deixando visível onde o estudante já domina e onde precisa praticar mais.',
    },
    {
      title: 'Pagamento simples, sem assinatura surpresa',
      description:
        'Passes de 30 dias ou créditos avulsos via Pix liberado na hora ou cartão em até 12x, sem renovação automática escondida no fim do mês.',
    },
    {
      title: 'Garantia de 7 dias sem burocracia',
      description:
        'Não gostou? Devolvemos seu dinheiro em até 7 dias, desde que os créditos não tenham sido usados.',
    },
  ];

  const faqItems: Array<{ q: string; a: React.ReactNode }> = [
    {
      q: 'Qual a diferença entre os planos Prática e Com Professor?',
      a: `O plano Prática (R$ 24,90 por 30 dias) dá acesso às trilhas de prática e 30 correções com IA para treinar rascunhos na hora. O plano Com Professor (R$ 54,90 por 30 dias) inclui tudo isso mais 3 correções feitas pelo ${PROFESSOR_PROFILE.name} com marcações linha a linha e áudio de até 90 segundos. Os créditos humanos valem por 12 meses.`,
    },
    {
      q: `Como recebo a correção com áudio do ${PROFESSOR_PROFILE.shortName}?`,
      a: `Ao enviar sua versão final para correção humana, o ${PROFESSOR_PROFILE.shortName} avalia seguindo a matriz oficial do INEP (C1–C5), comenta direto nos trechos do texto e grava um áudio de até 90 segundos. Tudo aparece no seu painel em até 48h úteis.`,
    },
    {
      q: 'O que é o alerta de citação decorada (repertório de bolso)?',
      a: 'Na Cartilha do Participante 2026, o INEP reforçou o alerta contra citações coringa decoradas e encaixadas sem relação real com o tema. O diagnóstico identifica esse padrão na Competência 2 e orienta como tornar seu repertório produtivo.',
    },
    {
      q: 'Como funciona o pagamento? Existe renovação automática?',
      a: 'Não existe assinatura nem renovação automática. Você escolhe um passe de 30 dias ou correções avulsas e paga com segurança pelo Mercado Pago, via Pix (liberação na hora) ou cartão de crédito em até 12x.',
    },
    {
      q: 'Como funciona a garantia de reembolso?',
      a: (
        <>
          Não gostou? Devolvemos seu dinheiro em até 7 dias, desde que os créditos não tenham sido
          usados. Para solicitar,{' '}
          <Link
            to={isLoggedIn ? '/profile#suporte' : '/login'}
            className="font-semibold text-[#1d4ed8] underline underline-offset-4 hover:text-[#1e40af] transition-colors"
          >
            fale com o suporte
          </Link>
          .
        </>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200/80">
        <nav
          aria-label="Navegação principal"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4"
        >
          <BrandLogo to="/" />

          <div className="hidden md:flex items-center gap-8">
            <a
              href="#como-funciona"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Como funciona
            </a>
            <a
              href="#planos"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Planos
            </a>
          </div>

          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <Button variant="primary" size="sm" onClick={handleCTA}>
                Ir para o painel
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
                  Começar grátis
                </Button>
              </>
            )}
          </div>
        </nav>
      </header>

      <main>
        {/* 1. Hero (2 columns desktop, lead magnet above the fold) */}
        <section className="py-12 sm:py-16 lg:py-20 bg-[#f7f8fa]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div className="lg:col-span-6 lg:pt-2">
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.25rem] font-semibold text-slate-950 tracking-[-0.025em] leading-[1.08]">
                  Redação corrigida pelo mesmo professor. Com áudio explicando o que mudar.
                </h1>

                <p className="mt-5 text-base text-slate-700 leading-relaxed max-w-[54ch]">
                  Não é curso de vídeo. É prática guiada com correção, do diagnóstico à evolução
                  real. Comece grátis: 2 correções com IA + diagnóstico por competência e plano de
                  estudo.
                </p>

                <div className="mt-7">
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={handleCTA}
                    className="w-full sm:w-auto"
                    iconRight={<ArrowRight className="w-4 h-4" />}
                  >
                    {isLoggedIn
                      ? 'Ir para o painel'
                      : 'Começar grátis: 2 correções + diagnóstico'}
                  </Button>

                  {!isLoggedIn && (
                    <p className="mt-3 text-sm text-slate-600">
                      Sem cartão · entre com Google em 10s
                    </p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6">
                <PublicLeadMagnet />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Como funciona em 3 passos */}
        <section
          id="como-funciona"
          className="py-16 sm:py-22 bg-white border-t border-slate-200/80 scroll-mt-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                Como funciona em três passos
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Treine rascunhos na hora com a IA e reserve a versão final para o acompanhamento do{' '}
                {PROFESSOR_PROFILE.name}.
              </p>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
              {steps.map((step, index) => (
                <li
                  key={step.number}
                  className={`border-t-2 pt-5 ${
                    index === 2 ? 'border-[#1d4ed8]' : 'border-slate-200'
                  }`}
                >
                  <p
                    className={`text-sm font-semibold tabular-nums mb-2 ${
                      index === 2 ? 'text-[#1d4ed8]' : 'text-slate-500'
                    }`}
                  >
                    Passo {step.number}
                  </p>
                  <h3 className="text-base font-semibold text-slate-950 mb-2">{step.title}</h3>
                  <p className="text-base text-slate-600 leading-relaxed">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 3. Amostra real de correção */}
        <section
          id="amostra"
          className="py-16 sm:py-22 bg-[#f7f8fa] border-t border-slate-200/80 scroll-mt-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                Veja como chega a sua devolutiva
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Clique nos trechos destacados para ver as marcações por competência e o formato do
                áudio do {PROFESSOR_PROFILE.shortName}.
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
              {/* Top score bar */}
              <div className="p-6 sm:p-8 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div>
                  <p className="text-sm font-medium text-slate-600">
                    Exemplo ilustrativo · Herança africana no Brasil
                  </p>
                  <p className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-slate-950 tabular-nums">
                    940{' '}
                    <span className="font-sans text-base font-normal text-slate-500">/ 1000</span>
                  </p>
                </div>

                <div className="grid grid-cols-5 gap-3 sm:gap-5 lg:min-w-[420px]">
                  {COMPETENCIES.map((comp) => {
                    const score = SAMPLE_SCORES[comp.id] ?? 180;
                    return (
                      <div key={comp.id}>
                        <div className="flex items-baseline justify-between text-sm">
                          <span className="font-medium text-slate-600">{comp.code}</span>
                          <span className="font-semibold text-slate-950 tabular-nums">{score}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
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

              {/* Essay text + Competency comment + Audio */}
              <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                <div className="lg:col-span-7 p-6 sm:p-8 space-y-4">
                  <p className="text-sm font-medium text-slate-600">
                    Trecho comentado (clique nos destaques em C1 e C2):
                  </p>
                  <AnnotatedEssayText
                    text={SAMPLE_ESSAY_TEXT}
                    annotations={SAMPLE_ANNOTATIONS}
                    selectedAnnotationId={selectedAnnId}
                    onSelectAnnotation={setSelectedAnnId}
                  />
                </div>

                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6 bg-[#fcfcfd]">
                  <div className="space-y-2.5">
                    <p className="text-sm font-semibold text-[#1d4ed8]">
                      {activeSampleAnnotation.competency}
                    </p>
                    <p className="text-sm text-slate-600 italic">
                      “{activeSampleAnnotation.text}”
                    </p>
                    <p className="text-base text-slate-900 leading-relaxed">
                      {activeSampleAnnotation.comment}
                    </p>
                  </div>

                  <div className="pt-6 border-t border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#eff6ff] text-[#1d4ed8] shrink-0">
                          <Mic className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-base font-semibold text-slate-950 leading-tight">
                            Áudio do {PROFESSOR_PROFILE.shortName}
                          </p>
                          <p className="text-sm text-slate-600 tabular-nums">
                            Duração 01:18 · 1x, 1.25x ou 1.5x
                          </p>
                        </div>
                      </div>
                    </div>

                    {SAMPLE_CORRECTION_AUDIO_URL ? (
                      <audio
                        controls
                        preload="metadata"
                        src={SAMPLE_CORRECTION_AUDIO_URL}
                        className="w-full"
                      >
                        Seu navegador não suporta reprodução de áudio.
                      </audio>
                    ) : (
                      <>
                        <blockquote className="border-l-2 border-[#1d4ed8] pl-3.5 text-sm text-slate-700 leading-relaxed">
                          {SAMPLE_AUDIO_TRANSCRIPT}
                        </blockquote>
                        <p className="text-sm text-slate-500">
                          Exemplo ilustrativo do formato de devolutiva em áudio gravado sobre a
                          redação do aluno.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Dados reais do ENEM */}
        <section
          id="dados-enem"
          className="py-16 sm:py-22 bg-slate-950 text-white scroll-mt-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                Os dados oficiais do ENEM explicam por que modelo pronto parou de funcionar
              </h2>
              <p className="mt-3 text-base text-slate-300 leading-relaxed">
                A banca aumentou o rigor na avaliação de repertório e projeto de texto. Quem treina
                com retorno específico sai na frente.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {INEP_METRICS.map((metric) => (
                <div key={metric.label} className="border-t border-slate-800 pt-5">
                  <p className="font-serif text-4xl font-semibold text-white tabular-nums">
                    {metric.value}
                  </p>
                  <p className="mt-2 text-base font-semibold text-slate-100">{metric.label}</p>
                  <p className="mt-1 text-sm text-slate-400 leading-relaxed">{metric.detail}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 pt-8 border-t border-slate-800 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <p className="text-base text-slate-200 leading-relaxed max-w-3xl">
                <strong className="font-semibold text-white">
                  Cartilha do Participante 2026:
                </strong>{' '}
                o INEP passou a alertar explicitamente contra o “repertório de bolso”, citações
                decoradas usadas sem vínculo real com o tema. Nosso diagnóstico sinaliza esse risco
                antes de você fechar o texto.
              </p>
              <p className="text-sm text-slate-400 shrink-0">
                Fonte: INEP (ENEM 2024, 2025 e Cartilha 2026).
              </p>
            </div>
          </div>
        </section>

        {/* 5. Quem corrige (Prof. Diego) */}
        <section
          id="professor"
          className="py-16 sm:py-22 bg-white border-t border-slate-200/80 scroll-mt-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div className="lg:col-span-7 space-y-5">
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                  Quem corrige a sua redação
                </h2>

                <div className="flex items-center gap-4 pt-1">
                  <ProfessorAvatar />
                  <div>
                    <p className="text-base font-semibold text-slate-950">
                      {PROFESSOR_PROFILE.name}
                    </p>
                    <p className="text-sm text-slate-600">{PROFESSOR_PROFILE.role}</p>
                  </div>
                </div>

                <p className="text-base text-slate-700 leading-relaxed max-w-[62ch]">
                  {PROFESSOR_PROFILE.bio}
                </p>
              </div>

              <div className="lg:col-span-5 lg:border-l lg:border-slate-200 lg:pl-10 space-y-4 lg:pt-14">
                <h3 className="text-base font-semibold text-slate-950">
                  O que você recebe em cada envio humano
                </h3>
                <ul className="space-y-3 text-base text-slate-700">
                  {PROFESSOR_PROFILE.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-[#1d4ed8] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Para pais e responsáveis */}
        <section
          id="responsaveis"
          className="py-16 sm:py-22 bg-[#f7f8fa] border-t border-slate-200/80 scroll-mt-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                Para pais e responsáveis
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Acompanhamento constante, métricas claras de evolução e contratação sem pegadinha.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
              {parentHighlights.map((item) => (
                <div key={item.title} className="border-t border-slate-300/80 pt-5">
                  <h3 className="text-base font-semibold text-slate-950 mb-2">{item.title}</h3>
                  <p className="text-base text-slate-600 leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Planos (3 cards) */}
        <section
          id="planos"
          className="py-16 sm:py-24 bg-white border-t border-slate-200/80 scroll-mt-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">
                Comece grátis e escolha como quer praticar
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Pix liberado na hora ou cartão em até 12x, sem assinatura automática.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {/* Grátis */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-950">Grátis</h3>
                  <p className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-slate-950 tabular-nums">
                    R$ 0
                  </p>
                  <p className="mt-1 text-sm text-slate-600">Sem cartão de crédito</p>

                  <ul className="mt-6 space-y-3 text-base text-slate-700">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>2 correções com IA</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>Diagnóstico das 5 competências e plano de estudo</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>Alerta de citação decorada (repertório de bolso)</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-8">
                  <Button variant="secondary" size="lg" fullWidth onClick={handleCTA}>
                    {isLoggedIn ? 'Ir para o painel' : 'Começar grátis'}
                  </Button>
                </div>
              </div>

              {/* Com Professor (Destacado) */}
              <div className="rounded-2xl border-2 border-[#1d4ed8] bg-[#f8faff] p-6 sm:p-7 flex flex-col justify-between shadow-sm">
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
                  <p className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-slate-950 tabular-nums">
                    R$ 54,90
                  </p>
                  <p className="mt-1 text-sm text-slate-600">Passe de 30 dias</p>

                  <ul className="mt-6 space-y-3 text-base text-slate-800">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-[#1d4ed8] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>Trilhas de prática + 30 correções com IA</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-[#1d4ed8] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        3 correções do {PROFESSOR_PROFILE.shortName} com áudio de até 90s
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-[#1d4ed8] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>Créditos humanos válidos por 12 meses</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-8">
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'primary', size: 'lg', fullWidth: true })}
                  >
                    Escolher Com Professor
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Prática */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-950">Prática</h3>
                  <p className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-slate-950 tabular-nums">
                    R$ 24,90
                  </p>
                  <p className="mt-1 text-sm text-slate-600">Passe de 30 dias</p>

                  <ul className="mt-6 space-y-3 text-base text-slate-700">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>Trilhas de prática guiada</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>30 correções com IA</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>Nota nas 5 competências e alerta de citação decorada</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-8">
                  <Link
                    to="/planos"
                    className={buttonStyles({ variant: 'secondary', size: 'lg', fullWidth: true })}
                  >
                    Escolher Prática
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-slate-600">
              <p>
                Prefere só o olhar do professor?{' '}
                <Link
                  to="/planos"
                  className="font-semibold text-[#1d4ed8] underline underline-offset-4 hover:text-[#1e40af] transition-colors"
                >
                  Correção avulsa a partir de R$ 19,90
                </Link>
              </p>
              <p>
                Não gostou? Devolvemos seu dinheiro em até 7 dias, desde que os créditos não tenham
                sido usados.
              </p>
            </div>
          </div>
        </section>

        {/* 7.5 Captura de leads sem login — Tema da semana */}
        <section
          id="tema-da-semana"
          aria-labelledby="tema-da-semana-heading"
          className="py-16 sm:py-20 bg-white border-t border-slate-200/80 scroll-mt-20"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-3">
                <h2
                  id="tema-da-semana-heading"
                  className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950"
                >
                  Ainda não quer criar conta? Receba o tema da semana.
                </h2>
                <p className="text-base text-slate-600 leading-relaxed">
                  Toda semana, uma proposta no formato do ENEM com recortes atuais e sugestões de repertório que fogem das citações decoradas — direto no seu e-mail ou WhatsApp.
                </p>
              </div>
              <div className="lg:col-span-6">
                <LeadCaptureForm
                  interest="tema_semana"
                  title="Receber o tema da semana grátis"
                  description="Deixe seu e-mail ou WhatsApp. Sem spam e com cancelamento a qualquer momento."
                  buttonLabel="Quero receber grátis"
                  compact
                />
              </div>
            </div>
          </div>
        </section>

        {/* 8. Depoimentos condicionais (apenas se houver depoimentos reais) */}
        {TESTIMONIALS.length > 0 && (
          <section
            id="depoimentos"
            className="py-16 sm:py-22 bg-[#f7f8fa] border-t border-slate-200/80 scroll-mt-20"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950 mb-10">
                Quem já treinou por aqui
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {TESTIMONIALS.map((item) => (
                  <figure
                    key={`${item.name}-${item.context}`}
                    className="border-t border-slate-300 pt-5 flex flex-col justify-between gap-4"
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

        {/* 9. FAQ enxuto (5 perguntas) */}
        <section
          id="faq"
          aria-labelledby="landing-faq-heading"
          className="py-16 sm:py-22 bg-[#f7f8fa] border-t border-slate-200/80 scroll-mt-20"
        >
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2
              id="landing-faq-heading"
              className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950 mb-8"
            >
              Perguntas frequentes
            </h2>

            <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
              {faqItems.map((item) => (
                <details key={item.q} className="group py-5">
                  <summary className="cursor-pointer list-none font-semibold text-base text-slate-950 flex items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <span
                      className="text-[#1d4ed8] text-xl font-normal transition-transform duration-200 group-open:rotate-45 shrink-0"
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-base text-slate-600 leading-relaxed pr-8">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 10. CTA final */}
        <section className="py-16 sm:py-22 bg-white border-t border-slate-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-[#1d4ed8] px-6 py-12 sm:px-12 sm:py-16 text-center text-white">
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight max-w-2xl mx-auto">
                Comece hoje pela sua primeira redação grátis
              </h2>
              <p className="mt-4 text-base text-blue-100 max-w-xl mx-auto leading-relaxed">
                Entre com sua conta Google em 10 segundos e receba 2 correções com IA, diagnóstico
                nas 5 competências e plano de estudo.
              </p>
              <div className="mt-8">
                <Button variant="inverted" size="lg" onClick={handleCTA}>
                  {isLoggedIn ? 'Ir para o painel' : 'Começar grátis'}
                </Button>
              </div>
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
              <a
                href="/conheca/"
                className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Tour visual
              </a>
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
                to={isLoggedIn ? '/profile#suporte' : '/login'}
                className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Suporte
              </Link>
            </div>

            <p className="text-sm text-slate-600">
              © 2026 Enem AI · {PROFESSOR_PROFILE.name}.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
