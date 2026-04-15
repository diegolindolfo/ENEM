import React from 'react';
import { lineStatus } from './helpers';
import { N_LINES } from './constants';

interface LineCounterProps {
  lineCount: number;
  compact?: boolean;
}

export function LineCounter({ lineCount, compact }: LineCounterProps) {
  const st = lineStatus(lineCount);
  const pct = Math.min((lineCount / N_LINES) * 100, 100);
  
  if (compact) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', height: '100%' }}>
        <div style={{ flex: 1, height: 3, background: '#0c1828', borderRadius: 2, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: pct + '%', background: st.c, borderRadius: 2, transition: 'width .3s' }} />
        </div>
        <span style={{ fontSize: 12, fontWeight: 600, color: st.c, whiteSpace: 'nowrap', minWidth: 50, textAlign: 'right' }}>
          {Math.min(lineCount, 99)} / {N_LINES}
        </span>
      </div>
    );
  }
  
  return (
    <div style={{ background: '#0a1525', border: '1px solid #1d3352', borderRadius: 10, padding: '10px 13px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <span style={{ fontSize: 10, color: '#3d5068', fontWeight: 600, letterSpacing: .6 }}>LINHAS UTILIZADAS</span>
        <span style={{ fontSize: 22, fontWeight: 600, color: st.c, fontVariantNumeric: 'tabular-nums' }}>
          {Math.min(lineCount, 99)}<span style={{ fontSize: 12, color: '#263347', fontWeight: 400 }}> / {N_LINES}</span>
        </span>
      </div>
      <div style={{ height: 4, background: '#060f1b', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: pct + '%', background: st.c, borderRadius: 2, transition: 'width .35s,background .3s' }} />
      </div>
      {st.msg && <div style={{ fontSize: 10.5, color: st.c, marginTop: 6, lineHeight: 1.5 }}>{st.msg}</div>}
    </div>
  );
}
