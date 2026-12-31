import React from 'react';

export type MascotSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type MascotMood =
  | 'default'
  | 'loading'
  | 'welcome'
  | 'coach'
  | 'thinking'
  | 'writing'
  | 'celebrate'
  | 'encourage';
export type MascotVariant = 'frameless' | 'badge';

interface MascotProps {
  size?: MascotSize;
  mood?: MascotMood;
  variant?: MascotVariant;
  priority?: boolean;
  alt?: string;
  decorative?: boolean;
  className?: string;
}

const ASSET_MAP: Record<MascotMood, string> = {
  default: '/assets/mascot/welcome.webp',
  welcome: '/assets/mascot/welcome.webp',
  coach: '/assets/mascot/coach.webp',
  loading: '/assets/mascot/thinking.webp',
  thinking: '/assets/mascot/thinking.webp',
  writing: '/assets/mascot/writing.webp',
  celebrate: '/assets/mascot/celebrate.webp',
  encourage: '/assets/mascot/encourage.webp',
};

const SIZE_CLASSES: Record<MascotSize, string> = {
  xs: 'w-11 h-11',
  sm: 'w-14 h-14',
  md: 'w-20 h-20',
  lg: 'w-24 h-24 sm:w-28 sm:h-28',
  xl: 'w-28 h-28 sm:w-32 sm:h-32',
};

const VARIANT_CLASSES: Record<MascotVariant, string> = {
  frameless: '',
  badge: 'rounded-2xl p-1.5 bg-white border border-slate-200/90 shadow-xs',
};

export function Mascot({
  size = 'md',
  mood = 'welcome',
  variant = 'frameless',
  priority = false,
  alt = 'Mascote Escritor da Disserte',
  decorative = true,
  className = '',
}: MascotProps) {
  return (
    <span
      className={[
        'inline-flex items-center justify-center shrink-0 select-none',
        SIZE_CLASSES[size],
        VARIANT_CLASSES[variant],
        mood === 'loading' ? 'animate-pulse' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-hidden={decorative || undefined}
    >
      <img
        src={ASSET_MAP[mood]}
        alt={decorative ? '' : alt}
        width={512}
        height={512}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={
          variant === 'frameless'
            ? 'w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(15,23,42,0.06)]'
            : 'w-full h-full object-contain'
        }
        referrerPolicy="no-referrer"
      />
    </span>
  );
}
