export type BirdAvatarId =
  | 'sabia'
  | 'alegre'
  | 'leitor'
  | 'focado'
  | 'escritor'
  | 'coruja'
  | 'nota1000'
  | 'piscada';

export const BIRD_AVATAR_PREFIX = 'bird:';

export interface BirdAvatarPreset {
  id: BirdAvatarId;
  label: string;
  bg: string;
  halo: string;
  body: string;
  wing: string;
  belly: string;
  beak: string;
  beakShadow: string;
  eye: string;
  accent: string;
}

export const BIRD_AVATARS: readonly BirdAvatarPreset[] = [
  {
    id: 'sabia',
    label: 'Sabiá',
    bg: '#EEF4FF',
    halo: '#DCE7FC',
    body: '#D85B3F',
    wing: '#3F7E7C',
    belly: '#FAF3E3',
    beak: '#E5A93C',
    beakShadow: '#CC8A26',
    eye: '#1A3B42',
    accent: '#2D6160',
  },
  {
    id: 'alegre',
    label: 'Alegre',
    bg: '#FEF6E4',
    halo: '#FCE9C3',
    body: '#D85B3F',
    wing: '#3F7E7C',
    belly: '#FAF3E3',
    beak: '#E5A93C',
    beakShadow: '#CC8A26',
    eye: '#1A3B42',
    accent: '#F29B88',
  },
  {
    id: 'leitor',
    label: 'Leitor',
    bg: '#E8F4FA',
    halo: '#D2E9F5',
    body: '#3B7D7B',
    wing: '#25585A',
    belly: '#FAF3E3',
    beak: '#E5A93C',
    beakShadow: '#CC8A26',
    eye: '#1A3B42',
    accent: '#1A3B42',
  },
  {
    id: 'focado',
    label: 'Focado',
    bg: '#EEF2FF',
    halo: '#DCE3FE',
    body: '#2B5FD9',
    wing: '#1E40AF',
    belly: '#FAF3E3',
    beak: '#E5A93C',
    beakShadow: '#CC8A26',
    eye: '#1A3B42',
    accent: '#334155',
  },
  {
    id: 'escritor',
    label: 'Escritor',
    bg: '#FBF5E6',
    halo: '#F4E8CC',
    body: '#D98A2B',
    wing: '#4A8073',
    belly: '#FAF3E3',
    beak: '#E5A93C',
    beakShadow: '#B9781A',
    eye: '#1A3B42',
    accent: '#3F7E7C',
  },
  {
    id: 'coruja',
    label: 'Sábio',
    bg: '#EAF7F1',
    halo: '#D1ECDF',
    body: '#3A7D63',
    wing: '#275A47',
    belly: '#FAF3E3',
    beak: '#E5A93C',
    beakShadow: '#CC8A26',
    eye: '#1A3B42',
    accent: '#D85B3F',
  },
  {
    id: 'nota1000',
    label: 'Nota 1000',
    bg: '#F3EEFA',
    halo: '#E5DBF5',
    body: '#6D4E8A',
    wing: '#4F3669',
    belly: '#FAF3E3',
    beak: '#E5A93C',
    beakShadow: '#CC8A26',
    eye: '#1A3B42',
    accent: '#1E293B',
  },
  {
    id: 'piscada',
    label: 'Criativo',
    bg: '#FDF0F2',
    halo: '#F9DCE2',
    body: '#D95B6E',
    wing: '#A63D52',
    belly: '#FAF3E3',
    beak: '#E5A93C',
    beakShadow: '#CC8A26',
    eye: '#1A3B42',
    accent: '#F4A2B0',
  },
] as const;

const BIRD_AVATAR_MAP: Record<BirdAvatarId, BirdAvatarPreset> = BIRD_AVATARS.reduce(
  (acc, preset) => {
    acc[preset.id] = preset;
    return acc;
  },
  {} as Record<BirdAvatarId, BirdAvatarPreset>
);

export function getBirdAvatarPreset(id: BirdAvatarId): BirdAvatarPreset {
  return BIRD_AVATAR_MAP[id];
}

export function toBirdAvatarSrc(id: BirdAvatarId): string {
  return `${BIRD_AVATAR_PREFIX}${id}`;
}

export function parseBirdAvatarId(src?: string | null): BirdAvatarId | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed.startsWith(BIRD_AVATAR_PREFIX)) return null;
  const candidate = trimmed.slice(BIRD_AVATAR_PREFIX.length);
  if (candidate in BIRD_AVATAR_MAP) {
    return candidate as BirdAvatarId;
  }
  return null;
}

export function isBirdAvatarSrc(src?: string | null): boolean {
  return parseBirdAvatarId(src) !== null;
}

export function getDefaultBirdAvatarId(seed?: string | null): BirdAvatarId {
  const normalized = (seed?.trim().toLowerCase() || 'estudante');
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return BIRD_AVATARS[hash % BIRD_AVATARS.length].id;
}

export type ResolvedAvatarSelection =
  | { kind: 'bird'; birdId: BirdAvatarId }
  | { kind: 'image'; url: string };

export function resolveAvatarSelection(
  avatarUrl?: string | null,
  seed?: string | null
): ResolvedAvatarSelection {
  const trimmed = avatarUrl?.trim() || '';
  const birdId = parseBirdAvatarId(trimmed);
  if (birdId) {
    return { kind: 'bird', birdId };
  }
  if (trimmed) {
    return { kind: 'image', url: trimmed };
  }
  return { kind: 'bird', birdId: getDefaultBirdAvatarId(seed) };
}
