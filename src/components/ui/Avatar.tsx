import React from 'react';

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-20 h-20 text-2xl',
} as const;

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const initial = (name?.trim()?.charAt(0) || 'E').toUpperCase();
  const baseClass = `rounded-full shrink-0 ${SIZE_CLASSES[size]} ${className}`;

  if (src) {
    return (
      <img
        src={src}
        alt={name ? `Foto de ${name}` : 'Foto do usuário'}
        referrerPolicy="no-referrer"
        className={`${baseClass} object-cover border border-slate-200 bg-slate-100`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${baseClass} bg-indigo-50 text-indigo-700 border border-indigo-200/80 font-bold flex items-center justify-center select-none`}
    >
      {initial}
    </div>
  );
}
