import React, { useRef, useLayoutEffect, useState } from 'react';
import { buildEditorOverlay } from './helpers';

interface OverlayTextareaProps {
  value: string;
  onChange: (val: string) => void;
  matches: any[];
  showConectivos: boolean;
  onScroll: (e: any) => void;
}

export function OverlayTextarea({ value, onChange, matches, showConectivos, onScroll }: OverlayTextareaProps) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const ovRef = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState('');

  useLayoutEffect(() => {
    setHtml(buildEditorOverlay(value, matches, showConectivos) + '<br/>');
  }, [value, matches, showConectivos]);

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (ovRef.current) {
      ovRef.current.scrollTop = e.currentTarget.scrollTop;
      ovRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
    onScroll(e);
  };

  return (
    <div className="sim-ov-ta-wrap hide-scrollbar">
      <div 
        ref={ovRef} 
        className="sim-ov-overlay hide-scrollbar" 
        dangerouslySetInnerHTML={{ __html: html }} 
      />
      <textarea
        ref={taRef}
        value={value}
        onChange={e => onChange(e.target.value)}
        onScroll={handleScroll}
        className="sim-ov-ta hide-scrollbar"
        placeholder="Digite sua redação aqui..."
        spellCheck={false}
      />
    </div>
  );
}
