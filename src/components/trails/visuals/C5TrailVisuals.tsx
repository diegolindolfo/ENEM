import React from 'react';

interface C5TrailVisualsProps {
  visualId: string;
}

const FONT_FAMILY = 'Inter, ui-sans-serif, system-ui, sans-serif';

const FIVE_ELEMENTS = [
  { name: 'Agente', x: 32 },
  { name: 'Ação', x: 172 },
  { name: 'Meio/Modo', x: 312 },
  { name: 'Finalidade', x: 452 },
  { name: 'Detalhamento', x: 592 },
] as const;

const TICKS = [
  { label: '0', x: 32, anchor: 'start' as const, highlight: false },
  { label: '40', x: 170, anchor: 'middle' as const, highlight: false },
  { label: '80', x: 310, anchor: 'middle' as const, highlight: false },
  { label: '120', x: 450, anchor: 'middle' as const, highlight: false },
  { label: '160', x: 590, anchor: 'middle' as const, highlight: false },
  { label: '200', x: 728, anchor: 'end' as const, highlight: true },
] as const;

function C5LadderDiagram() {
  return (
    <svg
      role="img"
      aria-label="A conta objetiva dos 5 elementos da Competência 5 do ENEM: Agente, Ação, Meio/Modo, Finalidade e Detalhamento, cada um valendo 40 pontos até 200, e comparação mostrando queda para 160 pontos quando há agente nulo ou falta detalhamento."
      className="w-full h-auto"
      viewBox="0 0 760 320"
    >
      <rect x="0" y="0" width="760" height="320" fill="#FFFFFF" />

      <text
        x="32"
        y="42"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="16"
        fontWeight="600"
      >
        A conta objetiva dos 5 elementos da C5 (40 pontos cada)
      </text>
      <text
        x="728"
        y="42"
        textAnchor="end"
        fill="#059669"
        fontFamily={FONT_FAMILY}
        fontSize="14"
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        5 × 40 = 200 pts
      </text>

      <line x1="32" y1="58" x2="728" y2="58" stroke="#e2e7ef" strokeWidth="1" />

      <text
        x="32"
        y="88"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="13"
        fontWeight="600"
      >
        Proposta completa: 5 elementos válidos
      </text>
      <text
        x="728"
        y="88"
        textAnchor="end"
        fill="#059669"
        fontFamily={FONT_FAMILY}
        fontSize="13"
        fontWeight="700"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        200 pts
      </text>

      {FIVE_ELEMENTS.map((el) => (
        <g key={el.name}>
          <rect
            x={el.x}
            y="100"
            width="136"
            height="48"
            rx="2"
            fill="#ecfdf5"
            stroke="#059669"
            strokeWidth="1"
          />
          <rect x={el.x} y="100" width="136" height="3" fill="#059669" />
          <text
            x={el.x + 68}
            y="122"
            textAnchor="middle"
            fill="#0f172a"
            fontFamily={FONT_FAMILY}
            fontSize="13"
            fontWeight="600"
          >
            {el.name}
          </text>
          <text
            x={el.x + 68}
            y="139"
            textAnchor="middle"
            fill="#475569"
            fontFamily={FONT_FAMILY}
            fontSize="12"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            +40 pts
          </text>
        </g>
      ))}

      {TICKS.map((tick) => (
        <text
          key={tick.label}
          x={tick.x}
          y="168"
          textAnchor={tick.anchor}
          fill={tick.highlight ? '#059669' : '#475569'}
          fontFamily={FONT_FAMILY}
          fontSize="12"
          fontWeight={tick.highlight ? '600' : '400'}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {tick.label}
        </text>
      ))}

      <line x1="32" y1="186" x2="728" y2="186" stroke="#e2e7ef" strokeWidth="1" />

      <text
        x="32"
        y="214"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="13"
        fontWeight="600"
      >
        Queda para 160: agente nulo ou sem detalhamento
      </text>
      <text
        x="728"
        y="214"
        textAnchor="end"
        fill="#475569"
        fontFamily={FONT_FAMILY}
        fontSize="13"
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        160 pts (-40)
      </text>

      {[0, 1, 2, 3].map((idx) => {
        const x = 32 + idx * 140;
        return (
          <g key={idx}>
            <rect
              x={x}
              y="226"
              width="136"
              height="40"
              rx="2"
              fill="#FFFFFF"
              stroke="#cbd5e1"
              strokeWidth="1"
            />
            <text
              x={x + 68}
              y="251"
              textAnchor="middle"
              fill="#0f172a"
              fontFamily={FONT_FAMILY}
              fontSize="12"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {idx + 1}º válido (+40)
            </text>
          </g>
        );
      })}

      <rect
        x="592"
        y="226"
        width="136"
        height="40"
        rx="2"
        fill="#FFFFFF"
        stroke="#94a3b8"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
      <text
        x="660"
        y="251"
        textAnchor="middle"
        fill="#475569"
        fontFamily={FONT_FAMILY}
        fontSize="12"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        Nulo / ausente (0)
      </text>

      <text
        x="32"
        y="292"
        fill="#475569"
        fontFamily={FONT_FAMILY}
        fontSize="12"
      >
        Agentes nulos (&quot;alguém&quot;, &quot;você&quot;, imperativo sem sujeito) perdem 40 pts. Violar Direitos Humanos zera a C5.
      </text>
    </svg>
  );
}

