import React from 'react';
import { COMPETENCY_BY_ID, type CompetencyId } from '../../lib/design/tokens';
import type { StepVisualMeta } from '../../lib/trails/enrichments';
import { C1TrailVisuals } from './visuals/C1TrailVisuals';
import { C2TrailVisuals } from './visuals/C2TrailVisuals';
import { C3TrailVisuals } from './visuals/C3TrailVisuals';
import { C4TrailVisuals } from './visuals/C4TrailVisuals';
import { C5TrailVisuals } from './visuals/C5TrailVisuals';

interface TrailVisualStageProps {
  competency: CompetencyId;
  meta: StepVisualMeta;
}

function renderCompetencyVisual(competency: CompetencyId, visualId: string) {
  switch (competency) {
    case 'c1':
      return <C1TrailVisuals visualId={visualId} />;
    case 'c2':
      return <C2TrailVisuals visualId={visualId} />;
    case 'c3':
      return <C3TrailVisuals visualId={visualId} />;
    case 'c4':
      return <C4TrailVisuals visualId={visualId} />;
    case 'c5':
      return <C5TrailVisuals visualId={visualId} />;
  }
}

export function TrailVisualStage({ competency, meta }: TrailVisualStageProps) {
  const token = COMPETENCY_BY_ID[competency];

  return (
    <figure className="pt-5 pb-4 border-t border-b border-slate-200/80 bg-white space-y-3">
      <div className="space-y-1 max-w-[65ch]">
        <h5 className="text-[15px] font-semibold text-slate-900 leading-snug">
          {meta.title}
        </h5>
        <p className="text-[13px] text-slate-600 leading-relaxed">{meta.caption}</p>
      </div>

      <div className="w-full overflow-x-auto">
        <div className="min-w-[540px] w-full">
          {renderCompetencyVisual(competency, meta.visualId)}
        </div>
      </div>

      {meta.inepTip && (
        <p
          className="text-[13px] leading-relaxed text-slate-700 pt-2 border-t border-slate-100"
          style={{ color: '#334155' }}
        >
          <strong className="font-semibold" style={{ color: token.hex }}>
            Dica da matriz INEP:{' '}
          </strong>
          {meta.inepTip}
        </p>
      )}

      <figcaption className="text-xs italic text-slate-500">
        Fonte: {meta.sourceNote}
      </figcaption>
    </figure>
  );
}
