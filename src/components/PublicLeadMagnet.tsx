import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Mic,
  Search,
  Sparkles,
  FileText,
  ChevronDown,
} from 'lucide-react';
import {
  PUBLIC_SCANNER_SAMPLES,
  scanEssayQuickDiagnostics,
} from '../lib/enem/pocketRepertoireScanner';
import { PROFESSOR_PROFILE } from '../lib/brand/professor';
import { COMPETENCIES } from '../lib/design/tokens';
import { buttonStyles, textareaClassName } from '../lib/design/styles';
import type { Annotation } from '../types';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { AnnotatedEssayText } from './ui/AnnotatedEssayText';

const SAMPLE_ESSAY_TEXT = `A Constituição Federal de 1988, em seu artigo 215, assegura a proteção às manifestações das culturas populares, indígenas e afro-brasileiras. No entanto, observa-se que os desafios para a valorização da herança africana no Brasil permanecem enraizados na estrutura social contemporânea. Sob essa ótica, cumpre analisar o apagamento epistemológico no ensino e o racismo institucional contra expressões culturais negras.

Em primeira análise, a deficiência na aplicação da Lei nº 10.639/2003 perpetua a invisibilização histórica da matriz africana. Segundo o pensador Sueli Carneiro, o epistemicídio desvaloriza sistematicamente os saberes produzidos por populações negras, reduzindo contribuições científicas e artísticas a notas periféricas no currículo.

Ademais, o Ministério da Educação deve ampliar a fiscalização e o financiamento da lei, por meio da criação de repositórios didáticos regionais e formação docente contínua, a fim de garantir representatividade curricular qualificada nas escolas públicas e privadas.`;

function makeSampleAnnotation(id: string, snippet: string, comment: string): Annotation {
  const start = SAMPLE_ESSAY_TEXT.indexOf(snippet);
  return {
    id,
    start: Math.max(0, start),
    end: Math.max(0, start) + snippet.length,
    text: snippet,
    comment,
  };
}

