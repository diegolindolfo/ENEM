import React, { useState, useId } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  Minus,
  Printer,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { CompetenciaScore, GradingResult } from '../lib/enem/rubricTypes';
import { separarParagrafosTexto } from '../lib/enem/antiHallucinationValidator';
import { COMPETENCIES, type CompetencyId } from '../lib/design/tokens';
import { buttonStyles, essayReadingClassName } from '../lib/design/styles';
import { pluralize } from '../lib/text/pluralize';
import { humanizePedagogicalText } from '../lib/text/pedagogicalFeedback';
import { PRIORITY_ORDER } from '../lib/trails/diagnosis';
import type { Scores } from '../types';
import { HighlightedText } from './HighlightedText';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { Mascot } from './ui/Mascot';
import { Alert } from './ui/States';

const TIPO_DESVIO: Record<string, string> = {
  gramatical: 'Gramática',
  ortografia: 'Ortografia',
  pontuacao: 'Pontuação',
  escolha_vocabular: 'Vocabulário',
  convencoes_escrita: 'Convenções',
  truncamento: 'Truncamento',
  justaposicao: 'Justaposição',
  outro: 'Estrutura',
};

interface EssayMirrorProps {
  result: GradingResult;
  essayText?: string;
  compact?: boolean;
  showPrintButton?: boolean;
  showTextSection?: boolean;
  onApplyToGrade?: (scores: Scores, summary: string) => void;
}

