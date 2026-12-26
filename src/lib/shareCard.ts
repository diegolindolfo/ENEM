import type { Scores } from '../types';

export interface ShareCardParams {
  themeTitle: string;
  totalScore: number;
  scores: Scores;
  isHumanGraded: boolean;
  graderName?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines) {
          lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:\s]+$/, '')}…`;
          return lines;
        }
      }
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

export async function renderScoreCardPngBlob(params: ShareCardParams): Promise<Blob> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível inicializar o canvas para exportar a imagem.');
  }

  // Fundo limpo em gradiente suave indigo/slate
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#eef2ff');
  bg.addColorStop(0.55, '#ffffff');
  bg.addColorStop(1, '#f8fafc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Cartão principal
  drawRoundedRect(ctx, 56, 56, width - 112, height - 112, 44);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#e2e8f0';
  ctx.stroke();

  // Cabeçalho
  drawRoundedRect(ctx, 110, 112, 192, 52, 26);
  ctx.fillStyle = '#1d4ed8';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px Inter, system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DISSERTE', 206, 139);

  // Selo de modalidade
  const badgeText = params.isHumanGraded
    ? `Corrigida por ${params.graderName || 'Prof. Diego Lindolfo'}`
    : 'Nota nas 5 competências · Matriz INEP';
  ctx.textAlign = 'right';
  ctx.fillStyle = params.isHumanGraded ? '#047857' : '#1d4ed8';
  ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(badgeText, width - 110, 139);

  // Bloco Nota Total
  drawRoundedRect(ctx, 110, 210, width - 220, 270, 32);
  ctx.fillStyle = '#1d4ed8';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#c7d2fe';
  ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('NOTA TOTAL NA REDAÇÃO', width / 2, 265);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 132px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(String(params.totalScore), width / 2 - 48, 375);

  ctx.fillStyle = '#e0e7ff';
  ctx.font = '700 38px Inter, system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('/1000', width / 2 + 84, 396);

  // Tema
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '700 22px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('TEMA PROPOSTO', 110, 535);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 34px Inter, system-ui, -apple-system, sans-serif';
  const themeLines = wrapTextLines(ctx, params.themeTitle || 'Redação ENEM', width - 220, 2);
  themeLines.forEach((line, i) => {
    ctx.fillText(line, 110, 582 + i * 44);
  });

  // Barras C1-C5
  const comps: Array<{ label: string; score: number; color: string }> = [
    { label: 'C1 · Norma Padrão', score: params.scores.c1, color: '#4f46e5' },
    { label: 'C2 · Tema e Repertório', score: params.scores.c2, color: '#0284c7' },
    { label: 'C3 · Projeto de Texto', score: params.scores.c3, color: '#7c3aed' },
    { label: 'C4 · Coesão Textual', score: params.scores.c4, color: '#d97706' },
    { label: 'C5 · Intervenção Social', score: params.scores.c5, color: '#059669' },
  ];

  let startY = 710;
  for (const c of comps) {
    ctx.fillStyle = '#334155';
    ctx.font = '700 26px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(c.label, 110, startY);

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'right';
    ctx.fillText(`${c.score} / 200`, width - 110, startY);

    drawRoundedRect(ctx, 110, startY + 22, width - 220, 24, 12);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();

    const fillRatio = Math.min(1, Math.max(0, c.score / 200));
    if (fillRatio > 0) {
      drawRoundedRect(ctx, 110, startY + 22, Math.max(24, (width - 220) * fillRatio), 24, 12);
      ctx.fillStyle = c.color;
      ctx.fill();
    }
    startY += 92;
  }

  // Rodapé
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(110, height - 150, width - 220, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '600 24px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('Prática guiada na matriz oficial do ENEM · IA e Professor', 110, height - 108);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
  const hostLabel =
    typeof window !== 'undefined' && window.location?.host
      ? window.location.host
      : 'enem-delta.vercel.app';
  ctx.fillText(hostLabel, width - 110, height - 108);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Falha ao gerar imagem PNG da nota.'));
          return;
        }
        resolve(blob);
      },
      'image/png',
      1
    );
  });
}

export async function shareOrDownloadScoreCard(
  params: ShareCardParams
): Promise<'shared' | 'downloaded'> {
  const blob = await renderScoreCardPngBlob(params);
  const fileName = `nota-disserte-${params.totalScore}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `Minha nota ${params.totalScore}/1000 na Disserte`,
        text: `Tirei ${params.totalScore}/1000 na redação "${params.themeTitle}"!`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        throw err;
      }
      // Fallback para download em navegadores com share instável
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return 'downloaded';
}
