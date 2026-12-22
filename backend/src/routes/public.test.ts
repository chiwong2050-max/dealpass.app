// Ensure the isolated test database / config are set before the app module
// (and its Prisma client) is imported.
import '../test/setup';
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import app, { assetCacheControl } from '../app';
import { renderHomePage } from '../public/render';
import { CITY_LINKS } from '../public/cities';
import { config } from '../config';
import prisma from '../prisma';
import { indexNowReady, notifyIndexNow } from '../utils/indexnow';

// Acceptance tests for the server-rendered public pages and the posting flow.
// They exercise the real Express app through supertest against an isolated
// SQLite database created by the vitest global setup (see src/test/globalSetup.ts).

const NOINDEX = 'name="robots" content="noindex"';
const DAY = 24 * 60 * 60 * 1000;

// Mirrors the formatter used by the renderer so the assertion is stable
// regardless of the timezone the tests happen to run in.
const formatDate = (date: Date): string =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);

const suffix = Math.random().toString(36).slice(2, 10);

let ownerId = '';
let businessId = '';
let approvedOfferId = '';
let expiredOfferId = '';
let pendingOfferId = '';
const approvedSlug = `two-for-one-coffee-${suffix}`;
const expiredSlug = `expired-coffee-${suffix}`;
const pendingSlug = `pending-coffee-${suffix}`;
const approvedTitle = 'Two for one coffee';
const expiredTitle = 'Old winter warmer';
const approvedValidTo = new Date(Date.now() + 30 * DAY);

const offerBase = {
  country: 'AU',
  city: 'Bendigo',
  currency: 'AUD',
  timezone: 'Australia/Melbourne',
  creditCost: 1,
  primaryPromotionTypeCode: 'DEAL',
};

beforeAll(async () => {
  const owner = await prisma.user.create({
    data: {
      email: `owner-${suffix}@dealpass.test`,
      passwordHash: 'not-a-real-hash',
      name: "Joe's Cafe",
      role: 'BUSINESS_OWNER',
      referralCode: `OWN${suffix.toUpperCase()}`,
    },
  });
  ownerId = owner.id;

  const business = await prisma.business.create({
    data: {
      ownerUserId: owner.id,
      legalName: "Joe's Cafe Pty Ltd",
      tradingName: "Joe's Cafe",
      description: 'A family cafe in the heart of Bendigo serving breakfast and lunch.',
      city: 'Bendigo',
      country: 'AU',
      currency: 'AUD',
      timezone: 'Australia/Melbourne',
      email: owner.email,
      categoryTags: '',
      status: 'ACTIVE',
    },
  });
  businessId = business.id;

  const approved = await prisma.offer.create({
    data: {
      ...offerBase,
      businessId: business.id,
      title: approvedTitle,
      shortDescription: 'Buy one coffee and get a second one free, every weekday.',
      status: 'ACTIVE',
      validFrom: new Date(Date.now() - DAY),
      validTo: approvedValidTo,
      publicUrlSlug: approvedSlug,
      discountDetails: JSON.stringify({ offerValue: '2 for 1' }),
      eligibilityDetails: JSON.stringify(['One per customer', 'Weekdays only']),
    },
  });
  approvedOfferId = approved.id;

  // Expired but still ACTIVE (we keep expired deals, we just show them as expired).
  const expired = await prisma.offer.create({
    data: {
      ...offerBase,
      businessId: business.id,
      title: expiredTitle,
      shortDescription: 'A past deal that has now finished.',
      status: 'ACTIVE',
      validFrom: new Date(Date.now() - 60 * DAY),
      validTo: new Date(Date.now() - DAY),
      publicUrlSlug: expiredSlug,
    },
  });
  expiredOfferId = expired.id;

  // Still in the moderation queue: must never be publicly visible.
  const pending = await prisma.offer.create({
    data: {
      ...offerBase,
      businessId: business.id,
      title: 'Pending coffee deal',
      shortDescription: 'Waiting for review and should not be public yet.',
      status: 'PENDING_MODERATION',
      validFrom: new Date(Date.now() - DAY),
      validTo: new Date(Date.now() + 30 * DAY),
      publicUrlSlug: pendingSlug,
    },
  });
  pendingOfferId = pending.id;
});

