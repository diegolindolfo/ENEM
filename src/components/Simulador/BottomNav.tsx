import React from 'react';
import { lineStatus } from './helpers';
import { TAB_ORDER } from './constants';

interface BottomNavProps {
  tab: string;
  setTab: (t: string) => void;
  lineCount: number;
  errCount: number;
  ltEnabled: boolean;
}

export function BottomNav({ tab, setTab, lineCount, errCount, ltEnabled }: BottomNavProps) {
  const st = lineStatus(lineCount);
  const tabs = [
    { id: 'texto', icon: '✏️', label: 'Texto' },
    { id: 'revisar', icon: '🔍', label: 'Revisar' },
    { id: 'folha', icon: '📄', label: 'Folha' },
    { id: 'analise', icon: '📋', label: 'Análise' },
  ];

  return (
    <div className="sim-safe-bottom" style={{ background: '#060c18', borderTop: '1px solid #0b1828', display: 'flex', flexShrink: 0, fontFamily: "'Sora', sans-serif" }}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => setTab(t.id)} style={{
          flex: 1, padding: '9px 2px 7px', background: 'transparent', border: 'none',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, cursor: 'pointer'
        }}>
          <div style={{ position: 'relative' }}>
            <span style={{ fontSize: 17, lineHeight: 1 }}>{t.icon}</span>
            {t.id === 'revisar' && ltEnabled && errCount > 0 && (
              <span style={{
                position: 'absolute', top: -4, right: -9, fontSize: 8, fontWeight: 700,
                background: '#f87171', color: '#fff', borderRadius: 6, padding: '0 3px',
                lineHeight: '14px', minWidth: 14, textAlign: 'center'
              }}>{errCount}</span>
            )}
          </div>
          <span style={{
            fontSize: 9.5, color: tab === t.id ? '#7cb4f0' : '#3d5068',
            fontWeight: tab === t.id ? 600 : 400
          }}>{t.label}</span>
          {t.id === 'texto' && lineCount > 0 && (
            <div style={{ width: 18, height: 2, borderRadius: 1, background: st.c, marginTop: 1 }} />
          )}
        </button>
      ))}
    </div>
  );
}
