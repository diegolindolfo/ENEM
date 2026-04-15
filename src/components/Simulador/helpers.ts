import { PARA_ROLES, CAT_META, CONECTIVOS, LINE_H } from './constants';

export function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function detectParaGroups(text: string) {
  const lines = text.split('\n');
  let paraIdx = -1;
  let lastWasEmpty = true;
  
  const lineParaIdx = lines.map(line => {
    if (line.trim() === '') {
      lastWasEmpty = true;
      return -1;
    }
    if (lastWasEmpty) {
      paraIdx++;
      lastWasEmpty = false;
    }
    return paraIdx;
  });
  
  let off = 0;
  const lineOffsets = lines.map(l => {
    const o = off;
    off += l.length + 1;
    return o;
  });
  
  return { lineParaIdx, lineOffsets, lines };
}

export const paraRole = (idx: number) => PARA_ROLES[Math.min(idx, PARA_ROLES.length - 1)];

export const catMeta = (id?: string) => CAT_META[id || ''] || CAT_META.default;

export function applyConect(str: string, show: boolean) {
  if (!show || !str) return str;
  let out = str;
  CONECTIVOS.forEach(c => {
    const re = new RegExp('(^|[\\s,;:—])(' + c.replace(/\s+/g, '\\s+') + ')([\\s,;:—.!?]|$)', 'gi');
    out = out.replace(re, (m, p1, p2, p3) => p1 + '<span class="sim-ov-con">' + p2 + '</span>' + p3);
  });
  return out;
}

export function buildEditorOverlay(text: string, ltMatches: any[], showConectivos: boolean) {
  if (!text) return '';
  const { lineParaIdx, lineOffsets, lines } = detectParaGroups(text);
  const sortedLT = [...ltMatches].sort((a, b) => a.offset - b.offset);
  
  const applyLT = (str: string, ls: number, le: number) => {
    const hits = sortedLT.filter(m => m.offset < le && m.offset + m.length > ls);
    if (!hits.length) return str;
    let out = '';
    let pos = 0;
    for (const m of hits) {
      const rs = Math.max(0, m.offset - ls);
      const re2 = Math.min(str.length, m.offset + m.length - ls);
      if (rs > pos) out += str.slice(pos, rs);
      const { color } = catMeta(m.rule?.category?.id);
      out += \`<span class="sim-ov-err" style="--ec:\${color}">\${str.slice(rs, re2)}</span>\`;
      pos = re2;
    }
    if (pos < str.length) out += str.slice(pos);
    return out;
  };
  
  let html = '';
  lines.forEach((line, li) => {
    const pIdx = lineParaIdx[li];
    const ls = lineOffsets[li];
    const le = ls + line.length;
    let content = esc(line);
    content = applyLT(content, ls, le);
    content = applyConect(content, showConectivos);
    if (pIdx >= 0) {
      html += \`<span class="sim-ov-para" style="--pc:\${paraRole(pIdx).bg}">\${content}</span>\`;
    } else {
      html += content;
    }
    if (li < lines.length - 1) html += '\\n';
  });
  return html;
}

export function buildSheetHtml(text: string, hl: boolean) {
  if (!text) return '';
  const { lineParaIdx, lines } = detectParaGroups(text);
  const applyConectSheet = (str: string) => {
    if (!hl || !str) return str;
    let out = str;
    CONECTIVOS.forEach(c => {
      const re = new RegExp('(^|[\\s,;:—])(' + c.replace(/\s+/g, '\\s+') + ')([\\s,;:—.!?]|$)', 'gi');
      out = out.replace(re, '$1<mark style="background:rgba(96,165,250,.18);border-radius:2px;padding:0 1px;color:inherit">$2</mark>$3');
    });
    return out;
  };
  
  return lines.map((line, li) => {
    const pIdx = lineParaIdx[li];
    const content = applyConectSheet(esc(line)) || '&#8203;';
    const bc = pIdx >= 0 ? paraRole(pIdx).color + '55' : 'transparent';
    return \`<p style="text-indent:2em;margin:0;padding:0 0 0 3px;min-height:\${LINE_H}px;border-left:2px solid \${bc}">\${content}</p>\`;
  }).join('');
}

export function lineStatus(n: number) {
  if (n === 0) return { c: '#3d5068', msg: '' };
  if (n < 8) return { c: '#f87171', msg: 'Menos de 8 linhas — texto será anulado' };
  if (n <= 14) return { c: '#fb923c', msg: 'Desenvolva mais seus argumentos' };
  if (n <= 22) return { c: '#facc15', msg: 'Aprofunde a proposta de intervenção' };
  if (n <= 29) return { c: '#4ade80', msg: 'Ótima extensão!' };
  if (n === 30) return { c: '#22c55e', msg: 'Limite atingido!' };
  return { c: '#f87171', msg: \`\${n - 30} linha(s) além do limite\` };
}
