export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function pluralWord(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

export function formatListPtBr(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} e ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

function capitalizeWord(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function looksLikeImpersonalHandle(name: string, email?: string | null): boolean {
  const trimmed = name.trim();
  if (!trimmed) return true;
  const emailPrefix = email ? email.split('@')[0]?.trim().toLowerCase() : '';
  if (emailPrefix && trimmed.toLowerCase() === emailPrefix) {
    return true;
  }
  const hasSpaces = /\s+/.test(trimmed);
  if (!hasSpaces && /[0-9._-]/.test(trimmed)) {
    return true;
  }
  return false;
}

export function getFriendlyGreeting(
  profileName?: string | null,
  googleDisplayName?: string | null,
  email?: string | null
): { displayName: string; firstName: string; isImpersonalHandle: boolean } {
  const cleanProfile = (profileName || '').trim();
  const cleanGoogle = (googleDisplayName || '').trim();

  if (cleanProfile && !looksLikeImpersonalHandle(cleanProfile, email)) {
    const firstToken = cleanProfile.split(/\s+/)[0] || cleanProfile;
    return {
      displayName: cleanProfile,
      firstName: capitalizeWord(firstToken),
      isImpersonalHandle: false,
    };
  }

  if (cleanGoogle && !looksLikeImpersonalHandle(cleanGoogle, email)) {
    const firstToken = cleanGoogle.split(/\s+/)[0] || cleanGoogle;
    return {
      displayName: cleanGoogle,
      firstName: capitalizeWord(firstToken),
      isImpersonalHandle: false,
    };
  }

  return {
    displayName: cleanProfile || 'Estudante',
    firstName: 'Estudante',
    isImpersonalHandle: true,
  };
}
