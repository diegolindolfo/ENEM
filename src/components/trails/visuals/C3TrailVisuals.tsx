import React from 'react';

const FONT_FAMILY = 'Inter, ui-sans-serif, system-ui, sans-serif';

function BlueprintDiagram() {
  return (
    <svg
      role="img"
      aria-label="Mapa do projeto de texto estratégico ligando a introdução com tese de dois eixos aos parágrafos D1, D2 e conclusão."
      className="w-full h-auto"
      viewBox="0 0 760 320"
      xmlns="http://www.w3.org/2000/svg"
      style={{ fontFamily: FONT_FAMILY, backgroundColor: '#FFFFFF' }}
    >
      <defs>
        <marker
          id="c3-arrow-indigo"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 0 1 L 7 4 L 0 7 Z" fill="#4f46e5" />
        </marker>
        <marker
          id="c3-arrow-slate"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 0 1 L 7 4 L 0 7 Z" fill="#475569" />
        </marker>
      </defs>

      <rect x="0" y="0" width="760" height="320" fill="#FFFFFF" />

      <text
        x="32"
        y="42"
        fill="#0f172a"
        fontSize="15"
        fontWeight="600"
      >
        Mapa do projeto de texto estratégico
      </text>

      {/* Connectors: Introducao -> D1 / D2 */}
      <circle cx="208" cy="192" r="3" fill="#4f46e5" />
      <path
        d="M 211 192 H 244 V 122 H 279"
        fill="none"
        stroke="#4f46e5"
        strokeWidth="1.5"
        markerEnd="url(#c3-arrow-indigo)"
      />
      <circle cx="208" cy="220" r="3" fill="#4f46e5" />
      <path
        d="M 211 220 H 244 V 238 H 279"
        fill="none"
        stroke="#4f46e5"
        strokeWidth="1.5"
        markerEnd="url(#c3-arrow-indigo)"
      />

      {/* Connectors: D1 / D2 -> Conclusao */}
      <path
        d="M 494 122 H 527 V 168 H 559"
        fill="none"
        stroke="#475569"
        strokeWidth="1.5"
        markerEnd="url(#c3-arrow-slate)"
      />
      <path
        d="M 494 238 H 527 V 192 H 559"
        fill="none"
        stroke="#475569"
        strokeWidth="1.5"
        markerEnd="url(#c3-arrow-slate)"
      />

      {/* Node: Introducao */}
      <rect
        x="32"
        y="106"
        width="176"
        height="148"
        rx="6"
        fill="#eef2ff"
        stroke="#4f46e5"
        strokeWidth="1.5"
      />
      <text
        x="48"
        y="135"
        fill="#0f172a"
        fontSize="13"
        fontWeight="600"
      >
        Introdução
      </text>
      <text
        x="48"
        y="155"
        fill="#475569"
        fontSize="12"
        fontWeight="400"
      >
        Tese opinativa
      </text>
      <line x1="48" y1="169" x2="192" y2="169" stroke="#e2e7ef" strokeWidth="1" />
      <text
        x="48"
        y="196"
        fill="#4f46e5"
        fontSize="12"
        fontWeight="600"
      >
        Eixo A (causa 1)
      </text>
      <text
        x="48"
        y="224"
        fill="#4f46e5"
        fontSize="12"
        fontWeight="600"
      >
        Eixo B (causa 2)
      </text>

      {/* Node: D1 (Eixo A) */}
      <rect
        x="280"
        y="78"
        width="214"
        height="88"
        rx="6"
        fill="#FFFFFF"
        stroke="#e2e7ef"
        strokeWidth="1.5"
      />
      <text
        x="298"
        y="104"
        fill="#4f46e5"
        fontSize="13"
        fontWeight="600"
      >
        D1 · Eixo A
      </text>
      <text
        x="298"
        y="126"
        fill="#0f172a"
        fontSize="12"
        fontWeight="400"
      >
        Tópico frasal + análise causal
      </text>
      <text
        x="298"
        y="148"
        fill="#475569"
        fontSize="12"
        fontWeight="400"
      >
        Fechamento reflexivo
      </text>

      {/* Node: D2 (Eixo B) */}
      <rect
        x="280"
        y="194"
        width="214"
        height="88"
        rx="6"
        fill="#FFFFFF"
        stroke="#e2e7ef"
        strokeWidth="1.5"
      />
      <text
        x="298"
        y="220"
        fill="#4f46e5"
        fontSize="13"
        fontWeight="600"
      >
        D2 · Eixo B
      </text>
      <text
        x="298"
        y="242"
        fill="#0f172a"
        fontSize="12"
        fontWeight="400"
      >
        Tópico frasal + análise causal
      </text>
      <text
        x="298"
        y="264"
        fill="#475569"
        fontSize="12"
        fontWeight="400"
      >
        Fechamento reflexivo
      </text>

      {/* Node: Conclusao */}
      <rect
        x="560"
        y="106"
        width="168"
        height="148"
        rx="6"
        fill="#FFFFFF"
        stroke="#e2e7ef"
        strokeWidth="1.5"
      />
      <text
        x="576"
        y="135"
        fill="#0f172a"
        fontSize="13"
        fontWeight="600"
      >
        Conclusão
      </text>
      <text
        x="576"
        y="155"
        fill="#475569"
        fontSize="12"
        fontWeight="400"
      >
        Retomada da tese
      </text>
      <line x1="576" y1="169" x2="712" y2="169" stroke="#e2e7ef" strokeWidth="1" />
      <text
        x="576"
        y="196"
        fill="#4f46e5"
        fontSize="12"
        fontWeight="600"
      >
        Eixo A + Eixo B
      </text>
      <text
        x="576"
        y="224"
        fill="#475569"
        fontSize="12"
        fontWeight="400"
      >
        Proposta articulada
      </text>
    </svg>
  );
}

