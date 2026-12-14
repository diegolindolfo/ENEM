import React, { useEffect, useRef, useState } from 'react';
import { LoadingState, Alert } from './ui/States';

interface PdfPreviewProps {
  src: string;
}

/**
 * Renderiza todas as páginas de um PDF (data: URL, blob: URL ou https: URL) em <canvas>
 * usando pdf.js + decodificadores WASM (JBIG2 / OpenJPEG) compatíveis com CamScanner.
 */
export function PdfPreview({ src }: PdfPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [containerWidth, setContainerWidth] = useState<number>(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    let timer: number | undefined;
    const observer = new ResizeObserver((entries) => {
      const nextWidth = Math.round(entries[0]?.contentRect?.width || 0);
      if (!nextWidth) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setContainerWidth((prev) => (Math.abs(prev - nextWidth) >= 24 ? nextWidth : prev));
      }, 150);
    });

    observer.observe(el);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let doc: { numPages: number; getPage: (n: number) => Promise<any>; destroy?: () => void } | undefined;

    (async () => {
      try {
        setStatus('loading');
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

        const origin = window.location.origin;
        const commonOpts = {
          wasmUrl: `${origin}/pdfjs/wasm/`,
          iccUrl: `${origin}/pdfjs/iccs/`,
          standardFontDataUrl: `${origin}/pdfjs/standard_fonts/`,
          cMapUrl: `${origin}/pdfjs/cmaps/`,
          cMapPacked: true,
        };

        if (src.startsWith('data:')) {
          const base64 = src.split(',')[1] || '';
          const bin = atob(base64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          doc = await pdfjs.getDocument({ ...commonOpts, data: bytes } as any).promise;
        } else {
          doc = await pdfjs.getDocument({ ...commonOpts, url: src } as any).promise;
        }

        const container = containerRef.current;
        if (cancelled || !container || !doc) return;
        container.innerHTML = '';

        const targetWidth = Math.max(containerWidth || container.clientWidth || 0, 320);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          if (cancelled) return;
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: (targetWidth / base.width) * dpr });

          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.style.width = '100%';
          canvas.style.height = 'auto';
          canvas.setAttribute('role', 'img');
          canvas.setAttribute('aria-label', `Página ${n} de ${doc.numPages} do PDF`);
          canvas.className = 'rounded-xl bg-white shadow-xs border border-slate-200';
          container.appendChild(canvas);

          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page.render({ canvas, canvasContext: ctx, viewport }).promise;
          }
          page.cleanup?.();
        }

        if (!cancelled) setStatus('ready');
      } catch (err) {
        console.error('PdfPreview error:', err);
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      doc?.destroy?.();
    };
  }, [src, containerWidth]);

  return (
    <div className="w-full">
      {status === 'loading' && <LoadingState label="Carregando páginas do PDF..." className="py-8" />}
      {status === 'error' && (
        <Alert variant="error" className="my-2">
          Não foi possível renderizar o PDF aqui. Verifique o arquivo ou tente enviar como imagem.
        </Alert>
      )}
      <div ref={containerRef} className="space-y-3" />
    </div>
  );
}
