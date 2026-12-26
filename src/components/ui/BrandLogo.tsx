import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

interface BrandLogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  showWordmark?: boolean;
  ariaLabel?: string;
}

export function BrandLogo({
  to,
  size = 'md',
  inverted = false,
  showWordmark = true,
  ariaLabel = 'Disserte · Página inicial',
}: BrandLogoProps) {
  const iconBoxClasses =
    size === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : size === 'lg'
      ? 'w-11 h-11 rounded-2xl'
      : 'w-8 h-8 rounded-xl';

  const iconClasses =
    size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';

  const textClasses =
    size === 'sm'
      ? 'text-[17px] font-extrabold tracking-tight'
      : size === 'lg'
      ? 'text-2xl font-black tracking-tight'
      : 'text-[19px] font-extrabold tracking-tight';

  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${iconBoxClasses} ${
          inverted ? 'bg-white text-[#1d4ed8]' : 'bg-[#1d4ed8] text-white'
        }`}
      >
        <BookOpen className={iconClasses} aria-hidden="true" />
      </span>
      {showWordmark && (
        <span className={`${textClasses} ${inverted ? 'text-white' : 'text-slate-900'}`}>
          Disserte
        </span>
      )}
    </span>
  );

  if (to) {
    return (
      <Link
        to={to}
        aria-label={!showWordmark ? ariaLabel : undefined}
        className="group inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
      >
        {content}
      </Link>
    );
  }

  return content;
}
