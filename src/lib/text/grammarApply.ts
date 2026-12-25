import type { GrammarMatch } from '../../types.js';

export function applyGrammarReplacement(
  text: string,
  matches: GrammarMatch[],
  targetIndex: number,
  replacement: string
): { nextText: string; nextMatches: GrammarMatch[] } {
  const target = matches[targetIndex];
  if (
    !target ||
    typeof target.offset !== 'number' ||
    typeof target.length !== 'number' ||
    target.offset < 0 ||
    target.length < 0 ||
    target.offset + target.length > text.length
  ) {
    return { nextText: text, nextMatches: matches };
  }

  const start = target.offset;
  const end = target.offset + target.length;
  const nextText = text.slice(0, start) + replacement + text.slice(end);
  const delta = replacement.length - target.length;

  const nextMatches: GrammarMatch[] = [];
  matches.forEach((m, idx) => {
    if (idx === targetIndex) return;
    const mStart = m.offset;
    const mEnd = m.offset + m.length;

    // Remove matches overlapping the replaced span
    if (mStart < end && mEnd > start) {
      return;
    }

    if (mStart >= end) {
      nextMatches.push({
        ...m,
        offset: mStart + delta,
      });
    } else {
      nextMatches.push(m);
    }
  });

  return { nextText, nextMatches };
}
