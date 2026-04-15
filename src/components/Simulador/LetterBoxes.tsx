import React from 'react';

interface LetterBoxesProps {
  value?: string;
  n: number;
  small?: boolean;
}

export function LetterBoxes({ value, n, small }: LetterBoxesProps) {
  const cls = small ? 'sim-lbox sim-lbox-sm' : 'sim-lbox';
  return (
    <div style={{ display: 'flex', gap: 1, flexWrap: 'nowrap' }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={cls}>
          {value?.[i]?.toUpperCase() || ''}
        </div>
      ))}
    </div>
  );
}