afterAll(async () => {
  await prisma.offer.deleteMany({
    where: { publicUrlSlug: { in: [approvedSlug, expiredSlug, pendingSlug] } },
  });
  if (businessId) await prisma.business.deleteMany({ where: { id: businessId } });
  if (ownerId) await prisma.user.deleteMany({ where: { id: ownerId } });
  await prisma.$disconnect();
});

describe('GET /deal/:slugId', () => {
  it('renders an approved deal as plain HTML with title, expiry and og:title, without JS', async () => {
    const res = await request(app).get(`/deal/${approvedSlug}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain(approvedTitle);
    expect(res.text).toContain(formatDate(approvedValidTo));
    expect(res.text).toContain('property="og:title"');
    expect(res.text).toContain('Save to my pass');
    // No SPA bundle until the visitor taps "Save": the only scripts allowed on
    // the page are the JSON-LD structured-data blocks.
    expect(res.text).not.toMatch(/<script(?![^>]*type="application\/ld\+json")/);
    expect(Buffer.byteLength(res.text, 'utf8')).toBeLessThan(50 * 1024);
  });

  it('marks an expired deal as expired and noindex, and keeps it online', async () => {
    const res = await request(app).get(`/deal/${expiredSlug}`);

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/expired/i);
    expect(res.text).toContain(NOINDEX);
  });

  it('does not expose deals that are still pending moderation', async () => {
    const res = await request(app).get(`/deal/${pendingSlug}`);
    expect(res.status).toBe(404);
  });
});

describe('GET /deals/:country/:city', () => {
  it('shows an honest empty state and a post link when there are no deals', async () => {
    const res = await request(app).get('/deals/US/Nowhereville');

    expect(res.status).toBe(200);
    expect(res.text).toContain('No deals here yet.');
    expect(res.text).toContain('Are you a local business? Post a free deal');
    // Zero fake items are listed.
    expect(res.text).not.toContain('class="row"');
  });

  it('lists live approved deals for the area', async () => {
    const res = await request(app).get('/deals/AU/Bendigo');

    expect(res.status).toBe(200);
    expect(res.text).toContain(approvedTitle);
    expect(res.text).toContain('class="row"');
    // Expired and pending deals never show up in the list.
    expect(res.text).not.toContain(expiredTitle);
  });
});

describe('GET /post (prefill)', () => {
  it('prefills safely, escaping the submitted values', async () => {
    const res = await request(app)
      .get('/post')
      .query({ name: "Joe's Cafe", city: 'Bendigo' });

    expect(res.status).toBe(200);
    expect(res.text).toContain('value="Joe&#39;s Cafe"');
    expect(res.text).toContain('value="Bendigo"');
  });

  it('escapes prefilled values so they cannot inject markup', async () => {
    const res = await request(app)
      .get('/post')
      .query({ name: '<script>alert(1)</script>' });

    expect(res.status).toBe(200);
    expect(res.text).toContain('&lt;script&gt;');
    expect(res.text).not.toContain('<script>alert(1)');
  });
});

describe('POST /post', () => {
  it('queues a submitted deal for moderation and emails a sign-in link', async () => {
    const res = await request(app)
      .post('/post')
      .type('form')
      .send({
        email: `poster-${suffix}@dealpass.test`,
        businessName: 'Bendigo Bakery',
        city: 'Bendigo',
        country: 'AU',
        title: 'Free pastry with any coffee',
        whatYouGet: 'Buy any coffee and choose a free pastry from the counter.',
        offerValue: 'Free pastry',
        expiry: '2030-01-31',
      });

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/in review/i);

    const created = await prisma.offer.findFirst({
      where: { title: 'Free Pastry With Any Coffee' },
      orderBy: { createdAt: 'desc' },
    });
    expect(created?.status).toBe('PENDING_MODERATION');

    if (created) await prisma.offer.delete({ where: { id: created.id } });
    if (created) await prisma.business.deleteMany({ where: { id: created.businessId } });
    await prisma.user.deleteMany({ where: { email: `poster-${suffix}@dealpass.test` } });
  });
});

describe('GET /qr/:slug.png', () => {
  it('returns a PNG for an approved deal', async () => {
    const res = await request(app).get(`/qr/${approvedSlug}.png`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/image\/png/);
  });

  it('returns 404 for a deal that is still pending', async () => {
    const res = await request(app).get(`/qr/${pendingSlug}.png`);
    expect(res.status).toBe(404);
  });
});

describe('indexing is off while PUBLIC_PAGES_INDEXING=false', () => {
  it('emits noindex on every public page', async () => {
    const [deal, biz, city, post] = await Promise.all([
      request(app).get(`/deal/${approvedSlug}`),
      request(app).get(`/biz/${businessId}`),
      request(app).get('/deals/AU/Bendigo'),
      request(app).get('/post'),
    ]);

    for (const res of [deal, biz, city, post]) {
      expect(res.status).toBe(200);
      expect(res.text).toContain(NOINDEX);
    }
  });
});

describe('GET /biz/:slug', () => {
  it('renders the business page with its live deals', async () => {
    const res = await request(app).get(`/biz/${businessId}`);

    expect(res.status).toBe(200);
    // The business name is HTML-escaped in the rendered output.
    expect(res.text).toContain('Joe&#39;s Cafe');
    expect(res.text).toContain(approvedTitle);
  });
});

describe('server-rendered public pages', () => {
  it('home has a real h1 and the plain description in the raw HTML', async () => {
    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('<h1>Post your first deal free</h1>');
    expect(res.text).toContain('DealPass does not sell anything');
    // Exactly one h1 on the page.
    expect(res.text.match(/<h1>/g)?.length).toBe(1);
  });

  it('/offers has one h1 and a location box that does not rely on the device', async () => {
    const res = await request(app).get('/offers');

    expect(res.status).toBe(200);
    expect(res.text).toContain('<h1>Local deals near you</h1>');
    expect(res.text).toContain('name="location"');
    expect(res.text).toContain('Type your suburb or postcode');
    expect(res.text.match(/<h1>/g)?.length).toBe(1);
  });

  it('/offers explains how to find a deal near you and keeps the city links', async () => {
    const res = await request(app).get('/offers');

    expect(res.status).toBe(200);
    expect(res.text).toContain('How to find deals near you');
    expect(res.text).toContain('Deals by city');
  });

  it('/post links the listing policy and gives approval tips', async () => {
    const res = await request(app).get('/post');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Tips for a deal that gets approved');
    expect(res.text).toContain('href="/listing-policy/"');
  });

  it('/listing-policy/ is server-rendered with an absolute canonical and social tags', async () => {
    const res = await request(app).get('/listing-policy/');

    expect(res.status).toBe(200);
    expect(res.text).toContain('<h1>What we can&#39;t list</h1>');
    expect(res.text).toContain('<link rel="canonical" href="https://dealpass.test/listing-policy/" />');
    expect(res.text).toContain('property="og:title"');
    expect(res.text).toContain('property="og:description"');
    expect(res.text).toContain('property="og:url" content="https://dealpass.test/listing-policy/"');
    expect(res.text).toContain('property="og:image"');
    expect(res.text).toContain('property="og:image:alt"');
    expect(res.text).toContain('name="twitter:card"');
    // A visible breadcrumb and its matching BreadcrumbList structured data.
    expect(res.text).toContain('aria-label="Breadcrumb"');
    expect(res.text).toContain('<a href="https://dealpass.test/">Home</a>');
    expect(res.text).toContain('<span aria-current="page">What we can&#39;t list</span>');
    expect(res.text).toContain('"@type":"BreadcrumbList"');
    // Standalone HTML: this page must not boot the SPA shell.
    expect(res.text).not.toContain('id="root"');
  });

  it('server-renders the about page with its heading', async () => {
    const res = await request(app).get('/about');

    expect(res.status).toBe(200);
    expect(res.text).toContain('<h1>What is DealPass?</h1>');
  });

  it('server-renders /partner-resources with its own title, canonical and one h1', async () => {
    const res = await request(app).get('/partner-resources');

    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>DealPass partner resources for local businesses</title>');
    expect(res.text).toContain(
      '<link rel="canonical" href="https://dealpass.test/partner-resources" />'
    );
    expect(res.text).toContain('<h1>Partner Sales Kit</h1>');
    // The real scripts from the React page are in the raw HTML.
    expect(res.text).toContain('The core DealPass pitch');
    expect(res.text).toContain('Cold walk-in script');
    expect(res.text.match(/<h1>/g)?.length).toBe(1);
  });

  it('emits exactly one title, description and canonical per page', async () => {
    const res = await request(app).get('/about');

    expect(res.text.match(/<title>/gi)?.length).toBe(1);
    expect(res.text.match(/name="description"/gi)?.length).toBe(1);
    expect(res.text.match(/rel="canonical"/gi)?.length).toBe(1);
  });

  it('shows an h1 and the honest empty state on the home page when there are no offers', () => {
    // The shared test DB always has a live offer, so this covers the "no deals
    // yet" case by rendering the home page with an empty offer list.
    const html = renderHomePage({
      meta: {
        title: 'Post your first deal free - DealPass',
        description: 'Local businesses post a deal free.',
        canonical: 'https://dealpass.test/',
        noindex: true,
      },
      offers: [],
    });

    expect(html).toContain('<h1>Post your first deal free</h1>');
    expect(html).toContain('No deals here yet.');
    expect(html).toContain('Post a deal');
    // It never invents placeholder deals (no deal rows are rendered).
    expect(html).not.toContain('class="dp-offer"');
  });
});

describe('real 404s', () => {
  it('returns 404 with noindex and no app shell for an unknown path', async () => {
    const res = await request(app).get('/zzz-nope-123');

    expect(res.status).toBe(404);
    expect(res.text).toContain('<h1>Page not found</h1>');
    expect(res.text).toContain(NOINDEX);
    // A real page, not the SPA shell.
    expect(res.text).not.toContain('id="root"');
    expect(res.text).toContain('href="/offers"');
    expect(res.text).toContain('href="/post"');
  });
});

describe('GET /offers/:id', () => {
  it('renders a real offer page with Offer structured data and a save action', async () => {
    const res = await request(app).get(`/offers/${approvedOfferId}`);

    expect(res.status).toBe(200);
    expect(res.text).toContain(`<h1>${approvedTitle}</h1>`);
    expect(res.text).toContain('"@type":"Offer"');
    expect(res.text).toContain('Save to my pass');
    expect(res.text).toContain('Report a problem');
  });

  it('keeps an expired offer online but marked as ended and noindex', async () => {
    const res = await request(app).get(`/offers/${expiredSlug}`);

    expect(res.status).toBe(200);
    expect(res.text).toContain('This deal has ended');
    expect(res.text).toContain(NOINDEX);
  });

  it('404s an offer that is still pending moderation', async () => {
    const res = await request(app).get(`/offers/${pendingSlug}`);
    expect(res.status).toBe(404);
  });
});

// SEO doctor 2026-12-11: JSON-LD that fits each page type. Every page carries a
// BreadcrumbList, plus ItemList / LocalBusiness / Place / Offer / FAQPage only
// where the content really is that. No ratings or review scores anywhere.
describe('structured data (JSON-LD)', () => {
  const jsonLdBlocks = (html: string): any[] =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1])
    );

  const typesOf = (html: string): string[] => {
    const types: string[] = [];
    const collect = (value: any): void => {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) {
        value.forEach(collect);
        return;
      }
      if (typeof value['@type'] === 'string') types.push(value['@type']);
      if (Array.isArray(value['@graph'])) value['@graph'].forEach(collect);
    };
    jsonLdBlocks(html).forEach(collect);
    return types;
  };

  const sampledPaths = () => [
    '/',
    '/offers',
    `/offers/${approvedOfferId}`,
    `/deal/${approvedSlug}`,
    `/biz/${businessId}`,
    '/deals/AU/Bendigo',
    '/faq',
    '/partner-resources',
    '/listing-policy/',
  ];

  it('embeds valid, parseable JSON-LD with a BreadcrumbList on every sampled page', async () => {
    for (const path of sampledPaths()) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(200);

      // JSON.parse throws if any block is malformed, so this validates it.
      const blocks = jsonLdBlocks(res.text);
      expect(blocks.length, path).toBeGreaterThan(0);
      for (const block of blocks) {
        expect(block['@context'], path).toBe('https://schema.org');
      }
      expect(typesOf(res.text), path).toContain('BreadcrumbList');
    }
  });

  it('uses the schema that matches each page type', async () => {
    const home = await request(app).get('/');
    expect(typesOf(home.text)).toContain('WebSite');
    expect(typesOf(home.text)).toContain('ItemList');

    const offers = await request(app).get('/offers');
    expect(typesOf(offers.text)).toContain('ItemList');

    const offer = await request(app).get(`/offers/${approvedOfferId}`);
    expect(typesOf(offer.text)).toContain('Offer');
    expect(typesOf(offer.text)).toContain('LocalBusiness');

    const deal = await request(app).get(`/deal/${approvedSlug}`);
    expect(typesOf(deal.text)).toContain('Offer');

    const biz = await request(app).get(`/biz/${businessId}`);
    expect(typesOf(biz.text)).toContain('LocalBusiness');

    const city = await request(app).get('/deals/AU/Bendigo');
    expect(typesOf(city.text)).toContain('Place');

    const faq = await request(app).get('/faq');
    expect(typesOf(faq.text)).toContain('FAQPage');

    const partner = await request(app).get('/partner-resources');
    expect(typesOf(partner.text)).toContain('FAQPage');
  });

  it('never emits ratings or review scores (there are none to prove)', async () => {
    for (const path of ['/', `/offers/${approvedOfferId}`, `/deal/${approvedSlug}`, '/faq']) {
      const res = await request(app).get(path);
      expect(res.text, path).not.toContain('aggregateRating');
      expect(res.text, path).not.toContain('reviewCount');
      expect(res.text, path).not.toContain('ratingValue');
    }
  });

  it('keeps a BreadcrumbList on an expired deal page but drops the Offer schema', async () => {
    const res = await request(app).get(`/deal/${expiredSlug}`);
    const types = typesOf(res.text);
    expect(types).toContain('BreadcrumbList');
    expect(types).not.toContain('Offer');
  });
});

// AdSense readiness (13 Dec 2026): the legal pages must carry the required
// wording in the server HTML (no JavaScript needed), and every page must link
// to the legal pages in a discreet footer.
describe('AdSense readiness content', () => {
  const textOf = (html: string): string =>
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
  const wordCount = (html: string): number => textOf(html).split(' ').filter(Boolean).length;

  it('/privacy has an "Advertising and cookies" section with AdSense, opt-out links and EEA wording', async () => {
    const res = await request(app).get('/privacy');
    expect(res.status).toBe(200);
    const text = textOf(res.text);
    expect(text).toContain('Advertising and cookies');
    expect(text).toContain('AdSense');
    expect(text).toContain('adssettings.google.com');
    expect(text).toContain('aboutads.info');
    expect(text).toContain('EEA');
  });

  it('/about is at least 250 words', async () => {
    const res = await request(app).get('/about');
    expect(res.status).toBe(200);
    expect(wordCount(res.text)).toBeGreaterThanOrEqual(250);
  });

  it('/contact is at least 150 words', async () => {
    const res = await request(app).get('/contact');
    expect(res.status).toBe(200);
    expect(wordCount(res.text)).toBeGreaterThanOrEqual(150);
  });

  it('every page has a discreet footer linking to About, Contact, Privacy and Terms', async () => {
    for (const path of ['/', '/offers', '/privacy', '/about', '/contact', '/terms', '/faq']) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(200);
      expect(res.text, path).toContain('href="/about"');
      expect(res.text, path).toContain('href="/contact"');
      expect(res.text, path).toContain('href="/privacy"');
      expect(res.text, path).toContain('href="/terms"');
    }
  });
});

describe('sitemap', () => {
  it('serves a sitemap index that points at the child sitemaps', async () => {
    const res = await request(app).get('/sitemap.xml');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/xml/);
    expect(res.text).toContain('<sitemapindex');
    expect(res.text).toContain('https://dealpass.test/sitemap-pages.xml');
    expect(res.text).toContain('https://dealpass.test/cards/sitemap.xml');
    // A live offer exists in the shared test DB, so an offers sitemap is listed.
    expect(res.text).toContain('https://dealpass.test/sitemap-offers-1.xml');
  });

  it('lists the content pages, each with a real lastmod (never today for all)', async () => {
    const res = await request(app).get('/sitemap-pages.xml');

    expect(res.status).toBe(200);
    expect(res.text).toContain('<urlset');
    expect(res.text).toContain('https://dealpass.test/post');
    expect(res.text).toContain('https://dealpass.test/faq');
    expect(res.text).toContain('https://dealpass.test/how-it-works');
    for (const path of [
      '/contact',
      '/privacy',
      '/terms',
      '/offers',
      '/for-businesses',
      '/partner-resources',
      '/listing-policy/',
      '/cards/',
    ]) {
      expect(res.text).toContain(`<loc>https://dealpass.test${path}</loc>`);
    }
    // The main city deal pages are listed too, so they stay discoverable.
    expect(res.text).toContain('<loc>https://dealpass.test/deals/Australia/Melbourne</loc>');
    // Private / account pages never belong in the public sitemap.
    for (const path of ['/login', '/signup', '/admin/', '/profile']) {
      expect(res.text).not.toContain(`https://dealpass.test${path}`);
    }
    // No tracking parameters ever appear in the sitemap.
    expect(res.text).not.toContain('?ref=');
    expect(res.text).not.toContain('utm_');

    const lastmods = [...res.text.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
    // The fixed content pages plus the main city deal pages.
    expect(lastmods).toHaveLength(13 + CITY_LINKS.length);
    // Real content-change dates, not the same "today" stamped on every page.
    expect(new Set(lastmods).size).toBeGreaterThan(1);
    const today = new Date().toISOString().slice(0, 10);
    expect(lastmods.some((d) => d !== today)).toBe(true);
  });

  it('lists every live offer page with a real lastmod and leaves out the rest', async () => {
    const res = await request(app).get('/sitemap-offers-1.xml');

    expect(res.status).toBe(200);
    expect(res.text).toContain('<urlset');
    expect(res.text).toContain(`https://dealpass.test/offers/${approvedOfferId}`);
    expect(res.text).toContain('<lastmod>');
    // Only indexable, live pages: no pending or expired deals.
    expect(res.text).not.toContain(pendingOfferId);
    expect(res.text).not.toContain(expiredOfferId);
  });

  it('404s a nonsense offers sitemap page', async () => {
    const res = await request(app).get('/sitemap-offers-0.xml');
    expect(res.status).toBe(404);
  });
});

describe('IndexNow readiness', () => {
  it('stays inert until indexing is switched on, and never throws', () => {
    // PUBLIC_PAGES_INDEXING=false in the test env, so nothing is ever submitted.
    expect(indexNowReady()).toBe(false);
    expect(() => notifyIndexNow('/offers/example-id')).not.toThrow();
    expect(() => notifyIndexNow(['/offers/a', '/biz/b'])).not.toThrow();
  });
});

describe('caching', () => {
  it('caches hashed assets for a year and keeps HTML no-cache', () => {
    expect(assetCacheControl('/srv/app/dist/assets/index-V8pldxuJ.js')).toBe(
      'public, max-age=31536000, immutable'
    );
    expect(assetCacheControl('/srv/app/dist/assets/index-CBWJkog-.css')).toBe(
      'public, max-age=31536000, immutable'
    );
    expect(assetCacheControl('/srv/app/dist/index.html')).toBe('no-cache');
    expect(assetCacheControl('/srv/app/dist/sw.js')).toBe('no-cache');
    expect(assetCacheControl('/srv/app/dist/registerSW.js')).toBe('no-cache');
    expect(assetCacheControl('/srv/app/dist/logo.png')).toBeNull();
  });

  it('serves public pages cacheable at the edge (s-maxage) so crawlers get fast pages', async () => {
    const res = await request(app).get('/');
    expect(res.headers['cache-control']).toContain('s-maxage=');
    expect(res.headers['cache-control']).toContain('max-age=0');
  });

  it('never caches a page that echoes visitor input (/post)', async () => {
    const res = await request(app).get('/post');
    expect(res.headers['cache-control']).toBe('no-cache');
  });
});

describe('GET /post prefilled from support links (pf_ keys)', () => {
  it('fills the fields from the pf_ keys and escapes them', async () => {
    const res = await request(app).get('/post').query({
      pf_name: '<script>alert(1)</script>',
      pf_email: 'owner@example.com',
      pf_city: 'Bendigo',
      pf_web: 'https://example.com',
      pf_phone: '0400 000 000',
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('&lt;script&gt;');
    expect(res.text).not.toContain('<script>alert(1)');
    expect(res.text).toContain('value="owner@example.com"');
    expect(res.text).toContain('value="Bendigo"');
    expect(res.text).toContain('value="https://example.com"');
  });
});

describe('JOB 1 - clean URLs for tracking links', () => {
  it('keeps the canonical clean and the page noindex for /?ref=listnear', async () => {
    const res = await request(app).get('/').query({ ref: 'listnear' });

    expect(res.status).toBe(200);
    // The home page content is served, with a canonical to the clean URL.
    expect(res.text).toContain('<h1>Post your first deal free</h1>');
    expect(res.text).toContain('<link rel="canonical" href="https://dealpass.test/" />');
    // The tracking parameter never leaks into the canonical or og:url.
    expect(res.text).not.toContain('?ref=listnear');
    expect(res.text).not.toContain('og:url" content="https://dealpass.test/?ref');
    // Noindex is unchanged (the clean page is noindex today too).
    expect(res.text).toContain(NOINDEX);
  });

  it('does the same for utm_ parameters', async () => {
    const res = await request(app).get('/').query({ utm_source: 'newsletter', utm_medium: 'email' });

    expect(res.status).toBe(200);
    expect(res.text).toContain('<link rel="canonical" href="https://dealpass.test/" />');
    expect(res.text).not.toContain('utm_source');
  });
});

describe('robots.txt', () => {
  it('welcomes AI crawlers but keeps them out of parameters and private URLs', async () => {
    const res = await request(app).get('/robots.txt');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    for (const bot of ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'PerplexityBot', 'Applebot']) {
      expect(res.text).toContain(`User-agent: ${bot}`);
    }
    expect(res.text).toContain('User-agent: *');
    expect(res.text).toContain('Allow: /');
    expect(res.text).toContain('Disallow: /api/');
    expect(res.text).toContain('Disallow: /*?*ref=');
    expect(res.text).toContain('Disallow: /*?*utm_');
    expect(res.text).toContain('Disallow: /*?*page=');
    expect(res.text).toContain('Sitemap: https://dealpass.test/sitemap.xml');
    expect(res.text).toContain('Sitemap: https://dealpass.test/cards/sitemap.xml');
  });
});

// JOB 2 - the INDEX_PUBLIC_PAGES switch. The six known pages and their robots
// meta before (default: off) and after (switch on). Nothing but the five named
// pages is allowed to change.
const SIX_KNOWN_PAGES = ['/', '/offers', '/post', '/about', '/terms', '/contact'];
const FIVE_SWITCHED_PAGES = ['/', '/about', '/faq', '/how-it-works', '/post'];

describe('JOB 2 - INDEX_PUBLIC_PAGES switch', () => {
  const originalIndexPublicPages = config.indexPublicPages;
  const originalPublicPagesIndexing = config.publicPagesIndexing;

  afterEach(() => {
    config.indexPublicPages = originalIndexPublicPages;
    config.publicPagesIndexing = originalPublicPagesIndexing;
  });

  it('default (off): every known page still sends exactly the same robots meta as before', async () => {
    config.indexPublicPages = false;
    config.publicPagesIndexing = false;

    const results = await Promise.all(
      SIX_KNOWN_PAGES.map((path) => request(app).get(path))
    );

    const table = SIX_KNOWN_PAGES.map((path, i) => ({
      path,
      status: results[i].status,
      robots: results[i].text.includes(NOINDEX) ? 'noindex' : 'index,follow',
    }));

    // Every one of the six known pages is noindex in the default configuration.
    for (const row of table) {
      expect(row.status).toBe(200);
      expect(row.robots).toBe('noindex');
    }
    // Printed for the reviewer: before/after is identical while the switch is off.
    if (process.env.VITEST_VERBOSE_ROBOTS === 'true') console.table(table);
  });

  it('true: switches ONLY the five named pages to index,follow', async () => {
    config.indexPublicPages = true;
    config.publicPagesIndexing = false;

    for (const path of FIVE_SWITCHED_PAGES) {
      const res = await request(app).get(path);
      expect(res.status).toBe(200);
      expect(res.text).not.toContain(NOINDEX);
    }

    // /offers is explicitly NOT one of the five and must stay noindex.
    const offers = await request(app).get('/offers');
    expect(offers.text).toContain(NOINDEX);

    // Other pages that are not named stay noindex too.
    for (const path of ['/terms', '/contact', '/for-businesses']) {
      const res = await request(app).get(path);
      expect(res.text).toContain(NOINDEX);
    }
  });
});

// Hotfix: the FAQ page was indexable before the INDEX_PUBLIC_PAGES switch was
// added, so it must never get a noindex robots meta - whatever the switches say.
describe('/faq is always indexable', () => {
  const originalIndexPublicPages = config.indexPublicPages;
  const originalPublicPagesIndexing = config.publicPagesIndexing;

  afterEach(() => {
    config.indexPublicPages = originalIndexPublicPages;
    config.publicPagesIndexing = originalPublicPagesIndexing;
  });

  it('never sends noindex, for every switch combination, and keeps the FAQPage schema', async () => {
    const combinations: Array<[boolean, boolean]> = [
      [false, false],
      [true, false],
      [false, true],
      [true, true],
    ];

    for (const [indexPublicPages, publicPagesIndexing] of combinations) {
      config.indexPublicPages = indexPublicPages;
      config.publicPagesIndexing = publicPagesIndexing;

      const res = await request(app).get('/faq');
      expect(res.status).toBe(200);
      expect(res.text).not.toContain(NOINDEX);
      expect(res.text).toContain('FAQPage');
    }
  });
});
