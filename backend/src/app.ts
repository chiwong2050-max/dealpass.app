import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { config } from './config';
import prisma from './prisma';
import { renderNotFoundPage } from './public/render';
import { stripIgnoredParams } from './public/url';
import { CITY_LINKS, cityPath } from './public/cities';
import { pageNoindex } from './public/indexing';
import { sisterDataBlock, startSisterFeedRefresh } from './public/sisters';
import { clientIp } from './utils/clientIp';
import authRoutes from './routes/auth';
import offerRoutes from './routes/offers';
import businessRoutes from './routes/businesses';
import settingsRoutes from './routes/settings';
import supportRoutes from './routes/support';
import notificationRoutes from './routes/notifications';
import reportRoutes from './routes/reports';
import publicRoutes from './routes/public';
import { ApiError } from './utils/errors';

const app = express();

// Trust the first hop (nginx reverse proxy) so rate limiting sees the real client IP.
app.set('trust proxy', 1);

// Path to the built frontend (Vite output).
// Resolves to <project-root>/dist for both src/app.ts (dev) and dist/app.js (build).
const distPath = path.resolve(__dirname, '../../dist');
const indexHtmlPath = path.join(distPath, 'index.html');
const serveFrontend = fs.existsSync(indexHtmlPath);

const siteUrl = config.siteUrl.replace(/\/+$/, '');

/**
 * Cache-Control for a static file served from the frontend build.
 * - Hashed assets under /assets/ never change, so they are cached for a year.
 * - index.html, the service worker and its registration helper must always be
 *   revalidated so a new deploy is picked up (this keeps the PWA update flow).
 * - Anything else keeps the server default.
 */
export const assetCacheControl = (filePath: string): string | null => {
  if (/[\\/]assets[\\/]/.test(filePath)) return 'public, max-age=31536000, immutable';
  const base = path.basename(filePath);
  if (
    base === 'index.html' ||
    base === 'sw.js' ||
    base === 'registerSW.js' ||
    base === 'manifest.webmanifest'
  ) {
    return 'no-cache';
  }
  return null;
};

// Client-only SPA routes. These boot React; every other path that is not a
// server-rendered page returns a real 404 (no fake "found" pages).
const SPA_EXACT_ROUTES = new Set<string>([
  '/login',
  '/signup',
  '/profile',
  '/my-coupons',
  '/my-list',
  '/scan',
  '/create-business',
  '/create-offer',
  '/business/dashboard',
  '/business/subscription',
  '/user/subscription',
  '/buy-credits',
  '/earn-credits',
  '/admin/dashboard',
  '/agent-program',
  '/staff-tools',
]);
const SPA_PREFIX_ROUTES = ['/deal/', '/offers/', '/biz/', '/deals/'];
const isSpaRoute = (pathname: string): boolean =>
  SPA_EXACT_ROUTES.has(pathname) || SPA_PREFIX_ROUTES.some((prefix) => pathname.startsWith(prefix));

/** Live, approved and unexpired offers. Mirrors the public API's active filter. */
const liveOfferWhere = () => ({
  status: 'ACTIVE',
  validFrom: { lte: new Date() },
  validTo: { gte: new Date() },
});

// Security Middleware
// Allow images from https URLs (business logos / deal images) and inline data URIs.
// Cloudflare Web Analytics is injected at the edge, so its script/beacon hosts are allowed.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", 'data:', 'https:'],
        scriptSrc: ["'self'", 'https://static.cloudflareinsights.com'],
        connectSrc: ["'self'", 'https://cloudflareinsights.com'],
      },
    },
  })
);
// API rate limiter. Only throttles API traffic: page loads, static assets and
// the health check are skipped so normal visitors are never blocked.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 400, // Limit each visitor to 400 API requests per windowMs
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  keyGenerator: clientIp,
  skip: (req: Request) => {
    const method = req.method.toUpperCase();
    // Skip non-API GET/HEAD requests (pages, SPA routes, static assets).
    if ((method === 'GET' || method === 'HEAD') && !req.path.startsWith('/api')) {
      return true;
    }
    // Always allow static assets and the health check.
    if (req.path.startsWith('/assets/') || req.path === '/api/health') {
      return true;
    }
    return false;
  },
});
app.use(apiLimiter); // Apply to all requests