const SAMPLE_ANNOTATIONS: Annotation[] = [
  makeSampleAnnotation(
    'sample-1',
    'em seu artigo 215',
    'Ótimo uso da CF/88: citar o artigo específico tira a referência do lugar-comum e blinda sua C2.'
  ),
  makeSampleAnnotation(
    'sample-2',
    'o pensador Sueli Carneiro',
    'Atenção na C1: ajuste de concordância nominal para "a pensadora Sueli Carneiro".'
  ),
  makeSampleAnnotation(
    'sample-3',
    'por meio da criação de repositórios didáticos regionais e formação docente contínua',
    'Meio/modo concreto e detalhado (C5). Isso diferencia sua proposta de uma frase vaga.'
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
  '"Olá! Sua evolução entre a primeira versão e esta está nítida: você fugiu do repertório de bolso ao especificar o Art. 215 da Constituição e articulou muito bem o conceito de epistemicídio. Dois ajustes rápidos para buscar 980–1000: corrija "a pensadora Sueli Carneiro" na C1 e, na conclusão, deixe explícito quem fiscaliza os repositórios regionais. Na próxima redação, foque exatamente nesses dois detalhes."';

export function PublicLeadMagnet() {
  const [activeTab, setActiveTab] = useState<'scanner' | 'sample'>('scanner');
  const [text, setText] = useState('');
  const [analyzedText, setAnalyzedText] = useState<string | null>(null);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(SAMPLE_ANNOTATIONS[0].id);
  const [showTranscript, setShowTranscript] = useState(false);

  const diagnostic = useMemo(
    () => (analyzedText ? scanEssayQuickDiagnostics(analyzedText) : null),
    [analyzedText]
  );

  const handleAnalyze = () => {
    const trimmed = text.trim();
    if (trimmed.length < 20) return;
    setAnalyzedText(trimmed);
  };

  const handleLoadSample = (kind: 'cliche' | 'authorial') => {
    const sample = PUBLIC_SCANNER_SAMPLES[kind];
    setText(sample);
    setAnalyzedText(sample);
  };

  const activeSampleAnnotation =
    SAMPLE_ANNOTATIONS.find((a) => a.id === selectedAnnId) || SAMPLE_ANNOTATIONS[0];

  return (
    <section
      id="diagnostico"
      aria-labelledby="diagnostico-heading"
      className="py-14 sm:py-20 bg-white border-b border-slate-200/80 scroll-mt-20"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#1d4ed8] mb-2">
            Experimente agora · Sem criar conta
          </p>
          <h2
            id="diagnostico-heading"
            className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950"
          >
            Teste um parágrafo agora e veja o que pode tirar pontos da sua nota.
          </h2>
          <p className="mt-2.5 text-[15px] sm:text-base text-slate-600 leading-relaxed">
            Descubra na hora se sua citação parece clichê ("repertório de bolso") ou clique numa
            redação comentada pelo {PROFESSOR_PROFILE.shortName}.
          </p>
        </div>

        {/* Underline tablist */}
        <div
          role="tablist"
          aria-label="Demonstrações públicas gratuitas"
          className="flex flex-wrap gap-6 border-b border-slate-200 mb-6"
        >
          <button
            type="button"
            role="tab"
            id="tab-scanner"
            aria-selected={activeTab === 'scanner'}
            aria-controls="panel-scanner"
            onClick={() => setActiveTab('scanner')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
              activeTab === 'scanner'
                ? 'border-[#1d4ed8] text-[#1d4ed8]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            Testar se minha citação é clichê
          </button>
          <button
            type="button"
            role="tab"
            id="tab-sample"
            aria-selected={activeTab === 'sample'}
            aria-controls="panel-sample"
            onClick={() => setActiveTab('sample')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
              activeTab === 'sample'
                ? 'border-[#1d4ed8] text-[#1d4ed8]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            Amostra Real · {PROFESSOR_PROFILE.shortName}
          </button>
        </div>

        {activeTab === 'scanner' && (
          <div id="panel-scanner" role="tabpanel" aria-labelledby="tab-scanner" className="space-y-5">
            <Card padding="lg" className="border-slate-200/90 bg-[#f7f8fa]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <label htmlFor="public-scanner-input" className="text-sm font-semibold text-slate-900">
                  Cole 1 parágrafo (introdução, desenvolvimento ou conclusão)
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadSample('cliche')}
                    className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
                  >
                    Testar texto com repertório de bolso
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSample('authorial')}
                    className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
                  >
                    Testar texto autoral
                  </button>
                </div>
              </div>

              <textarea
                id="public-scanner-input"
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Ex.: Desde a antiguidade, a obra Utopia de Thomas More idealiza uma sociedade perfeita..."
                className={`${textareaClassName} bg-white focus:border-[#1d4ed8] focus:ring-[#1d4ed8]/20`}
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Resultado na hora · sem precisar criar conta.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  disabled={text.trim().length < 20}
                  iconLeft={<Search className="w-4 h-4" />}
                  onClick={handleAnalyze}
                >
                  Diagnosticar trecho
                </Button>
              </div>
            </Card>

            {diagnostic && (
              <Card padding="lg" className="border-slate-200 space-y-5">
                <div
                  className={`rounded-xl border p-4 flex items-start gap-3 ${
                    diagnostic.verdict.tone === 'rose'
                      ? 'bg-rose-50 border-rose-200 text-rose-950'
                      : diagnostic.verdict.tone === 'amber'
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  }`}
                >
                  {diagnostic.verdict.tone === 'emerald' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        diagnostic.verdict.tone === 'rose' ? 'text-rose-600' : 'text-amber-600'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="font-semibold text-sm sm:text-base">
                      {diagnostic.verdict.headline}
                    </p>
                    <p className="text-sm mt-1 leading-relaxed opacity-90">
                      {diagnostic.verdict.summary}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div className="rounded-xl bg-[#f7f8fa] border border-slate-200/80 p-3.5">
                    <p className="text-xs font-semibold text-slate-500 mb-1">Extensão estimada</p>
                    <p className="font-semibold text-slate-900 tabular-nums">
                      {diagnostic.wordCount} palavras · ~{diagnostic.estimatedLines} linha(s)
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#f7f8fa] border border-slate-200/80 p-3.5">
                    <p className="text-xs font-semibold text-slate-500 mb-1">
                      Conectivos encontrados (C4)
                    </p>
                    <p className="font-semibold text-slate-900">
                      {diagnostic.connectivesFound.length > 0
                        ? diagnostic.connectivesFound.join(', ')
                        : 'Nenhum conectivo detectado ainda'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#f7f8fa] border border-slate-200/80 p-3.5">
                    <p className="text-xs font-semibold text-slate-500 mb-1">
                      Sinais de proposta (C5)
                    </p>
                    <p className="font-semibold text-slate-900">
                      {diagnostic.c5Signals.nullAgentMatches.length > 0
                        ? `Agente nulo: "${diagnostic.c5Signals.nullAgentMatches.join('", "')}"`
                        : [
                            diagnostic.c5Signals.hasAgentSignal ? 'Agente' : null,
                            diagnostic.c5Signals.hasMeansSignal ? 'Meio' : null,
                            diagnostic.c5Signals.hasEffectSignal ? 'Efeito' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Sem proposta explícita neste trecho'}
                    </p>
                  </div>
                </div>

                {diagnostic.pocketAlerts.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Pontos de atenção encontrados ({diagnostic.pocketAlerts.length})
                    </p>
                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 overflow-hidden">
                      {diagnostic.pocketAlerts.map((alert) => (
                        <li key={alert.id} className="p-3.5 bg-white space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {alert.label}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                alert.severity === 'alto'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {alert.severity === 'alto' ? 'Risco alto C2' : 'Atenção'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 italic">
                            Trecho: “{alert.matchedText}”
                          </p>
                          <p className="text-sm text-slate-700 leading-relaxed">{alert.tip}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
                    Quer receber sua nota completa nas 5 competências e continuar a partir deste
                    trecho? Crie sua conta grátis com Google e ganhe 2 correções IA.
                  </p>
                  <Link
                    to="/login?redirect=/student/new-essay"
                    onClick={() => {
                      if (!analyzedText) return;
                      try {
                        localStorage.setItem('enem_lead_draft', analyzedText);
                      } catch {
                        // Ignore storage errors
                      }
                    }}
                    className={buttonStyles({ variant: 'primary', size: 'md' })}
                  >
                    Corrigir minha redação inteira grátis
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            )}
          </div>
        )}

        {activeTab === 'sample' && (
          <div id="panel-sample" role="tabpanel" aria-labelledby="tab-sample">
            <Card padding="lg" className="border-slate-200 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Exemplo ilustrativo de espelho · Herança Africana no Brasil
                  </p>
                  <p className="text-3xl sm:text-4xl font-bold tracking-tight text-emerald-700 tabular-nums mt-1">
                    940
                    <span className="text-base font-medium text-slate-500 ml-1">/1000</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    Selo Autoral (C2)
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff6ff] border border-blue-200 px-3 py-1 text-xs font-semibold text-[#1d4ed8]">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    IA + {PROFESSOR_PROFILE.shortName}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {COMPETENCIES.map((comp) => {
                  const score = SAMPLE_SCORES[comp.id] ?? 180;
                  return (
                    <div key={comp.id} className="rounded-xl bg-[#f7f8fa] border border-slate-200/80 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5">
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

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-2">
                  <p className="text-xs font-semibold text-slate-500">
                    Clique nos trechos destacados para ler o comentário do professor:
                  </p>
                  <div className="rounded-xl bg-[#f7f8fa] border border-slate-200/80 p-4">
                    <AnnotatedEssayText
                      text={SAMPLE_ESSAY_TEXT}
                      annotations={SAMPLE_ANNOTATIONS}
                      selectedAnnotationId={selectedAnnId}
                      onSelectAnnotation={setSelectedAnnId}
                    />
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                      Comentário selecionado
                    </p>
                    <p className="text-xs text-slate-600 italic">
                      “{activeSampleAnnotation.text}”
                    </p>
                    <p className="text-sm text-slate-900 font-medium leading-relaxed">
                      {activeSampleAnnotation.comment}
                    </p>
                  </div>

                  {/* Honest illustrative audio format card */}
                  <div className="rounded-xl bg-white border border-slate-200 border-l-4 border-l-[#1d4ed8] p-4 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#eff6ff] text-[#1d4ed8] shrink-0">
                        <Mic className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Áudio do professor · 01:15
                        </p>
                        <p className="text-xs text-slate-600">
                          Exemplo ilustrativo do formato de devolutiva em áudio gravado pessoalmente
                          pelo {PROFESSOR_PROFILE.shortName}.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                        <div className="h-full w-2/5 bg-[#1d4ed8] rounded-full" />
                      </div>
                      <span className="text-xs font-semibold text-slate-600 tabular-nums">
                        1x · 1.25x · 1.5x
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowTranscript((prev) => !prev)}
                      aria-expanded={showTranscript}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d4ed8] hover:underline cursor-pointer"
                    >
                      {showTranscript ? 'Ocultar transcrição do exemplo' : 'Ver transcrição de exemplo'}
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${showTranscript ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {showTranscript && (
                      <p className="text-xs text-slate-700 leading-relaxed bg-[#f7f8fa] rounded-lg p-3 border border-slate-200/80">
                        {SAMPLE_AUDIO_TRANSCRIPT}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>
    </section>
  );
}
