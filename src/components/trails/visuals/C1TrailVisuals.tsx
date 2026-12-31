import type { ReactElement } from 'react';

const FONT_FAMILY = 'Inter, ui-sans-serif, system-ui, sans-serif';
const INK = '#0f172a';
const SECONDARY = '#475569';
const HAIRLINE = '#e2e7ef';
const AXIS_RULE = '#cbd5e1';
const ACCENT = '#e11d48';
const ACCENT_TINT = '#fff1f2';

const TABULAR = { fontVariantNumeric: 'tabular-nums' } as const;

interface MatrixRow {
  label: string;
  sublabel: string;
  cells: readonly [
    { score: string; note: string; isMax?: boolean },
    { score: string; note: string; isMax?: boolean },
    { score: string; note: string; isMax?: boolean },
  ];
}

const MATRIX_ROWS: readonly MatrixRow[] = [
  {
    label: 'Excelente',
    sublabel: 'no máx. 1 falha leve',
    cells: [
      { score: '≤ 120', note: 'teto pelos desvios' },
      { score: '160', note: 'teto pelos desvios' },
      { score: '200', note: 'nota máxima C1', isMax: true },
    ],
  },
  {
    label: 'Boa',
    sublabel: 'falhas raras',
    cells: [
      { score: '≤ 120', note: 'teto pelos desvios' },
      { score: '160', note: 'bom domínio' },
      { score: '160', note: 'teto pela sintaxe' },
    ],
  },
  {
    label: 'Regular',
    sublabel: 'trunc. / justaposição',
    cells: [
      { score: '≤ 120', note: 'pode cair para 80' },
      { score: '120', note: 'teto pela sintaxe' },
      { score: '120', note: 'teto pela sintaxe' },
    ],
  },
];

const MATRIX_COLUMNS = [
  { label: 'Muitos', x: 208, width: 174, accent: false },
  { label: 'Poucos', x: 382, width: 174, accent: false },
  { label: 'Até 2', x: 556, width: 174, accent: true },
] as const;

function C1MatrixDiagram(): ReactElement {
  const rowHeight = 62;
  const startY = 106;

  return (
    <svg
      role="img"
      aria-label="Matriz oficial INEP da Competência 1 cruzando estrutura sintática (regular, boa e excelente) com quantidade de desvios (muitos, poucos e até 2), destacando a nota 200 apenas na combinação de estrutura excelente com até 2 desvios."
      className="w-full h-auto"
      viewBox="0 0 760 320"
      style={{ fontFamily: FONT_FAMILY }}
    >
      <rect x={0} y={0} width={760} height={320} fill="#FFFFFF" />

      <text
        x={32}
        y={40}
        fontSize={15}
        fontWeight={600}
        fill={INK}
      >
        Matriz INEP da C1: estrutura sintática × desvios
      </text>

      <text
        x={469}
        y={68}
        textAnchor="middle"
        fontSize={12}
        fontWeight={500}
        fill={SECONDARY}
      >
        Quantidade de desvios na norma padrão
      </text>

      <text
        x={32}
        y={96}
        fontSize={12}
        fontWeight={600}
        fill={SECONDARY}
      >
        Estrutura sintática
      </text>

      {MATRIX_COLUMNS.map((col) => (
        <text
          key={col.label}
          x={col.x + col.width / 2}
          y={96}
          textAnchor="middle"
          fontSize={12.5}
          fontWeight={600}
          fill={col.accent ? ACCENT : SECONDARY}
        >
          {col.label}
        </text>
      ))}

      <line x1={32} y1={startY} x2={730} y2={startY} stroke={AXIS_RULE} strokeWidth={1} />

      {MATRIX_ROWS.map((row, rowIndex) => {
        const y = startY + rowIndex * rowHeight;

        return (
          <g key={row.label}>
            <text x={32} y={y + 27} fontSize={13} fontWeight={600} fill={INK}>
              {row.label}
            </text>
            <text x={32} y={y + 46} fontSize={12} fontWeight={400} fill={SECONDARY}>
              {row.sublabel}
            </text>

            {row.cells.map((cell, colIndex) => {
              const col = MATRIX_COLUMNS[colIndex];
              const cx = col.x + col.width / 2;

              return (
                <g key={`${row.label}-${col.label}`}>
                  {cell.isMax ? (
                    <>
                      <rect
                        x={col.x}
                        y={y}
                        width={col.width}
                        height={rowHeight}
                        fill={ACCENT_TINT}
                      />
                      <rect
                        x={col.x + 0.75}
                        y={y + 0.75}
                        width={col.width - 1.5}
                        height={rowHeight - 1.5}
                        fill="none"
                        stroke={ACCENT}
                        strokeWidth={1.5}
                      />
                    </>
                  ) : null}

                  <text
                    x={cx}
                    y={y + 30}
                    textAnchor="middle"
                    fontSize={cell.isMax ? 24 : 20}
                    fontWeight={cell.isMax ? 700 : 600}
                    fill={cell.isMax ? ACCENT : INK}
                    style={TABULAR}
                  >
                    {cell.score}
                  </text>
                  <text
                    x={cx}
                    y={y + 48}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={cell.isMax ? 600 : 400}
                    fill={cell.isMax ? ACCENT : SECONDARY}
                  >
                    {cell.note}
                  </text>
                </g>
              );
            })}

            <line
              x1={32}
              y1={y + rowHeight}
              x2={730}
              y2={y + rowHeight}
              stroke={HAIRLINE}
              strokeWidth={1}
            />
          </g>
        );
      })}

      <line x1={208} y1={startY} x2={208} y2={startY + rowHeight * 3} stroke={HAIRLINE} strokeWidth={1} />
      <line x1={382} y1={startY} x2={382} y2={startY + rowHeight * 3} stroke={HAIRLINE} strokeWidth={1} />
      <line x1={556} y1={startY} x2={556} y2={startY + rowHeight * 3} stroke={HAIRLINE} strokeWidth={1} />
    </svg>
  );
}

