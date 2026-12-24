// The daily auto-updating "Related free apps" list: the same-topic sister
// apps for this site from the cross-app funnel feed
// (https://tezza.dev/network.json), rebuilt every day at 07:10 AEDT by the
// OVH2 funnel engine. Dead, parked and AdSense-review sites are already
// excluded by the feed, so whatever it lists is safe to link.
//
// The feed is fetched SERVER-SIDE only and cached in memory: the site's CSP
// allows connect-src 'self', so the browser never calls the feed directly.
// The Express app renders the list into every page (the plain server footer
// plus a small JSON data block for the React footer). If the feed is
// unreachable the last good list - or the bundled fallback links below -
// keeps the strip working. It is never empty and never links to this site.

/** This site's public host: the feed lookup key and the utm_source value. */
const SITE_HOST = 'dealpass.app';

/** The funnel feed. Rebuilt daily; served as static JSON. */
const FEED_URL = 'https://tezza.dev/network.json';

/** How often to refetch. The feed is daily, so twice a day is plenty. */
const REFRESH_MS = 12 * 60 * 60 * 1000;

/** Give up on a slow feed; the current list keeps being served. */
const FETCH_TIMEOUT_MS = 8000;

export interface SisterApp {
  /** Display name, e.g. "EatZap". */
  name: string;
  /** One-line description from the feed. */
  desc: string;
  /** Absolute https URL, carrying ?utm_source=<this host>. */
  url: string;
}

/**
 * The links the footer shipped with. Used until the first feed fetch
 * completes (and ever after, if the feed is unreachable).
 */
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

/** The list the server renders right now. Starts as the fallback links. */
let current: SisterApp[] = FALLBACK_SISTERS;

/** One refresh at a time; a concurrent caller just waits for the next one. */
let refreshing = false;

/** Append utm_source without breaking a URL that already has a query. */
const withUtmSource = (url: string): string =>
  url.includes('?') ? `${url}&utm_source=${SITE_HOST}` : `${url}?utm_source=${SITE_HOST}`;

/**
 * Normalise the feed's sister list for this site: https only, never this
 * site, no duplicate hosts, at most five entries. Returns [] when nothing
 * usable is left (the caller then keeps the previous list).
 */
export const normaliseSisters = (sisters: unknown): SisterApp[] => {
  if (!Array.isArray(sisters)) return [];
  const seen = new Set<string>();
  const list: SisterApp[] = [];
  for (const entry of sisters) {
    if (list.length >= 5) break;
    const raw = (entry || {}) as { n?: unknown; p?: unknown; u?: unknown };
    const name = typeof raw.n === 'string' ? raw.n.trim().slice(0, 60) : '';
    const desc = typeof raw.p === 'string' ? raw.p.trim().slice(0, 120) : '';
    const url = typeof raw.u === 'string' ? raw.u.trim() : '';
    if (!name || !url || !/^https:\/\//i.test(url)) continue;
    let host = '';
    try {
      host = new URL(url).hostname.replace(/^www\./i, '');
    } catch {
      continue;
    }
    if (!host || host === SITE_HOST || seen.has(host)) continue;
    seen.add(host);
    list.push({ name, desc, url: withUtmSource(url) });
  }
  return list;
};

/** The funnel feed shape; only the parts this module reads. */
interface SisterFeed {
  sites?: Record<string, { sisters?: unknown }>;
  aliases?: Record<string, string>;
}

/**
 * Fetch the feed and, when it returns a usable list for this host, swap it
 * in. Any failure keeps the current list: the strip never breaks.
 */
export const refreshSisterApps = async (): Promise<void> => {
  if (refreshing) return;
  refreshing = true;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    timer.unref();
    let feed: SisterFeed | null = null;
    try {
      const res = await fetch(FEED_URL, { signal: controller.signal });
      if (res.ok) feed = (await res.json()) as SisterFeed;
    } finally {
      clearTimeout(timer);
    }
    if (!feed || !feed.sites) return;
    // A site can be filed under its canonical host; aliases map extras to it.
    const site = feed.sites[SITE_HOST] || feed.sites[feed.aliases?.[SITE_HOST] || ''];
    const list = normaliseSisters(site?.sisters);
    // An empty result (feed down or this host missing) never blanks the strip.
    if (list.length) current = list;
  } catch {
    /* network or parse error: keep serving the last good list */
  } finally {
    refreshing = false;
  }
};

/** The sister list for the footer right now. Never empty. */
export const sisterApps = (): SisterApp[] => current;

/**
 * Start the refresh loop. Called once from the server entry point; the
 * interval is unref'd so it never keeps the process alive.
 */
export const startSisterFeedRefresh = (): void => {
  void refreshSisterApps();
  setInterval(() => void refreshSisterApps(), REFRESH_MS).unref();
};

/**
 * The current list as a small JSON data block for the SPA shell. It is a
 * <script type="application/json"> data block - never executed, so the
 * CSP's script-src 'self' is unaffected - which the React footer reads on
 * boot. "<" is escaped so feed text can never close the block early.
 */
export const sisterDataBlock = (): string =>
  `<script type="application/json" id="dp-sister-apps">${JSON.stringify({ sisters: current }).replace(
    /</g,
    '\\u003c'
  )}</script>`;
