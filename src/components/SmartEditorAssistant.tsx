import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Highlighter,
  Loader2,
  ShieldAlert,
  Sparkles,
  SpellCheck,
  X,
} from 'lucide-react';
import type { DecisionChecklistResponse } from '../lib/enem/editorChecklistTypes';
import { scanEssayQuickDiagnostics } from '../lib/enem/pocketRepertoireScanner';
import { pluralize } from '../lib/text/pluralize';
import type { GrammarMatch } from '../types';
import { Button } from './ui/Button';
import { Alert } from './ui/States';

interface SmartEditorAssistantProps {
  text: string;
  repeatedWords: Record<string, number>;
  checklist: DecisionChecklistResponse | null;
  isCheckingDecision: boolean;
  autoCheckEnabled: boolean;
  onToggleAutoCheck: (next: boolean) => void;
  onRunDecisionChecklist: () => void;
  isAnalyzingHighlights: boolean;
  onRunHighlightAnalysis: () => void;
  grammarErrors: GrammarMatch[];
  isCheckingGrammar: boolean;
  onRunGrammarCheck: () => void;
  onApplyGrammarFix: (index: number, replacement: string) => void;
  onDismissGrammar: (index: number) => void;
  disabled?: boolean;
}

const C5_ORDER = [
  { id: 'c5_agent', shortLabel: 'Agente' },
  { id: 'c5_action', shortLabel: 'Ação' },
  { id: 'c5_means', shortLabel: 'Meio' },
  { id: 'c5_effect', shortLabel: 'Efeito' },
  { id: 'c5_detail', shortLabel: 'Detalh.' },
] as const;

