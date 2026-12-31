import React, { useEffect, useState } from 'react';
import { getDefaultBirdAvatarId, resolveAvatarSelection } from '../../lib/avatars';
import { BirdAvatar } from './BirdAvatar';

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
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const baseClass = `rounded-full shrink-0 overflow-hidden border border-slate-200/90 ${SIZE_CLASSES[size]} ${className}`;
  const resolved = resolveAvatarSelection(src, name);

  if (resolved.kind === 'image' && !imgError) {
    return (
      <img
        src={resolved.url}
        alt={name ? `Foto de ${name}` : 'Foto do usuário'}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${baseClass} object-cover bg-slate-100`}
      />
    );
  }

  const birdId =
    resolved.kind === 'bird' ? resolved.birdId : getDefaultBirdAvatarId(name);

  return (
    <div
      role="img"
      aria-label={name ? `Avatar de ${name}` : 'Avatar do usuário'}
      className={`${baseClass} bg-slate-50 select-none`}
    >
      <BirdAvatar id={birdId} />
    </div>
  );
}
