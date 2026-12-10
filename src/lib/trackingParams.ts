// Tracking parameters from our sister sites (?ref=<site>) and advertising
// (utm_*). We keep the referral value for our own counts, then tidy the
// address bar so the messy tracking URL is never shared, bookmarked or indexed.
//
// This is deliberately tiny and dependency-free: it runs before React mounts.

const REF_STORAGE_KEY = 'dp_ref';

/** Whether a query-parameter name is a tracking parameter we strip. */
export const isTrackingParam = (key: string): boolean => {
  const name = key.toLowerCase();
  return name === 'ref' || name.startsWith('utm_');
};

/**
 * Remove the tracking parameters from a search string (without the leading
 * "?"), keeping every other parameter. Returns '' when nothing is left.
 */
export const stripTrackingFromSearch = (search: string): string => {
  const params = new URLSearchParams(search);
  const toDelete: string[] = [];
  params.forEach((_value, key) => {
    if (isTrackingParam(key)) toDelete.push(key);
  });
  for (const key of toDelete) params.delete(key);
  return params.toString();
};

/** The referral value currently in the URL, or null. */
export const readReferralFromUrl = (search: string): string | null => {
  const params = new URLSearchParams(search);
  const ref = params.get('ref');
  return ref ? ref.slice(0, 64) : null;
};

/**
 * Store the referral value for our own counts. Only the short site tag is kept
 * (never any personal data), in the existing localStorage session.
 */
export const rememberReferral = (ref: string | null): void => {
  if (!ref) return;
  try {
    window.localStorage.setItem(REF_STORAGE_KEY, ref);
  } catch {
    /* storage may be unavailable (private mode); nothing to do */
  }
};

/** The referral value we last recorded, for our own counts. */
export const getStoredReferral = (): string | null => {
  try {
    return window.localStorage.getItem(REF_STORAGE_KEY);
  } catch {
    return null;
  }
};

/**
 * Read the tracking parameters from the current URL, remember the referral,
 * and replace the address bar with the clean URL using history.replaceState
 * (so the back button and history are not polluted). Safe to call once on boot.
 */
export const cleanTrackingParams = (): void => {
  if (typeof window === 'undefined' || !window.location || !window.history) return;
  const { location, history } = window;
  const search = location.search || '';
  if (!search || search === '?') return;

  // Remember the referral before we remove it from the URL.
  rememberReferral(readReferralFromUrl(search));

  const kept = stripTrackingFromSearch(search);
  if (kept === search.replace(/^\?/, '')) return; // nothing to clean

  const clean = `${location.pathname}${kept ? `?${kept}` : ''}${location.hash || ''}`;
  try {
    history.replaceState(history.state, '', clean);
  } catch {
    /* history may be unavailable in some embedded webviews; the URL stays as-is */
  }
};
