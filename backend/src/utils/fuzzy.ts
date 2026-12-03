// Small, dependency-free helpers for typo-tolerant search.
//
// A single-letter typo (one insertion, deletion or substitution) should still
// find the right deal or place. We never invent results: a corrected term is
// always re-run against real rows, and the correction is only ever made from
// words that already appear in the database.

/** Words shorter than this are too small to correct safely ("bar" vs "car"). */
const MIN_TYPO_LENGTH = 4;

/** Classic edit distance (insert / delete / substitute), all costs 1. */
export const levenshtein = (a: string, b: string): number => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1, // delete
        current[j - 1] + 1, // insert
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), // substitute
      );
    }
    previous = current;
  }

  return previous[b.length];
};

/** True when the two words differ by exactly one letter and are long enough. */
export const isOneLetterTypo = (a: string, b: string): boolean => {
  if (a === b) return false;
  if (Math.min(a.length, b.length) < MIN_TYPO_LENGTH) return false;
  if (Math.abs(a.length - b.length) > 1) return false;
  return levenshtein(a, b) === 1;
};

/** Lowercased search words, ignoring very short or numeric tokens. */
export const searchWords = (text: string): string[] =>
  String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= MIN_TYPO_LENGTH);

/** Build a de-duplicated vocabulary from the real text of the candidate rows. */
export const buildVocabulary = (texts: Array<string | null | undefined>): Set<string> => {
  const vocabulary = new Set<string>();
  for (const text of texts) {
    for (const word of searchWords(String(text || ''))) vocabulary.add(word);
  }
  return vocabulary;
};

/**
 * Correct a whole query against a vocabulary of real words.
 * Returns the corrected query, or null when every word is already known
 * (so an exact match is never rewritten).
 */
export const correctQuery = (query: string, vocabulary: Iterable<string>): string | null => {
  const vocabularySet = vocabulary instanceof Set ? vocabulary : new Set(vocabulary);
  const raw = String(query || '').trim();
  if (!raw) return null;

  let changed = false;
  const corrected = raw
    .split(/\s+/)
    .map((token) => {
      const lower = token.toLowerCase();
      if (lower.length < MIN_TYPO_LENGTH || vocabularySet.has(lower)) return token;

      let best: string | null = null;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (const candidate of vocabularySet) {
        const distance = levenshtein(lower, candidate);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = candidate;
        }
      }

      if (best && bestDistance === 1) {
        changed = true;
        return best;
      }
      return token;
    })
    .join(' ');

  return changed ? corrected : null;
};
