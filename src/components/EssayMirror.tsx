import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Minus,
  Printer,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { CompetenciaScore, GradingResult } from '../lib/enem/rubricTypes';
import { separarParagrafosTexto } from '../lib/enem/antiHallucinationValidator';
import type { Scores } from '../types';
import { RadarChart } from './RadarChart';
import { HighlightedText } from './HighlightedText';

type CompId = 'c1' | 'c2' | 'c3' | 'c4' | 'c5';

const COMPETENCIAS: { id: CompId; sigla: string; titulo: string; cor: string }[] = [
  { id: 'c1', sigla: 'C1', titulo: 'Norma culta', cor: 'bg-fuchsia-600' },
  { id: 'c2', sigla: 'C2', titulo: 'Tema e repertório', cor: 'bg-rose-600' },
  { id: 'c3', sigla: 'C3', titulo: 'Argumentação', cor: 'bg-sky-600' },
  { id: 'c4', sigla: 'C4', titulo: 'Coesão', cor: 'bg-amber-500' },
  { id: 'c5', sigla: 'C5', titulo: 'Proposta de intervenção', cor: 'bg-emerald-600' },
];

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
  const ev = result.evidencias_auditadas;
  const [openComps, setOpenComps] = useState<Set<CompId>>(
    () => new Set(COMPETENCIAS.filter((comp) => result[comp.id].pontos < 200).map((comp) => comp.id))
  );
  const [textTab, setTextTab] = useState<'destaques' | 'paragrafos'>('destaques');

  const toggleComp = (id: CompId) => {
    setOpenComps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const nota = result.anulada ? 0 : result.nota_total;
  const corNota = result.anulada
    ? 'text-rose-700'
    : nota >= 900
    ? 'text-emerald-700'
    : nota >= 600
    ? 'text-gray-900'
    : 'text-amber-700';

  const falhas = ev?.falhas_sintaticas || [];
  const desvios = result.desvios_c1_validados || [];
  const proposta = ev?.proposta_intervencao;
  const paragrafos = essayText ? separarParagrafosTexto(essayText, ev?.eh_monobloco) : [];

  const resumoComp = (id: CompId, item: CompetenciaScore): string => {
    switch (id) {
      case 'c1':
        return falhas.length + desvios.length === 0
          ? 'Sem desvios identificados'
          : `${desvios.length} desvio(s)${falhas.length ? ` · ${falhas.length} falha(s) sintática(s)` : ''}`;
      case 'c2':
        return `${
          (ev?.repertorios || []).filter(
            (r) => r.legitimado && r.pertinente && r.uso_produtivo && !r.baseado_textos_motivadores
          ).length
        } repertório(s) produtivo(s)`;
      case 'c3':
        return item.pontos === 200 ? 'Projeto de texto estratégico' : item.justificativa_oficial;
      case 'c4':
        return `${ev?.conectivos_interparagrafos_contagem ?? 0} conectivo(s) interparágrafos`;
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

  const renderDetalhe = (id: CompId) => {
    switch (id) {
      case 'c1':
        if (falhas.length === 0 && desvios.length === 0) {
          return <Vazio texto="Nenhum desvio ou falha sintática identificada." />;
        }
        return (
          <ul className="divide-y divide-gray-100">
            {falhas.map((f, i) => (
              <li key={`f-${i}`} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-gray-900 font-medium">“{f.trecho_original}”</span>
                  <RotuloEstado texto={`Sintaxe · ${TIPO_DESVIO[f.tipo] || f.tipo}`} tom="amber" />
                </div>
                {f.explicacao_curta && <p className="text-gray-600 mt-1">{f.explicacao_curta}</p>}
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
                        <ArrowRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span className="text-emerald-700 font-semibold">{d.forma_correta}</span>
                      </>
                    )}
                  </span>
                  <RotuloEstado texto={TIPO_DESVIO[d.tipo] || d.tipo} />
                </div>
                {d.explicacao_curta && <p className="text-gray-600 mt-1">{d.explicacao_curta}</p>}
              </li>
            ))}
          </ul>
        );

      case 'c2': {
        const reps = ev?.repertorios || [];
        const temaOk = ev?.abordagem_tema === 'completa';
        const tipoOk = ev?.tipo_textual === 'dissertativo_argumentativo';
        const partesOk = (ev?.qtd_partes_texto ?? 0) >= 3;
        return (
          <div className="space-y-3">
            <p className="text-[13px] text-gray-600">
              <span className={temaOk ? 'text-gray-700' : 'text-amber-700 font-semibold'}>
                {temaOk
                  ? 'Tema completo'
                  : ev?.abordagem_tema === 'tangencia'
                  ? 'Tangenciou o tema'
                  : 'Fuga ao tema'}
              </span>
              <span className="text-gray-300 mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className={tipoOk ? 'text-gray-700' : 'text-amber-700 font-semibold'}>
                {tipoOk ? 'Dissertativo-argumentativo' : 'Tipo textual inadequado'}
              </span>
              <span className="text-gray-300 mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className={partesOk ? 'text-gray-700' : 'text-amber-700 font-semibold'}>
                {ev?.qtd_partes_texto ?? 0} partes do texto
              </span>
            </p>
            {reps.length === 0 ? (
              <Vazio texto="Nenhum repertório externo registrado." />
            ) : (
              <ul className="divide-y divide-gray-100">
                {reps.map((rep, i) => {
                  const status = rep.baseado_textos_motivadores
                    ? { t: 'Dos motivadores', tom: 'amber' as const }
                    : !rep.legitimado
                    ? { t: 'Não legitimado', tom: 'amber' as const }
                    : !rep.pertinente
                    ? { t: 'Não pertinente', tom: 'amber' as const }
                    : rep.uso_produtivo
                    ? { t: 'Produtivo', tom: 'teal' as const }
                    : { t: 'Não produtivo', tom: 'zinc' as const };
                  return (
                    <li
                      key={i}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-gray-900">“{rep.trecho_citado}”</p>
                        <p className="text-gray-500 mt-0.5">{rep.fonte_ou_area}</p>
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
            <p className="text-gray-700">{result.c3.justificativa_oficial}</p>
            {ev?.possui_contradicao_grave && ev.contradicao_trecho && (
              <p className="text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-100">
                Contradição grave detectada: “{ev.contradicao_trecho}”
              </p>
            )}
          </div>
        );

      case 'c4': {
        const inad = ev?.inadequacoes_coesivas || [];
        const reps = ev?.repeticoes_excessivas_palavras || [];
        const conecOk = (ev?.conectivos_interparagrafos_contagem ?? 0) >= 2;
        return (
          <div className="space-y-3">
            <p className="text-[13px] text-gray-600">
              <span className={conecOk ? 'text-gray-700' : 'text-amber-700 font-semibold'}>
                {ev?.conectivos_interparagrafos_contagem ?? 0} conectivo(s) entre parágrafos
              </span>
              <span className="text-gray-300 mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className={inad.length === 0 ? 'text-gray-700' : 'text-amber-700 font-semibold'}>
                {inad.length === 0 ? 'Sem inadequações' : `${inad.length} inadequação(ões)`}
              </span>
              <span className="text-gray-300 mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className={reps.length === 0 ? 'text-gray-700' : 'text-amber-700 font-semibold'}>
                {reps.length === 0 ? 'Sem repetições excessivas' : `${reps.length} repetição(ões)`}
              </span>
            </p>
            {inad.length > 0 && (
              <ul className="divide-y divide-gray-100">
                {inad.map((it, i) => (
                  <li key={i} className="py-2 first:pt-0 last:pb-0">
                    <span className="text-gray-900 font-medium">“{it.conectivo}”</span>
                    {it.explicacao && <span className="text-gray-600">: {it.explicacao}</span>}
                  </li>
                ))}
              </ul>
            )}
            {reps.length > 0 && (
              <p className="text-gray-700">
                <span className="text-gray-500">Repetições: </span>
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
          <ul className="divide-y divide-gray-100">
            {elementos.map((el, i) => {
              const ok = Boolean(el.data?.valido);
              const trecho = el.data?.trecho?.trim();
              const nuloMotivo = el.data?.nulo_motivo;
              return (
                <li key={i} className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-3">
                  <span
                    className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                      ok ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {ok ? (
                      <Check className="w-2.5 h-2.5" strokeWidth={3} />
                    ) : (
                      <Minus className="w-2.5 h-2.5" strokeWidth={3} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className={`font-medium ${ok ? 'text-gray-900' : 'text-gray-600'}`}>
                      {el.label}
                    </p>
                    {trecho ? (
                      <p className={ok ? 'text-gray-700' : 'text-amber-800 line-through'}>
                        “{trecho}”
                      </p>
                    ) : (
                      <p className="text-gray-400 italic">Ausente</p>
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
      : COMPETENCIAS.map(
          (comp) => `${comp.sigla} (${result[comp.id].pontos}/200): ${result[comp.id].justificativa_oficial}`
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

  return (
    <div className="space-y-4">
      {/* Placar + Radar + Ações */}
      <section className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Espelho ENEM 2025
              </p>
              {result.copia_percentual !== undefined && result.copia_percentual > 0 && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    result.copia_percentual >= 25
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {result.copia_percentual}% cópia dos motivadores
                </span>
              )}
            </div>
            <p className={`text-4xl sm:text-5xl font-black tracking-tight leading-none mt-2 tabular-nums ${corNota}`}>
              {nota}
              <span className="text-base font-semibold text-gray-400 ml-1">/1000</span>
            </p>
          </div>

          <div className="flex items-center gap-3 print:hidden">
            {onApplyToGrade && (
              <button
                type="button"
                onClick={handleApplyScores}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Aplicar notas e resumo
              </button>
            )}
            {showPrintButton && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir / PDF
              </button>
            )}
          </div>
        </div>

        <div className={`mt-5 ${compact ? '' : 'grid grid-cols-1 md:grid-cols-12 gap-6 items-center'}`}>
          <div className={compact ? '' : 'md:col-span-7'}>
            <div className="grid grid-cols-5 gap-2 sm:gap-3">
              {COMPETENCIAS.map((comp) => {
                const pts = result[comp.id].pontos;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => {
                      setOpenComps((prev) => new Set(prev).add(comp.id));
                      document
                        .getElementById(`espelho-comp-${comp.id}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }}
                    className="text-left group cursor-pointer"
                  >
                    <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className={`h-full ${comp.cor} transition-all duration-300`}
                        style={{ width: `${(pts / 200) * 100}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between">
                      <span className="text-xs font-bold text-gray-500 group-hover:text-gray-900">
                        {comp.sigla}
                      </span>
                      <span
                        className={`text-sm font-black tabular-nums ${
                          pts <= 80 ? 'text-rose-700' : pts < 200 ? 'text-amber-700' : 'text-gray-900'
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

          {!compact && (
            <div className="md:col-span-5 flex justify-center">
              <RadarChart
                scores={[
                  result.c1.pontos,
                  result.c2.pontos,
                  result.c3.pontos,
                  result.c4.pontos,
                  result.c5.pontos,
                ]}
                size={190}
              />
            </div>
          )}
        </div>
      </section>

      {/* Banner de Anulação */}
      {result.anulada && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold text-rose-900">Redação Anulada (Nota Zero)</p>
            <p className="text-rose-800 text-[13px] mt-0.5">
              {result.motivo_anulacao?.replace(/_/g, ' ').toLowerCase()}
              {result.justificativa_anulacao && `: ${result.justificativa_anulacao}`}
            </p>
          </div>
        </section>
      )}

      {/* Acordeão das 5 competências */}
      <section className="bg-white rounded-2xl border border-gray-200/90 divide-y divide-gray-100 overflow-hidden shadow-sm">
        {COMPETENCIAS.map((comp) => {
          const item = result[comp.id];
          const aberta = openComps.has(comp.id);
          const perdeu = 200 - item.pontos;
          return (
            <div key={comp.id} id={`espelho-comp-${comp.id}`} className="scroll-mt-20">
              <button
                type="button"
                aria-expanded={aberta}
                onClick={() => toggleComp(comp.id)}
                className="w-full flex items-center gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-gray-50/80 transition-colors cursor-pointer"
              >
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${comp.cor}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900">
                    <span className="text-gray-500 font-semibold mr-1.5">{comp.sigla}</span>
                    {comp.titulo}
                  </p>
                  <p className="text-xs text-gray-500 truncate">{resumoComp(comp.id, item)}</p>
                </div>
                {perdeu > 0 && (
                  <span className="text-xs font-bold text-amber-700 shrink-0 tabular-nums">
                    -{perdeu}
                  </span>
                )}
                <span className="text-sm font-black tabular-nums text-gray-900 w-9 text-right shrink-0">
                  {item.pontos}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 print:hidden ${
                    aberta ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div
                className={`${aberta ? 'block' : 'hidden'} print:block px-4 sm:px-5 pb-4 pl-9 sm:pl-10 text-[13px] leading-relaxed`}
              >
                {item.travas_acionadas.length > 0 && (
                  <div className="mb-3 space-y-1.5">
                    {item.travas_acionadas.map((t, i) => (
                      <p
                        key={i}
                        className="flex items-start gap-1.5 text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-100 text-xs font-medium"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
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
      </section>

      {/* Texto com destaques ou parágrafos numerados */}
      {showTextSection && essayText && (
        <section className="bg-white rounded-2xl border border-gray-200/90 overflow-hidden shadow-sm">
          <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-gray-100">
            <div className="inline-flex p-0.5 bg-gray-100 rounded-lg text-xs font-bold print:hidden">
              <button
                type="button"
                onClick={() => setTextTab('destaques')}
                className={`px-3 py-1 rounded-md transition ${
                  textTab === 'destaques' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'
                }`}
              >
                Destaques IA
              </button>
              <button
                type="button"
                onClick={() => setTextTab('paragrafos')}
                className={`px-3 py-1 rounded-md transition ${
                  textTab === 'paragrafos' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'
                }`}
              >
                Parágrafos ({paragrafos.length})
              </button>
            </div>
            <span className="text-xs font-semibold text-gray-400">
              {essayText.length} caracteres
            </span>
          </div>

          <div className="p-5 sm:p-6">
            {textTab === 'destaques' ? (
              <HighlightedText text={essayText} gradingResult={result} />
            ) : (
              <div className="pl-6 space-y-4 text-[16px] leading-7 text-gray-800 font-serif max-w-[68ch]">
                {paragrafos.map((p, i) => (
                  <p key={i} className="indent-6 relative">
                    <span className="absolute -left-6 top-0.5 text-xs font-sans font-bold text-gray-400 select-none indent-0 tabular-nums">
                      {i + 1}
                    </span>
                    {p}
                  </p>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function RotuloEstado({ texto, tom = 'zinc' }: { texto: string; tom?: 'zinc' | 'amber' | 'teal' }) {
  const cores = {
    zinc: 'text-gray-500',
    amber: 'text-amber-700 font-semibold',
    teal: 'text-emerald-700 font-semibold',
  };
  return <span className={`text-xs shrink-0 whitespace-nowrap ${cores[tom]}`}>{texto}</span>;
}

function Vazio({ texto }: { texto: string }) {
  return (
    <p className="flex items-center gap-1.5 text-emerald-700 font-medium text-xs">
      <Check className="w-4 h-4 shrink-0" /> {texto}
    </p>
  );
}