// A gentle limiter for page loads (crawlers included). It never blocks real
// visitors in normal use, but if a crawler gets greedy it receives HTTP 429
// with a Retry-After header instead of slowing the site down for people.
const pageLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 300, // generous for a person; a safety net for aggressive crawling
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIp,
  skip: (req: Request) => {
    const method = req.method.toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') return true;
    if (req.path.startsWith('/api')) return true;
    if (req.path.startsWith('/assets/')) return true;
    return false;
  },
  handler: (_req: Request, res: Response) => {
    res.setHeader('Retry-After', '30');
    res.status(429).type('text/plain').send('Too many requests. Please slow down and try again shortly.');
  },
});
app.use(pageLimiter);

// Stricter limiter for authentication endpoints (login / signup / etc.).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // Limit each visitor to 30 auth requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIp,
});

// Middleware
app.use(express.json()); // For parsing application/json
app.use(express.urlencoded({ extended: false })); // For parsing the posting-flow HTML form

// CORS: only allow the DealPass production origins (plus the configured SITE_URL
// and localhost for development). No wildcard.
const allowedOrigins = new Set<string>([
  'https://dealpass.app',
  'https://www.dealpass.app',
  siteUrl,
]);
if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.add('http://localhost:5173');
  allowedOrigins.add('http://127.0.0.1:5173');
  allowedOrigins.add('http://localhost:3000');
  allowedOrigins.add('http://127.0.0.1:3000');
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / non-browser requests (no Origin header).
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

// SEO: robots.txt is generated from SITE_URL. AI and search crawlers are
// welcome on the public content pages, but they are kept out of the API, the
// private app routes, and every search / filter / sort / pagination-parameter
// URL (tracking parameters included), so they never waste crawl budget on
// duplicate or non-indexable URLs.
const ROBOTS_DISALLOW = [
  'Disallow: /api/',
  'Disallow: /login',
  'Disallow: /signup',
  'Disallow: /profile',
  'Disallow: /my-coupons',
  'Disallow: /my-list',
  'Disallow: /scan',
  'Disallow: /admin/',
  'Disallow: /business/',
  'Disallow: /staff-tools',
  'Disallow: /*?*location=',
  'Disallow: /*?*keyword=',
  'Disallow: /*?*sort=',
  'Disallow: /*?*page=',
  'Disallow: /*?*ref=',
  'Disallow: /*?*utm_',
];

// Crawlers we explicitly welcome (AI assistants, answer engines and search).
const WELCOMED_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'anthropic-ai',
  'PerplexityBot',
  'Applebot',
  'Applebot-Extended',
  'Google-Extended',
  'CCBot',
  'Bingbot',
];

const robotsGroup = (agent: string): string =>
  [`User-agent: ${agent}`, 'Allow: /', ...ROBOTS_DISALLOW].join('\n');

app.get('/robots.txt', (req: Request, res: Response) => {
  const groups = [...WELCOMED_CRAWLERS, '*'].map(robotsGroup).join('\n\n');
  res
    .type('text/plain')
    .send(`${groups}\n\nSitemap: ${siteUrl}/sitemap.xml\nSitemap: ${siteUrl}/cards/sitemap.xml\n`);
});

// --- Sitemaps --------------------------------------------------------------
// A sitemap index points at one child file per kind of page so no single file
// ever approaches the URL limit. Only indexable pages are listed: the content
// pages that are currently allowed to be indexed, and the live deals.
const OFFERS_PER_SITEMAP = 10000;
const SITEMAP_CACHE_MS = 60 * 60 * 1000; // Generated sitemaps are cached for an hour.
const sitemapCache = new Map<string, { body: string; expiresAt: number }>();

const cachedSitemap = (key: string): string | null => {
  const hit = sitemapCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    sitemapCache.delete(key);
    return null;
  }
  return hit.body;
};
const cacheSitemap = (key: string, body: string): void => {
  sitemapCache.set(key, { body, expiresAt: Date.now() + SITEMAP_CACHE_MS });
};

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';

