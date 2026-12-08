import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { config } from './config';
import prisma from './prisma';
import { renderNotFoundPage } from './public/render';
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
  '/partner-resources',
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

// SEO: robots.txt and sitemap.xml are generated from SITE_URL
app.get('/robots.txt', (req: Request, res: Response) => {
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', async (req: Request, res: Response) => {
  const staticPaths = ['/', '/offers', '/post', '/about', '/terms', '/privacy', '/contact', '/agent-program', '/faq', '/llms.txt', '/login', '/signup'];
  const urls = staticPaths
    .map((p) => `  <url><loc>${siteUrl}${p}</loc></url>`)
    .join('\n');

  // Every live offer gets its own page, with a real lastmod taken from the row.
  let offerUrls = '';
  try {
    const offers = await prisma.offer.findMany({
      where: liveOfferWhere(),
      select: { id: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 5000,
    });
    offerUrls = offers
      .map(
        (o) =>
          `  <url><loc>${siteUrl}/offers/${o.id}</loc><lastmod>${o.updatedAt.toISOString()}</lastmod></url>`
      )
      .join('\n');
  } catch {
    // A database hiccup must not break the sitemap; the static pages still serve.
  }

  res
    .type('application/xml')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}${
        offerUrls ? `\n${offerUrls}` : ''
      }\n</urlset>\n`
    );
});

// A short, machine-readable summary for AI assistants and crawlers. Served as
// plain text (never the HTML app shell) and left open to crawlers.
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
      'DealPass is a discovery platform for local deals and discounts. It helps people find',
      'offers from local restaurants, shops, family activities and services, and helps small',
      'local businesses reach nearby customers.',
      '',
      'Deals are listed by the merchants themselves. DealPass does not sell the products or',
      'services: any purchase, booking or redemption is made directly with the merchant.',
      '',
      ...(liveCount > 0 ? [`Live deals: ${liveCount}`, ''] : []),
      `Website: ${siteUrl}`,
      `Deals: ${siteUrl}/offers`,
      `FAQ: ${siteUrl}/faq`,
      `Post a deal (businesses): ${siteUrl}/post`,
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
      res.type('html').send(html.replace(/__SITE_URL__/g, siteUrl));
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
