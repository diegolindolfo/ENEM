import React, { useMemo } from 'react';
import { LetterBoxes } from './LetterBoxes';
import { buildSheetHtml, esc } from './helpers';
import { 
  SHEET_W, SHEET_H, HDR_H, TTL_H, LINES_H, FTR_H, 
  ENEM_RED, LINE_H, N_LINES, NUM_W, ML_W, ML_GAP, MR, FONT_SZ 
} from './constants';

export interface SheetProps {
  title: string;
  body: string;
  candidate: {
    name?: string;
    num?: string;
    date?: string;
    ink?: string;
  };
  showConectivos: boolean;
  font: string;
  sheetRef: React.RefObject<HTMLDivElement>;
}

export function Sheet({ title, body, candidate, showConectivos, font, sheetRef }: SheetProps) {
  const ff = font === 'kalam' ? 'Kalam, cursive' : 'Caveat, cursive';
  const ink = candidate.ink === 'azul' ? '#0a1a6b' : '#111';
  
  const tEsc = useMemo(() => esc(title || ''), [title]);
  const bHtml = useMemo(() => buildSheetHtml(body || '', showConectivos), [body, showConectivos]);
  
  return (
    <div ref={sheetRef} style={{
      width: SHEET_W, height: SHEET_H, background: '#fff',
      boxShadow: '0 24px 80px rgba(0,0,0,.75)', flexShrink: 0,
      fontFamily: "'Arial', sans-serif", border: '1px solid rgba(0,0,0,.06)'
    }}>

      {/* ── Real ENEM-style header ── */}
      <div style={{
        height: HDR_H, background: '#fff', borderBottom: '2px solid #222',
        padding: '5px 8px 4px', display: 'flex', gap: 8
      }}>
        {/* Left column */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Title row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 1 }}>
            <div style={{ width: 13, height: 13, background: '#1a1a1a', borderRadius: 1, flexShrink: 0 }} />
            <span style={{ fontSize: 15, fontWeight: 900, color: '#1a1a1a', letterSpacing: .3, lineHeight: 1 }}>FOLHA DE REDAÇÃO</span>
          </div>
          <div style={{ fontSize: 7.5, color: ENEM_RED, fontWeight: 700, letterSpacing: .3, marginBottom: 3 }}>
            EXAME NACIONAL DO ENSINO MÉDIO — ENEM
          </div>
          {/* Name field */}
          <div style={{ fontSize: 7.5, color: '#333', marginBottom: 2 }}>Nome completo do Participante:</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 3, marginBottom: 3 }}>
            <div style={{
              background: ENEM_RED, color: '#fff', fontSize: 7, fontWeight: 700,
              padding: '1px 4px', borderRadius: 2, whiteSpace: 'nowrap', flexShrink: 0
            }}>NOME →</div>
            <LetterBoxes value={candidate.name} n={26} />
          </div>
          {/* CPF + Date */}
          <div style={{ display: 'flex', gap: 10 }}>
            <div>
              <div style={{ fontSize: 7, color: '#333', marginBottom: 1 }}>Nº de Inscrição / CPF:</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                <div style={{
                  background: ENEM_RED, color: '#fff', fontSize: 7, fontWeight: 700,
                  padding: '1px 4px', borderRadius: 2, whiteSpace: 'nowrap', flexShrink: 0
                }}>CPF →</div>
                <LetterBoxes value={candidate.num} n={12} small />
              </div>
            </div>
            <div>
              <div style={{ fontSize: 7, color: '#333', marginBottom: 1 }}>Data de nascimento:</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                <div style={{
                  background: ENEM_RED, color: '#fff', fontSize: 7, fontWeight: 700,
                  padding: '1px 4px', borderRadius: 2, whiteSpace: 'nowrap', flexShrink: 0
                }}>DATA →</div>
                <LetterBoxes value={candidate.date?.replace(/[\/-]/g, '')} n={8} small />
              </div>
            </div>
          </div>
        </div>
        {/* Right column: signature + instructions */}
        <div style={{
          width: 182, flexShrink: 0, border: \`1.5px dashed \${ENEM_RED}\`,
          borderRadius: 3, padding: '4px 6px', display: 'flex', flexDirection: 'column'
        }}>
          <div style={{
            fontSize: 8, color: ENEM_RED, fontWeight: 700, textAlign: 'center',
            borderBottom: \`1px solid \${ENEM_RED}44\`, paddingBottom: 2, marginBottom: 3
          }}>
            Assinatura do Participante
          </div>
          <div style={{ fontSize: 6.5, color: '#444', lineHeight: 1.5 }}>
            1. Verifique seu CPF, nome e data de nascimento e transcreva-os nos locais indicados.<br />
            2. Transcreva sua redação com caneta esferográfica de tinta preta, fabricada em material transparente.<br />
            3. Não haverá substituição desta FOLHA DE REDAÇÃO por erro de preenchimento.<br />
            4. Escreva com letra legível. No caso de erro, risque com um traço simples.<br />
            5. Não será avaliado texto escrito em local indevido. Respeite as margens.
          </div>
        </div>
      </div>

      {/* ── Title row ── */}
      <div style={{
        height: TTL_H, borderBottom: '1px solid #c0c8d0', display: 'flex',
        alignItems: 'center', padding: '0 10px', gap: 8, background: '#fafbfc'
      }}>
        <span style={{
          fontSize: 7.5, color: '#9aaab8', fontWeight: 700, letterSpacing: 1.2, flexShrink: 0,
          fontFamily: "'Arial', sans-serif", textTransform: 'uppercase'
        }}>Título</span>
        <div style={{
          flex: 1, textAlign: 'center', fontFamily: ff, fontSize: FONT_SZ + 1, color: ink,
          lineHeight: TTL_H + 'px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis'
        }}
          dangerouslySetInnerHTML={{ __html: tEsc || '' }} />
      </div>

      {/* ── 30 lines ── */}
      <div style={{ display: 'flex', height: LINES_H }}>
        {/* Numbers */}
        <div style={{
          width: NUM_W, flexShrink: 0, background: '#fafbfc',
          borderRight: '1px solid #e0e4ea'
        }}>
          {Array.from({ length: N_LINES }, (_, i) => (
            <div key={i} style={{
              height: LINE_H, display: 'flex', alignItems: 'flex-end',
              justifyContent: 'flex-end', paddingRight: 5, paddingBottom: 3
            }}>
              <span style={{
                fontSize: 8, color: i % 5 === 4 ? '#7a8fa8' : '#b8c4ce',
                fontFamily: "'Arial', sans-serif", fontWeight: i % 5 === 4 ? 700 : 400
              }}>{i + 1}</span>
            </div>
          ))}
        </div>
        {/* Red margin */}
        <div style={{ width: ML_W, background: '#d44', flexShrink: 0 }} />
        <div style={{ width: ML_GAP, flexShrink: 0 }} />
        {/* Text */}
        <div style={{ flex: 1, marginRight: MR, position: 'relative', overflow: 'hidden' }}>
          <div style={{
            position: 'absolute', inset: 0,
            backgroundImage: \`repeating-linear-gradient(to bottom,transparent 0,transparent \${LINE_H - 1}px,#dde2ea \${LINE_H - 1}px,#dde2ea \${LINE_H}px)\`,
            backgroundSize: \`100% \${LINE_H}px\`
          }} />
          <div lang="pt" style={{
            position: 'relative', zIndex: 1, fontFamily: ff,
            fontSize: FONT_SZ, lineHeight: LINE_H + 'px', color: ink,
            textAlign: 'justify', hyphens: 'auto', WebkitHyphens: 'auto',
            overflowWrap: 'break-word', wordBreak: 'normal',
            height: LINES_H, overflow: 'hidden'
          }}
            dangerouslySetInnerHTML={{ __html: bHtml }} />
        </div>
      </div>

      {/* ── Footer ── */}
      <div style={{
        height: FTR_H, borderTop: '2px solid #222', display: 'flex',
        alignItems: 'center', justifyContent: 'space-between', padding: '0 10px',
        background: '#fafbfc'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <div style={{
              width: 16, height: 16, background: '#1a1a1a', borderRadius: 2,
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <span style={{ color: '#fff', fontSize: 8, fontWeight: 900, letterSpacing: -.5 }}>e</span>
            </div>
            <span style={{ fontSize: 9, fontWeight: 700, color: '#1a1a1a', letterSpacing: .5 }}>enem</span>
          </div>
          <div style={{ width: 1, height: 12, background: '#ccc' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            <div style={{
              width: 12, height: 12, background: ENEM_RED, borderRadius: 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <span style={{ color: '#fff', fontSize: 6.5, fontWeight: 700 }}>i</span>
            </div>
            <span style={{ fontSize: 7, color: '#444', fontWeight: 600 }}>INEP</span>
          </div>
          <span style={{ fontSize: 6.5, color: '#888' }}>MINISTÉRIO DA EDUCAÇÃO</span>
        </div>
        <span style={{ fontSize: 9, fontWeight: 700, color: '#1a1a1a' }}>029</span>
      </div>
    </div>
  );
}
