import React from 'react';
import { EXEMPLOS, PARA_ROLES } from './constants';

interface ExamplesSheetProps {
  onSelect: (ex: any) => void;
  onClose: () => void;
}

export function ExamplesSheet({ onSelect, onClose }: ExamplesSheetProps) {
  return (
    <div className="sim-safe-bottom" style={{
      position: 'fixed', inset: 0, zIndex: 600, display: 'flex', flexDirection: 'column',
      justifyContent: 'flex-end', fontFamily: "'Sora', sans-serif"
    }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.65)' }} />
      <div style={{
        position: 'relative', background: '#0d1829', borderRadius: '18px 18px 0 0',
        maxHeight: '82vh', display: 'flex', flexDirection: 'column',
        boxShadow: '0 -16px 48px rgba(0,0,0,.7)', animation: 'simSlideUp .3s ease'
      }}>
        {/* Handle */}
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px' }}>
          <div style={{ width: 36, height: 4, borderRadius: 2, background: '#263347' }} />
        </div>
        <div style={{
          padding: '4px 18px 10px', borderBottom: '1px solid #0c1828',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: 15, color: '#e8f0fa' }}>Exemplos — Nota Mil</div>
            <div style={{ fontSize: 11, color: '#3d5068', marginTop: 2 }}>Tema: Perspectivas acerca do envelhecimento na sociedade brasileira</div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#3d5068', fontSize: 20, lineHeight: 1, padding: '4px', cursor: 'pointer' }}>×</button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {EXEMPLOS.map((ex, i) => {
            const role = PARA_ROLES[i % 4];
            return (
              <button 
                key={ex.id} 
                onClick={() => { onSelect(ex); onClose(); }}
                style={{
                  background: '#060f1b', border: \`1px solid \${role.color}33\`,
                  borderLeft: \`3px solid \${role.color}\`, borderRadius: 9,
                  padding: '12px 14px', textAlign: 'left', display: 'flex', gap: 10,
                  alignItems: 'flex-start', transition: 'background .15s', cursor: 'pointer'
                }}
              >
                <div style={{
                  width: 28, height: 28, borderRadius: '50%', background: role.bg,
                  border: \`1.5px solid \${role.color}55\`, flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <span style={{ fontSize: 12, color: role.color, fontWeight: 700 }}>{i + 1}</span>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, color: '#c8d4e0', fontWeight: 600, lineHeight: 1.3, marginBottom: 3 }}>
                    {ex.titulo}
                  </div>
                  <div style={{ fontSize: 11, color: '#3d5068' }}>{ex.nome} · {ex.cidade}</div>
                  <div style={{
                    fontSize: 10, color: '#263347', marginTop: 4, lineHeight: 1.5,
                    overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical'
                  }}>
                    {ex.corpo.slice(0, 120)}…
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <div style={{ padding: '12px 16px', borderTop: '1px solid #0c1828' }}>
          <div style={{ fontSize: 10.5, color: '#263347', textAlign: 'center', lineHeight: 1.5 }}>
            Carregue uma redação para ver as marcações estruturais e o corretor em ação
          </div>
        </div>
      </div>
    </div>
  );
}
