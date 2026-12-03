import prisma from '../prisma';
import { levenshtein } from './fuzzy';

/**
 * Helpers for spotting a likely duplicate before a listing is accepted.
 *
 * The check is advisory only: it never edits, deletes or unpublishes an
 * existing listing, and a genuinely new listing can always be submitted.
 */

/** Drop legal endings / punctuation so "Joe's Cafe Pty Ltd" == "Joes Cafe". */
export const normalizeName = (name: string): string =>
  String(name || '')
    .toLowerCase()
    .replace(/\b(pty|ltd|limited|inc|incorporated|llc|plc|co|company|corp|gmbh|bv|nv|sa|group|holdings)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Digits only, so "+1 (555) 000-0000" and "15550000000" compare equal. */
export const normalizePhone = (phone: string): string => String(phone || '').replace(/\D/g, '');

export const namesAreSimilar = (a: string, b: string): boolean => {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 5 && nb.length >= 5 && (na.includes(nb) || nb.includes(na))) return true;
  // Allow a small edit distance for longer names ("bendigo bakery" vs "bendigo bakers").
  const allowed = Math.max(1, Math.floor(Math.min(na.length, nb.length) / 5));
  return levenshtein(na, nb) <= allowed;
};

export const phonesMatch = (a: string, b: string): boolean => {
  const na = normalizePhone(a);
  const nb = normalizePhone(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  return na.length >= 7 && nb.length >= 7 && na.slice(-8) === nb.slice(-8);
};

export interface DuplicateCandidate {
  id: string;
  tradingName: string;
  city: string;
}

/**
 * A likely duplicate is either a very similar name in the same place, or the
 * same phone number paired with a similar name.
 */
export const findPossibleDuplicateBusiness = async (input: {
  tradingName: string;
  city?: string;
  phone?: string;
}): Promise<DuplicateCandidate | null> => {
  const name = String(input.tradingName || '').trim();
  const city = String(input.city || '').trim();
  const phone = String(input.phone || '').trim();

  // Nothing to compare on.
  if (!name || (!city && !phone)) return null;

  const candidates = await prisma.business.findMany({
    where: {
      OR: [
        ...(city ? [{ city: { equals: city } }] : []),
        { phone: { not: null } },
      ],
    },
    select: { id: true, tradingName: true, city: true, phone: true },
    take: 500,
  });

  for (const candidate of candidates) {
    if (!namesAreSimilar(name, candidate.tradingName)) continue;
    const samePlace = !!city && candidate.city?.trim().toLowerCase() === city.toLowerCase();
    const samePhone = !!phone && phonesMatch(phone, candidate.phone || '');
    if (samePlace || samePhone) {
      return { id: candidate.id, tradingName: candidate.tradingName, city: candidate.city };
    }
  }

  return null;
};
