// Indexing rules shared by the server-rendered pages and the sitemap.
//
// Two switches decide whether a page may be indexed:
//   - INDEX_PUBLIC_PAGES (config.indexPublicPages, default off): scoped switch for
//     the five named content pages only (home, /about, /faq, /how-it-works, /post).
//   - PUBLIC_PAGES_INDEXING (config.publicPagesIndexing, default off): the older,
//     broader switch that still governs every other page (offers, deals, ...).
//
// While both are off nothing is indexable, which is exactly the behaviour the
// owner asked for until they approve indexing.

import { config } from '../config';

/**
 * The pages that become index,follow when INDEX_PUBLIC_PAGES=true. No other page
 * is affected: /offers and every search, filter or private page stay noindex.
 */
export const INDEXABLE_WHEN_ENABLED = new Set<string>([
  '/',
  '/about',
  '/faq',
  '/how-it-works',
  '/post',
]);

/**
 * Pages that are always indexable by design (their rendered meta is index,follow
 * regardless of the indexing switches). Kept in sync with the page renderers.
 */
export const ALWAYS_INDEXABLE = new Set<string>([
  '/faq',
  '/partner-resources',
  '/listing-policy',
]);

/** Normalise a pathname: drop any query string, keep a single leading slash. */
export const normalisePath = (path: string): string => {
  const withoutQuery = String(path || '/').split('?')[0].split('#')[0];
  const withSlash = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : '/';
};

/** Whether the given page may be indexed under the current configuration. */
export const isIndexable = (path: string): boolean => {
  const normalised = normalisePath(path);
  if (ALWAYS_INDEXABLE.has(normalised)) return true;
  if (INDEXABLE_WHEN_ENABLED.has(normalised)) return config.indexPublicPages;
  return config.publicPagesIndexing;
};

/**
 * Whether a page must emit <meta name="robots" content="noindex">.
 * A forceNoindex (expired deal, search page, ...) always wins.
 */
export const pageNoindex = (path: string, forceNoindex = false): boolean =>
  forceNoindex || !isIndexable(path);
