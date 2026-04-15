import React, { useState, useMemo } from 'react';
import { CONECTIVOS, PARA_ROLES, PROPOSTA_RE, REPERTORIO, TIPO_COLOR, PROP_LABELS, ENEM_BLUE } from './constants';

interface AnalisePanelProps {
  body: string;
  aiAnalysis?: any;
  isAnalyzing?: boolean;
}

export function AnalisePanel({ body, aiAnalysis, isAnalyzing }: AnalisePanelProps) {
  const [open, setOpen] = useState<Record<number, boolean>>({ 1: true, 2: false, 3: true, 4: false, 5: true });
  const [rep, setRep] = useState('');
  const [repTab, setRepTab] = useState(0);
  
  const tog = (n: number) => setOpen(p => ({ ...p, [n]: !p[n] }));
  const paras = useMemo(() => body.split('\\n').map(p => p.trim()).filter(Boolean), [body]);
  const lastP = paras[paras.length - 1] || '';
  
  const conectFound = useMemo(() => CONECTIVOS.filter(c => {
    const re = new RegExp('(^|[\\\\s,;])(' + c.replace/\\s+/g, '\\\\s+') + ')', 'i');
    return re.test(body);
  }), [body]);
  
  const propCheck = useMemo(() => {
    const r: Record<string, boolean> = {};
    for (const [k, re] of Object.entries(PROPOSTA_RE)) r[k] = re.test(lastP);
    return r;
  }, [lastP]);
  
  const propCount = Object.values(propCheck).filter(Boolean).length;
  
  const Check = ({ v, color }: { v: boolean, color?: string }) => (
    <div style={{
      width: 18, height: 18, borderRadius: '50%', flexShrink: 0,
      background: v ? (color || '#16a34a') : '#1a2d42',
      border: \`1px solid \${v ? (color || '#16a34a') : '#263347'}\`,
      display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all .2s'
    }}>
      {v && <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5l2.5 2.5L8 2.5" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>}
    </div>
  );
  
  const Section = ({ n, head, badge, children }: { n: number, head: string, badge?: React.ReactNode, children: React.ReactNode }) => {
    const role = PARA_ROLES[n - 1] || PARA_ROLES[3];
    return (
      <div style={{ borderBottom: '1px solid #0c1828' }}>
        <button onClick={() => tog(n)} style={{
          width: '100%', padding: '10px 12px', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              fontSize: 9, fontWeight: 700, color: '#fff', background: role.color,
              padding: '2px 7px', borderRadius: 5, letterSpacing: .4, boxShadow: \`0 2px 8px \${role.color}44\`
            }}>C{n}</span>
            <span style={{ fontSize: 12, color: '#9ab0c8', fontWeight: 500 }}>{head}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {badge}
            <span style={{ fontSize: 10, color: '#263347', transform: \`rotate(\${open[n]?180:0}deg)\`, transition: 'transform 0.2s' }}>▼</span>
          </div>
        </button>
        {open[n] && <div style={{ padding: '0 12px 13px' }}>{children}</div>}
      </div>
    );
  };
  
  const Tip = ({ t }: { t: string }) => <div style={{ display: 'flex', gap: 5, fontSize: 10.5, color: '#5a7590', lineHeight: 1.5, marginBottom: 3 }}><span style={{ color: '#263347', flexShrink: 0 }}>›</span>{t}</div>;
  const Alert = ({ t, ok }: { t: string, ok?: boolean }) => (
    <div style={{
      background: ok ? 'rgba(74,222,128,.07)' : 'rgba(248,113,113,.07)',
      border: \`1px solid \${ok ? 'rgba(74,222,128,.2)' : 'rgba(248,113,113,.2)'}\`,
      borderRadius: 6, padding: '6px 9px', fontSize: 10.5, color: ok ? '#4ade80' : '#f87171', marginTop: 7, lineHeight: 1.5
    }}>
      {ok ? '✓ ' : '⚠ '}{t}
    </div>
  );
  
  const Badge = ({ l, ok }: { l: string, ok: boolean }) => <span style={{ fontSize: 10, color: ok ? '#4ade80' : '#3d5068' }}>{l}</span>;
  const curRep = REPERTORIO[repTab];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', fontFamily: "'Sora', sans-serif" }}>
      {/* Structure header */}
      <div style={{ padding: '10px 12px', borderBottom: '1px solid #0c1828', flexShrink: 0, background: '#060f1b' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
          <div style={{ fontSize: 10, color: '#3d5068', fontWeight: 600, letterSpacing: .6 }}>ESTRUTURA DA REDAÇÃO</div>
          {isAnalyzing && <div style={{ fontSize: 10, color: '#7cb4f0', display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', border: '2px solid #1d3352', borderTopColor: '#7cb4f0', animation: 'simSpin .8s linear infinite' }} /> IA Ativa</div>}
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {PARA_ROLES.map((r, i) => {
            const detected = paras.length > i;
            return (
              <div key={r.key} style={{
                display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 5,
                background: detected ? r.bg : 'rgba(255,255,255,.02)',
                border: \`1px solid \${detected ? r.color + '44' : '#1a2d42'}\`,
                opacity: detected ? 1 : .4, transition: 'all .3s'
              }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: detected ? r.color : '#263347', flexShrink: 0 }} />
                <span style={{ fontSize: 9.5, color: detected ? r.color : '#3d5068', fontWeight: 500 }}>{r.label}</span>
              </div>
            );
          })}
        </div>
      </div>
      
      <div style={{ flex: 1, overflowY: 'auto' }} className="simulador-container">
        
        {/* Adição Especial: IA Flash Analysis Seção se disponível */}
        {aiAnalysis && (
          <Section n={1} head="Análise Gemini (IA)">
            <Tip t="A IA Flash verificou sua redação:" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Check v={aiAnalysis.hasTheme} color="#4ade80" /> <span style={{ fontSize: 11, color: '#dde3ef' }}>Aborda o Tema?</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Check v={aiAnalysis.hasThesis} color="#4ade80" /> <span style={{ fontSize: 11, color: '#dde3ef' }}>Apresenta Tese?</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Check v={aiAnalysis.hasArguments} color="#fb923c" /> <span style={{ fontSize: 11, color: '#dde3ef' }}>Argumentos no Desenvolvimento?</span>
              </div>
            </div>
          </Section>
        )}

        <Section n={2} head="Compreensão e Repertório">
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 9.5, color: '#3d5068', letterSpacing: .3, fontWeight: 600 }}>REPERTÓRIO — NOTA MIL 2025</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button onClick={() => setRepTab(v => (v - 1 + REPERTORIO.length) % REPERTORIO.length)} style={{ background: '#0c1828', border: 'none', color: '#3d5068', width: 22, height: 22, borderRadius: 5, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>‹</button>
                <button onClick={() => setRepTab(v => (v + 1) % REPERTORIO.length)} style={{ background: '#0c1828', border: 'none', color: '#3d5068', width: 22, height: 22, borderRadius: 5, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>›</button>
              </div>
            </div>
            <div style={{ background: '#060f1b', borderRadius: 8, padding: '9px 11px', border: '1px solid #1a2d42', borderLeft: \`3px solid \${TIPO_COLOR[curRep.tipo] || '#4a6280'}\` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                <span style={{ fontSize: 11.5, color: '#c8d4e0', fontWeight: 500, lineHeight: 1.3 }}>{curRep.obra}</span>
                <span style={{ fontSize: 9, color: TIPO_COLOR[curRep.tipo] || '#4a6280', padding: '1px 5px', borderRadius: 3, whiteSpace: 'nowrap', flexShrink: 0 }}>{curRep.tipo}</span>
              </div>
              <div style={{ fontSize: 10, color: '#3d5068', marginBottom: 3 }}>{curRep.autor}</div>
              <div style={{ fontSize: 10.5, color: '#5a7590', lineHeight: 1.5 }}>{curRep.desc}</div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 3, marginTop: 5 }}>
              {REPERTORIO.map((_, i) => (
                <div key={i} onClick={() => setRepTab(i)} style={{ width: i === repTab ? 14 : 5, height: 4, borderRadius: 2, background: i === repTab ? ENEM_BLUE : '#1a2d42', cursor: 'pointer', transition: 'all .2s' }} />
              ))}
            </div>
          </div>
          <div style={{ fontSize: 9.5, color: '#3d5068', marginBottom: 4, letterSpacing: .3 }}>MEU REPERTÓRIO</div>
          <textarea value={rep} onChange={e => setRep(e.target.value)} placeholder="Anote o repertório que vai usar…" style={{ width: '100%', height: 52, background: '#060f1b', border: '1px solid #1a2d42', borderRadius: 7, padding: '7px 9px', color: '#8aa0b8', fontSize: 10.5, lineHeight: 1.5, outline: 'none', resize: 'none' }} />
        </Section>
        
        <Section n={3} head="Seleção e Organização" badge={<Badge l={Math.min(paras.length, 4) + '/4 §'} ok={paras.length >= 4} />}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
            {PARA_ROLES.map((role, i) => {
              const ok = paras.length > i;
              return (
                <div key={role.key} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 8, padding: '6px 8px', borderRadius: 7,
                  background: ok ? role.bg : 'rgba(255,255,255,.015)', border: \`1px solid \${ok ? role.color + '33' : '#1a2d42'}\`, transition: 'all .3s'
                }}>
                  <Check v={ok} color={role.color} />
                  <div>
                    <div style={{ fontSize: 11, color: ok ? role.color : '#3d5068', fontWeight: 500 }}>{role.label}</div>
                    <div style={{ fontSize: 9.5, color: ok ? '#5a7590' : '#263347', marginTop: 1 }}>
                      {i === 0 ? 'Apresentação do tema e tese' : i === 1 ? '1º argumento desenvolvido' : i === 2 ? '2º argumento desenvolvido' : 'Proposta de intervenção'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {paras.length < 4 && paras.length > 0 && <Alert t={\`\${4 - Math.min(paras.length, 4)} parágrafo(s) ainda não detectado(s)\`} />}
        </Section>

        <Section n={4} head="Coesão Textual" badge={<Badge l={conectFound.length + ' con.'} ok={conectFound.length >= 4} />}>
          {conectFound.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
              {conectFound.map(c => (
                <span key={c} style={{
                  fontSize: 9.5, background: 'rgba(96,165,250,.1)', color: '#60a5fa',
                  padding: '2px 7px', borderRadius: 4, border: '1px solid rgba(96,165,250,.15)'
                }}>{c}</span>
              ))}
            </div>
          ) : <div style={{ fontSize: 10.5, color: '#263347', marginBottom: 7 }}>Nenhum conectivo detectado ainda.</div>}
          <Tip t="Redações nota mil: ademais, outrossim, sob essa lógica, nesse viés" />
          <Tip t="Conclusão: portanto, dessa forma, por conseguinte" />
          {paras.length >= 2 && conectFound.length < 3 && <Alert t="Poucos conectivos — coesão pode ser prejudicada" />}
        </Section>

        <Section n={5} head="Proposta de Intervenção" badge={<Badge l={propCount + '/5 el.'} ok={propCount >= 4} />}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 4 }}>
            {Object.entries(PROP_LABELS).map(([k, l]) => (
              <div key={k} style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px', borderRadius: 6,
                background: propCheck[k] ? 'rgba(74,222,128,.06)' : 'rgba(255,255,255,.015)',
                border: \`1px solid \${propCheck[k] ? 'rgba(74,222,128,.2)' : '#1a2d42'}\`, transition: 'all .3s'
              }}>
                <Check v={propCheck[k]} color="#4ade80" />
                <span style={{ fontSize: 11, color: propCheck[k] ? '#4ade80' : '#3d5068' }}>{l}</span>
              </div>
            ))}
          </div>
          <div style={{ background: '#060f1b', borderRadius: 7, padding: '8px 10px', border: '1px solid #1a2d42', marginTop: 6 }}>
            <div style={{ fontSize: 9, color: '#3d5068', marginBottom: 5, letterSpacing: .3 }}>MODELO — NOTA MIL 2025</div>
            <div style={{ fontSize: 10, color: '#4a6280', lineHeight: 1.7 }}>
              <span style={{ color: '#fb923c' }}>Ação:</span> "cabe ao Poder Executivo Federal… fomentar"<br />
              <span style={{ color: '#60a5fa' }}>Agente:</span> "Ministério dos Direitos Humanos..."<br />
              <span style={{ color: '#c084fc' }}>Meio:</span> "por meio da criação do Projeto Nacional…"<br />
              <span style={{ color: '#4ade80' }}>Finalidade:</span> "a fim de desmistificar e protagonizar"<br />
              <span style={{ color: '#fbbf24' }}>Detalhe:</span> "nos 5570 municípios brasileiros"
            </div>
          </div>
          {paras.length >= 3 && propCount < 3 && <Alert t="Proposta pode estar incompleta — verifique os 5 elementos" />}
          {propCount >= 5 && <Alert t="Todos os elementos detectados!" ok />}
        </Section>
      </div>
    </div>
  );
}
