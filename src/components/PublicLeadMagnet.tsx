import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Search } from 'lucide-react';
import {
  PUBLIC_SCANNER_SAMPLES,
  scanEssayQuickDiagnostics,
} from '../lib/enem/pocketRepertoireScanner';
import { track, trackOnce } from '../lib/analytics';
import { buttonStyles, textareaClassName } from '../lib/design/styles';
import { Button } from './ui/Button';

export function PublicLeadMagnet() {
  const [text, setText] = useState('');
  const [analyzedText, setAnalyzedText] = useState<string | null>(null);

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
    setText(sample);
    setAnalyzedText(sample);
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
      className="rounded-2xl bg-white border border-slate-200/90 shadow-sm p-5 sm:p-6 scroll-mt-24"
    >
      <label
        htmlFor="public-scanner-input"
        className="block text-base font-semibold text-slate-950 leading-snug"
      >
        Cole um parágrafo e veja em 5 segundos o que o corretor vai notar
      </label>

      <div className="mt-2 mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
        <span>Ou teste um exemplo:</span>
        <button
          type="button"
          onClick={() => handleLoadSample('cliche')}
          className="font-medium text-[#1d4ed8] underline underline-offset-4 hover:text-[#1e40af] transition-colors cursor-pointer"
        >
          com citação decorada
        </button>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <button
          type="button"
          onClick={() => handleLoadSample('authorial')}
          className="font-medium text-[#1d4ed8] underline underline-offset-4 hover:text-[#1e40af] transition-colors cursor-pointer"
        >
          com repertório autoral
        </button>
      </div>

      <textarea
        id="public-scanner-input"
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ex.: Desde a antiguidade, a obra Utopia de Thomas More idealiza uma sociedade perfeita..."
        className={`${textareaClassName} text-sm sm:text-[15px] bg-[#f7f8fa] focus:bg-white focus:border-[#1d4ed8] focus:ring-[#1d4ed8]/20`}
      />

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Detecta citação decorada e conectivos (C4).
        </p>
        <Button
          type="button"
          variant="primary"
          size="md"
          disabled={text.trim().length < 20}
          iconLeft={<Search className="w-4 h-4" />}
          onClick={handleAnalyze}
        >
          Analisar trecho
        </Button>
      </div>

      {diagnostic && (
        <div
          aria-live="polite"
          className="mt-5 pt-5 border-t border-slate-200 space-y-4"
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

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-sm">
            <div className="border-t border-slate-100 pt-2.5">
              <dt className="text-slate-600">Extensão estimada</dt>
              <dd className="font-semibold text-slate-950 tabular-nums mt-0.5">
                {diagnostic.wordCount} palavras · ~{diagnostic.estimatedLines} linha(s)
              </dd>
            </div>
            <div className="border-t border-slate-100 pt-2.5">
              <dt className="text-slate-600">Conectivos (C4)</dt>
              <dd className="font-semibold text-slate-950 mt-0.5">
                {diagnostic.connectivesFound.length > 0
                  ? diagnostic.connectivesFound.join(', ')
                  : 'Nenhum conectivo detectado ainda'}
              </dd>
            </div>
            {c5Summary && (
              <div className="sm:col-span-2 border-t border-slate-100 pt-2.5">
                <dt className="text-slate-600">Sinais de proposta (C5)</dt>
                <dd className="font-semibold text-slate-950 mt-0.5">{c5Summary}</dd>
              </div>
            )}
          </dl>

          {diagnostic.pocketAlerts.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <p className="text-sm font-semibold text-slate-900">
                Alertas encontrados ({diagnostic.pocketAlerts.length})
              </p>
              <ul className="divide-y divide-slate-100">
                {diagnostic.pocketAlerts.slice(0, 3).map((alert) => (
                  <li key={alert.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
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

          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-slate-600 leading-snug">
              Continue a partir deste trecho e receba sua nota nas 5 competências grátis.
            </p>
            <Link
              to="/login?redirect=/student/new-essay"
              onClick={handleCtaClick}
              className={buttonStyles({
                variant: 'primary',
                size: 'sm',
                className: 'shrink-0',
              })}
            >
              Corrigir redação inteira
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
