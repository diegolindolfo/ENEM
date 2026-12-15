import React from 'react';
import type { BadgeTone } from '../../lib/design/tokens';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  tone?: BadgeTone;
  sublabel?: string;
  onClick?: () => void;
  active?: boolean;
}

const ICON_TONE_MAP: Record<BadgeTone, string> = {
  slate: 'bg-slate-100 text-slate-600',
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  sky: 'bg-sky-50 text-sky-600',
};

export function StatCard({
  label,
  value,
  icon,
  tone = 'indigo',
  sublabel,
  onClick,
  active = false,
}: StatCardProps) {
  const cardClasses = [
    'rounded-2xl bg-white border p-4 sm:p-5 text-left shadow-xs transition-[border-color,box-shadow] duration-200',
    active
      ? 'border-[#1d4ed8] ring-2 ring-[#1d4ed8]/20'
      : 'border-slate-200/90',
    onClick
      ? 'w-full cursor-pointer hover:border-blue-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const inner = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-slate-600 truncate">
          {label}
        </p>
        <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
          {value}
        </p>
        {sublabel && <p className="mt-1 text-[13px] text-slate-600 truncate">{sublabel}</p>}
      </div>
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${ICON_TONE_MAP[tone]}`}
        aria-hidden="true"
      >
        {icon}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={cardClasses}>
        {inner}
      </button>
    );
  }

  return <div className={cardClasses}>{inner}</div>;
}