function DepthDiagram() {
  return (
    <svg
      role="img"
      aria-label="Escada de aprofundamento argumentativo comparando os níveis 120, 160 e 200 da Competência 3 do ENEM."
      className="w-full h-auto"
      viewBox="0 0 760 320"
      xmlns="http://www.w3.org/2000/svg"
      style={{ fontFamily: FONT_FAMILY, backgroundColor: '#FFFFFF' }}
    >
      <rect x="0" y="0" width="760" height="320" fill="#FFFFFF" />

      <text
        x="32"
        y="42"
        fill="#0f172a"
        fontSize="15"
        fontWeight="600"
      >
        Escada de aprofundamento argumentativo
      </text>
      <text
        x="728"
        y="42"
        textAnchor="end"
        fill="#475569"
        fontSize="12"
        fontWeight="500"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        120 → 160 → 200
      </text>

      {/* Level 120: 66px tall (y: 202 -> 268) */}
      <text
        x="140"
        y="140"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="18"
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        120 pts
      </text>
      <text
        x="140"
        y="166"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="12"
        fontWeight="600"
      >
        Senso comum
      </text>
      <text
        x="140"
        y="186"
        textAnchor="middle"
        fill="#475569"
        fontSize="12"
        fontWeight="400"
      >
        Falta explicar o porquê
      </text>
      <path
        d="M 32 206 Q 32 202 36 202 H 244 Q 248 202 248 206 V 268 H 32 Z"
        fill="#f1f5f9"
        stroke="#e2e7ef"
        strokeWidth="1"
      />
      <text
        x="140"
        y="240"
        textAnchor="middle"
        fill="#475569"
        fontSize="12"
        fontWeight="500"
      >
        Afirmação solta
      </text>

      {/* Level 160: 88px tall (y: 180 -> 268) */}
      <text
        x="380"
        y="118"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="18"
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        160 pts
      </text>
      <text
        x="380"
        y="144"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="12"
        fontWeight="600"
      >
        Desenvolvimento parcial
      </text>
      <text
        x="380"
        y="164"
        textAnchor="middle"
        fill="#475569"
        fontSize="12"
        fontWeight="400"
      >
        Poucas falhas no projeto
      </text>
      <path
        d="M 272 184 Q 272 180 276 180 H 484 Q 488 180 488 184 V 268 H 272 Z"
        fill="#e2e7ef"
      />
      <text
        x="380"
        y="212"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="12"
        fontWeight="500"
      >
        Causa apontada
      </text>
      <text
        x="380"
        y="242"
        textAnchor="middle"
        fill="#475569"
        fontSize="12"
        fontWeight="400"
      >
        Com lacunas no efeito
      </text>

      {/* Level 200: 110px tall (y: 158 -> 268) */}
      <text
        x="620"
        y="96"
        textAnchor="middle"
        fill="#4f46e5"
        fontSize="18"
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        200 pts
      </text>
      <text
        x="620"
        y="122"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="12"
        fontWeight="600"
      >
        Projeto estratégico
      </text>
      <text
        x="620"
        y="142"
        textAnchor="middle"
        fill="#475569"
        fontSize="12"
        fontWeight="400"
      >
        Autoria e rigor lógico
      </text>
      <path
        d="M 512 162 Q 512 158 516 158 H 724 Q 728 158 728 162 V 268 H 512 Z"
        fill="#4f46e5"
      />
      <text
        x="620"
        y="186"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="12"
        fontWeight="500"
      >
        Causa
      </text>
      <line x1="564" y1="196" x2="676" y2="196" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1" />
      <text
        x="620"
        y="216"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="12"
        fontWeight="500"
      >
        Consequência
      </text>
      <line x1="564" y1="226" x2="676" y2="226" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1" />
      <text
        x="620"
        y="246"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="12"
        fontWeight="500"
      >
        Fechamento reflexivo
      </text>

      {/* Baseline */}
      <line x1="32" y1="268" x2="728" y2="268" stroke="#0f172a" strokeWidth="1" />

      <text
        x="140"
        y="292"
        textAnchor="middle"
        fill="#475569"
        fontSize="12"
        fontWeight="500"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        Nível 3
      </text>
      <text
        x="380"
        y="292"
        textAnchor="middle"
        fill="#475569"
        fontSize="12"
        fontWeight="500"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        Nível 4
      </text>
      <text
        x="620"
        y="292"
        textAnchor="middle"
        fill="#4f46e5"
        fontSize="12"
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        Nível 5 · Meta
      </text>
    </svg>
  );
}

export function C3TrailVisuals({ visualId }: { visualId: string }) {
  if (visualId === 'c3-blueprint') {
    return <BlueprintDiagram />;
  }
  if (visualId === 'c3-depth') {
    return <DepthDiagram />;
  }
  return null;
}