export function EssayMirror({
  result,
  essayText,
  compact = false,
  showPrintButton = true,
  showTextSection = false,
  onApplyToGrade,
}: EssayMirrorProps) {
  const instanceId = useId();
  const ev = result.evidencias_auditadas;
  const priorityComps = COMPETENCIES.filter((comp) => result[comp.id].pontos < 200)
    .sort((a, b) => {
      const diff = result[a.id].pontos - result[b.id].pontos;
      if (diff !== 0) return diff;
      return PRIORITY_ORDER.indexOf(a.id) - PRIORITY_ORDER.indexOf(b.id);
    })
    .slice(0, 2);
  const [openComps, setOpenComps] = useState<Set<CompetencyId>>(
    () => new Set(priorityComps.map((comp) => comp.id))
  );
  const [textTab, setTextTab] = useState<'destaques' | 'paragrafos'>('destaques');

  const allCompsOpen = openComps.size === COMPETENCIES.length;
  const toggleAllComps = () => {
    setOpenComps(allCompsOpen ? new Set() : new Set(COMPETENCIES.map((c) => c.id)));
  };

  const toggleComp = (id: CompetencyId) => {
    setOpenComps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const nota = result.anulada ? 0 : result.nota_total;
  const isNota1000 = !result.anulada && nota === 1000;
  const corNota = result.anulada
    ? 'text-rose-700'
    : nota >= 900
    ? 'text-emerald-700'
    : nota >= 600
    ? 'text-slate-900'
    : 'text-amber-700';

  const falhas = ev?.falhas_sintaticas || [];
  const desvios = result.desvios_c1_validados || [];
  const proposta = ev?.proposta_intervencao;
  const paragrafos = essayText ? separarParagrafosTexto(essayText, ev?.eh_monobloco) : [];

  const resumoComp = (id: CompetencyId, item: CompetenciaScore): string => {
    switch (id) {
      case 'c1':
        if (falhas.length + desvios.length === 0) {
          return 'Sem desvios identificados';
        }
        return [
          desvios.length > 0 ? pluralize(desvios.length, 'desvio', 'desvios') : null,
          falhas.length > 0 ? pluralize(falhas.length, 'falha sintática', 'falhas sintáticas') : null,
        ]
          .filter(Boolean)
          .join(' · ');
      case 'c2': {
        const reps = ev?.repertorios || [];
        const productiveCount = reps.filter(
          (r) =>
            r.legitimado &&
            r.pertinente &&
            r.uso_produtivo &&
            !r.baseado_textos_motivadores &&
            !r.repertorio_de_bolso
        ).length;
        const pocketCount = reps.filter((r) => Boolean(r.repertorio_de_bolso)).length;
        if (pocketCount > 0 && productiveCount === 0) {
          return 'Alerta de citação decorada (repertório de bolso)';
        }
        if (pocketCount > 0 && productiveCount > 0) {
          return `${pluralize(productiveCount, 'repertório produtivo', 'repertórios produtivos')} · ${pluralize(pocketCount, 'citação decorada', 'citações decoradas')}`;
        }
        if (productiveCount > 0 && pocketCount === 0) {
          return `Repertório autoral · ${pluralize(productiveCount, 'repertório produtivo', 'repertórios produtivos')}`;
        }
        return pluralize(productiveCount, 'repertório produtivo', 'repertórios produtivos');
      }
      case 'c3':
        if (item.pontos === 200) return 'Projeto de texto estratégico';
        if (item.pontos >= 160) return 'Projeto de texto nítido · ajuste pontual na argumentação';
        if (item.pontos >= 120) return 'Argumentação em desenvolvimento · aprofundar defesa da tese';
        return 'Projeto de texto com lacunas argumentativas';
      case 'c4': {
        const interCount = ev?.conectivos_interparagrafos_contagem ?? 0;
        return `${pluralize(interCount, 'conectivo', 'conectivos')} interparágrafos`;
      }
      case 'c5': {
        const n = proposta
          ? [
              proposta.agente,
              proposta.acao,
              proposta.meio_modo,
              proposta.efeito,
              proposta.detalhamento,
            ].filter((e) => e?.valido).length
          : 0;
        return `${n} de 5 elementos válidos`;
      }
    }
  };

  const renderDetalhe = (id: CompetencyId) => {
    switch (id) {
      case 'c1':
        if (falhas.length === 0 && desvios.length === 0) {
          return <Vazio texto="Nenhum desvio ou falha sintática identificada." />;
        }
        return (
          <ul className="divide-y divide-slate-100">
            {falhas.map((f, i) => (
              <li key={`f-${i}`} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-slate-900 font-medium">“{f.trecho_original}”</span>
                  <RotuloEstado texto={`Sintaxe · ${TIPO_DESVIO[f.tipo] || f.tipo}`} tom="amber" />
                </div>
                {f.explicacao_curta && <p className="text-slate-600 mt-1">{f.explicacao_curta}</p>}
              </li>
            ))}
            {desvios.map((d, i) => (
              <li key={`d-${i}`} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="text-rose-700 line-through decoration-rose-300">
                      {d.trecho_original}
                    </span>
                    {d.forma_correta && (
                      <>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <span className="text-emerald-700 font-semibold">{d.forma_correta}</span>
                      </>
                    )}
                  </span>
                  <RotuloEstado texto={TIPO_DESVIO[d.tipo] || d.tipo} />
                </div>
                {d.explicacao_curta && <p className="text-slate-600 mt-1">{d.explicacao_curta}</p>}
              </li>
            ))}
          </ul>
        );

      case 'c2': {
        const reps = ev?.repertorios || [];
        const temaOk = ev?.abordagem_tema === 'completa';
        const tipoOk = ev?.tipo_textual === 'dissertativo_argumentativo';
        const partesCount = ev?.qtd_partes_texto ?? 0;
        const partesOk = partesCount >= 3;
        const pocketCount = reps.filter((r) => Boolean(r.repertorio_de_bolso)).length;
        const productiveCount = reps.filter(
          (r) =>
            r.legitimado &&
            r.pertinente &&
            r.uso_produtivo &&
            !r.baseado_textos_motivadores &&
            !r.repertorio_de_bolso
        ).length;
        return (
          <div className="space-y-3">
            <p className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={temaOk ? 'text-slate-700 font-medium' : 'text-amber-700 font-semibold'}>
                {temaOk
                  ? 'Tema completo'
                  : ev?.abordagem_tema === 'tangencia'
                  ? 'Tangenciou o tema'
                  : 'Fuga ao tema'}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className={tipoOk ? 'text-slate-700 font-medium' : 'text-amber-700 font-semibold'}>
                {tipoOk ? 'Dissertativo-argumentativo' : 'Tipo textual inadequado'}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className={partesOk ? 'text-slate-700 font-medium' : 'text-amber-700 font-semibold'}>
                {pluralize(partesCount, 'parte do texto', 'partes do texto')}
              </span>
            </p>
            {pocketCount === 0 && productiveCount > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                <Check className="w-3.5 h-3.5 text-emerald-600" strokeWidth={2.5} aria-hidden="true" />
                Repertório autoral articulado ao tema (sem citação decorada)
              </div>
            )}
            {pocketCount > 0 && (
              <Alert variant="warning">
                Alerta de citação decorada (repertório de bolso): {pluralize(pocketCount, 'citação genérica detectada', 'citações genéricas detectadas')}. Articule diretamente ao recorte temático para não perder pontos na C2.
              </Alert>
            )}
            {reps.length === 0 ? (
              <Vazio texto="Nenhum repertório externo registrado." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {reps.map((rep, i) => {
                  const status = rep.repertorio_de_bolso
                    ? { t: 'Repertório de bolso', tom: 'amber' as const }
                    : rep.baseado_textos_motivadores
                    ? { t: 'Dos motivadores', tom: 'amber' as const }
                    : !rep.legitimado
                    ? { t: 'Não legitimado', tom: 'amber' as const }
                    : !rep.pertinente
                    ? { t: 'Não pertinente', tom: 'amber' as const }
                    : rep.uso_produtivo
                    ? { t: 'Autoral · Produtivo', tom: 'emerald' as const }
                    : { t: 'Não produtivo', tom: 'slate' as const };
                  return (
                    <li
                      key={i}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-slate-900">“{rep.trecho_citado}”</p>
                        <p className="text-slate-500 mt-0.5 text-xs">{rep.fonte_ou_area}</p>
                        {rep.repertorio_de_bolso && rep.alerta_bolso_motivo && (
                          <p className="text-amber-800 bg-amber-50/80 border border-amber-200/80 rounded-lg px-2.5 py-1.5 mt-1.5 text-xs leading-relaxed">
                            {rep.alerta_bolso_motivo}
                          </p>
                        )}
                      </div>
                      <RotuloEstado texto={status.t} tom={status.tom} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      }

      case 'c3':
        return (
          <div className="space-y-2">
            <p className="text-slate-700">{humanizePedagogicalText(result.c3.justificativa_oficial)}</p>
            {ev?.possui_contradicao_grave && ev.contradicao_trecho && (
              <Alert variant="warning">
                Contradição grave detectada: “{ev.contradicao_trecho}”
              </Alert>
            )}
          </div>
        );

      case 'c4': {
        const inad = ev?.inadequacoes_coesivas || [];
        const reps = ev?.repeticoes_excessivas_palavras || [];
        const conecCount = ev?.conectivos_interparagrafos_contagem ?? 0;
        const conecOk = conecCount >= 2;
        return (
          <div className="space-y-3">
            <p className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={conecOk ? 'text-slate-700 font-medium' : 'text-amber-700 font-semibold'}>
                {pluralize(conecCount, 'conectivo entre parágrafos', 'conectivos entre parágrafos')}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className={inad.length === 0 ? 'text-slate-700 font-medium' : 'text-amber-700 font-semibold'}>
                {inad.length === 0
                  ? 'Sem inadequações'
                  : pluralize(inad.length, 'inadequação', 'inadequações')}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className={reps.length === 0 ? 'text-slate-700 font-medium' : 'text-amber-700 font-semibold'}>
                {reps.length === 0
                  ? 'Sem repetições excessivas'
                  : pluralize(reps.length, 'repetição', 'repetições')}
              </span>
            </p>
            {inad.length > 0 && (
              <ul className="divide-y divide-slate-100">
                {inad.map((it, i) => (
                  <li key={i} className="py-2 first:pt-0 last:pb-0">
                    <span className="text-slate-900 font-medium">“{it.conectivo}”</span>
                    {it.explicacao && <span className="text-slate-600">: {it.explicacao}</span>}
                  </li>
                ))}
              </ul>
            )}
            {reps.length > 0 && (
              <p className="text-slate-700">
                <span className="text-slate-500 font-medium">Repetições: </span>
                {reps.join(', ')}
              </p>
            )}
          </div>
        );
      }

      case 'c5': {
        if (!proposta) return <Vazio texto="Proposta de intervenção não identificada." />;
        const elementos: Array<{
          label: string;
          data?: { trecho: string; valido: boolean; nulo_motivo?: string };
        }> = [
          { label: 'Agente', data: proposta.agente },
          { label: 'Ação', data: proposta.acao },
          { label: 'Meio / modo', data: proposta.meio_modo },
          { label: 'Efeito', data: proposta.efeito },
          { label: 'Detalhamento', data: proposta.detalhamento },
        ];
        return (
          <ul className="divide-y divide-slate-100">
            {elementos.map((el, i) => {
              const ok = Boolean(el.data?.valido);
              const trecho = el.data?.trecho?.trim();
              const nuloMotivo = el.data?.nulo_motivo;
              return (
                <li key={i} className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-3">
                  <span
                    className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                      ok ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                    aria-hidden="true"
                  >
                    {ok ? (
                      <Check className="w-2.5 h-2.5" strokeWidth={3} />
                    ) : (
                      <Minus className="w-2.5 h-2.5" strokeWidth={3} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className={`font-semibold ${ok ? 'text-slate-900' : 'text-slate-600'}`}>
                      {el.label}
                    </p>
                    {trecho ? (
                      <p className={ok ? 'text-slate-700' : 'text-amber-800 line-through'}>
                        “{trecho}”
                      </p>
                    ) : (
                      <p className="text-slate-500 italic">Ausente</p>
                    )}
                    {nuloMotivo && <p className="text-amber-700 mt-0.5 text-xs">{nuloMotivo}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        );
      }
    }
  };

  const handleApplyScores = () => {
    if (!onApplyToGrade) return;
    const summary = result.anulada
      ? `Redação anulada (${result.motivo_anulacao}): ${result.justificativa_anulacao || ''}`
      : COMPETENCIES.map(
          (comp) =>
            `${comp.code} (${result[comp.id].pontos}/200): ${humanizePedagogicalText(result[comp.id].justificativa_oficial)}`
        ).join('\n');

    onApplyToGrade(
      {
        c1: result.c1.pontos,
        c2: result.c2.pontos,
        c3: result.c3.pontos,
        c4: result.c4.pontos,
        c5: result.c5.pontos,
      },
      summary
    );
  };

  const openAndScrollToComp = (id: CompetencyId) => {
    const panelDomId = `${instanceId}-comp-${id}`;
    setOpenComps((prev) => new Set(prev).add(id));
    document.getElementById(panelDomId)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="space-y-4">
      {/* Placar + Barras das 5 Competências */}
      <Card as="section" padding="md">
        {(onApplyToGrade || showPrintButton) && (
          <div
            className={`${
              onApplyToGrade ? 'flex' : 'hidden sm:flex'
            } flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-200/80`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13px] font-semibold uppercase tracking-wider text-slate-500">
                Nota nas 5 competências, como no ENEM
              </p>
              {result.copia_percentual !== undefined && result.copia_percentual > 0 && (
                <span
                  className={`text-[13px] font-medium tabular-nums ${
                    result.copia_percentual >= 25 ? 'text-amber-700' : 'text-slate-600'
                  }`}
                >
                  · {result.copia_percentual}% cópia dos motivadores
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 print:hidden">
              {onApplyToGrade && (
                <Button
                  variant="primary"
                  size="sm"
                  iconLeft={<Sparkles className="w-3.5 h-3.5" />}
                  onClick={handleApplyScores}
                >
                  Aplicar notas e resumo
                </Button>
              )}
              {showPrintButton && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`${buttonStyles({ variant: 'secondary', size: 'sm' })} hidden sm:inline-flex`}
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  Imprimir / PDF
                </button>
              )}
            </div>
          </div>
        )}

        {compact ? (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <p className={`text-4xl font-bold tracking-tight leading-none tabular-nums ${corNota}`}>
                {nota}
                <span className="text-base font-medium text-slate-500 ml-1">/1000</span>
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {COMPETENCIES.map((comp) => {
                const pts = result[comp.id].pontos;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    aria-label={`Ir para ${comp.code} ${comp.name}: ${pts} pontos`}
                    onClick={() => openAndScrollToComp(comp.id)}
                    className="text-left group cursor-pointer rounded-xl p-2 -m-2 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                  >
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full ${comp.barClass} transition-[width] duration-300`}
                        style={{ width: `${(pts / 200) * 100}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between gap-1">
                      <span className="text-[13px] font-semibold text-slate-600 group-hover:text-slate-900">
                        {comp.code}
                      </span>
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          pts <= 80 ? 'text-rose-700' : pts < 200 ? 'text-amber-700' : 'text-slate-900'
                        }`}
                      >
                        {pts}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-4 flex flex-col justify-between gap-4">
              {!(onApplyToGrade || showPrintButton) && (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[13px] font-semibold uppercase tracking-wider text-slate-500">
                    Nota nas 5 competências, como no ENEM
                  </p>
                  {result.copia_percentual !== undefined && result.copia_percentual > 0 && (
                    <span
                      className={`text-[13px] font-medium tabular-nums ${
                        result.copia_percentual >= 25 ? 'text-amber-700' : 'text-slate-600'
                      }`}
                    >
                      · {result.copia_percentual}% cópia
                    </span>
                  )}
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                  <p className="text-xs font-medium text-slate-500">Nota final estimada</p>
                  {result.copia_percentual !== undefined && result.copia_percentual > 0 && (
                    <span
                      className={`sm:hidden text-xs font-medium tabular-nums ${
                        result.copia_percentual >= 25 ? 'text-amber-700' : 'text-slate-600'
                      }`}
                    >
                      {result.copia_percentual}% de cópia dos motivadores (limite: 25%)
                    </span>
                  )}
                </div>
                <p className={`text-5xl sm:text-6xl font-bold tracking-tight leading-none tabular-nums ${corNota}`}>
                  {nota}
                  <span className="text-lg font-medium text-slate-500 ml-1">/1000</span>
                </p>
              </div>

              {isNota1000 ? (
                <div className="rounded-xl bg-emerald-50/90 border border-emerald-200 px-3.5 py-3 flex items-center gap-3">
                  <Mascot size="md" mood="celebrate" className="w-16 h-16" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-900 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                      Nota máxima!
                    </p>
                    <p className="text-xs text-emerald-800 leading-snug mt-0.5">
                      Desempenho exemplar nas 5 competências.
                    </p>
                  </div>
                </div>
              ) : nota >= 800 ? (
                <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 px-3.5 py-2.5 flex items-center gap-3">
                  <Mascot size="sm" mood="celebrate" />
                  <p className="text-[13px] text-emerald-900 leading-snug">
                    Ótimo desempenho! Veja abaixo onde lapidar os últimos pontos.
                  </p>
                </div>
              ) : nota < 700 ? (
                <div className="rounded-xl bg-[#f8faff] border border-blue-200/80 px-3.5 py-2.5 flex items-center gap-3">
                  <Mascot size="sm" mood="encourage" />
                  <p className="text-[13px] text-slate-700 leading-snug">
                    Bom ponto de partida — veja abaixo onde ganhar mais pontos.
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Mascot size="sm" mood="coach" />
                  <p className="text-[13px] text-slate-600 leading-snug">
                    Veja abaixo cada competência e toque para abrir os detalhes.
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-8 divide-y divide-slate-100 border border-slate-200/80 rounded-2xl bg-slate-50/40 overflow-hidden">
              {COMPETENCIES.map((comp) => {
                const pts = result[comp.id].pontos;
                const lost = 200 - pts;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    aria-label={`Ir para ${comp.code} ${comp.name}: ${pts} pontos`}
                    onClick={() => openAndScrollToComp(comp.id)}
                    className="w-full text-left px-4 py-3 hover:bg-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8]"
                  >
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${comp.dotClass}`} aria-hidden="true" />
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {comp.code} · {comp.name}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-2.5 shrink-0 tabular-nums">
                        {lost > 0 ? (
                          <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200/80 rounded-full px-2 py-0.5">
                            -{lost}
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 rounded-full px-2 py-0.5">
                            Máximo
                          </span>
                        )}
                        <span
                          className={`text-sm font-bold w-14 text-right ${
                            pts <= 80 ? 'text-rose-700' : pts < 200 ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {pts}/200
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200/70 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${comp.barClass} transition-[width] duration-300`}
                        style={{ width: `${(pts / 200) * 100}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Banner de Anulação */}
      {result.anulada && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-bold text-rose-900">Redação anulada (nota zero)</p>
            <p className="text-rose-800 text-[13px] sm:text-sm mt-0.5 leading-relaxed">
              {result.motivo_anulacao?.replace(/_/g, ' ').toLowerCase()}
              {result.justificativa_anulacao && `: ${result.justificativa_anulacao}`}
            </p>
          </div>
        </section>
      )}

      {/* Prioridade imediata: o que mudar primeiro */}
      {!result.anulada && priorityComps.length > 0 && (
        <section
          aria-labelledby={`${instanceId}-priority-heading`}
          className="rounded-2xl border border-amber-200/90 bg-amber-50/70 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <h3
              id={`${instanceId}-priority-heading`}
              className="text-sm font-bold text-slate-900 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              Priorize estes ajustes primeiro
            </h3>
            <span className="text-xs font-medium text-amber-900 tabular-nums">
              {priorityComps.length === 1 ? '1 foco principal' : `${priorityComps.length} focos principais`}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {priorityComps.map((comp) => {
              const item = result[comp.id];
              return (
                <div
                  key={comp.id}
                  className="rounded-xl bg-white/95 p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {comp.code} · {comp.name}
                      </span>
                      <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 tabular-nums shrink-0">
                        {item.pontos}/200
                      </span>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-600 leading-snug">
                      {resumoComp(comp.id, item)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAndScrollToComp(comp.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d4ed8] hover:underline self-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] rounded"
                  >
                    Ver detalhes
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Cabeçalho de controle do acordeão */}
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="text-xs sm:text-[13px] font-semibold text-slate-600">
          Detalhamento por competência
        </p>
        <button
          type="button"
          onClick={toggleAllComps}
          className="text-xs sm:text-[13px] font-semibold text-[#1d4ed8] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] rounded px-1 py-0.5"
        >
          {allCompsOpen ? 'Recolher todas' : 'Expandir todas'}
        </button>
      </div>

      {/* Acordeão das 5 competências */}
      <Card as="section" padding="none" className="divide-y divide-slate-200/80 overflow-hidden">
        {COMPETENCIES.map((comp) => {
          const item = result[comp.id];
          const aberta = openComps.has(comp.id);
          const perdeu = 200 - item.pontos;
          const wrapperId = `${instanceId}-comp-${comp.id}`;
          const buttonId = `${instanceId}-btn-${comp.id}`;
          const regionId = `${instanceId}-panel-${comp.id}`;

          return (
            <div key={comp.id} id={wrapperId} className="scroll-mt-24">
              <button
                id={buttonId}
                type="button"
                aria-expanded={aberta}
                aria-controls={regionId}
                onClick={() => toggleComp(comp.id)}
                className="w-full flex items-center gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-slate-50/90 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8]"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${comp.dotClass}`} aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-semibold text-slate-900">
                    <span className="text-slate-600 font-semibold mr-1.5">{comp.code}</span>
                    {comp.name}
                  </p>
                  <p className="text-[13px] text-slate-600 truncate">{resumoComp(comp.id, item)}</p>
                </div>
                {perdeu > 0 && (
                  <span className="text-[13px] font-semibold text-amber-700 shrink-0 tabular-nums">
                    -{perdeu}
                  </span>
                )}
                <span className="text-[15px] font-bold tabular-nums text-slate-900 w-9 text-right shrink-0">
                  {item.pontos}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 print:hidden ${
                    aberta ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div
                id={regionId}
                role="region"
                aria-labelledby={buttonId}
                className={`${aberta ? 'block' : 'hidden'} print:block px-4 sm:px-5 pb-4 pl-9 sm:pl-10 text-xs sm:text-sm leading-relaxed`}
              >
                {item.travas_acionadas.length > 0 && (
                  <div className="mb-3 space-y-1.5">
                    {item.travas_acionadas.map((t, i) => (
                      <p
                        key={i}
                        className="flex items-start gap-1.5 text-amber-900 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200/80 text-xs font-medium"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                        {t}
                      </p>
                    ))}
                  </div>
                )}
                {renderDetalhe(comp.id)}
              </div>
            </div>
          );
        })}
      </Card>

      {/* Texto com destaques ou parágrafos numerados */}
      {showTextSection && essayText && (
        <Card as="section" padding="none" className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 border-b border-slate-200/80">
            <div
              role="tablist"
              aria-label="Modo de visualização do texto"
              className="flex items-center gap-5 text-[13px] print:hidden"
            >
              <button
                type="button"
                role="tab"
                id={`${instanceId}-tab-destaques`}
                aria-selected={textTab === 'destaques'}
                aria-controls={`${instanceId}-tabpanel`}
                onClick={() => setTextTab('destaques')}
                className={`py-3 border-b-2 -mb-px transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                  textTab === 'destaques'
                    ? 'border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                Destaques IA
              </button>
              <button
                type="button"
                role="tab"
                id={`${instanceId}-tab-paragrafos`}
                aria-selected={textTab === 'paragrafos'}
                aria-controls={`${instanceId}-tabpanel`}
                onClick={() => setTextTab('paragrafos')}
                className={`py-3 border-b-2 -mb-px transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                  textTab === 'paragrafos'
                    ? 'border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                Parágrafos ({paragrafos.length})
              </button>
            </div>
            <span className="text-[13px] font-medium text-slate-600 tabular-nums py-2.5">
              {essayText.length} caracteres
            </span>
          </div>

          <div
            id={`${instanceId}-tabpanel`}
            role="tabpanel"
            aria-labelledby={
              textTab === 'destaques'
                ? `${instanceId}-tab-destaques`
                : `${instanceId}-tab-paragrafos`
            }
            className="p-5 sm:p-6"
          >
            {textTab === 'destaques' ? (
              <HighlightedText text={essayText} gradingResult={result} />
            ) : (
              <div className={`pl-6 space-y-4 ${essayReadingClassName}`}>
                {paragrafos.map((p, i) => (
                  <p key={i} className="indent-6 relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-6 top-1 text-xs font-sans font-bold text-slate-500 select-none indent-0 tabular-nums"
                    >
                      {i + 1}
                    </span>
                    {p}
                  </p>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

function RotuloEstado({
  texto,
  tom = 'slate',
}: {
  texto: string;
  tom?: 'slate' | 'amber' | 'emerald';
}) {
  const cores = {
    slate: 'text-slate-600',
    amber: 'text-amber-700 font-semibold',
    emerald: 'text-emerald-700 font-semibold',
  };
  return <span className={`text-xs shrink-0 whitespace-nowrap ${cores[tom]}`}>{texto}</span>;
}

function Vazio({ texto }: { texto: string }) {
  return (
    <p className="flex items-center gap-1.5 text-emerald-700 font-medium text-xs sm:text-sm">
      <Check className="w-4 h-4 shrink-0" aria-hidden="true" /> {texto}
    </p>
  );
}
