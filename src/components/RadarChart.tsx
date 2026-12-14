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
  size = 220,
}: RadarChartProps) {
  const center = size / 2;
  const radius = size / 2 - 32;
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
    const r = radius + 20;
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
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="select-none max-w-full h-auto"
      role="img"
      aria-label={`Desempenho por competência: ${labels.map((l, i) => `${l} ${scores[i]}`).join(', ')}`}
    >
      {gridPolygons}
      {axisLines}
      <polygon points={dataPolygonPoints} className="radar-area" />
      {dataPoints.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3} className="radar-point" />
      ))}
      {labels.map((label, i) => {
        const [x, y] = getLabelPoint(i);
        return (
          <text
            key={i}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-slate-500 text-[10px] font-bold uppercase"
            style={{ letterSpacing: '0.05em' }}
          >
            {label}
          </text>
        );
      })}
      {scores.map((score, i) => {
        const [x, y] = getPoint(i, score);
        return (
          <g key={`score-${i}`}>
            <circle cx={x} cy={y} r={12} className="fill-white stroke-indigo-200 cursor-help" strokeWidth={1}>
              <title>{`${labels[i] || `C${i + 1}`}: ${score} pontos`}</title>
            </circle>
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-indigo-700 text-[9px] font-black pointer-events-none"
            >
              {score}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
