import React from 'react';

interface RadarChartProps {
  scores: number[];
  labels?: string[];
  maxScore?: number;
  size?: number;
}

export function RadarChart({
  scores,
  labels = ['C1', 'C2', 'C3', 'C4', 'C5'],
  maxScore = 200,
  size = 224,
}: RadarChartProps) {
  if (!scores || scores.length === 0) {
    return null;
  }

  const safeSize = Math.max(size, 180);
  const center = safeSize / 2;
  const radius = Math.max(24, safeSize / 2 - 46);
  const levels = 5;
  const angleStep = (2 * Math.PI) / scores.length;
  const startAngle = -Math.PI / 2;

  const getPoint = (index: number, value: number): [number, number] => {
    const angle = startAngle + index * angleStep;
    const r = (Math.max(0, Math.min(maxScore, value)) / maxScore) * radius;
    return [center + r * Math.cos(angle), center + r * Math.sin(angle)];
  };

  const getLabelPoint = (index: number): [number, number] => {
    const angle = startAngle + index * angleStep;
    const r = radius + 28;
    return [center + r * Math.cos(angle), center + r * Math.sin(angle)];
  };

  const gridPolygons = Array.from({ length: levels }, (_, level) => {
    const levelValue = ((level + 1) / levels) * maxScore;
    const points = scores.map((_, i) => getPoint(i, levelValue).join(',')).join(' ');
    return <polygon key={level} points={points} className="radar-grid" opacity={0.5 + level * 0.1} />;
  });

  const axisLines = scores.map((_, i) => {
    const [x, y] = getPoint(i, maxScore);
    return <line key={i} x1={center} y1={center} x2={x} y2={y} className="radar-axis" />;
  });

  const dataPoints = scores.map((score, i) => getPoint(i, score));
  const dataPolygonPoints = dataPoints.map((p) => p.join(',')).join(' ');

  return (
    <svg
      width={safeSize}
      height={safeSize}
      viewBox={`0 0 ${safeSize} ${safeSize}`}
      className="select-none max-w-full h-auto"
      role="img"
      aria-label={`Desempenho por competência: ${labels.map((l, i) => `${l} ${scores[i] ?? 0}`).join(', ')}`}
    >
      {gridPolygons}
      {axisLines}
      <polygon points={dataPolygonPoints} className="radar-area" />
      {labels.map((label, i) => {
        const [x, y] = getLabelPoint(i);
        return (
          <text
            key={i}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-slate-600 text-[11px] font-bold uppercase tracking-wider"
          >
            {label}
          </text>
        );
      })}
      {scores.map((score, i) => {
        const [x, y] = getPoint(i, score);
        return (
          <g key={`score-${i}`}>
            <circle cx={x} cy={y} r={11} className="fill-white stroke-indigo-300" strokeWidth={1.5}>
              <title>{`${labels[i] || `C${i + 1}`}: ${score} pontos`}</title>
            </circle>
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-indigo-700 text-[10px] font-bold pointer-events-none tabular-nums"
            >
              {score}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
