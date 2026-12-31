import React from 'react';
import { getBirdAvatarPreset, type BirdAvatarId } from '../../lib/avatars';

interface BirdAvatarProps {
  id: BirdAvatarId;
  className?: string;
}

export function BirdAvatar({ id, className = '' }: BirdAvatarProps) {
  const p = getBirdAvatarPreset(id);

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-full h-full block ${className}`}
      aria-hidden="true"
    >
      {/* Fundo e halo suave */}
      <rect width="64" height="64" fill={p.bg} />
      <circle cx="32" cy="36" r="25" fill={p.halo} opacity="0.65" />

      {/* Pena característica atrás da cabeça (apenas no preset Escritor) */}
      {id === 'escritor' && (
        <g transform="rotate(-24 17 34)">
          <path
            d="M12.5 44C7.5 33 7.5 20 13.5 9C19.5 18 20 31 17 44Z"
            fill={p.accent}
          />
          <path
            d="M13.5 11.5C14 22 14.8 32 15 44"
            stroke="#F4E3B2"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path d="M9.4 20.5L12.6 23.2" stroke={p.bg} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M9.2 28.5L12.8 31" stroke={p.bg} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}

      {/* Topete de duas peninhas (estilo Mascote Escritor) */}
      <path
        d="M27.6 18.6C24.4 14.5 23.7 10.7 24.8 8.7C27.8 9.8 30.2 12.2 31.8 15.6C32 12.9 33.1 10.5 34.6 9.3C36.6 11.4 37.1 14.7 36.1 18.2Z"
        fill={p.body}
      />

      {/* Fone de ouvido — arco superior */}
      {id === 'focado' && (
        <path
          d="M12.8 35.8C12.6 20.4 21 13.4 32 13.4C43 13.4 51.4 20.4 51.2 35.8"
          stroke={p.accent}
          strokeWidth="3.6"
          strokeLinecap="round"
        />
      )}

      {/* Cabeça redonda e corpinho rechonchudo (silhueta de passarinho) */}
      <path
        d="M9.5 64C9.5 53.5 12.2 46.2 15.8 41.2C13.6 38.4 12.6 34.6 13.1 30.6C14.3 21.6 22.1 15.6 32 15.6C41.9 15.6 49.7 21.6 50.9 30.6C51.4 34.6 50.4 38.4 48.2 41.2C51.8 46.2 54.5 53.5 54.5 64Z"
        fill={p.body}
      />

      {/* Máscara facial em coração largo + barriguinha creme arredondada */}
      <path
        d="M17.5 64C16.8 55.8 18.2 49.4 21.2 45.4C17.2 42.6 15.8 37.4 16.9 31.8C18.2 25.4 23.6 22.2 28.6 24.4C30.2 25.1 31.4 26.2 32 27.3C32.6 26.2 33.8 25.1 35.4 24.4C40.4 22.2 45.8 25.4 47.1 31.8C48.2 37.4 46.8 42.6 42.8 45.4C45.8 49.4 47.2 55.8 46.5 64Z"
        fill={p.belly}
      />

      {/* Asinhas rechonchudas abraçando os lados do corpo */}
      <path
        d="M9.5 64C8.4 55.6 10.6 48.4 15.2 45C19.6 47.2 22.6 54.2 22.2 64Z"
        fill={p.wing}
      />
      <path
        d="M54.5 64C55.6 55.6 53.4 48.4 48.8 45C44.4 47.2 41.4 54.2 41.8 64Z"
        fill={p.wing}
      />

      {/* Bochechas suaves nos presets Alegre e Criativo */}
      {(id === 'alegre' || id === 'piscada') && (
        <>
          <ellipse cx="21.6" cy="39.4" rx="3.4" ry="2.0" fill={p.accent} opacity="0.58" />
          <ellipse cx="42.4" cy="39.4" rx="3.4" ry="2.0" fill={p.accent} opacity="0.58" />
        </>
      )}

      {/* Olhos */}
      {id === 'alegre' ? (
        <>
          <path
            d="M21.4 35.4C22.4 32 26.8 32 27.8 35.4"
            stroke={p.eye}
            strokeWidth="2.9"
            strokeLinecap="round"
          />
          <path
            d="M36.2 35.4C37.2 32 41.6 32 42.6 35.4"
            stroke={p.eye}
            strokeWidth="2.9"
            strokeLinecap="round"
          />
        </>
      ) : id === 'piscada' ? (
        <>
          <circle cx="24.5" cy="34.1" r="3" fill={p.eye} />
          <circle cx="25.4" cy="33.1" r="1.1" fill="#FFFFFF" />
          <path
            d="M36.2 34.8C37.2 31.8 41.6 31.8 42.6 34.8"
            stroke={p.eye}
            strokeWidth="2.9"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle cx="24.5" cy="34.1" r="3" fill={p.eye} />
          <circle cx="25.4" cy="33.1" r="1.1" fill="#FFFFFF" />
          <circle cx="39.5" cy="34.1" r="3" fill={p.eye} />
          <circle cx="40.4" cy="33.1" r="1.1" fill="#FFFFFF" />
        </>
      )}

      {/* Óculos redondos minimalistas (Leitor) */}
      {id === 'leitor' && (
        <g stroke={p.accent} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24.5" cy="34.1" r="6.2" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="39.5" cy="34.1" r="6.2" fill="#FFFFFF" fillOpacity="0.18" />
          <path d="M30.7 33.7C31.5 32.9 32.5 32.9 33.3 33.7" />
          <path d="M16.2 33.2L18.3 33.7" />
          <path d="M45.7 33.7L47.8 33.2" />
        </g>
      )}

      {/* Almofadinhas do fone de ouvido (Focado) */}
      {id === 'focado' && (
        <>
          <rect x="8.8" y="28.6" width="6.4" height="13" rx="3.2" fill={p.accent} />
          <rect x="10.2" y="30.8" width="2.2" height="8.6" rx="1.1" fill="#64748B" opacity="0.55" />
          <rect x="48.8" y="28.6" width="6.4" height="13" rx="3.2" fill={p.accent} />
          <rect x="51.6" y="30.8" width="2.2" height="8.6" rx="1.1" fill="#64748B" opacity="0.55" />
        </>
      )}

      {/* Bico dourado rechonchudo com sombra inferior */}
      <path
        d="M26.6 37.8C29 34.8 35 34.8 37.4 37.8C38 38.5 38 39.4 37.3 40.1C35.7 41.9 33.7 43.3 32 43.3C30.3 43.3 28.3 41.9 26.7 40.1C26 39.4 26 38.5 26.6 37.8Z"
        fill={p.beak}
      />
      <path
        d="M27.6 39.4C29.3 40.7 30.7 41.6 32 41.6C33.3 41.6 34.7 40.7 36.4 39.4C36.6 39.7 36.6 40 36.4 40.3C35 41.8 33.4 43 32 43C30.6 43 29 41.8 27.6 40.3C27.4 40 27.4 39.7 27.6 39.4Z"
        fill={p.beakShadow}
      />

      {/* Cachecol simples no pescoço (Sábio) */}
      {id === 'coruja' && (
        <g>
          <path d="M37 52.8L41.5 64H34.5L32.4 53.8Z" fill="#C44D34" />
          <path
            d="M15.6 48.2C21.8 51.4 42.2 51.4 48.4 48.2C49.3 50.8 49.1 53.8 47.8 55.8C41.2 58.6 22.8 58.6 16.2 55.8C14.9 53.8 14.7 50.8 15.6 48.2Z"
            fill={p.accent}
          />
          <path
            d="M20.6 52.6C27.8 54.4 36.2 54.4 43.4 52.6"
            stroke="#F4B4A2"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.72"
          />
        </g>
      )}

      {/* Capelo minimalista de formatura (Nota 1000) */}
      {id === 'nota1000' && (
        <g transform="rotate(-6 32 16)">
          <path
            d="M23.5 16.2V20.6C23.5 22.5 27.3 23.8 32 23.8C36.7 23.8 40.5 22.5 40.5 20.6V16.2Z"
            fill={p.accent}
          />
          <path d="M32 9.2L48.4 14.8L32 20.2L15.6 14.8Z" fill="#334155" />
          <circle cx="32" cy="14.7" r="1.4" fill="#E5A93C" />
          <path
            d="M32 14.7L44.2 18.2V24.6"
            stroke="#E5A93C"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="44.2" cy="25.2" r="1.9" fill="#E5A93C" />
        </g>
      )}
    </svg>
  );
}
