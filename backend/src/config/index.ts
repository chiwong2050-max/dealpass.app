import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from the project-root .env file.
// This file resolves to backend/src/config (dev) or backend/dist/config (build),
// so the project root is three levels up.
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const port = Number(process.env.PORT) || 3000;
// Bind to 127.0.0.1 by default; a reverse proxy (nginx) forwards public traffic.
// Set HOST=0.0.0.0 only if you intentionally want to expose the app directly.
const host = process.env.HOST || '127.0.0.1';

// Server-rendered public pages (deal / business / city / post) stay out of search
// results until this flag is switched on. Defaults to off.
const publicPagesIndexing = process.env.PUBLIC_PAGES_INDEXING === 'true';

// Global switch (default off). While off, every page behaves exactly as before.
// When on, ONLY the five named content pages (home, /about, /faq, /how-it-works
// and /post) become index,follow and are listed in the sitemap; /offers and every
// search, filter or private page stay noindex. Set this only after the owner
// approves. Public variable name: INDEX_PUBLIC_PAGES.
const indexPublicPages = process.env.INDEX_PUBLIC_PAGES === 'true';

export const config = {
  port,
  host,
  jwtSecret: process.env.JWT_SECRET,
  geminiApiKey: process.env.GEMINI_API_KEY,
  databaseUrl: process.env.DATABASE_URL,
  // Public site URL used for canonical links, sitemap.xml and robots.txt.
  siteUrl: process.env.SITE_URL || `http://localhost:${port}`,
  // When false, every server-rendered public page emits <meta name="robots" content="noindex">.
  publicPagesIndexing,
  // Scoped indexing switch for the five named content pages. Off by default.
  indexPublicPages,
  // IndexNow key. Optional: when set (and indexing is on) page changes are sent
  // to IndexNow. The matching key file is served by the host at
  // https://<site>/<key>.txt; the app never creates it. Never hardcode a value.
  indexnowKey: process.env.INDEXNOW_KEY,
};

// Validate essential environment variables
if (!config.jwtSecret) {
  console.error('ERROR: JWT_SECRET is not set in .env file. This is a critical security requirement.');
  process.exit(1);
}
if (!config.databaseUrl) {
  console.error('ERROR: DATABASE_URL is not set in .env file.');
  process.exit(1);
}
