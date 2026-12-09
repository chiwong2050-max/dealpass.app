/**
 * IndexNow notifier.
 *
 * When a public page is created or its content changes we can let search
 * engines know by POSTing the URL(s) to IndexNow. This is deliberately
 * fire-and-forget: callers never wait for it, it never throws, and any failure
 * is only logged.
 *
 * It stays completely inert unless indexing is switched on
 * (`PUBLIC_PAGES_INDEXING=true`) AND a key is configured (`INDEXNOW_KEY`), so a
 * noindex site never pings anyone. The key file (`https://<site>/<key>.txt`) is
 * served by the host; this module does not create it.
 */
import { config } from '../config';

const ENDPOINT = 'https://api.indexnow.org/indexnow';
const MAX_URLS_PER_CALL = 100; // IndexNow allows up to 10,000; we stay small.
const MIN_INTERVAL_MS = 60_000; // At most one call per minute.

const siteOrigin = config.siteUrl.replace(/\/+$/, '');

const pending: string[] = [];
const queued = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let lastCallAt = 0;
let flushing = false;

/** IndexNow only makes sense for pages that are indexable, and only with a key. */
export const indexNowReady = (): boolean =>
  Boolean(config.indexnowKey) && config.publicPagesIndexing === true;

/** Turn a path or absolute URL into an absolute URL on this site, or null. */
const toSiteUrl = (input: string): string | null => {
  if (!input) return null;
  try {
    const url = new URL(input, `${siteOrigin}/`);
    if (url.origin !== siteOrigin) return null;
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
};

const schedule = (): void => {
  if (timer || flushing || pending.length === 0) return;
  const wait = Math.max(0, lastCallAt + MIN_INTERVAL_MS - Date.now());
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, wait);
  // Never keep the process alive just to send a notification.
  if (typeof (timer as { unref?: () => void }).unref === 'function') {
    (timer as { unref: () => void }).unref();
  }
};

const post = async (urlList: string[]): Promise<void> => {
  const key = config.indexnowKey as string;
  const fetchImpl = (globalThis as { fetch?: (input: string, init?: unknown) => Promise<{ ok: boolean; status: number }> }).fetch;
  if (typeof fetchImpl !== 'function') return;
  try {
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(siteOrigin).host,
        key,
        keyLocation: `${siteOrigin}/${key}.txt`,
        urlList,
      }),
    });
    if (!res.ok) console.warn(`IndexNow: submission returned ${res.status}`);
  } catch (error) {
    // Best effort only: log and move on, never surface to the caller.
    console.warn('IndexNow: submission failed:', (error as Error)?.message ?? error);
  }
};

const flush = async (): Promise<void> => {
  if (flushing) return;
  flushing = true;
  try {
    while (pending.length > 0) {
      const sinceLast = Date.now() - lastCallAt;
      if (lastCallAt && sinceLast < MIN_INTERVAL_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_INTERVAL_MS - sinceLast));
      }
      const batch = pending.splice(0, MAX_URLS_PER_CALL);
      for (const url of batch) queued.delete(url);
      await post(batch);
      lastCallAt = Date.now();
    }
  } catch (error) {
    console.warn('IndexNow: flush failed:', (error as Error)?.message ?? error);
  } finally {
    flushing = false;
    schedule();
  }
};

/**
 * Queue one or more page paths (or absolute URLs on this site) for IndexNow.
 * Safe to call from a request handler: it only enqueues and returns immediately.
 * Does nothing unless indexing is on and a key is configured, so noindex and
 * thin pages are never submitted by mistake.
 */
export const notifyIndexNow = (paths: string | string[]): void => {
  if (!indexNowReady()) return;
  const list = Array.isArray(paths) ? paths : [paths];
  for (const item of list) {
    const url = toSiteUrl(item);
    if (url && !queued.has(url)) {
      queued.add(url);
      pending.push(url);
    }
  }
  schedule();
};
