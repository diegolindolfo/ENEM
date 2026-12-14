import React from 'react';
import type { Annotation } from '../../types';
import { essayReadingClassName } from '../../lib/design/styles';

interface AnnotatedEssayTextProps {
  text: string;
  annotations?: Annotation[];
  selectedAnnotationId?: string | null;
  onSelectAnnotation?: (id: string | null) => void;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  onMouseUp?: () => void;
  className?: string;
}

export function AnnotatedEssayText({
  text,
  annotations = [],
  selectedAnnotationId = null,
  onSelectAnnotation,
  containerRef,
  onMouseUp,
  className = '',
}: AnnotatedEssayTextProps) {
  if (!text) {
    return <p className="italic text-slate-500 text-sm">Sem texto disponível.</p>;
  }

  const sorted = [...annotations]
    .filter((a) => typeof a.start === 'number' && typeof a.end === 'number' && a.end > a.start)
    .sort((a, b) => a.start - b.start);

  const elements: React.ReactNode[] = [];
  let lastIndex = 0;

  if (sorted.length === 0) {
    elements.push(<React.Fragment key="plain-all">{text}</React.Fragment>);
  } else {
    sorted.forEach((ann, i) => {
      const start = Math.max(ann.start, lastIndex);
      const end = Math.min(ann.end, text.length);
      if (start >= end) return;

      if (start > lastIndex) {
        elements.push(<span key={`text-${i}`}>{text.slice(lastIndex, start)}</span>);
      }

      const isSelected = selectedAnnotationId === ann.id;
      const toggle = () => onSelectAnnotation?.(isSelected ? null : ann.id);

      elements.push(
        <mark
          key={`ann-${ann.id}`}
          role={onSelectAnnotation ? 'button' : undefined}
          tabIndex={onSelectAnnotation ? 0 : undefined}
          aria-pressed={onSelectAnnotation ? isSelected : undefined}
          aria-label={ann.comment ? `Comentário do corretor: ${ann.comment}` : 'Trecho anotado'}
          onClick={toggle}
          onKeyDown={(e) => {
            if (onSelectAnnotation && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              toggle();
            }
          }}
          className={`rounded-xs px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            onSelectAnnotation ? 'cursor-pointer' : ''
          } ${
            isSelected
              ? 'bg-amber-300/90 text-slate-950 border-b-2 border-amber-600'
              : 'bg-amber-100/90 text-slate-900 hover:bg-amber-200 border-b border-amber-400'
          }`}
        >
          {text.slice(start, end)}
        </mark>
      );
      lastIndex = end;
    });

    if (lastIndex < text.length) {
      elements.push(<span key="text-last">{text.slice(lastIndex)}</span>);
    }
  }

  return (
    <div
      ref={containerRef}
      onMouseUp={onMouseUp}
      className={`${essayReadingClassName} ${className}`}
    >
      {elements}
    </div>
  );
}
