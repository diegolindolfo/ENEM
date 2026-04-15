import React, { useState, useEffect } from 'react';

export function Toggle({ on, onChange }: { on: boolean; onChange: () => void }) {
  return (
    <button onClick={onChange} style={{
      width: 38, height: 22, borderRadius: 11, background: on ? '#34d399' : '#1d3352',
      position: 'relative', border: 'none', cursor: 'pointer', transition: 'background .2s', flexShrink: 0
    }}>
      <div style={{
        position: 'absolute', top: 2, left: on ? 18 : 2, width: 18, height: 18,
        background: '#fff', borderRadius: '50%', transition: 'left .2s',
        boxShadow: '0 2px 5px rgba(0,0,0,.2)'
      }} />
    </button>
  );
}

export function PillGroup({ opts, val, set }: { opts: string[]; val: string; set: (v: string) => void }) {
  return (
    <div style={{ display: 'flex', gap: 4, background: '#0a1525', padding: 4, borderRadius: 8, border: '1px solid #1d3352' }}>
      {opts.map(o => (
        <button key={o} onClick={() => set(o)} style={{
          flex: 1, padding: '5px 8px', borderRadius: 6, fontSize: 11, fontWeight: 500, fontFamily: "'Sora', sans-serif",
          cursor: 'pointer', transition: 'all .2s', border: '1px solid transparent',
          ...(val === o ? { background: '#1d3352', color: '#dde3ef', borderColor: '#263347' } : { background: 'transparent', color: '#5a7590' })
        }}>
          {o.charAt(0).toUpperCase() + o.slice(1)}
        </button>
      ))}
    </div>
  );
}

export function LTPopover({ match, text, pos, rect, onApply, onClose }: { match: any, text: string, pos: number, rect: DOMRect, onApply: (m: any, r: string) => void, onClose: () => void }) {
  const [popStyle, setPopStyle] = useState({});
  useEffect(() => {
    let top = rect.bottom + 6;
    let left = rect.left;
    if (top + 150 > window.innerHeight) top = rect.top - 150 - 6;
    if (left + 230 > window.innerWidth) left = window.innerWidth - 240;
    setPopStyle({ top, left: Math.max(10, left) });
  }, [rect]);

  const rs = match.replacements?.slice(0, 4) || [];

  return (
    <div className="sim-lt-pop" style={popStyle}>
      <div style={{
        padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,.05)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10
      }}>
        <div style={{ fontSize: 11.5, color: '#e8f0fa', lineHeight: 1.4, fontWeight: 500 }}>{match.message}</div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#5a7590', fontSize: 18, lineHeight: 1, cursor: 'pointer' }}>×</button>
      </div>
      {rs.length > 0 && (
        <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {rs.map((r: any, i: number) => (
            <button key={i} onClick={() => onApply(match, r.value)} style={{
              textAlign: 'left', padding: '8px 12px', background: 'transparent',
              border: 'none', borderRadius: 6, color: '#34d399', fontSize: 13,
              fontWeight: 600, fontFamily: 'monospace', cursor: 'pointer'
            }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,.04)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              {r.value}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
