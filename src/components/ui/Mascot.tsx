import React from 'react';

type MascotSize = 'xs' | 'sm' | 'md' | 'lg';
type MascotMood = 'default' | 'loading' | 'celebrate';

interface MascotProps {
  size?: MascotSize;
  mood?: MascotMood;
  className?: string;
}

const SIZE_CLASSES: Record<MascotSize, string> = {
  xs: 'w-10 h-10 rounded-xl p-1',
  sm: 'w-14 h-14 rounded-2xl p-1.5',
  md: 'w-20 h-20 rounded-2xl p-2',
  lg: 'w-24 h-24 sm:w-28 sm:h-28 rounded-2xl p-2',
};

const MOOD_CLASSES: Record<MascotMood, string> = {
  default: 'bg-white border border-slate-200/90 shadow-xs',
  loading: 'bg-white border border-blue-200/80 shadow-xs animate-pulse',
  celebrate:
    'bg-gradient-to-br from-emerald-50 via-white to-amber-50 border-2 border-emerald-300 shadow-sm ring-4 ring-emerald-100/70',
};

export function Mascot({
  size = 'sm',
  mood = 'default',
  className = '',
}: MascotProps) {
  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 select-none ${SIZE_CLASSES[size]} ${MOOD_CLASSES[mood]} ${className}`}
    >
      <img
        src="/assets/escritor.png"
        alt="Mascote Escritor da Disserte"
        className="w-full h-full object-contain"
        referrerPolicy="no-referrer"
      />
    </div>
  );
}
