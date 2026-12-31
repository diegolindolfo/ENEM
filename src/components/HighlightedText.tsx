import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, MessageSquareText } from 'lucide-react';
import type { GradingResult } from '../lib/enem/rubricTypes';
import { COMPETENCY_BY_ID, SYNTAX_FAULT_HIGHLIGHT } from '../lib/design/tokens';
import { essayReadingClassName } from '../lib/design/styles';

type HighlightKind = 'desvio' | 'sintaxe' | 'repertorio' | 'coesao' | 'intervencao';

interface HighlightCandidate {
  needle: string;
  competencyId: 'c1' | 'c2' | 'c4' | 'c5';
  kind: HighlightKind;
  badgeLabel: string;
  correction?: string;
  explanation: string;
  className: string;
  badgeClass: string;
  dotClass: string;
  tooltip: string;
}

interface HighlightSpan extends HighlightCandidate {
  id: string;
  index: number;
  start: number;
  end: number;
  excerpt: string;
}

interface HighlightedTextProps {
  text: string;
  gradingResult?: GradingResult;
}

const KIND_META: Array<{ kind: HighlightKind; label: string; badgeClass: string; dotClass: string }> = [
  {
    kind: 'desvio',
    label: 'Desvio C1',
    badgeClass: 'bg-rose-50 text-rose-800 border border-rose-200',
    dotClass: COMPETENCY_BY_ID.c1.dotClass,
  },
  {
    kind: 'sintaxe',
    label: 'Sintaxe C1',
    badgeClass: SYNTAX_FAULT_HIGHLIGHT.badgeClass,
    dotClass: SYNTAX_FAULT_HIGHLIGHT.dotClass,
  },
  {
    kind: 'repertorio',
    label: 'Repertório C2',
    badgeClass: 'bg-sky-50 text-sky-800 border border-sky-200',
    dotClass: COMPETENCY_BY_ID.c2.dotClass,
  },
  {
    kind: 'coesao',
    label: 'Coesão C4',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
    dotClass: COMPETENCY_BY_ID.c4.dotClass,
  },
  {
    kind: 'intervencao',
    label: 'Intervenção C5',
    badgeClass: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    dotClass: COMPETENCY_BY_ID.c5.dotClass,
  },
];