function ErrorCross({ x, y }: { x: number; y: number }): ReactElement {
  return (
    <g stroke={ACCENT} strokeWidth={1.7} strokeLinecap="round" aria-hidden="true">
      <line x1={x} y1={y} x2={x + 8} y2={y + 8} />
      <line x1={x + 8} y1={y} x2={x} y2={y + 8} />
    </g>
  );
}

function CorrectCheck({ x, y }: { x: number; y: number }): ReactElement {
  return (
    <polyline
      points={`${x},${y + 4.5} ${x + 3.2},${y + 7.7} ${x + 9.2},${y + 1}`}
      fill="none"
      stroke={INK}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    />
  );
}

function TransformArrow({ x, y }: { x: number; y: number }): ReactElement {
  return (
    <g stroke="#94a3b8" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
      <line x1={x} y1={y} x2={x + 18} y2={y} />
      <polyline points={`${x + 14},${y - 3.5} ${x + 18},${y} ${x + 14},${y + 3.5}`} />
    </g>
  );
}

function C1AnatomyDiagram(): ReactElement {
  const startY = 76;
  const rowHeight = 54;

  const rows = [
    {
      index: '1',
      title: 'Crase',
      sub: 'artigo e preposição',
      wrongLine1: (
        <>
          acesso <tspan fill={ACCENT} fontWeight={600}>a educação</tspan>
        </>
      ),
      wrongLine2: (
        <>
          frente <tspan fill={ACCENT} fontWeight={600}>à esse</tspan> problema
        </>
      ),
      rightLine1: (
        <>
          acesso <tspan fontWeight={600}>à educação</tspan>
        </>
      ),
      rightLine2: (
        <>
          frente <tspan fontWeight={600}>a esse</tspan> problema
        </>
      ),
    },
    {
      index: '2',
      title: 'Concordância',
      sub: 'sujeito distante',
      wrongLine1: 'A falta de verbas nas escolas',
      wrongLine2: (
        <>
          <tspan fill={ACCENT} fontWeight={600}>agravam</tspan> a evasão.
        </>
      ),
      rightLine1: 'A falta de verbas nas escolas',
      rightLine2: (
        <>
          <tspan fontWeight={600}>agrava</tspan> a evasão.
        </>
      ),
    },
    {
      index: '3',
      title: 'Vírgula proibida',
      sub: 'sujeito e verbo',
      wrongLine1: (
        <>
          A omissão estatal<tspan fill={ACCENT} fontWeight={700}>, amplia</tspan>
        </>
      ),
      wrongLine2: 'a desigualdade no país.',
      rightLine1: (
        <>
          A omissão estatal<tspan fontWeight={600}> amplia</tspan>
        </>
      ),
      rightLine2: 'a desigualdade no país.',
    },
    {
      index: '4',
      title: 'Período truncado',
      sub: 'falha sintática',
      wrongLine1: (
        <>
          O uso excessivo de telas<tspan fill={ACCENT} fontWeight={700}>.</tspan>
        </>
      ),
      wrongLine2: (
        <>
          <tspan fill={ACCENT} fontWeight={600}>Prejudicando</tspan> o sono.
        </>
      ),
      rightLine1: (
        <>
          O uso excessivo de telas<tspan fontWeight={600}>,</tspan>
        </>
      ),
      rightLine2: (
        <>
          <tspan fontWeight={600}>prejudicando</tspan> o sono.
        </>
      ),
    },
  ];

  return (
    <svg
      role="img"
      aria-label="Comparação entre os 4 desvios mais comuns na Competência 1 (crase, concordância com sujeito distante, vírgula entre sujeito e verbo e período truncado) e a respectiva forma culta corrigida."
      className="w-full h-auto"
      viewBox="0 0 760 320"
      style={{ fontFamily: FONT_FAMILY }}
    >
      <rect x={0} y={0} width={760} height={320} fill="#FFFFFF" />

      <text x={32} y={38} fontSize={15} fontWeight={600} fill={INK}>
        Os 4 desvios mais comuns e a forma culta
      </text>

      <text x={32} y={66} fontSize={12} fontWeight={600} fill={SECONDARY}>
        Categoria
      </text>
      <text x={214} y={66} fontSize={12} fontWeight={600} fill={ACCENT}>
        Desvio frequente
      </text>
      <text x={486} y={66} fontSize={12} fontWeight={600} fill={INK}>
        Forma culta
      </text>

      <line x1={32} y1={startY} x2={728} y2={startY} stroke={AXIS_RULE} strokeWidth={1} />

      {rows.map((row, i) => {
        const y = startY + i * rowHeight;
        const midY = y + rowHeight / 2;

        return (
          <g key={row.index}>
            <text x={32} y={y + 23} fontSize={13} fontWeight={600} fill={INK} style={TABULAR}>
              {row.index}. {row.title}
            </text>
            <text x={32} y={y + 40} fontSize={12} fontWeight={400} fill={SECONDARY}>
              {row.sub}
            </text>

            <ErrorCross x={196} y={midY - 4} />
            <text x={214} y={y + 23} fontSize={12} fontWeight={400} fill={SECONDARY}>
              {row.wrongLine1}
            </text>
            <text x={214} y={y + 40} fontSize={12} fontWeight={400} fill={SECONDARY}>
              {row.wrongLine2}
            </text>

            <TransformArrow x={436} y={midY} />

            <CorrectCheck x={468} y={midY - 4} />
            <text x={486} y={y + 23} fontSize={12} fontWeight={400} fill={INK}>
              {row.rightLine1}
            </text>
            <text x={486} y={y + 40} fontSize={12} fontWeight={400} fill={INK}>
              {row.rightLine2}
            </text>

            <line
              x1={32}
              y1={y + rowHeight}
              x2={728}
              y2={y + rowHeight}
              stroke={HAIRLINE}
              strokeWidth={1}
            />
          </g>
        );
      })}
    </svg>
  );
}

export function C1TrailVisuals({ visualId }: { visualId: string }): ReactElement | null {
  if (visualId === 'c1-matrix') {
    return <C1MatrixDiagram />;
  }

  if (visualId === 'c1-anatomy') {
    return <C1AnatomyDiagram />;
  }

  return null;
}
