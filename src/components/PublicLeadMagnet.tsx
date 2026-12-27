import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Search,
} from 'lucide-react';
import {
  PUBLIC_SCANNER_SAMPLES,
  scanEssayQuickDiagnostics,
} from '../lib/enem/pocketRepertoireScanner';
import { track, trackOnce } from '../lib/analytics';
import { buttonStyles, textareaClassName } from '../lib/design/styles';
import { Button } from './ui/Button';

interface PublicLeadMagnetProps {
  /** Recolhe o campo de texto por padrão em telas menores que `md` para manter a 1ª dobra limpa. */
  collapsibleOnMobile?: boolean;
}

export function PublicLeadMagnet({ collapsibleOnMobile = true }: PublicLeadMagnetProps) {
  const [text, setText] = useState('');
  const [analyzedText, setAnalyzedText] = useState<string | null>(null);
  const [activeSample, setActiveSample] = useState<'cliche' | 'authorial' | null>(null);
  const [mobileOpen, setMobileOpen] = useState(!collapsibleOnMobile);

  const diagnostic = useMemo(
    () => (analyzedText ? scanEssayQuickDiagnostics(analyzedText) : null),
    [analyzedText]
  );

  const handleAnalyze = () => {
    const trimmed = text.trim();
    if (trimmed.length < 20) return;
    setAnalyzedText(trimmed);
    trackOnce('lead_magnet_used', { chars: trimmed.length });
  };

  const handleLoadSample = (kind: 'cliche' | 'authorial') => {
    const sample = PUBLIC_SCANNER_SAMPLES[kind];
    setActiveSample(kind);
    setText(sample);
    setAnalyzedText(sample);
    setMobileOpen(true);
    trackOnce('lead_magnet_used', { chars: sample.length, sample: kind });
  };

  const handleCtaClick = () => {
    track('lead_magnet_cta');
    if (!analyzedText) return;
    try {
      localStorage.setItem('enem_lead_draft', analyzedText);
    } catch {
      // Ignore storage errors
    }
  };

  const c5Summary = diagnostic
    ? diagnostic.c5Signals.nullAgentMatches.length > 0
      ? `Agente vago: "${diagnostic.c5Signals.nullAgentMatches.join('", "')}"`
      : [
          diagnostic.c5Signals.hasAgentSignal ? 'Agente' : null,
          diagnostic.c5Signals.hasMeansSignal ? 'Meio' : null,
          diagnostic.c5Signals.hasEffectSignal ? 'Efeito' : null,
        ]
          .filter(Boolean)
          .join(', ')
    : '';

  return (
    <div
      id="diagnostico"
      className="rounded-2xl bg-white/95 backdrop-blur-xs border border-stone-200/90 shadow-sm text-left scroll-mt-24 overflow-hidden"
    >
      {/* Gatilho compacto no mobile (recolhido por padrão) */}
      {collapsibleOnMobile && (
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="public-scanner-body"
          className="md:hidden w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-stone-50/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8]"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-950 leading-snug">
              Prévia rápida de parágrafo (C2 e C4)
            </span>
            <span className="block text-sm text-slate-600 leading-snug mt-0.5">
              Sem criar conta · alerta em 5s de citação decorada e conectivos
            </span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-[#1d4ed8] shrink-0 transition-transform duration-200 ${
              mobileOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      )}

      <div
        id="public-scanner-body"
        className={`${
          collapsibleOnMobile && !mobileOpen ? 'hidden md:block' : 'block'
        } ${collapsibleOnMobile ? 'border-t border-stone-200/80 md:border-t-0' : ''} p-4 sm:p-6`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <label
            htmlFor="public-scanner-input"
            className={`${
              collapsibleOnMobile ? 'sr-only md:not-sr-only' : ''
            } text-sm sm:text-base font-semibold text-slate-950 leading-snug`}
          >
            Prévia rápida (C2 e C4): cole um parágrafo e teste em 5s
          </label>

          {/* Controle segmentado para exemplos (sem quebra órfã no mobile) */}
          <div
            role="group"
            aria-label="Testar com um exemplo pronto"
            className="inline-grid grid-cols-2 sm:inline-flex rounded-xl border border-stone-200 bg-[#f7f6f2] p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => handleLoadSample('cliche')}
              aria-pressed={activeSample === 'cliche'}
              className={`px-3 py-2 min-h-[44px] text-sm font-medium rounded-[10px] transition-colors cursor-pointer ${
                activeSample === 'cliche'
                  ? 'bg-white text-[#1d4ed8] shadow-xs'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Citação decorada
            </button>
            <button
              type="button"
              onClick={() => handleLoadSample('authorial')}
              aria-pressed={activeSample === 'authorial'}
              className={`px-3 py-2 min-h-[44px] text-sm font-medium rounded-[10px] transition-colors cursor-pointer ${
                activeSample === 'authorial'
                  ? 'bg-white text-[#1d4ed8] shadow-xs'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Repertório autoral
            </button>
          </div>
        </div>

        <textarea
          id="public-scanner-input"
          rows={3}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (activeSample) setActiveSample(null);
          }}
          placeholder="Ex.: Desde a antiguidade, a obra Utopia de Thomas More idealiza uma sociedade perfeita..."
          className={`${textareaClassName} text-sm sm:text-[15px] bg-[#f7f6f2] focus:bg-white focus:border-[#1d4ed8] focus:ring-[#1d4ed8]/20`}
        />

        <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-600 leading-snug">
            Análise parcial instantânea: verifica citação decorada (C2) e conectivos (C4). A nota completa nas 5 competências fica na plataforma.
          </p>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={text.trim().length < 20}
            iconLeft={<Search className="w-4 h-4" />}
            onClick={handleAnalyze}
            className="w-full sm:w-auto shrink-0"
          >
            Analisar trecho
          </Button>
        </div>

        {diagnostic && (
          <div
            aria-live="polite"
            className="mt-4 pt-4 border-t border-stone-200 space-y-4"
          >
            <div
              className={`border-l-4 pl-3.5 py-0.5 flex items-start gap-2.5 ${
                diagnostic.verdict.tone === 'rose'
                  ? 'border-rose-600 text-slate-900'
                  : diagnostic.verdict.tone === 'amber'
                  ? 'border-amber-500 text-slate-900'
                  : 'border-emerald-600 text-slate-900'
              }`}
            >
              {diagnostic.verdict.tone === 'emerald' ? (
                <CheckCircle2
                  className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    diagnostic.verdict.tone === 'rose' ? 'text-rose-600' : 'text-amber-600'
                  }`}
                  aria-hidden="true"
                />
              )}
              <div>
                <p className="font-semibold text-sm text-slate-950 leading-snug">
                  {diagnostic.verdict.headline}
                </p>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  {diagnostic.verdict.summary}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="border-t border-stone-100 pt-2.5">
                <dt className="text-slate-600">Extensão estimada</dt>
                <dd className="font-semibold text-slate-950 tabular-nums mt-0.5">
                  {diagnostic.wordCount} palavras · ~{diagnostic.estimatedLines} linha(s)
                </dd>
              </div>
              <div className="border-t border-stone-100 pt-2.5">
                <dt className="text-slate-600">Conectivos (C4)</dt>
                <dd className="font-semibold text-slate-950 mt-0.5">
                  {diagnostic.connectivesFound.length > 0
                    ? diagnostic.connectivesFound.join(', ')
                    : 'Nenhum conectivo detectado ainda'}
                </dd>
              </div>
              {c5Summary && (
                <div className="sm:col-span-2 border-t border-stone-100 pt-2.5">
                  <dt className="text-slate-600">Sinais de proposta (C5)</dt>
                  <dd className="font-semibold text-slate-950 mt-0.5">{c5Summary}</dd>
                </div>
              )}
            </dl>

            {diagnostic.pocketAlerts.length > 0 && (
              <div className="pt-2 border-t border-stone-100 space-y-2">
                <p className="text-sm font-semibold text-slate-900">
                  Alertas encontrados ({diagnostic.pocketAlerts.length})
                </p>
                <ul className="divide-y divide-stone-100">
                  {diagnostic.pocketAlerts.slice(0, 2).map((alert) => (
                    <li key={alert.id} className="py-2 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-950">{alert.label}</span>
                        <span
                          className={`text-sm font-medium ${
                            alert.severity === 'alto' ? 'text-rose-700' : 'text-amber-700'
                          }`}
                        >
                          {alert.severity === 'alto' ? 'Risco alto na C2' : 'Ponto de atenção'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 italic">“{alert.matchedText}”</p>
                      <p className="text-sm text-slate-700 leading-relaxed">{alert.tip}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-3.5 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-slate-600 leading-snug">
                Continue deste trecho e receba a nota nas 5 competências grátis.
              </p>
              <Link
                to="/login?redirect=/student/new-essay"
                onClick={handleCtaClick}
                className={buttonStyles({
                  variant: 'primary',
                  size: 'sm',
                  className: 'w-full sm:w-auto shrink-0',
                })}
              >
                Corrigir redação inteira
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