// The content pages with the real date their content last changed (taken from
// each page's own history), never "today" for every page. Deals carry their own
// real lastmod from the database row.
const STATIC_PAGES: Array<{ path: string; lastmod: string }> = [
  { path: '/', lastmod: '2026-12-10' },
  { path: '/offers', lastmod: '2026-12-08' },
  { path: '/post', lastmod: '2026-12-08' },
  { path: '/about', lastmod: '2026-12-14' },
  { path: '/terms', lastmod: '2026-12-04' },
  { path: '/privacy', lastmod: '2026-12-14' },
  { path: '/contact', lastmod: '2026-12-14' },
  { path: '/faq', lastmod: '2026-12-10' },
  { path: '/how-it-works', lastmod: '2026-12-10' },
  { path: '/for-businesses', lastmod: '2026-12-10' },
  { path: '/partner-resources', lastmod: '2026-12-22' },
  { path: '/listing-policy/', lastmod: '2026-12-19' },
  { path: '/cards/', lastmod: '2026-12-19' },
];

const indexableStaticPages = (): Array<{ path: string; lastmod: string }> =>
  STATIC_PAGES.filter(({ path }) => !pageNoindex(path));

const indexableCityLinks = (): typeof CITY_LINKS =>
  CITY_LINKS.filter(({ country, city }) => !pageNoindex(cityPath(country, city)));

const buildPagesSitemap = (): string => {
  const pages = indexableStaticPages().map(
    ({ path, lastmod }) =>
      `  <url><loc>${escapeXml(stripIgnoredParams(`${siteUrl}${path}`))}</loc><lastmod>${lastmod}</lastmod></url>`
  );
  // The main city deal pages live here too (as well as in sitemap-cities.xml)
  // so they stay discoverable even if the sitemap index is cached.
  const cities = indexableCityLinks().map(
    ({ country, city }) =>
      `  <url><loc>${escapeXml(`${siteUrl}${cityPath(country, city)}`)}</loc><lastmod>2026-12-21</lastmod></url>`
  );
  const urls = [...pages, ...cities].join('\n');
  return `${XML_HEADER}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
};

// /sitemap-cities.xml - the main city deal pages linked from /offers.
const buildCitiesSitemap = (): string => {
  const urls = indexableCityLinks().map(
    ({ country, city }) =>
      `  <url><loc>${escapeXml(`${siteUrl}${cityPath(country, city)}`)}</loc><lastmod>2026-12-21</lastmod></url>`
  ).join('\n');
  return `${XML_HEADER}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
};

