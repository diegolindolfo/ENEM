import React from 'react';

const FONT_FAMILY = 'Inter, ui-sans-serif, system-ui, sans-serif';
const INK = '#0f172a';
const SECONDARY = '#475569';
const HAIRLINE = '#e2e7ef';
const ACCENT = '#d97706';
const ACCENT_TINT = '#fffbeb';

function ArchitectureDiagram() {
  const columns = [
    {
      index: '1.',
      title: 'Introdução',
      connectors: ['porém', 'desse modo'],
      accentTop: false,
      x: 28,
    },
    {
      index: '2.',
      title: 'Desenv. 1',
      connectors: ['pois', 'contudo'],
      accentTop: true,
      x: 212,
    },
    {
      index: '3.',
      title: 'Desenv. 2',
      connectors: ['embora', 'logo'],
      accentTop: true,
      x: 396,
    },
    {
      index: '4.',
      title: 'Conclusão',
      connectors: ['a fim de', 'assim'],
      accentTop: true,
      x: 580,
    },
  ];

  const bridges = [
    { x1: 146, cx: 196, x2: 246, label: 'Sob essa ótica', width: 108 },
    { x1: 330, cx: 380, x2: 430, label: 'Ademais', width: 72 },
    { x1: 514, cx: 564, x2: 614, label: 'Portanto', width: 72 },
  ];

  const colWidth = 152;
  const colTopY = 148;

  return (
    <svg
      role="img"
      aria-label="Arquitetura de conectivos na redação nota 200 com operadores interparágrafos entre Introdução, D1, D2 e Conclusão e conectivos intraparágrafo dentro de cada bloco"
      className="w-full h-auto"
      viewBox="0 0 760 320"
      style={{ fontFamily: FONT_FAMILY }}
    >
      <defs>
        <marker
          id="c4-arrow-amber"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 1 1 L 9 5 L 1 9 z" fill={ACCENT} />
        </marker>
      </defs>

      <rect width="760" height="320" fill="#FFFFFF" />

      <text
        x={28}
        y={36}
        fontSize={15}
        fontWeight={600}
        fill={INK}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        Arquitetura de conectivos na redação nota 200
      </text>

      <text
        x={380}
        y={68}
        textAnchor="middle"
        fontSize={12}
        fontWeight={500}
        fill={ACCENT}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        Operadores interparágrafos (mínimo de 2 parágrafos articulados)
      </text>

      {bridges.map((bridge) => (
        <g key={bridge.label}>
          <path
            d={`M ${bridge.x1} ${colTopY - 4} Q ${bridge.cx} 76 ${bridge.x2} ${colTopY - 8}`}
            fill="none"
            stroke={ACCENT}
            strokeWidth={1.6}
            markerEnd="url(#c4-arrow-amber)"
          />
          <rect
            x={bridge.cx - bridge.width / 2}
            y={98}
            width={bridge.width}
            height={22}
            rx={3}
            fill={ACCENT_TINT}
          />
          <text
            x={bridge.cx}
            y={113}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill={ACCENT}
          >
            {bridge.label}
          </text>
        </g>
      ))}

      {columns.map((col) => {
        const lineLeft = col.x + 12;
        const lineRight = col.x + colWidth - 6;

        return (
          <g key={col.title}>
            <line
              x1={col.x}
              y1={colTopY}
              x2={col.x + colWidth}
              y2={colTopY}
              stroke={col.accentTop ? ACCENT : '#cbd5e1'}
              strokeWidth={col.accentTop ? 2 : 1.5}
            />

            <text
              x={col.x}
              y={170}
              fontSize={13}
              fontWeight={600}
              fill={INK}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`${col.index} ${col.title}`}
            </text>

            {/* Vertical intra-paragraph thread linking sentences */}
            <line
              x1={col.x + 4}
              y1={194}
              x2={col.x + 4}
              y2={252}
              stroke={SECONDARY}
              strokeWidth={1}
              strokeDasharray="3 3"
            />

            {/* Period 1 */}
            <circle cx={col.x + 4} cy={194} r={2.5} fill={SECONDARY} />
            <line
              x1={lineLeft}
              y1={194}
              x2={lineRight}
              y2={194}
              stroke={HAIRLINE}
              strokeWidth={2}
            />

            {/* Connector 1 */}
            <text x={lineLeft} y={214} fontSize={12} fontWeight={500} fill={SECONDARY}>
              {col.connectors[0]}
            </text>

            {/* Period 2 */}
            <circle cx={col.x + 4} cy={223} r={2.5} fill={SECONDARY} />
            <line
              x1={lineLeft}
              y1={223}
              x2={lineRight - 14}
              y2={223}
              stroke={HAIRLINE}
              strokeWidth={2}
            />

            {/* Connector 2 */}
            <text x={lineLeft} y={243} fontSize={12} fontWeight={500} fill={SECONDARY}>
              {col.connectors[1]}
            </text>

            {/* Period 3 */}
            <circle cx={col.x + 4} cy={252} r={2.5} fill={SECONDARY} />
            <line
              x1={lineLeft}
              y1={252}
              x2={lineRight - 28}
              y2={252}
              stroke={HAIRLINE}
              strokeWidth={2}
            />
          </g>
        );
      })}

      {/* Bottom quiet legend */}
      <line x1={28} y1={276} x2={732} y2={276} stroke={HAIRLINE} strokeWidth={1} />

      <g transform="translate(28, 297)">
        <line x1={0} y1={-4} x2={22} y2={-4} stroke={ACCENT} strokeWidth={1.8} />
        <text x={30} y={0} fontSize={12} fill={SECONDARY}>
          Interparágrafo (costura entre parágrafos)
        </text>
      </g>

      <g transform="translate(328, 297)">
        <line
          x1={0}
          y1={-4}
          x2={22}
          y2={-4}
          stroke={SECONDARY}
          strokeWidth={1.2}
          strokeDasharray="3 3"
        />
        <text x={30} y={0} fontSize={12} fill={SECONDARY}>
          Intraparágrafo (costura entre períodos)
        </text>
      </g>
    </svg>
  );
}

