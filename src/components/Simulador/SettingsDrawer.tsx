import React, { useState } from 'react';
import { ENEM_BLUE } from './constants';

interface CandidateData {
  name?: string;
  num?: string;
  date?: string;
  tema?: string;
  ink?: string;
}

interface SettingsDrawerProps {
  candidate: CandidateData;
  setCandidate: (c: CandidateData) => void;
  onClose: () => void;
}

export function SettingsDrawer({ candidate, setCandidate, onClose }: SettingsDrawerProps) {
  const [f, setF] = useState<CandidateData>({ name: '', num: '', date: '', tema: '', ink: 'preto', ...candidate });
  const set = (k: keyof CandidateData, v: string) => setF(p => ({ ...p, [k]: v }));
  
  const Inp = ({ k, ph, label }: { k: keyof CandidateData, ph: string, label: string }) => (
    <div>
      <div style={{ fontSize: 10, color: '#3d5068', marginBottom: 3, letterSpacing: .4 }}>{label}</div>
      <input 
        value={f[k] || ''} 
        onChange={e => set(k, e.target.value)} 
        placeholder={ph}
        className="sim-input"
        style={{
          width: '100%', background: '#060f1b', border: '1px solid #1a2d42', borderRadius: 7,
          padding: '9px 10px', color: '#dde3ef', fontSize: 13, outline: 'none'
        }}
        autoComplete="off"
      />
    </div>
  );
  
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 500, display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end', fontFamily: "'Sora', sans-serif" }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.55)' }} />
      <div style={{
        position: 'relative', width: 340, maxWidth: '95vw', height: '100%', background: '#0d1829',
        boxShadow: '-12px 0 40px rgba(0,0,0,.6)', display: 'flex', flexDirection: 'column',
        borderLeft: '1px solid rgba(255,255,255,.05)', overflowY: 'auto', animation: 'simSlideIn .2s ease'
      }}>
        <style>{\`@keyframes simSlideIn{from{transform:translateX(100%)}to{transform:none}}\`}</style>
        <div style={{
          padding: '18px 18px 12px', borderBottom: '1px solid #0c1828',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <span style={{ fontWeight: 600, fontSize: 14, color: '#e8f0fa' }}>Dados do candidato</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#3d5068', fontSize: 20, lineHeight: 1, cursor: 'pointer' }}>×</button>
        </div>
        <div style={{ flex: 1, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 11 }}>
          <Inp k="name" ph="Seu nome completo" label="NOME COMPLETO" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Inp k="num" ph="000.000.000-00" label="CPF / Nº INSCRIÇÃO" />
            <Inp k="date" ph="DD/MM/AAAA" label="DATA DE NASCIMENTO" />
          </div>
          <Inp k="tema" ph="Ex: Desafios para a saúde mental no Brasil" label="TEMA DA REDAÇÃO" />
          <div>
            <div style={{ fontSize: 10, color: '#3d5068', marginBottom: 6, letterSpacing: .4 }}>COR DA TINTA</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {['preto', 'azul'].map(c => (
                <button 
                  key={c} 
                  onClick={() => set('ink', c)} 
                  style={{
                    flex: 1, padding: '9px', borderRadius: 8,
                    fontFamily: 'Sora, sans-serif', border: \`1.5px solid \${f.ink === c ? ENEM_BLUE : '#1a2d42'}\`,
                    background: f.ink === c ? 'rgba(0,85,165,.18)' : 'transparent',
                    color: f.ink === c ? '#7cb4f0' : '#3d5068', fontSize: 12, cursor: 'pointer'
                  }}
                >
                  {c === 'preto' ? '⚫ Preta' : '🔵 Azul'}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div style={{ padding: '14px 18px', borderTop: '1px solid #0c1828' }}>
          <button 
            onClick={() => { setCandidate(f); onClose(); }} 
            style={{
              width: '100%', padding: '11px', cursor: 'pointer',
              background: ENEM_BLUE, color: '#fff', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 600,
              boxShadow: '0 3px 14px rgba(0,85,165,.35)'
            }}
          >
            Salvar →
          </button>
        </div>
      </div>
    </div>
  );
}
