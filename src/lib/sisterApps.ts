// The "Related free apps" list for the footer: the same-topic sister apps
// from the cross-app funnel feed, refreshed daily on the server.
//
// The server injects the list into the page HTML as a small
// <script type="application/json" id="dp-sister-apps"> data block (never an
// executable script, so the CSP's script-src 'self' is unaffected). Reading
// it here keeps everything in the served HTML: no network fetch, no flicker,
// no empty strip. When the block is missing (the dev server, an offline
// precached PWA shell) or unusable, the bundled fallback links below keep the
// footer working exactly as it shipped.

/** The public host of this site: the feed key and the utm_source value. */
const SITE_HOST = 'dealpass.app';

/** The id of the JSON data block the server drops into the page. */
const DATA_ID = 'dp-sister-apps';

export interface SisterApp {
  /** Display name, e.g. "EatZap". */
  name: string;
  /** One-line description from the feed. */
  desc: string;
  /** Absolute https URL carrying ?utm_source=<this host>. */
  url: string;
}

/** The links the footer shipped with, used whenever the feed data is absent. */
export const FALLBACK_SISTERS: SisterApp[] = [
  {
    name: 'ClassiFind',
    desc: 'free classifieds in Australia',
    url: 'https://classifind.online/?utm_source=dealpass.app',
  },
  {
    name: 'ListNear',
    desc: 'free local classifieds',
    url: 'https://listnear.app/?utm_source=dealpass.app',
  },
  {
    name: 'EatZap',
    desc: 'last-minute local food deals',
    url: 'https://eatzap.app/?utm_source=dealpass.app',
  },
];

/** Append utm_source to a feed URL that does not carry it yet. */
const withUtmSource = (url: string): string =>
  url.includes('utm_source=')
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}utm_source=${SITE_HOST}`;

/** A feed entry as a usable link, or null when it is not one. */
const toApp = (entry: unknown): SisterApp | null => {
  if (!entry || typeof entry !== 'object') return null;
  const raw = entry as { n?: unknown; p?: unknown; u?: unknown };
  const name = typeof raw.n === 'string' ? raw.n.trim().slice(0, 60) : '';
  const desc = typeof raw.p === 'string' ? raw.p.trim().slice(0, 120) : '';
  const url = typeof raw.u === 'string' ? raw.u.trim() : '';
  if (!name || !url || !/^https:\/\//i.test(url)) return null;
  try {
    // Never link the site to itself.
    if (new URL(url).hostname.replace(/^www\./i, '') === SITE_HOST) return null;
  } catch {
    return null;
  }
  return { name, desc, url: withUtmSource(url) };
};

/**
 * The sister list for the footer: the server-injected feed data when it is
 * usable, otherwise the bundled fallback links. Never empty, never this
 * site, never more than five links.
 */
export const readSisterApps = (): SisterApp[] => {
  if (typeof document === 'undefined') return FALLBACK_SISTERS;
  let parsed: { sisters?: unknown } | null = null;
  try {
    const json = document.getElementById(DATA_ID)?.textContent ?? null;
    parsed = json ? (JSON.parse(json) as { sisters?: unknown }) : null;
  } catch {
    parsed = null; // a broken block must never break the footer
  }
  const sisters = parsed?.sisters;
  const entries = Array.isArray(sisters) ? sisters : [];
  const seen = new Set<string>();
  const list: SisterApp[] = [];
  for (const entry of entries) {
    if (list.length >= 5) break;
    const app = toApp(entry);
    if (!app) continue;
    let host = '';
    try {
      host = new URL(app.url).hostname;
    } catch {
      continue;
    }
    if (seen.has(host)) continue;
    seen.add(host);
    list.push(app);
  }
  return list.length ? list : FALLBACK_SISTERS;
};
