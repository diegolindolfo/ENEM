import React from 'react';
import type { GradingResult } from '../lib/enem/rubricTypes';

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
        className: 'bg-rose-100 text-rose-900 border-b-2 border-rose-500 rounded-xs px-0.5',
        tooltip: `C1 (${d.tipo}): ${d.trecho_original}${d.forma_correta ? ` → ${d.forma_correta}` : ''}${d.explicacao_curta ? ` — ${d.explicacao_curta}` : ''}`,
      });
    }
  }

  for (const f of ev?.falhas_sintaticas || []) {
    if (f.trecho_original && f.trecho_original.trim().length >= 3) {
      candidates.push({
        needle: f.trecho_original,
        className: 'bg-orange-100 text-orange-900 border-b-2 border-orange-400 rounded-xs px-0.5',
        tooltip: `C1 Sintaxe (${f.tipo}): ${f.explicacao_curta || f.trecho_original}`,
      });
    }
  }

  for (const rep of ev?.repertorios || []) {
    if (rep.trecho_citado && rep.trecho_citado.trim().length >= 4) {
      candidates.push({
        needle: rep.trecho_citado,
        className: 'bg-sky-100 text-sky-900 rounded px-1 py-0.5',
        tooltip: `C2 Repertório (${rep.fonte_ou_area || 'Citação'}): ${rep.uso_produtivo ? 'Uso produtivo' : 'Pouca articulação'}`,
      });
    }
  }

  for (const inad of ev?.inadequacoes_coesivas || []) {
    if (inad.conectivo && inad.conectivo.trim().length >= 2) {
      candidates.push({
        needle: inad.conectivo,
        className: 'bg-amber-100 text-amber-900 border-b-2 border-amber-500 rounded-xs px-0.5',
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
          className: 'bg-emerald-100/80 text-emerald-900 border border-emerald-300 rounded px-1',
          tooltip: `C5 (${entry.label}): Elemento válido`,
        });
      }
    }
  }

  const lowerText = text.toLowerCase();
  const spans: HighlightSpan[] = [];

  for (const c of candidates) {
    const idx = text.indexOf(c.needle) !== -1 ? text.indexOf(c.needle) : lowerText.indexOf(c.needle.toLowerCase());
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
  if (!text) {
    return <p className="italic text-gray-500">Sem texto disponível.</p>;
  }

  const spans = gradingResult ? findNonOverlappingSpans(text, gradingResult) : [];

  if (spans.length === 0) {
    return (
      <div className="whitespace-pre-wrap break-words leading-relaxed text-gray-800 text-[17px] font-serif">
        {text}
      </div>
    );
  }

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  spans.forEach((span, i) => {
    if (span.start > cursor) {
      nodes.push(<span key={`plain-${i}`}>{text.slice(cursor, span.start)}</span>);
    }
    nodes.push(
      <span key={`hl-${i}`} className={span.className} title={span.tooltip}>
        {text.slice(span.start, span.end)}
      </span>
    );
    cursor = span.end;
  });

  if (cursor < text.length) {
    nodes.push(<span key="plain-end">{text.slice(cursor)}</span>);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-[11px] font-semibold print:hidden">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
          <span className="w-2 h-2 rounded-full bg-rose-500" /> Desvio C1
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
          <span className="w-2 h-2 rounded-full bg-sky-500" /> Repertório C2
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
          <span className="w-2 h-2 rounded-full bg-amber-500" /> Coesão C4
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500" /> Intervenção C5
        </span>
      </div>
      <div className="whitespace-pre-wrap break-words leading-loose text-gray-800 text-[17px] font-serif print:text-[14px] print:leading-relaxed">
        {nodes}
      </div>
    </div>
  );
}