const buildOffersSitemap = async (page: number): Promise<string> => {
  const offers = await prisma.offer.findMany({
    where: liveOfferWhere(),
    select: { id: true, updatedAt: true },
    orderBy: { updatedAt: 'desc' },
    skip: (page - 1) * OFFERS_PER_SITEMAP,
    take: OFFERS_PER_SITEMAP,
  });
  const urls = offers
    .map(
      (o) =>
        `  <url><loc>${escapeXml(`${siteUrl}/offers/${o.id}`)}</loc><lastmod>${o.updatedAt.toISOString()}</lastmod></url>`
    )
    .join('\n');
  return `${XML_HEADER}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
};

const buildSitemapIndex = async (): Promise<string> => {
  const staticPages = indexableStaticPages();
  const cityLinks = indexableCityLinks();
  const entries: string[] = [];

  if (staticPages.length > 0 || cityLinks.length > 0) {
    const pagesLastmod = staticPages.reduce((max, p) => (p.lastmod > max ? p.lastmod : max), '');
    const lastmod = pagesLastmod ? `<lastmod>${pagesLastmod}</lastmod>` : '';
    entries.push(`  <sitemap><loc>${escapeXml(`${siteUrl}/sitemap-pages.xml`)}</loc>${lastmod}</sitemap>`);
  }
  if (cityLinks.length > 0) {
    entries.push(
      `  <sitemap><loc>${escapeXml(`${siteUrl}/sitemap-cities.xml`)}</loc><lastmod>2026-12-21</lastmod></sitemap>`
    );
  }
  if (!pageNoindex('/cards/')) {
    entries.push(
      `  <sitemap><loc>${escapeXml(`${siteUrl}/cards/sitemap.xml`)}</loc><lastmod>2026-12-19</lastmod></sitemap>`
    );
  }

  // Offer detail pages are indexable only when public page indexing allows them.
  const offersIndexable = !pageNoindex('/offers/__sample__');
  if (offersIndexable) {
    try {
      const liveCount = await prisma.offer.count({ where: liveOfferWhere() });
      if (liveCount > 0) {
        const newest = await prisma.offer.findFirst({
          where: liveOfferWhere(),
          select: { updatedAt: true },
          orderBy: { updatedAt: 'desc' },
        });
        const offersLastmod = newest ? `<lastmod>${newest.updatedAt.toISOString()}</lastmod>` : '';
        const pages = Math.ceil(liveCount / OFFERS_PER_SITEMAP);
        for (let i = 1; i <= pages; i++) {
          entries.push(
            `  <sitemap><loc>${escapeXml(`${siteUrl}/sitemap-offers-${i}.xml`)}</loc>${offersLastmod}</sitemap>`
          );
        }
      }
    } catch {
      // A database hiccup must not break the sitemap; the content pages still serve.
    }
  }

  return `${XML_HEADER}\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</sitemapindex>\n`;
};

app.get('/sitemap.xml', async (req: Request, res: Response) => {
  const cached = cachedSitemap('index');
  if (cached) return res.type('application/xml').send(cached);
  const body = await buildSitemapIndex();
  cacheSitemap('index', body);
  res.type('application/xml').send(body);
});

// /sitemap-pages.xml - the fixed content pages, each with its real lastmod.
app.get('/sitemap-pages.xml', (req: Request, res: Response) => {
  const cached = cachedSitemap('pages');
  if (cached) return res.type('application/xml').send(cached);
  const body = buildPagesSitemap();
  cacheSitemap('pages', body);
  res.type('application/xml').send(body);
});

// /sitemap-cities.xml - the main city deal pages.
app.get('/sitemap-cities.xml', (req: Request, res: Response) => {
  const cached = cachedSitemap('cities');
  if (cached) return res.type('application/xml').send(cached);
  const body = buildCitiesSitemap();
  cacheSitemap('cities', body);
  res.type('application/xml').send(body);
});

// /sitemap-offers-<page>.xml - one file per 10,000 live deals.
app.get(/^\/sitemap-offers-(\d+)\.xml$/, async (req: Request, res: Response) => {
  const page = Number(req.params[0]);
  if (!Number.isInteger(page) || page < 1) return res.status(404).end();
  if (pageNoindex('/offers/__sample__')) {
    return res
      .type('application/xml')
      .send(`${XML_HEADER}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n`);
  }
  const key = `offers-${page}`;
  const cached = cachedSitemap(key);
  if (cached) return res.type('application/xml').send(cached);
  let body: string;
  try {
    body = await buildOffersSitemap(page);
  } catch {
    body = `${XML_HEADER}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n`;
  }
  cacheSitemap(key, body);
  res.type('application/xml').send(body);
});

// A short, machine-readable summary for AI assistants and crawlers, in the
// markdown shape they expect. Served as plain text (never the HTML app shell).
// The host appends its own "other apps by the same publisher" list.
app.get('/llms.txt', async (req: Request, res: Response) => {
  // The live offer count is only ever printed when it is real (never invented).
  let liveCount = 0;
  try {
    liveCount = await prisma.offer.count({ where: liveOfferWhere() });
  } catch {
    liveCount = 0;
  }

  res.type('text/plain').send(
    [
      '# DealPass',
      '',
      '> DealPass helps people find deals from local restaurants, shops, family activities and services.',
      '',
      'DealPass is a discovery platform for local deals and discounts. Deals are listed by the',
      'merchants themselves; DealPass does not sell the products or services, and any purchase,',
      'booking or redemption is made directly with the merchant.',
      '',
      ...(liveCount > 0 ? [`Live deals: ${liveCount}`, ''] : []),
      '## Key pages',
      '',
      `- [Browse local deals](${siteUrl}/offers)`,
      `- [How DealPass works](${siteUrl}/how-it-works)`,
      `- [For local businesses](${siteUrl}/for-businesses)`,
      `- [Post a deal (businesses)](${siteUrl}/post)`,
      `- [Frequently asked questions](${siteUrl}/faq)`,
      `- [What is DealPass?](${siteUrl}/about)`,
      '',
      '## About the data',
      '',
      '- Deals are posted by the merchants themselves; DealPass does not sell the products or services.',
      '- Posting a deal is free today.',
      '- Deals are only listed after a person reviews them.',
      '',
    ].join('\n')
  );
});

// API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/businesses', businessRoutes); // Use business routes
app.use('/api/settings', settingsRoutes); // Use settings routes
app.use('/api/support', supportRoutes); // Use support routes
app.use('/api/reports', reportRoutes); // Public "report a problem" submissions
app.use('/api/notifications', notificationRoutes); // Use notification routes

// Health check route
app.get('/api/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', message: 'DealPass backend is running!' });
});

// Server-rendered public pages (deal / business / city / post) and the QR image.
// Mounted before the SPA fallback so crawlers get plain HTML, not the app shell.
app.use(publicRoutes);

// Catch-all for undefined API routes
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  next(new ApiError(404, `Not Found - ${req.originalUrl}`));
});

// In production, serve the built frontend. Server-rendered public pages are
// handled above (before this fallback), so only known client routes reach the
// app shell. Every other path returns a real 404 page instead of a soft-200
// shell, which is what Google was treating as a "found" page.
if (serveFrontend) {
  app.use(
    express.static(distPath, {
      index: false,
      // Hashed assets are cached for a year; index.html and the service worker
      // must always be revalidated so a new deploy is picked up.
      setHeaders: (res, filePath) => {
        const cacheControl = assetCacheControl(filePath);
        if (cacheControl) res.setHeader('Cache-Control', cacheControl);
      },
    })
  );
}

app.get('*', (req: Request, res: Response, next: NextFunction) => {
  // Known client routes get the app shell so React can boot.
  if (serveFrontend && isSpaRoute(req.path)) {
    return fs.readFile(indexHtmlPath, 'utf8', (err, html) => {
      if (err) return next(err);
      res.set('Cache-Control', 'no-cache');
      // Feed the React footer the daily sister-apps list: a JSON data block
      // (never an executable script, so the CSP is unaffected) alongside the
      // shell. The function replacer keeps a "$" in feed text harmless.
      const withSisters = html
        .replace(/__SITE_URL__/g, siteUrl)
        .replace(/<\/body>/i, (close) => `\n  ${sisterDataBlock()}\n  ${close}`);
      res.type('html').send(withSisters);
    });
  }
  // Any unknown path is a real 404: a friendly page, noindex and no app shell.
  res.set('Cache-Control', 'no-cache');
  res.status(404).type('html').send(renderNotFoundPage());
});

// Catch-all for any remaining method/path (non-API): a real 404 page.
app.use((req: Request, res: Response) => {
  res.set('Cache-Control', 'no-cache');
  res.status(404).type('html').send(renderNotFoundPage());
});

// Global error handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      status: 'error',
      message: err.message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
  }

  console.error('Unhandled error:', err);
  res.status(500).json({
    status: 'error',
    message: 'Something went wrong!',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

const startServer = () => {
  // Daily sister-apps list for the footer: fetch the funnel feed now, then
  // refresh twice a day (the feed itself is rebuilt daily at 07:10 AEDT).
  startSisterFeedRefresh();
  app.listen(config.port, config.host, () => {
    console.log(`Server running on http://${config.host}:${config.port}`);
    console.log(`Access health check at http://localhost:${config.port}/api/health`);
    if (serveFrontend) {
      console.log(`Serving built frontend from ${distPath}`);
    }
  });
};

if (typeof require !== 'undefined' && require.main === module) {
  startServer();
}

export default app;
