import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import './simulador.css';

import { useIsMobile, useSheetScale, useSwipe, useLT } from './hooks';
import { SHEET_W, SHEET_H, TAB_ORDER, LINE_H, TEXT_W, FONT_SZ, ENEM_BLUE } from './constants';
import { Sheet } from './Sheet';
import { TextPanel } from './TextPanel';
import { SpellPanel } from './SpellPanel';
import { AnalisePanel } from './AnalisePanel';
import { BottomNav } from './BottomNav';
import { LineCounter } from './LineCounter';
import { SettingsDrawer } from './SettingsDrawer';
import { ExamplesSheet } from './ExamplesSheet';

export interface SimuladorProps {
  text: string;
  onTextChange: (text: string) => void;
  title: string;
  onTitleChange: (title: string) => void;
  studentName?: string;
  themeTitle?: string;
  themePrompt?: string;
  onSubmit: () => void;
  isSubmitting: boolean;
  aiAnalysis?: any;
  isAnalyzing?: boolean;
  grammarErrors?: any[];
  timeElapsed: number;
  onImageUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isUploading?: boolean;
}

export function Simulador({
  text, onTextChange, title, onTitleChange, studentName, themeTitle, themePrompt,
  onSubmit, isSubmitting, aiAnalysis, isAnalyzing, grammarErrors, timeElapsed, 
  onImageUpload, isUploading
}: SimuladorProps) {
  const [candidate, setCandidate] = useState(() => ({
    name: studentName || '',
    num: '',
    date: '',
    tema: themeTitle || '',
    ink: 'preto'
  }));

  // Sincroniza dados externos, caso mudem depois do mount inicial
  useEffect(() => {
    setCandidate(prev => ({ ...prev, name: studentName || prev.name, tema: themeTitle || prev.tema }));
  }, [studentName, themeTitle]);

  const [font, setFont] = useState('caveat');
  const [ink, setInk] = useState('preto');
  const [lineCount, setLineCount] = useState(0);
  const [ltEnabled, setLtEnabled] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [tab, setTab] = useState('texto');
  
  const [showSettings, setShowSettings] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [showConectivos, setShowConectivos] = useState(false);

  const measureRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const sheetContRef = useRef<HTMLDivElement>(null);

  const isMobile = useIsMobile();
  const sheetScale = useSheetScale(sheetContRef, isMobile);

  /* LT - Usa o hook mas com o texto do state pai */
  const ltText = useMemo(() => [title, text].filter(Boolean).join('\\n\\n'), [title, text]);
  const { matches: ltAll, checking: ltChecking, err: ltErr } = useLT(ltText, ltEnabled);
  const bodyOffset = title ? title.length + 2 : 0;
  
  const bodyMatches = useMemo(() => ltAll
    .filter(m => m.offset >= bodyOffset)
    .map(m => ({ ...m, offset: m.offset - bodyOffset }))
  , [ltAll, bodyOffset]);

  /* Measure lines invisible element */
  useEffect(() => {
    const m = () => {
      if (measureRef.current) setLineCount(text ? Math.round(measureRef.current.scrollHeight / LINE_H) : 0);
    };
    if (document.fonts) {
      document.fonts.ready.then(m);
    }
    m();
  }, [text, font]);

  const handleExport = useCallback(async () => {
    if (!sheetRef.current || exporting) return;
    setExporting(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf')
      ]);
      const canvas = await html2canvas(sheetRef.current, { scale: 2, useCORS: true, backgroundColor: '#fff', logging: false });
      const img = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      pdf.addImage(img, 'PNG', 0, 0, 210, 297);
      pdf.save('redacao_enem' + (candidate?.name ? '_' + candidate.name.split(' ')[0].toLowerCase() : '') + '.pdf');
    } catch (e) {
      alert('Erro ao gerar PDF. Tente pelo navegador usando "Salvar como PDF".');
    } finally {
      setExporting(false);
    }
  }, [exporting, candidate]);

  const handlePrint = useCallback(async () => {
    if (!sheetRef.current) return;
    try {
      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(sheetRef.current, { scale: 2, backgroundColor: '#fff', logging: false });
      const img = document.createElement('img');
      img.src = canvas.toDataURL('image/png');
      img.style.cssText = 'width:100%;height:auto;';
      const area = document.getElementById('print-area') || document.createElement('div');
      area.id = 'print-area';
      if (!document.getElementById('print-area')) document.body.appendChild(area);
      area.innerHTML = '';
      area.appendChild(img);
      window.print();
      area.innerHTML = ''; // limpa apos print
    } catch (e) {
      window.print();
    }
  }, []);

  const handleClear = useCallback(() => {
    if (window.confirm('Limpar toda a redação?')) {
      onTitleChange('');
      onTextChange('');
    }
  }, [onTitleChange, onTextChange]);

  const setInkBoth = useCallback((v: string) => {
    setInk(v);
    setCandidate(p => ({ ...p, ink: v }));
  }, []);

  const ff = font === 'kalam' ? 'Kalam, cursive' : 'Caveat, cursive';

  const goNext = useCallback(() => { const i = TAB_ORDER.indexOf(tab); if (i < TAB_ORDER.length - 1) setTab(TAB_ORDER[i + 1]); }, [tab]);
  const goPrev = useCallback(() => { const i = TAB_ORDER.indexOf(tab); if (i > 0) setTab(TAB_ORDER[i - 1]); }, [tab]);
  const swipeHandlers = useSwipe(goNext, goPrev);

  const handleApplyLT = (match: any, rep: string) => {
    onTextChange(text.slice(0, match.offset) + rep + text.slice(match.offset + match.length));
  };

  const sharedText = {
    title, setTitle: onTitleChange, body: text, setBody: onTextChange,
    font, setFont, ink, setInk: setInkBoth,
    showConectivos, setShowConectivos,
    ltMatches: bodyMatches, onShowExamples: () => setShowExamples(true),
    onSubmit, isSubmitting, onImageUpload, isUploading
  };

  const sharedSpell = {
    ltMatches: bodyMatches, ltChecking, ltErr, ltEnabled, setLtEnabled, body: text,
    onApply: handleApplyLT, onExport: handleExport, onPrint: handlePrint, onClear: handleClear, exporting
  };

  const topBar = (
    <div style={{
      height: isMobile ? 50 : 48, background: '#060c18', borderBottom: '1px solid #0b1828',
      display: 'flex', alignItems: 'center', padding: '0 14px', gap: 12, flexShrink: 0, fontFamily: "'Sora', sans-serif"
    }}>
      <div style={{
        width: 30, height: 30, background: ENEM_BLUE, borderRadius: 7, flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 10px rgba(0,85,165,.4)'
      }}>
        <span style={{ color: '#fff', fontWeight: 700, fontSize: 9, letterSpacing: .5 }}>ENEM</span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 13, color: '#e8f0fa', lineHeight: 1.2 }}>Simulador de Redação</div>
        {candidate.tema && <div style={{ fontSize: 10, color: '#2d4560', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{candidate.tema}</div>}
      </div>
      <button onClick={() => setShowSettings(true)} style={{
        padding: '5px 11px', background: 'transparent', border: '1px solid #1d3352', borderRadius: 6,
        color: '#3d5068', fontSize: 11, whiteSpace: 'nowrap', cursor: 'pointer'
      }}>
        ⚙ {candidate.name ? candidate.name.split(' ')[0] : 'Dados'}
      </button>
    </div>
  );

  const sheetEl = (
    <Sheet title={title} body={text} candidate={{ ...candidate, ink }} showConectivos={showConectivos} font={font} sheetRef={sheetRef} />
  );

  function tabClass(id: string, current: string) {
    if (id === current) return 'sim-tab-panel sim-tab-panel-active';
    const ci = TAB_ORDER.indexOf(current), mi = TAB_ORDER.indexOf(id);
    return mi < ci ? 'sim-tab-panel sim-tab-panel-left' : 'sim-tab-panel sim-tab-panel-right';
  }

  return (
    <div className="simulador-container" style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', background: '#080e1a', overflow: 'hidden' }}>
      {topBar}
      
      {isMobile ? (
        <>
          <div style={{ height: 34, background: '#060c18', borderBottom: '1px solid #0b1828', flexShrink: 0 }}>
            <LineCounter lineCount={lineCount} compact />
          </div>
          <div style={{ height: 3, background: '#0a1422', display: 'flex', flexShrink: 0 }}>
            {TAB_ORDER.map(t => (
              <div key={t} onClick={() => setTab(t)} style={{ flex: 1, height: '100%', cursor: 'pointer', background: t === tab ? ENEM_BLUE : 'transparent', transition: 'background .2s' }} />
            ))}
          </div>
          <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }} {...swipeHandlers}>
            <div className={tabClass('texto', tab)} style={{ background: '#080e1a', overflowY: 'auto' }}>
              <TextPanel {...sharedText} mobile={true} />
            </div>
            <div className={tabClass('revisar', tab)} style={{ background: '#080e1a', overflowY: 'auto' }}>
              <SpellPanel {...sharedSpell} />
            </div>
            <div ref={sheetContRef} className={tabClass('folha', tab)} style={{ background: '#0a1422', overflowY: 'auto', overflowX: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'center', padding: '16px 0', minHeight: '100%' }}>
                <div style={{ width: SHEET_W * sheetScale, height: SHEET_H * sheetScale, position: 'relative', flexShrink: 0 }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, transform: \`scale(\${sheetScale})\`, transformOrigin: 'top left', width: SHEET_W, height: SHEET_H }}>
                    {tab === 'folha' && sheetEl}
                  </div>
                </div>
              </div>
            </div>
            <div className={tabClass('analise', tab)} style={{ background: '#080e1a', overflowY: 'auto' }}>
              <AnalisePanel body={text} aiAnalysis={aiAnalysis} isAnalyzing={isAnalyzing} />
            </div>
          </div>
          <BottomNav tab={tab} setTab={setTab} lineCount={lineCount} errCount={bodyMatches.length} ltEnabled={ltEnabled} />
        </>
      ) : (
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          <div style={{ width: 340, flexShrink: 0, borderRight: '1px solid #0b1828', background: '#080e1a', display: 'flex', flexDirection: 'column' }}>
            <TextPanel {...sharedText} mobile={false} />
          </div>
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '32px 28px', background: '#0a1422' }}>
            <div style={{ boxShadow: '0 24px 80px rgba(0,0,0,.75)', maxWidth: SHEET_W }}>
              {sheetEl}
            </div>
          </div>
          <div style={{ width: 320, flexShrink: 0, borderLeft: '1px solid #0b1828', background: '#080e1a', display: 'flex', flexDirection: 'column' }}>
            <div style={{ flexShrink: 0, borderBottom: '1px solid #0b1828', maxHeight: '44%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <SpellPanel {...sharedSpell} />
            </div>
            <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <AnalisePanel body={text} aiAnalysis={aiAnalysis} isAnalyzing={isAnalyzing} />
            </div>
          </div>
        </div>
      )}

      {showSettings && <SettingsDrawer candidate={candidate} setCandidate={c => { setCandidate(c); setInk(c.ink || 'preto'); }} onClose={() => setShowSettings(false)} />}
      {showExamples && <ExamplesSheet onSelect={(ex: any) => { onTitleChange(ex.titulo); onTextChange(ex.corpo); if (isMobile) setTimeout(() => setTab('folha'), 150); }} onClose={() => setShowExamples(false)} />}

      <div ref={measureRef} style={{
        position: 'fixed', top: 0, left: '-9999px', visibility: 'hidden', pointerEvents: 'none',
        width: TEXT_W, fontSize: FONT_SZ + 'px', lineHeight: LINE_H + 'px', fontFamily: ff,
        whiteSpace: 'pre-wrap', wordBreak: 'break-word'
      }}>{text || 'a'}</div>
    </div>
  );
}