function ReferenceDiagram() {
  const nodes = [
    {
      step: '01',
      label: 'Pronome referencial',
      problema: 'esse impasse',
      governo: 'esse ente',
      centerX: 104,
    },
    {
      step: '02',
      label: 'Sinônimo',
      problema: 'o entrave',
      governo: 'o Estado',
      centerX: 288,
    },
    {
      step: '03',
      label: 'Hiperônimo',
      problema: 'essa questão',
      governo: 'o poder público',
      centerX: 472,
    },
    {
      step: '04',
      label: 'Retomada nominal',
      problema: 'tal cenário',
      governo: 'a esfera estatal',
      centerX: 656,
    },
  ];

  const trackY = 122;

  return (
    <svg
      role="img"
      aria-label="Cadeia de referenciação sem repetição viciosa passando por Pronome referencial, Sinônimo, Hiperônimo e Retomada nominal para substituir problema e governo"
      className="w-full h-auto"
      viewBox="0 0 760 320"
      style={{ fontFamily: FONT_FAMILY }}
    >
      <defs>
        <marker
          id="c4-ref-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 1 1 L 9 5 L 1 9 z" fill={ACCENT} />
        </marker>
      </defs>

      <rect width="760" height="320" fill="#FFFFFF" />

      <text x={28} y={36} fontSize={15} fontWeight={600} fill={INK}>
        Cadeia de referenciação sem repetição viciosa
      </text>

      {/* Subtle highlight row for first concrete substitution chain */}
      <rect x={28} y={168} width={704} height={34} rx={4} fill={ACCENT_TINT} />

      {/* Connecting horizontal amber arrows between nodes */}
      {nodes.slice(0, -1).map((node, index) => {
        const next = nodes[index + 1];
        return (
          <line
            key={node.step}
            x1={node.centerX + 10}
            y1={trackY}
            x2={next.centerX - 12}
            y2={trackY}
            stroke={ACCENT}
            strokeWidth={1.6}
            markerEnd="url(#c4-ref-arrow)"
          />
        );
      })}

      {/* 4 Chain Nodes */}
      {nodes.map((node) => (
        <g key={node.step}>
          <text
            x={node.centerX}
            y={82}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill={ACCENT}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {node.step}
          </text>
          <text
            x={node.centerX}
            y={104}
            textAnchor="middle"
            fontSize={13}
            fontWeight={600}
            fill={INK}
          >
            {node.label}
          </text>
          <circle cx={node.centerX} cy={trackY} r={4.5} fill={ACCENT} />

          {/* Row 1 value: problema */}
          <text
            x={node.centerX}
            y={190}
            textAnchor="middle"
            fontSize={13}
            fontWeight={500}
            fill={INK}
          >
            {node.problema}
          </text>

          {/* Row 2 value: governo */}
          <text
            x={node.centerX}
            y={254}
            textAnchor="middle"
            fontSize={13}
            fontWeight={500}
            fill={INK}
          >
            {node.governo}
          </text>
        </g>
      ))}

      {/* Row labels */}
      <text x={28} y={158} fontSize={12} fontWeight={500} fill={SECONDARY}>
        Em vez de repetir &ldquo;problema&rdquo;:
      </text>

      <line x1={28} y1={214} x2={732} y2={214} stroke={HAIRLINE} strokeWidth={1} />

      <text x={28} y={232} fontSize={12} fontWeight={500} fill={SECONDARY}>
        Em vez de repetir &ldquo;governo&rdquo;:
      </text>

      {/* Bottom quiet rule and precision note */}
      <line x1={28} y1={276} x2={732} y2={276} stroke={HAIRLINE} strokeWidth={1} />
      <text x={28} y={297} fontSize={12} fill={SECONDARY}>
        Atenção: para ideias abstratas, prefira &ldquo;em que&rdquo; ou &ldquo;no qual&rdquo; no lugar de &ldquo;onde&rdquo;.
      </text>
    </svg>
  );
}

export function C4TrailVisuals({ visualId }: { visualId: string }) {
  if (visualId === 'c4-reference') {
    return <ReferenceDiagram />;
  }
  return <ArchitectureDiagram />;
}
