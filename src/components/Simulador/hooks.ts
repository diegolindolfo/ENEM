import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { SHEET_W } from './constants';

export function useIsMobile() {
  const [m, setM] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  
  useEffect(() => {
    const h = () => setM(window.innerWidth < 768);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);
  
  return m;
}

export function useSheetScale(ref: React.RefObject<HTMLDivElement>, mobile: boolean) {
  const [s, setS] = useState(1);
  
  useLayoutEffect(() => {
    if (!mobile) {
      setS(1);
      return;
    }
    const update = () => {
      if (ref.current) setS(Math.min(1, (ref.current.clientWidth - 24) / SHEET_W));
    };
    update();
    const ro = new ResizeObserver(update);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [mobile, ref]);
  
  return s;
}

export function useSwipe(onLeft: () => void, onRight: () => void) {
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  
  return {
    onTouchStart: (e: React.TouchEvent) => {
      startX.current = e.touches[0].clientX;
      startY.current = e.touches[0].clientY;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (startX.current === null || startY.current === null) return;
      const dx = e.changedTouches[0].clientX - startX.current;
      const dy = Math.abs(e.changedTouches[0].clientY - startY.current);
      if (Math.abs(dx) > 52 && dy < 60) {
        dx < 0 ? onLeft() : onRight();
      }
      startX.current = null;
    }
  };
}

export function useLT(text: string, enabled: boolean) {
  const [matches, setMatches] = useState<any[]>([]);
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const timer = useRef<NodeJS.Timeout | null>(null);
  const abort = useRef<AbortController | null>(null);
  
  useEffect(() => {
    if (!enabled || !text || text.trim().length < 20) {
      setMatches([]);
      setErr(null);
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    
    timer.current = setTimeout(async () => {
      if (abort.current) abort.current.abort();
      abort.current = new AbortController();
      setChecking(true);
      setErr(null);
      try {
        const res = await fetch('https://api.languagetool.org/v2/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ text, language: 'pt-BR', enabledOnly: 'false' }).toString(),
          signal: abort.current.signal
        });
        if (!res.ok) throw new Error();
        const d = await res.json();
        setMatches(d.matches || []);
      } catch (e: any) {
        if (e.name !== 'AbortError') setErr('Sem resposta do LanguageTool.');
      } finally {
        setChecking(false);
      }
    }, 2200);
    
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [text, enabled]);
  
  return { matches, checking, err };
}
