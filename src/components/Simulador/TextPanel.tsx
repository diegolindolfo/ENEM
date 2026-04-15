import React, { useState, useRef, useEffect, useCallback } from 'react';
import { PillGroup, Toggle, LTPopover } from './UI';
import { OverlayTextarea } from './OverlayTextarea';
import { ENEM_BLUE } from './constants';

interface TextPanelProps {
  mobile: boolean;
  title: string;
  setTitle: (t: string) => void;
  body: string;
  setBody: (b: string) => void;
  font: string;
  setFont: (f: string) => void;
  showConectivos: boolean;
  setShowConectivos: (s: boolean) => void;
  ltMatches: any[];
  onShowExamples: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  onImageUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isUploading?: boolean;
}

export function TextPanel({
  mobile, title, setTitle, body, setBody, font, setFont,
  showConectivos, setShowConectivos, ltMatches, onShowExamples,
  onSubmit, isSubmitting, onImageUpload, isUploading
}: TextPanelProps) {
  const [pop, setPop] = useState<any>(null);
  const taContRef = useRef<HTMLDivElement>(null);
  
  const handleScroll = useCallback(() => {
    if (pop) setPop(null);
  }, [pop]);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (!ltMatches.length || !taContRef.current) return;
    const ta = taContRef.current.querySelector('textarea');
    if (!ta) return;
    setTimeout(() => {
      const pos = ta.selectionStart;
      const match = ltMatches.find((m: any) => pos >= m.offset && pos <= m.offset + m.length);
      if (match) {
        setPop({ match, pos, rect: ta.getBoundingClientRect() });
      } else {
        setPop(null);
      }
    }, 50);
  }, [ltMatches]);

  const applyLT = useCallback((match: any, rep: string) => {
    setBody(body.slice(0, match.offset) + rep + body.slice(match.offset + match.length));
    setPop(null);
  }, [body, setBody]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: mobile ? '12px 14px' : '18px 20px', gap: 10, fontFamily: "'Sora', sans-serif" }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <input 
          value={title} 
          onChange={e => setTitle(e.target.value)} 
          placeholder="Título da redação (opcional)"
          style={{
            flex: 1, minWidth: 0, background: 'transparent', border: 'none', color: '#e8f0fa',
            fontSize: 16, fontWeight: 700, outline: 'none', padding: 0
          }} 
        />
        <PillGroup opts={['caveat', 'kalam']} val={font} set={setFont} />
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button onClick={onShowExamples} style={{
          padding: '6px 12px', background: 'rgba(96,165,250,.1)', border: '1px solid rgba(96,165,250,.2)',
          color: '#60a5fa', borderRadius: 6, fontSize: 11, cursor: 'pointer', transition: 'background .2s'
        }}>📚 Exemplos (Nota Mil)</button>
        
        {onImageUpload && (
          <label style={{
            padding: '6px 12px', background: 'rgba(74,222,128,.1)', border: '1px solid rgba(74,222,128,.2)',
            color: '#4ade80', borderRadius: 6, fontSize: 11, cursor: isUploading ? 'not-allowed' : 'pointer', transition: 'background .2s',
            display: 'flex', alignItems: 'center', gap: 4
          }}>
            📷 {isUploading ? 'Lendo imagem...' : 'Foto (OCR)'}
            <input type="file" accept="image/*" className="hidden" aria-hidden="true" onChange={onImageUpload} disabled={isUploading} />
          </label>
        )}
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, position: 'relative' }} ref={taContRef} onPointerDown={handlePointerDown}>
        <OverlayTextarea 
          value={body} 
          onChange={setBody} 
          matches={ltMatches} 
          showConectivos={showConectivos} 
          onScroll={handleScroll} 
        />
      </div>

      {pop && (
        <LTPopover 
          match={pop.match} 
          text={body} 
          pos={pop.pos} 
          rect={pop.rect} 
          onApply={applyLT} 
          onClose={() => setPop(null)} 
        />
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0a1525', padding: '8px 12px', borderRadius: 8, border: '1px solid #1d3352' }}>
        <div style={{ fontSize: 11, color: '#9ab0c8', fontWeight: 500 }}>Destacar Conectivos</div>
        <Toggle on={showConectivos} onChange={() => setShowConectivos(!showConectivos)} />
      </div>

      {/* Injecting the Original Submit Button here natively */}
      <button
        onClick={onSubmit}
        disabled={isSubmitting || body.length < 50}
        style={{
          width: '100%', padding: '14px', marginTop: 4, cursor: (isSubmitting || body.length < 50) ? 'not-allowed' : 'pointer',
          background: isSubmitting ? '#1d3352' : ENEM_BLUE, color: '#fff', border: 'none', borderRadius: 9, fontSize: 14, fontWeight: 700,
          boxShadow: isSubmitting ? 'none' : '0 3px 14px rgba(0,85,165,.35)', transition: 'all 0.2s', opacity: (isSubmitting || body.length < 50) ? 0.6 : 1
        }}
      >
        {isSubmitting ? 'Enviando...' : 'Finalizar Redação'}
      </button>
    </div>
  );
}