function findNonOverlappingSpans(text: string, result: GradingResult): HighlightSpan[] {
  const candidates: HighlightCandidate[] = [];
  const ev = result.evidencias_auditadas;

  for (const d of result.desvios_c1_validados || []) {
    if (d.trecho_original && d.trecho_original.trim().length >= 2) {
      candidates.push({
        needle: d.trecho_original,
        competencyId: 'c1',
        kind: 'desvio',
        badgeLabel: 'C1 · Desvio',
        correction: d.forma_correta || undefined,
        explanation:
          d.explicacao_curta ||
          (d.forma_correta
            ? `Ajuste sugerido: "${d.forma_correta}".`
            : 'Desvio de norma culta identificado neste trecho.'),
        className: `${COMPETENCY_BY_ID.c1.highlightClass} rounded-xs px-1`,
        badgeClass: 'bg-rose-50 text-rose-800 border border-rose-200',
        dotClass: COMPETENCY_BY_ID.c1.dotClass,
        tooltip: `C1 · Desvio: ${d.trecho_original}${d.forma_correta ? ` → ${d.forma_correta}` : ''}${d.explicacao_curta ? ` — ${d.explicacao_curta}` : ''}`,
      });
    }
  }

  for (const f of ev?.falhas_sintaticas || []) {
    if (f.trecho_original && f.trecho_original.trim().length >= 3) {
      candidates.push({
        needle: f.trecho_original,
        competencyId: 'c1',
        kind: 'sintaxe',
        badgeLabel: 'C1 · Sintaxe',
        explanation: f.explicacao_curta || 'Falha na construção sintática do período.',
        className: `${SYNTAX_FAULT_HIGHLIGHT.highlightClass} rounded-xs px-1`,
        badgeClass: SYNTAX_FAULT_HIGHLIGHT.badgeClass,
        dotClass: SYNTAX_FAULT_HIGHLIGHT.dotClass,
        tooltip: `C1 · Sintaxe: ${f.explicacao_curta || f.trecho_original}`,
      });
    }
  }

  for (const rep of ev?.repertorios || []) {
    if (rep.trecho_citado && rep.trecho_citado.trim().length >= 4) {
      const area = rep.fonte_ou_area || 'Citação';
      const evalText = rep.baseado_textos_motivadores
        ? 'Apoiado nos textos motivadores — complemente com repertório externo.'
        : !rep.legitimado
        ? 'Repertório sem legitimação clara em área do conhecimento.'
        : !rep.pertinente
        ? 'Repertório precisa de vínculo mais claro com o tema.'
        : rep.uso_produtivo
        ? `Uso produtivo de repertório (${area}).`
        : `Repertório legitimado (${area}), mas com pouca articulação ao argumento.`;
      candidates.push({
        needle: rep.trecho_citado,
        competencyId: 'c2',
        kind: 'repertorio',
        badgeLabel: 'C2 · Repertório',
        explanation: evalText,
        className: `${COMPETENCY_BY_ID.c2.highlightClass} rounded-xs px-1`,
        badgeClass: 'bg-sky-50 text-sky-800 border border-sky-200',
        dotClass: COMPETENCY_BY_ID.c2.dotClass,
        tooltip: `C2 · Repertório (${area}): ${rep.uso_produtivo ? 'Uso produtivo' : 'Pouca articulação'}`,
      });
    }
  }

  for (const inad of ev?.inadequacoes_coesivas || []) {
    if (inad.conectivo && inad.conectivo.trim().length >= 2) {
      candidates.push({
        needle: inad.conectivo,
        competencyId: 'c4',
        kind: 'coesao',
        badgeLabel: 'C4 · Coesão',
        explanation: inad.explicacao || 'Inadequação no emprego deste conectivo.',
        className: `${COMPETENCY_BY_ID.c4.highlightClass} rounded-xs px-1`,
        badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
        dotClass: COMPETENCY_BY_ID.c4.dotClass,
        tooltip: `C4 · Inadequação coesiva: ${inad.explicacao || inad.conectivo}`,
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
          competencyId: 'c5',
          kind: 'intervencao',
          badgeLabel: `C5 · ${entry.label}`,
          explanation: `Elemento válido da proposta de intervenção (${entry.label}).`,
          className: `${COMPETENCY_BY_ID.c5.highlightClass} rounded-xs px-1`,
          badgeClass: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
          dotClass: COMPETENCY_BY_ID.c5.dotClass,
          tooltip: `C5 · ${entry.label}: Elemento válido`,
        });
      }
    }
  }

  const lowerText = text.toLowerCase();
  const rawSpans: Array<Omit<HighlightSpan, 'id' | 'index'>> = [];

  for (const c of candidates) {
    const exactIdx = text.indexOf(c.needle);
    const idx = exactIdx !== -1 ? exactIdx : lowerText.indexOf(c.needle.toLowerCase());
    if (idx === -1) continue;
    const end = idx + c.needle.length;
    const overlaps = rawSpans.some((s) => !(end <= s.start || idx >= s.end));
    if (!overlaps) {
      rawSpans.push({
        ...c,
        start: idx,
        end,
        excerpt: text.slice(idx, end),
      });
    }
  }

  return rawSpans
    .sort((a, b) => a.start - b.start)
    .map((span, idx) => ({
      ...span,
      id: `hl-span-${idx}`,
      index: idx + 1,
    }));
}

