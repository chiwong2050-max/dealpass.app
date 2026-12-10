// Tracking parameters that must never appear in a canonical URL, a sitemap entry
// or an internal link. Sister sites link to us with ?ref=<site>; advertising uses
// utm_* . Both are recorded for our own counts and then stripped from the address
// bar and from every URL we publish ourselves.

/** Exact parameter names we ignore (compared case-insensitively). */
export const IGNORED_QUERY_PARAMS = ['ref'] as const;

/** Whether a query-parameter name is a tracking parameter we ignore. */
export const isIgnoredParam = (key: string): boolean => {
  const name = key.toLowerCase();
  return name === 'ref' || name.startsWith('utm_');
};

/**
 * Return the URL with every tracking parameter removed, keeping all other
 * parameters and the hash intact. Works on absolute and relative URLs.
 */
export const stripIgnoredParams = (url: string): string => {
  const hasQuery = url.includes('?');
  if (!hasQuery) return url;

  const [beforeHash, hash = ''] = url.split('#');
  const hashSuffix = url.includes('#') ? `#${hash}` : '';
  const [path, query = ''] = beforeHash.split('?');
  if (!query) return url;

  const kept = query
    .split('&')
    .filter((pair) => {
      const key = pair.split('=')[0];
      return key && !isIgnoredParam(decodeURIComponent(key));
    })
    .join('&');

  return `${path}${kept ? `?${kept}` : ''}${hashSuffix}`;
};
