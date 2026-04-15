import React, { useState, useMemo } from 'react';
import { Toggle } from './UI';
import { catMeta, ENEM_BLUE } from './constants';

interface SpellPanelProps {
  ltMatches: any[];
  ltChecking: boolean;
  ltErr: string | null;
  ltEnabled: boolean;
  setLtEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  body: string;
  onApply: (match: any, rep: string) => void;
  onExport: () => void;
  onPrint: () => void;
  onClear: () => void;
  exporting: boolean;
}

export function SpellPanel({
  ltMatches, ltChecking, ltErr, ltEnabled, setLtEnabled,
  body, onApply, onExport, onPrint, onClear, exporting
}: SpellPanelProps) {
  const [expand, setExpand] = useState(false);
  const total = ltMatches.length;
  
  const byType = useMemo(() => {
    const g: Record<string, any[]> = {};
    for (const m of ltMatches) {
      const id = m.rule?.category?.id || 'default';
      (g[id] = g[id] || []).push(m);
    }
    return g;
  }, [ltMatches]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto', padding: '12px 14px', gap: 10, fontFamily: "'Sora', sans-serif" }}>
      <div style={{ background: '#0a1525', border: '1px solid #1d3352', borderRadius: 10, padding: '12px 13px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: ltEnabled ? 12 : 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 10, color: '#3d5068', fontWeight: 600, letterSpacing: .6 }}>CORRETOR ORTOGRÁFICO</span>
            {ltEnabled && total > 0 && !ltChecking && (
              <span style={{
                fontSize: 9.5, background: 'rgba(248,113,113,.15)', color: '#f87171',
                padding: '1px 7px', borderRadius: 4, fontWeight: 700
              }}>{total}</span>
            )}
          </div>
          <Toggle on={ltEnabled} onChange={() => setLtEnabled(v => !v)} />
        </div>

        {!ltEnabled && (
          <div style={{ fontSize: 10.5, color: '#2d4560', lineHeight: 1.6 }}>
            Verificação ortográfica e gramatical em tempo real (pt-BR) via LanguageTool.<br/>
            Ative e clique em palavras sublinhadas no editor para corrigir.
          </div>
        )}

        {ltEnabled && ltChecking && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11, color: '#3d5068' }}>
            <span style={{
              display: 'inline-block', width: 11, height: 11, borderRadius: '50%',
              border: '2px solid #1d3352', borderTopColor: ENEM_BLUE, animation: 'simSpin .8s linear infinite'
            }} />
            Verificando…
          </div>
        )}

        {ltEnabled && ltErr && (
          <div style={{ fontSize: 10.5, color: '#f87171', lineHeight: 1.5 }}>{ltErr}</div>
        )}

        {ltEnabled && !ltChecking && !ltErr && total === 0 && body.trim().length >= 20 && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 7, padding: '7px 10px',
            background: 'rgba(74,222,128,.07)', border: '1px solid rgba(74,222,128,.2)', borderRadius: 7
          }}>
            <span style={{ color: '#4ade80', fontSize: 15 }}>✓</span>
            <span style={{ fontSize: 11.5, color: '#4ade80' }}>Nenhum erro encontrado!</span>
          </div>
        )}

        {ltEnabled && !ltChecking && total > 0 && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
              {Object.entries(byType).map(([id, items]) => {
                const m = catMeta(id);
                return (
                  <div key={id} style={{
                    display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px',
                    background: m.bg, borderRadius: 5, border: \`1px solid \${m.color}33\`
                  }}>
                    <span style={{ width: 5, height: 5, borderRadius: '50%', background: m.color, flexShrink: 0 }} />
                    <span style={{ fontSize: 10, color: m.color, fontWeight: 500 }}>{m.label}</span>
                    <span style={{ fontSize: 10, color: m.color, opacity: .7 }}>{items.length}</span>
                  </div>
                );
              })}
            </div>
            
            <div style={{ fontSize: 10, color: '#3d5068', marginBottom: 8 }}>
              Clique em palavras sublinhadas no editor para corrigir.
            </div>
            
            <button 
              onClick={() => setExpand(v => !v)} 
              style={{
                fontSize: 10.5, color: '#3d5068', background: '#060f1b', border: '1px solid #1a2d42', 
                borderRadius: 6, padding: '5px 10px', width: '100%', display: 'flex', 
                justifyContent: 'space-between', marginBottom: expand ? 8 : 0, cursor: 'pointer'
              }}
            >
              <span>Ver lista de erros ({total})</span>
              <span>{expand ? '▲' : '▼'}</span>
            </button>
            
            {expand && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 260, overflowY: 'auto' }} className="simulador-container">
                {ltMatches.map((m, i) => {
                  const meta = catMeta(m.rule?.category?.id);
                  const word = body.slice(m.offset, m.offset + m.length);
                  const reps = (m.replacements || []).slice(0, 3);
                  return (
                    <div key={i} style={{
                      background: '#060f1b', borderRadius: 7, borderLeft: \`3px solid \${meta.color}\`, padding: '7px 10px'
                    }}>
                      <div style={{ fontSize: 10.5, color: '#8aa0b8', lineHeight: 1.4, marginBottom: 4 }}>{m.message}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 11, color: meta.color, fontWeight: 600, fontFamily: 'monospace' }}>{word}</span>
                        {reps.length > 0 && <span style={{ fontSize: 10, color: '#3d5068' }}>→</span>}
                        {reps.map((r: any, ri: number) => (
                          <button 
                            key={ri} 
                            onClick={() => onApply(m, r.value)} 
                            style={{
                              padding: '3px 8px', borderRadius: 5, background: meta.bg, 
                              border: \`1px solid \${meta.color}44\`, color: meta.color, fontSize: 11, cursor: 'pointer'
                            }}
                          >
                            {r.value}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        <button 
          onClick={onExport} 
          disabled={exporting} 
          style={{
            padding: '12px', background: ENEM_BLUE, color: '#fff', border: 'none', borderRadius: 9, 
            fontSize: 13, fontWeight: 600, boxShadow: exporting ? 'none' : '0 3px 14px rgba(0,85,165,.35)', 
            opacity: exporting ? 0.7 : 1, cursor: exporting ? 'not-allowed' : 'pointer'
          }}
        >
          {exporting ? 'Gerando PDF…' : '📄  Exportar PDF'}
        </button>
        <div style={{ display: 'flex', gap: 7 }}>
          <button 
            onClick={onPrint} 
            style={{
              flex: 1, padding: '10px', background: 'transparent', color: '#5a7590', 
              border: '1px solid #1d3352', borderRadius: 8, fontSize: 12, cursor: 'pointer'
            }}
          >
            🖨 Imprimir
          </button>
          <button 
            onClick={onClear} 
            style={{
              flex: 1, padding: '10px', background: 'transparent', color: '#3d5068', 
              border: '1px solid #1d3352', borderRadius: 8, fontSize: 12, cursor: 'pointer'
            }}
          >
            🗑 Limpar
          </button>
        </div>
      </div>
    </div>
  );
}