export function HighlightedText({ text, gradingResult }: HighlightedTextProps) {
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);
  const [activeKind, setActiveKind] = useState<HighlightKind | 'all'>('all');
  const markRefs = useRef<Record<string, HTMLElement | null>>({});
  const commentRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const spans = useMemo(
    () => (gradingResult ? findNonOverlappingSpans(text, gradingResult) : []),
    [text, gradingResult]
  );

  if (!text) {
    return <p className="italic text-slate-500 text-sm">Sem texto disponível.</p>;
  }

  if (spans.length === 0) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`lg:col-span-8 ${essayReadingClassName}`}>{text}</div>
        <div className="lg:col-span-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm text-slate-600">
          <p className="font-semibold text-slate-800 mb-1">Comentários no texto</p>
          <p className="text-[13px] leading-relaxed">
            Nenhum trecho específico foi sinalizado pela auditoria automática nesta redação.
          </p>
        </div>
      </div>
    );
  }

  const visibleSpans =
    activeKind === 'all' ? spans : spans.filter((span) => span.kind === activeKind);

  const countByKind = spans.reduce(
    (acc, span) => {
      acc[span.kind] = (acc[span.kind] || 0) + 1;
      return acc;
    },
    {} as Partial<Record<HighlightKind, number>>
  );

  const selectFromText = (spanId: string) => {
    const next = selectedSpanId === spanId ? null : spanId;
    setSelectedSpanId(next);
    if (next) {
      commentRefs.current[next]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const selectFromComment = (spanId: string) => {
    const next = selectedSpanId === spanId ? null : spanId;
    setSelectedSpanId(next);
    if (next) {
      markRefs.current[next]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  spans.forEach((span) => {
    if (span.start > cursor) {
      nodes.push(<span key={`plain-${span.id}`}>{text.slice(cursor, span.start)}</span>);
    }

    const isSelected = selectedSpanId === span.id;
    const isDimmed = activeKind !== 'all' && span.kind !== activeKind;

    nodes.push(
      <span key={`wrap-${span.id}`} className="relative inline group/hl">
        <mark
          ref={(el) => {
            markRefs.current[span.id] = el;
          }}
          role="button"
          tabIndex={0}
          aria-pressed={isSelected}
          aria-label={span.tooltip}
          onClick={() => selectFromText(span.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectFromText(span.id);
            }
          }}
          className={`${
            isDimmed ? 'bg-slate-100/70 text-slate-700 border-b border-slate-300 rounded-xs px-1' : span.className
          } cursor-pointer transition-[background-color,border-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
            isSelected ? 'ring-2 ring-[#1d4ed8] shadow-xs' : ''
          }`}
        >
          {text.slice(span.start, span.end)}
          <sup className="ml-0.5 font-sans text-[10px] font-bold text-slate-700 select-none">
            {span.index}
          </sup>
        </mark>

        <span
          role="tooltip"
          className="pointer-events-none hidden group-hover/hl:block group-focus-within/hl:block absolute left-0 bottom-full mb-1.5 z-30 w-max max-w-xs rounded-lg bg-slate-900 px-2.5 py-1.5 font-sans text-xs font-medium leading-snug text-white shadow-lg print:hidden"
        >
          {span.tooltip}
        </span>
      </span>
    );
    cursor = span.end;
  });

  if (cursor < text.length) {
    nodes.push(<span key="plain-end">{text.slice(cursor)}</span>);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setActiveKind('all');
              setSelectedSpanId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
              activeKind === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Todos ({spans.length})
          </button>

          {KIND_META.filter((meta) => (countByKind[meta.kind] || 0) > 0).map((meta) => {
            const active = activeKind === meta.kind;
            return (
              <button
                key={meta.kind}
                type="button"
                onClick={() => {
                  setActiveKind(active ? 'all' : meta.kind);
                  setSelectedSpanId(null);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-[opacity,box-shadow] cursor-pointer ${
                  meta.badgeClass
                } ${active ? 'ring-2 ring-[#1d4ed8] ring-offset-1' : 'opacity-90 hover:opacity-100'}`}
              >
                <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                {meta.label} ({countByKind[meta.kind]})
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-500">
          Passe o mouse ou clique em um trecho destacado para ler o comentário correspondente.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`lg:col-span-7 ${essayReadingClassName} print:text-[14px] print:leading-relaxed`}>
          {nodes}
        </div>

        <aside
          aria-label="Comentários nos trechos destacados"
          className="lg:col-span-5 lg:sticky lg:top-24 lg:max-h-[640px] lg:overflow-y-auto space-y-2.5 pr-1 print:hidden"
        >
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-200/80">
            <h3 className="text-[13px] font-semibold text-slate-700 flex items-center gap-1.5">
              <MessageSquareText className="w-4 h-4 text-[#1d4ed8]" aria-hidden="true" />
              Comentários no texto ({visibleSpans.length})
            </h3>
            {selectedSpanId && (
              <button
                type="button"
                onClick={() => setSelectedSpanId(null)}
                className="text-xs font-semibold text-[#1d4ed8] hover:underline cursor-pointer"
              >
                Limpar seleção
              </button>
            )}
          </div>

          {visibleSpans.map((span) => {
            const isSelected = selectedSpanId === span.id;
            return (
              <button
                key={span.id}
                ref={(el) => {
                  commentRefs.current[span.id] = el;
                }}
                type="button"
                onClick={() => selectFromComment(span.id)}
                className={`w-full text-left rounded-xl border p-3.5 transition-[background-color,border-color,color,box-shadow] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                  isSelected
                    ? 'border-[#1d4ed8] bg-[#eff6ff]/70 shadow-xs'
                    : 'border-slate-200/80 bg-white hover:bg-slate-50/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${span.badgeClass}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${span.dotClass}`} aria-hidden="true" />
                    {span.badgeLabel}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                    #{span.index}
                  </span>
                </div>

                <p className="text-xs text-slate-600 italic line-clamp-2 mb-1">
                  “{span.excerpt}”
                </p>

                {span.correction && (
                  <p className="text-xs font-medium flex flex-wrap items-center gap-1 mb-1">
                    <span className="text-rose-700 line-through">{span.excerpt}</span>
                    <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    <span className="text-emerald-700 font-semibold">{span.correction}</span>
                  </p>
                )}

                <p className="text-[13px] text-slate-800 leading-snug font-medium">
                  {span.explanation}
                </p>
              </button>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
