import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { config } from './config';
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

app.get('/sitemap.xml', (req: Request, res: Response) => {
  const staticPaths = ['/', '/offers', '/about', '/terms', '/privacy', '/contact', '/agent-program', '/faq', '/llms.txt', '/login', '/signup'];
  const urls = staticPaths
    .map((p) => `  <url><loc>${siteUrl}${p}</loc></url>`)
    .join('\n');
  res
    .type('application/xml')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
    );
});

// A short, machine-readable summary for AI assistants and crawlers. Served as
// plain text (never the HTML app shell) and left open to crawlers.
app.get('/llms.txt', (req: Request, res: Response) => {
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

// In production, serve the built frontend and fall back to index.html for SPA routes.
// The SITE_URL placeholder in index.html is replaced at runtime so canonical/OG
// links stay in sync with the SITE_URL environment variable.
if (serveFrontend) {
  app.use(
    express.static(distPath, {
      index: false,
      // The service worker (and its registration helper) must always be
      // revalidated, otherwise a new deploy can get stuck on an old version.
      setHeaders: (res, filePath) => {
        const base = path.basename(filePath);
        if (base === 'sw.js' || base === 'registerSW.js' || base === 'manifest.webmanifest') {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );

  app.get('*', (req: Request, res: Response, next: NextFunction) => {
    fs.readFile(indexHtmlPath, 'utf8', (err, html) => {
      if (err) return next(err);
      const withSiteUrl = html.replace(/__SITE_URL__/g, siteUrl);
      res.type('html').send(withSiteUrl);
    });
  });
}

// Catch-all for undefined routes (when no frontend build is present)
app.use((req: Request, res: Response, next: NextFunction) => {
  next(new ApiError(404, `Not Found - ${req.originalUrl}`));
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