export function SmartEditorAssistant({
  text,
  repeatedWords,
  checklist,
  isCheckingDecision,
  autoCheckEnabled,
  onToggleAutoCheck,
  onRunDecisionChecklist,
  isAnalyzingHighlights,
  onRunHighlightAnalysis,
  grammarErrors,
  isCheckingGrammar,
  onRunGrammarCheck,
  onApplyGrammarFix,
  onDismissGrammar,
  disabled = false,
}: SmartEditorAssistantProps) {
  const [showAllGrammar, setShowAllGrammar] = useState(false);

  const localDiagnostics = useMemo(() => {
    if (text.trim().length < 30) return null;
    return scanEssayQuickDiagnostics(text);
  }, [text]);

  const estruturaItems = useMemo(
    () => (checklist?.items || []).filter((item) => item.group === 'estrutura'),
    [checklist]
  );

  const c5ById = useMemo(() => {
    const map = new Map<string, (typeof checklist extends null ? never : DecisionChecklistResponse['items'][number])>();
    (checklist?.items || []).forEach((item) => {
      if (item.group === 'c5') map.set(item.id, item);
    });
    return map;
  }, [checklist]);

  const humanRightsItem = c5ById.get('c5_human_rights');
  const visibleGrammar = showAllGrammar ? grammarErrors : grammarErrors.slice(0, 6);

  const hasLocalAlerts = Boolean(
    localDiagnostics &&
      (localDiagnostics.pocketAlerts.length > 0 ||
        localDiagnostics.c5Signals.nullAgentMatches.length > 0)
  );

  return (
    <aside
      aria-label="Editor Inteligente de Redação"
      className="border-t md:border-t-0 md:border-l border-slate-200/80 bg-[#f7f8fa]/85 p-4 sm:p-5 md:w-80 lg:w-[340px] shrink-0 space-y-4 overflow-y-auto"
    >
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900 text-[15px] leading-tight">
            Editor Inteligente
          </h2>
          <p className="text-[12px] text-slate-600 mt-0.5 leading-snug">
            LanguageTool + checklist automático ENEM
          </p>
        </div>

        <label
          className="inline-flex items-center gap-1.5 cursor-pointer shrink-0 select-none"
          title="Checa estrutura e elementos automaticamente após pausas"
        >
          <span className="text-[11px] font-semibold text-slate-600">Auto</span>
          <input
            type="checkbox"
            role="switch"
            aria-label="Auto-checklist após pausas"
            checked={autoCheckEnabled}
            onChange={(e) => onToggleAutoCheck(e.target.checked)}
            className="sr-only peer"
          />
          <span className="w-8 h-4.5 rounded-full bg-slate-300 peer-checked:bg-[#1d4ed8] transition-colors relative after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-3.5 after:h-3.5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-3.5" />
        </label>
      </div>

      {/* Actions */}
      <div className="space-y-2">
        <div className="grid grid-cols-1 gap-2">
          <Button
            variant="primary"
            size="sm"
            fullWidth
            loading={isCheckingDecision}
            disabled={disabled || isCheckingDecision || text.trim().length < 30}
            iconLeft={<Sparkles className="w-3.5 h-3.5" />}
            onClick={onRunDecisionChecklist}
          >
            {isCheckingDecision ? 'Checando elementos...' : 'Checklist de elementos'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            loading={isCheckingGrammar}
            disabled={disabled || isCheckingGrammar || text.trim().length <= 15}
            iconLeft={<SpellCheck className="w-3.5 h-3.5 text-[#1d4ed8]" />}
            onClick={onRunGrammarCheck}
          >
            {isCheckingGrammar ? 'Revisando gramática...' : 'Gramática (LanguageTool)'}
          </Button>
        </div>

        <button
          type="button"
          disabled={disabled || isAnalyzingHighlights || text.trim().length <= 60}
          onClick={onRunHighlightAnalysis}
          className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1d4ed8] hover:text-[#1e40af] hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer py-1"
        >
          {isAnalyzingHighlights ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Highlighter className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {isAnalyzingHighlights ? 'Destacando...' : 'Destacar estrutura no texto'}
        </button>
      </div>

      {/* Layer 1: Instant local signals (0 ms) */}
      {(hasLocalAlerts || Object.keys(repeatedWords).length > 0) && (
        <section aria-label="Alertas instantâneos locais" className="space-y-2 pt-3 border-t border-slate-200/80">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[12px] font-semibold text-slate-700">
              Termômetro instantâneo
            </h3>
            <span className="text-[11px] font-medium text-slate-500">0 ms · local</span>
          </div>

          {localDiagnostics?.pocketAlerts.map((alert) => (
            <div
              key={alert.id}
              className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[12px] text-amber-950 space-y-0.5"
            >
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                {alert.label}
              </p>
              <p className="text-amber-900/90 leading-snug">{alert.tip}</p>
            </div>
          ))}

          {localDiagnostics && localDiagnostics.c5Signals.nullAgentMatches.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[12px] text-amber-950">
              <p className="font-semibold">
                Agente nulo (C5): “{localDiagnostics.c5Signals.nullAgentMatches.join('", "')}”
              </p>
              <p className="text-amber-900/90 mt-0.5 leading-snug">
                Substitua por órgão específico (ex.: Ministério da Educação).
              </p>
            </div>
          )}

          {Object.keys(repeatedWords).length > 0 && (
            <div className="rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-[12px]">
              <p className="font-semibold text-slate-700 mb-0.5">Palavras repetidas</p>
              <p className="text-amber-800 leading-relaxed tabular-nums">
                {Object.entries(repeatedWords)
                  .map(([word, count]) => `${word} (${count}x)`)
                  .join(' · ')}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Layer 2: Gemini Decision 2 Auto-Checklist */}
      {checklist && (
        <section aria-label="Checklist automático ENEM" className="space-y-3 pt-3 border-t border-slate-200/80">
          {!checklist.isAppropriate && (
            <Alert variant="error">
              Linguagem inadequada detectada. Revise seu texto antes de enviar.
            </Alert>
          )}

          {/* Readiness Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Prontidão para envio
                </p>
                <p className="text-sm font-bold text-slate-950 leading-snug mt-0.5">
                  {checklist.readiness.label}
                </p>
              </div>
              <span className="text-xs font-bold text-[#1d4ed8] tabular-nums shrink-0">
                {Math.round(checklist.readiness.confidence * 100)}% conf.
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[0, 1, 2, 3].map((seg) => (
                <div
                  key={seg}
                  className={`h-1.5 rounded-full transition-colors ${
                    seg <= checklist.readiness.level ? 'bg-[#1d4ed8]' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#eff6ff] border border-blue-200 px-2 py-0.5 font-semibold text-[#1d4ed8]">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                {checklist.engine === 'gemini-decision-2'
                  ? `Gemini Decision 2 · ${checklist.latencyMs} ms`
                  : 'Motor IA · Fallback'}
              </span>
              <span className="text-slate-500 tabular-nums">
                C5: {checklist.c5Count}/5
              </span>
            </div>
          </div>

          {/* Structure & Theme rows */}
          <div className="space-y-1.5">
            <h3 className="text-[12px] font-semibold text-slate-700">
              Estrutura & Tema (C2–C4)
            </h3>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
              {estruturaItems.map((item) => {
                const isOk = item.status === 'ok';
                const isPartial = item.status === 'partial';
                return (
                  <li key={item.id} className="px-3 py-2 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0 text-[12px]">
                        {isOk ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            aria-hidden="true"
                          />
                        ) : isPartial ? (
                          <AlertCircle
                            className="w-3.5 h-3.5 text-amber-600 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-3.5 h-3.5 text-slate-300 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`truncate ${
                            isOk
                              ? 'text-slate-900 font-medium'
                              : isPartial
                              ? 'text-amber-900 font-medium'
                              : 'text-slate-600'
                          }`}
                        >
                          {item.label}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 rounded px-1.5 py-0.5 shrink-0">
                        {item.competency}
                      </span>
                    </div>
                    {!isOk && (
                      <p className="pl-5 text-[11px] text-slate-600 leading-snug">
                        {item.hint}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* C5 Elements Pills */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[12px] font-semibold text-slate-700">
                Proposta de intervenção (C5)
              </h3>
              <span className="text-[11px] font-bold text-slate-800 tabular-nums">
                {checklist.c5Count}/5
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {C5_ORDER.map(({ id, shortLabel }) => {
                const el = c5ById.get(id);
                const status = el?.status ?? 'missing';
                const classes =
                  status === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : status === 'partial'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-white text-slate-500 border-slate-200';
                return (
                  <span
                    key={id}
                    title={el?.hint || shortLabel}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${classes}`}
                  >
                    {status === 'ok' ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                    ) : status === 'partial' ? (
                      <AlertCircle className="w-3 h-3 text-amber-600" aria-hidden="true" />
                    ) : (
                      <Circle className="w-3 h-3 text-slate-300" aria-hidden="true" />
                    )}
                    {shortLabel}
                  </span>
                );
              })}
            </div>

            {humanRightsItem && humanRightsItem.status !== 'ok' && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-900 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{humanRightsItem.hint}</span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Layer 3: LanguageTool 1-Click Grammar Fix */}
      {grammarErrors.length > 0 && (
        <section aria-label="Correções gramaticais LanguageTool" className="space-y-2 pt-3 border-t border-slate-200/80">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[12px] font-semibold text-slate-700 tabular-nums">
              LanguageTool ({grammarErrors.length})
            </h3>
            <span className="text-[11px] text-slate-500">1 clique para aplicar</span>
          </div>

          <div className="space-y-2">
            {visibleGrammar.map((err, i) => {
              const snippet = text.slice(err.offset, err.offset + err.length);
              const suggestions = (err.replacements || []).slice(0, 2);
              return (
                <div
                  key={`${err.offset}-${err.length}-${i}`}
                  className="bg-white p-2.5 rounded-xl text-[12px] border border-rose-200/90 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-rose-800 line-through decoration-rose-400 break-words">
                      {snippet || 'Trecho'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDismissGrammar(i)}
                      aria-label="Ignorar sugestão gramatical"
                      className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-slate-700 leading-snug">{err.message}</p>
                  {suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {suggestions.map((rep) => (
                        <button
                          key={rep.value}
                          type="button"
                          onClick={() => onApplyGrammarFix(i, rep.value)}
                          className="rounded-lg bg-[#eff6ff] border border-blue-200 text-[#1d4ed8] hover:bg-[#1d4ed8] hover:text-white px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          Aplicar: {rep.value}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {grammarErrors.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllGrammar((prev) => !prev)}
                className="text-[12px] font-semibold text-[#1d4ed8] hover:underline cursor-pointer"
              >
                {showAllGrammar
                  ? 'Mostrar menos'
                  : `Mostrar mais ${pluralize(grammarErrors.length - 6, 'alerta', 'alertas')}`}
              </button>
            )}
          </div>
        </section>
      )}
    </aside>
  );
}
