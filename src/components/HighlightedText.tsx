import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { GradingResult } from '../lib/enem/rubricTypes';
import { COMPETENCY_BY_ID, SYNTAX_FAULT_HIGHLIGHT } from '../lib/design/tokens';
import { essayReadingClassName } from '../lib/design/styles';

interface HighlightSpan {
  start: number;
  end: number;
  className: string;
  tooltip: string;
}

interface HighlightedTextProps {
  text: string;
  gradingResult?: GradingResult;
}

function findNonOverlappingSpans(text: string, result: GradingResult): HighlightSpan[] {
  const candidates: Array<{ needle: string; className: string; tooltip: string }> = [];
  const ev = result.evidencias_auditadas;

  for (const d of result.desvios_c1_validados || []) {
    if (d.trecho_original && d.trecho_original.trim().length >= 2) {
      candidates.push({
        needle: d.trecho_original,
        className: `${COMPETENCY_BY_ID.c1.highlightClass} rounded-xs px-1`,
        tooltip: `C1 (${d.tipo}): ${d.trecho_original}${d.forma_correta ? ` → ${d.forma_correta}` : ''}${d.explicacao_curta ? ` — ${d.explicacao_curta}` : ''}`,
      });
    }
  }

  for (const f of ev?.falhas_sintaticas || []) {
    if (f.trecho_original && f.trecho_original.trim().length >= 3) {
      candidates.push({
        needle: f.trecho_original,
        className: `${SYNTAX_FAULT_HIGHLIGHT.highlightClass} rounded-xs px-1`,
        tooltip: `C1 Sintaxe (${f.tipo}): ${f.explicacao_curta || f.trecho_original}`,
      });
    }
  }

  for (const rep of ev?.repertorios || []) {
    if (rep.trecho_citado && rep.trecho_citado.trim().length >= 4) {
      candidates.push({
        needle: rep.trecho_citado,
        className: `${COMPETENCY_BY_ID.c2.highlightClass} rounded-xs px-1`,
        tooltip: `C2 Repertório (${rep.fonte_ou_area || 'Citação'}): ${rep.uso_produtivo ? 'Uso produtivo' : 'Pouca articulação'}`,
      });
    }
  }

  for (const inad of ev?.inadequacoes_coesivas || []) {
    if (inad.conectivo && inad.conectivo.trim().length >= 2) {
      candidates.push({
        needle: inad.conectivo,
        className: `${COMPETENCY_BY_ID.c4.highlightClass} rounded-xs px-1`,
        tooltip: `C4 Inadequação coesiva: ${inad.explicacao || inad.conectivo}`,
      });
    }
  }

  const prop = ev?.proposta_intervencao;
  if (prop) {
    const c5Entries = [
      { label: 'Agente', item: prop.agente },
      { label: 'Ação', item: prop.acao },
      { label: 'Meio/Modo', item: prop.meio_modo },
      { label: 'Efeito', item: prop.efeito },
      { label: 'Detalhamento', item: prop.detalhamento },
    ];
    for (const entry of c5Entries) {
      if (entry.item?.trecho && entry.item.trecho.trim().length >= 3 && entry.item.valido) {
        candidates.push({
          needle: entry.item.trecho,
          className: `${COMPETENCY_BY_ID.c5.highlightClass} rounded-xs px-1`,
          tooltip: `C5 (${entry.label}): Elemento válido`,
        });
      }
    }
  }

  const lowerText = text.toLowerCase();
  const spans: HighlightSpan[] = [];

  for (const c of candidates) {
    const exactIdx = text.indexOf(c.needle);
    const idx = exactIdx !== -1 ? exactIdx : lowerText.indexOf(c.needle.toLowerCase());
    if (idx === -1) continue;
    const end = idx + c.needle.length;
    const overlaps = spans.some((s) => !(end <= s.start || idx >= s.end));
    if (!overlaps) {
      spans.push({ start: idx, end, className: c.className, tooltip: c.tooltip });
    }
  }

  return spans.sort((a, b) => a.start - b.start);
}

export function HighlightedText({ text, gradingResult }: HighlightedTextProps) {
  const [selectedSpanIdx, setSelectedSpanIdx] = useState<number | null>(null);

  if (!text) {
    return <p className="italic text-slate-500 text-sm">Sem texto disponível.</p>;
  }

  const spans = gradingResult ? findNonOverlappingSpans(text, gradingResult) : [];

  if (spans.length === 0) {
    return <div className={essayReadingClassName}>{text}</div>;
  }

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  spans.forEach((span, i) => {
    if (span.start > cursor) {
      nodes.push(<span key={`plain-${i}`}>{text.slice(cursor, span.start)}</span>);
    }
    const isSelected = selectedSpanIdx === i;
    nodes.push(
      <mark
        key={`hl-${i}`}
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        aria-label={span.tooltip}
        title={span.tooltip}
        onClick={() => setSelectedSpanIdx(isSelected ? null : i)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedSpanIdx(isSelected ? null : i);
          }
        }}
        className={`${span.className} cursor-pointer transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          isSelected ? 'ring-2 ring-indigo-500/60' : ''
        }`}
      >
        {text.slice(span.start, span.end)}
      </mark>
    );
    cursor = span.end;
  });

  if (cursor < text.length) {
    nodes.push(<span key="plain-end">{text.slice(cursor)}</span>);
  }

  const selectedTooltip = selectedSpanIdx !== null ? spans[selectedSpanIdx]?.tooltip : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-xs font-semibold print:hidden">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
          <span className={`w-2 h-2 rounded-full ${COMPETENCY_BY_ID.c1.dotClass}`} aria-hidden="true" />
          Desvio C1
        </span>
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${SYNTAX_FAULT_HIGHLIGHT.badgeClass}`}>
          <span className={`w-2 h-2 rounded-full ${SYNTAX_FAULT_HIGHLIGHT.dotClass}`} aria-hidden="true" />
          Sintaxe C1
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
          <span className={`w-2 h-2 rounded-full ${COMPETENCY_BY_ID.c2.dotClass}`} aria-hidden="true" />
          Repertório C2
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
          <span className={`w-2 h-2 rounded-full ${COMPETENCY_BY_ID.c4.dotClass}`} aria-hidden="true" />
          Coesão C4
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
          <span className={`w-2 h-2 rounded-full ${COMPETENCY_BY_ID.c5.dotClass}`} aria-hidden="true" />
          Intervenção C5
        </span>
      </div>

      {selectedTooltip && (
        <div
          role="status"
          className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-800 print:hidden"
        >
          <p className="font-medium leading-relaxed">{selectedTooltip}</p>
          <button
            type="button"
            onClick={() => setSelectedSpanIdx(null)}
            aria-label="Fechar detalhe do destaque"
            className="p-1 -mr-1 -mt-0.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className={`${essayReadingClassName} print:text-[14px] print:leading-relaxed`}>
        {nodes}
      </div>
    </div>
  );
}