function C5AnatomyDiagram() {
  return (
    <svg
      role="img"
      aria-label="Anatomia de uma proposta de intervenção nota 200 na Competência 5 do ENEM, dissecando uma frase modelo em Agente, Detalhamento, Ação, Meio/Modo e Finalidade/Efeito."
      className="w-full h-auto"
      viewBox="0 0 760 320"
    >
      <rect x="0" y="0" width="760" height="320" fill="#FFFFFF" />

      <text
        x="32"
        y="42"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="16"
        fontWeight="600"
      >
        Anatomia de uma proposta de intervenção nota 200
      </text>
      <text
        x="728"
        y="42"
        textAnchor="end"
        fill="#059669"
        fontFamily={FONT_FAMILY}
        fontSize="12"
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        5 elementos · 200 pts
      </text>

      <line x1="32" y1="56" x2="728" y2="56" stroke="#e2e7ef" strokeWidth="1" />

      {/* Band 1: Connector + Agente + Detalhamento */}
      <text
        x="32"
        y="113"
        fill="#475569"
        fontFamily={FONT_FAMILY}
        fontSize="13"
      >
        Portanto, cabe ao
      </text>

      <text
        x="232"
        y="78"
        textAnchor="middle"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="12"
        fontWeight="600"
      >
        1. Agente
      </text>
      <line x1="232" y1="83" x2="232" y2="91" stroke="#0f172a" strokeWidth="1" />
      <path d="M 152 96 L 152 91 L 312 91 L 312 96" fill="none" stroke="#0f172a" strokeWidth="1" />
      <text
        x="156"
        y="113"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="13"
        fontWeight="500"
      >
        Ministério da Educação,
      </text>
      <line x1="152" y1="120" x2="312" y2="120" stroke="#e2e7ef" strokeWidth="1.5" />

      <text
        x="466"
        y="78"
        textAnchor="middle"
        fill="#059669"
        fontFamily={FONT_FAMILY}
        fontSize="12"
        fontWeight="600"
      >
        2. Detalhamento (aposto do agente)
      </text>
      <line x1="466" y1="83" x2="466" y2="91" stroke="#059669" strokeWidth="1.25" />
      <path d="M 332 96 L 332 91 L 600 91 L 600 96" fill="none" stroke="#059669" strokeWidth="1.25" />
      <rect x="332" y="98" width="268" height="22" rx="2" fill="#ecfdf5" />
      <text
        x="340"
        y="113"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="13"
        fontWeight="500"
      >
        órgão que define as diretrizes escolares,
      </text>
      <line x1="332" y1="120" x2="600" y2="120" stroke="#059669" strokeWidth="1.5" />

      {/* Band 2: Ação + Meio/Modo */}
      <text
        x="156"
        y="148"
        textAnchor="middle"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="12"
        fontWeight="600"
      >
        3. Ação (o que fazer)
      </text>
      <line x1="156" y1="153" x2="156" y2="161" stroke="#0f172a" strokeWidth="1" />
      <path d="M 32 166 L 32 161 L 280 161 L 280 166" fill="none" stroke="#0f172a" strokeWidth="1" />
      <text
        x="32"
        y="183"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="13"
        fontWeight="500"
      >
        ampliar oficinas de checagem de fatos,
      </text>
      <line x1="32" y1="190" x2="280" y2="190" stroke="#e2e7ef" strokeWidth="1.5" />

      <text
        x="458"
        y="148"
        textAnchor="middle"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="12"
        fontWeight="600"
      >
        4. Meio/Modo (como fazer)
      </text>
      <line x1="458" y1="153" x2="458" y2="161" stroke="#0f172a" strokeWidth="1" />
      <path d="M 308 166 L 308 161 L 608 161 L 608 166" fill="none" stroke="#0f172a" strokeWidth="1" />
      <text
        x="308"
        y="183"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="13"
        fontWeight="500"
      >
        por meio de cursos em universidades públicas,
      </text>
      <line x1="308" y1="190" x2="608" y2="190" stroke="#e2e7ef" strokeWidth="1.5" />

      {/* Band 3: Finalidade/Efeito + side annotation */}
      <text
        x="212"
        y="218"
        textAnchor="middle"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="12"
        fontWeight="600"
      >
        5. Finalidade/Efeito (para quê)
      </text>
      <line x1="212" y1="223" x2="212" y2="231" stroke="#0f172a" strokeWidth="1" />
      <path d="M 32 236 L 32 231 L 392 231 L 392 236" fill="none" stroke="#0f172a" strokeWidth="1" />
      <text
        x="32"
        y="253"
        fill="#0f172a"
        fontFamily={FONT_FAMILY}
        fontSize="13"
        fontWeight="500"
      >
        a fim de capacitar jovens contra a desinformação digital.
      </text>
      <line x1="32" y1="260" x2="392" y2="260" stroke="#e2e7ef" strokeWidth="1.5" />

      <line x1="432" y1="216" x2="432" y2="262" stroke="#059669" strokeWidth="1.5" />
      <text
        x="448"
        y="229"
        fill="#059669"
        fontFamily={FONT_FAMILY}
        fontSize="12"
        fontWeight="600"
      >
        Detalhamento flexível
      </text>
      <text
        x="448"
        y="246"
        fill="#475569"
        fontFamily={FONT_FAMILY}
        fontSize="12"
      >
        Pode expandir agente, ação,
      </text>
      <text
        x="448"
        y="262"
        fill="#475569"
        fontFamily={FONT_FAMILY}
        fontSize="12"
      >
        meio/modo ou efeito (INEP).
      </text>

      <line x1="32" y1="280" x2="728" y2="280" stroke="#e2e7ef" strokeWidth="1" />
      <text
        x="32"
        y="299"
        fill="#475569"
        fontFamily={FONT_FAMILY}
        fontSize="12"
      >
        A proposta inteira deve retomar as causas defendidas em D1 e D2, respeitando os Direitos Humanos.
      </text>
    </svg>
  );
}

export function C5TrailVisuals({ visualId }: C5TrailVisualsProps) {
  if (visualId === 'c5-anatomy') {
    return <C5AnatomyDiagram />;
  }

  if (visualId === 'c5-ladder') {
    return <C5LadderDiagram />;
  }

  return null;
}
