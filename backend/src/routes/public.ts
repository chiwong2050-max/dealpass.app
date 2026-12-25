import { Router, Request, Response } from 'express';
import { randomBytes } from 'crypto';
import path from 'path';
import fs from 'fs';
import QRCode from 'qrcode';
import prisma from '../prisma';
import { config } from '../config';
import { hashPassword } from '../utils/password';
import { buildMagicLink } from '../utils/magicLink';
import { sendEmail } from '../utils/mailer';
import { moderateOfferContent, moderateBusinessProfile } from '../utils/aiModerator';
import {
  renderDealPage,
  renderBusinessPage,
  renderCityPage,
  renderPostPage,
  renderMessagePage,
  renderFaqPage,
  renderNotFoundPage,
  renderHomePage,
  renderOffersPage,
  renderOfferDetailPage,
  renderTextPage,
  HOME_FAQ_ITEMS,
} from '../public/render';
import type { TextPageInput, TextSection } from '../public/render';
import { faqPage, itemList, localBusiness, place, serialiseJsonLd } from '../public/structuredData';
import { pageNoindex } from '../public/indexing';
import { CITY_GROUPS, CITY_LINKS, cityPath } from '../public/cities';

const router = Router();

const siteUrl = config.siteUrl.replace(/\/+$/, '');

// The built SPA shell (dist/index.html). When present we drop the real page
// body inside #root so the visitor sees content before React boots, then React
// takes over without a visible jump. In dev/tests the shell is absent and the
// same pages are served as standalone plain HTML.
const DIST_INDEX = path.resolve(__dirname, '../../../dist/index.html');
let shellCache: string | null | undefined;
const loadShell = (): string | null => {
  if (shellCache !== undefined) return shellCache;
  try {
    shellCache = fs.readFileSync(DIST_INDEX, 'utf8').replace(/__SITE_URL__/g, siteUrl);
  } catch {
    shellCache = null;
  }
  return shellCache;
};

/**
 * Send server-rendered HTML.
 * - 'public' (default): cacheable at the edge with s-maxage so crawlers get fast,
 *   cached pages and can never slow the site down for real visitors.
 * - 'private': never cached (used for pages that echo visitor input, like /post).
 */
const sendHtml = (
  res: Response,
  html: string,
  status = 200,
  cache: 'public' | 'private' = 'public'
) => {
  res.set(
    'Cache-Control',
    cache === 'public'
      ? 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400'
      : 'no-cache'
  );
  res.status(status).type('html').send(html);
};

// Countries offered in the posting form. Kept in sync with the frontend region list.
const POST_COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'IE', name: 'Ireland' },
  { code: 'SG', name: 'Singapore' },
  { code: 'IN', name: 'India' },
  { code: 'PH', name: 'Philippines' },
  { code: 'OTHER', name: 'Other' },
];

const UUID_RE = /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/;

const extractUuid = (value: string): string | null => {
  const match = value.match(UUID_RE);
  return match ? match[0] : null;
};

const sendNotFound = (res: Response) => {
  res.set('Cache-Control', 'no-cache');
  return res.status(404).type('html').send(renderNotFoundPage());
};

const parseJson = (value: unknown): any => {
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const formatDate = (date: Date): string =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);

/** Strip control characters and bound the length of a submitted form value. */
const clean = (value: unknown, max = 200): string => {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max);
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const baseSlug = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 60) || 'deal';

/** `<slug>-<id8>` - matches the format the SPA and existing offers use. */
const slugFor = (title: string, id: string): string => `${baseSlug(title)}-${id.slice(0, 8)}`;

/** Build the human-readable price/offer-value text stored on the offer, if any. */
const priceFromOffer = (offer: any): string | null => {
  const details = parseJson(offer.discountDetails);
  if (details && typeof details.offerValue === 'string' && details.offerValue.trim()) {
    return details.offerValue.trim();
  }
  return null;
};

const termsFromOffer = (offer: any): string[] => {
  const details = parseJson(offer.eligibilityDetails);
  if (Array.isArray(details)) return details.filter((t) => typeof t === 'string');
  if (details && Array.isArray(details.items)) return details.items.filter((t: unknown) => typeof t === 'string');
  if (details && Array.isArray(details.terms)) return details.terms.filter((t: unknown) => typeof t === 'string');
  if (typeof details === 'string' && details.trim()) return [details.trim()];
  return [];
};

const areaOf = (offer: any): string => {
  const city = offer.city || offer.business?.city || '';
  const country = offer.country || offer.business?.country || '';
  return [city, country].filter(Boolean).join(', ');
};

const dealPath = (offer: any): string => `/deal/${offer.publicUrlSlug || offer.id}`;

/** Resolve an offer by its `<slug>-<id8>` or `<id>-<slug>` form, a slug, or a bare id. */
const findOfferBySlug = async (slug: string) => {
  const direct = await prisma.offer.findFirst({
    where: { publicUrlSlug: slug },
    include: { business: true },
  });
  if (direct) return direct;

  const uuid = extractUuid(slug);
  if (uuid) {
    const byId = await prisma.offer.findUnique({ where: { id: uuid }, include: { business: true } });
    if (byId) return byId;
  }

  // Handle the `/deal/<id>-<slug>` shape: try any token that looks like an id prefix.
  for (const token of slug.split('-')) {
    if (/^[0-9a-f]{8,}$/i.test(token)) {
      const byPrefix = await prisma.offer.findFirst({
        where: { id: { startsWith: token } },
        include: { business: true },
      });
      if (byPrefix) return byPrefix;
    }
  }

  // Fall back to a slug prefix match (older links may omit the id suffix).
  return prisma.offer.findFirst({
    where: { publicUrlSlug: { startsWith: slug } },
    include: { business: true },
  });
};

/** Resolve a business by `<id>-<slug>`, a bare id, or a name-derived slug. */
const findBusinessBySlug = async (slug: string) => {
  const uuid = extractUuid(slug);
  if (uuid) {
    const byId = await prisma.business.findUnique({ where: { id: uuid } });
    if (byId) return byId;
  }
  const exact = await prisma.business.findUnique({ where: { id: slug } });
  if (exact) return exact;
  return null;
};

/** Live, approved, unexpired deals for a country/city. */
const liveDealsWhere = (country: string, city: string) => {
  const now = new Date();
  return {
    status: 'ACTIVE',
    validFrom: { lte: now },
    validTo: { gte: now },
    OR: [
      { country: { equals: country }, city: { equals: city } },
      { country: null, business: { country: { equals: country }, city: { equals: city } } },
    ],
  } as any;
};

/** Live, approved and unexpired offers (the same filter the deals API uses). */
const liveWhere = () => ({
  status: 'ACTIVE',
  validFrom: { lte: new Date() },
  validTo: { gte: new Date() },
});

const OG_IMAGE = `${siteUrl}/pwa-512x512.png`;

/** Map a raw offer row to the link shape the public pages render. */
const offerLink = (offer: any) => ({
  title: offer.title,
  businessName: offer.business?.tradingName || 'Local business',
  area: areaOf(offer),
  url: `/offers/${offer.id}`,
});

const offersQuery = {
  include: { business: { select: { tradingName: true } } },
  orderBy: { createdAt: 'desc' as const },
};

// GET / - the home page: a real h1, plain description, how-it-works for both
// shoppers and businesses, the newest live deals (or the honest empty state),
// and WebSite + Organization structured data.
router.get('/', async (_req: Request, res: Response) => {
  let offers: any[] = [];
  try {
    offers = await prisma.offer.findMany({ where: liveWhere(), ...offersQuery, take: 6 });
  } catch {
    offers = [];
  }

  const links = offers.map(offerLink);
  const structured: string[] = [
    serialiseJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: 'DealPass',
          url: siteUrl,
          // The deals page accepts ?location=<suburb or postcode>, so it is the
          // real search target for a sitelinks search box.
          potentialAction: {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${siteUrl}/offers?location={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@type': 'Organization',
          name: 'DealPass',
          url: siteUrl,
          logo: OG_IMAGE,
        },
      ],
    }),
  ];
  // The home page shows a short FAQ, so it carries matching FAQPage data.
  structured.push(serialiseJsonLd(faqPage(HOME_FAQ_ITEMS)));
  // The home page lists the newest live deals, so an ItemList describes it.
  if (links.length) {
    structured.push(
      serialiseJsonLd(itemList('Newest deals on DealPass', links.map((o) => ({ name: o.title, url: `${siteUrl}${o.url}` }))))
    );
  }

  const meta = {
    title: 'Post your first deal free - DealPass',
    description:
      'Local businesses post a deal on DealPass for free: we review it, it goes live, and customers show a pass on their phone. Shoppers can find deals near them.',
    canonical: `${siteUrl}/`,
    image: OG_IMAGE,
    imageAlt: 'DealPass logo - local deals worldwide',
    noindex: pageNoindex('/'),
    breadcrumbs: [{ name: 'Home', url: `${siteUrl}/` }],
    alternates: [
      { hreflang: 'en', href: `${siteUrl}/` },
      { hreflang: 'x-default', href: `${siteUrl}/` },
    ],
    jsonLd: structured,
  };

  sendHtml(res, renderHomePage({ meta, offers: links }, loadShell()));
});

// GET /offers - real active offers, paged with real page numbers, plus a plain
// location box (type a suburb or postcode and pick from the list).
router.get('/offers', async (req: Request, res: Response) => {
  const location = clean(req.query.location, 80);
  const perPage = 12;
  const requested = parseInt(String(req.query.page ?? '1'), 10);
  const page = Number.isFinite(requested) && requested > 1 ? Math.floor(requested) : 1;

  const where: any = liveWhere();
  if (location) {
    where.OR = [
      { city: { contains: location } },
      { business: { city: { contains: location } } },
    ];
  }

  let offers: any[] = [];
  let total = 0;
  let cities: string[] = [];
  try {
    const [rows, count, cityRows] = await Promise.all([
      prisma.offer.findMany({ where, ...offersQuery, skip: (page - 1) * perPage, take: perPage }),
      prisma.offer.count({ where }),
      prisma.offer.findMany({
        where: liveWhere(),
        select: { city: true, business: { select: { city: true } } },
        take: 500,
      }),
    ]);
    offers = rows;
    total = count;
    const citySet = new Set<string>();
    for (const row of cityRows as any[]) {
      if (row.city) citySet.add(row.city);
      if (row.business?.city) citySet.add(row.business.city);
    }
    cities = [...citySet].sort();
  } catch {
    offers = [];
    total = 0;
  }

  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const links = offers.map(offerLink);
  const cityGroups = CITY_GROUPS.map((group) => ({
    country: group.country,
    cities: group.cities.map((city) => ({ name: city, url: cityPath(group.country, city) })),
  }));

  sendHtml(
    res,
    renderOffersPage(
      {
        meta: {
          title: 'Local deals near you - DealPass',
          description:
            'Browse live local deals by area. Type a suburb or postcode to see offers from nearby businesses.',
          canonical: `${siteUrl}/offers`,
          image: OG_IMAGE,
          noindex: pageNoindex('/offers'),
          breadcrumbs: [
            { name: 'Home', url: `${siteUrl}/` },
            { name: 'Local deals near you', url: `${siteUrl}/offers` },
          ],
          // The page lists real deals, so an ItemList describes what is shown.
          jsonLd: links.length
            ? [
                serialiseJsonLd(
                  itemList(
                    location ? `Local deals near ${location}` : 'Local deals near you',
                    links.map((o) => ({ name: o.title, url: `${siteUrl}${o.url}` }))
                  )
                ),
              ]
            : undefined,
        },
        location,
        cities,
        offers: links,
        page,
        pageCount,
        total,
        cityGroups,
      },
      loadShell()
    )
  );
});

// GET /offers/:id - one server-rendered page per real, approved offer, with
// Offer structured data built only from real fields. Expired = 200 + noindex;
// pending/removed = 404.
router.get('/offers/:id', async (req: Request, res: Response) => {
  try {
    const offer = await findOfferBySlug(req.params.id);
    if (!offer || offer.status !== 'ACTIVE') return sendNotFound(res);

    const expired = offer.validTo.getTime() < Date.now();
    const businessName = offer.business?.tradingName || 'Local business';
    const description = offer.shortDescription || offer.longDescription || '';
    const area = areaOf(offer);

    const jsonLd = expired
      ? undefined
      : [
          serialiseJsonLd({
            '@context': 'https://schema.org',
            '@type': 'Offer',
            name: offer.title,
            description,
            url: `${siteUrl}/offers/${offer.id}`,
            validFrom: offer.validFrom.toISOString().slice(0, 10),
            validThrough: offer.validTo.toISOString().slice(0, 10),
            seller: { '@type': 'Organization', name: businessName },
            ...(area ? { areaServed: area } : {}),
          }),
          // The merchant really exists and has its own page.
          serialiseJsonLd(
            localBusiness({
              name: businessName,
              url: `${siteUrl}/biz/${offer.businessId}`,
              description: (offer.business?.description || '').slice(0, 300) || undefined,
              telephone: (offer.business as any)?.phone || null,
              image: offer.business?.logoUrl || offer.business?.coverImageUrl || null,
              city: offer.business?.city || offer.city || null,
              country: offer.business?.country || offer.country || null,
            })
          ),
        ];

    sendHtml(
      res,
      renderOfferDetailPage(
        {
          meta: {
            title: `${offer.title} - ${businessName} | DealPass`,
            description: description.slice(0, 160),
            canonical: `${siteUrl}/offers/${offer.id}`,
            image: offer.imageUrl || null,
            noindex: pageNoindex(`/offers/${offer.id}`, expired),
            breadcrumbs: [
              { name: 'Home', url: `${siteUrl}/` },
              { name: 'Local deals near you', url: `${siteUrl}/offers` },
              { name: offer.title, url: `${siteUrl}/offers/${offer.id}` },
            ],
            jsonLd,
          },
          title: offer.title,
          businessName,
          area,
          description,
          price: priceFromOffer(offer),
          terms: termsFromOffer(offer),
          validity: `${formatDate(offer.validFrom)} to ${formatDate(offer.validTo)}`,
          expired,
          appUrl: `/offers/${offer.id}`,
        },
        loadShell()
      )
    );
  } catch {
    return sendNotFound(res);
  }
});

// The plain-text pages. Their headings match what the client renders so there
// is no cloaking between the server HTML and the page after React loads.
const ABOUT_PAGE: TextPageInput = {
  meta: {
    title: 'What is DealPass? Free local deals from nearby businesses',
    description:
      'DealPass is a discovery platform for local deals from nearby restaurants, activities, beauty services and shops. Find an offer and save it to your pass.',
    canonical: `${siteUrl}/about`,
    image: OG_IMAGE,
    noindex: pageNoindex('/about'),
    breadcrumbs: [
      { name: 'Home', url: `${siteUrl}/` },
      { name: 'What is DealPass?', url: `${siteUrl}/about` },
    ],
    alternates: [
      { hreflang: 'en', href: `${siteUrl}/about` },
      { hreflang: 'x-default', href: `${siteUrl}/about` },
    ],
  },
  heading: 'What is DealPass?',
  intro:
    'DealPass is your digital pass to real-world deals and discounts. Find offers from local restaurants, family activities, beauty services and more.',
  sections: [
    {
      heading: 'Our mission',
      paragraphs: [
        'DealPass connects people with real deals from nearby businesses. We make it simple for a local cafe, salon, gym or family activity to reach new customers, and simple for shoppers to save money on everyday outings.',
      ],
      bullets: [
        'For shoppers: unlock coupons with credits, show them at the business, and save money on everyday outings. There is no upfront subscription fee to start.',
        'For businesses: attract new and repeat customers with trackable offers. Each promotion gets its own public link and QR code.',
      ],
    },
    {
      heading: 'What DealPass is',
      paragraphs: [
        'DealPass is a discovery platform, not a shop. Businesses post their own offers directly, and every listing links back to the business that created it. When you find a deal you like, you save it to your pass and show the coupon or QR code when you pay. The business applies the discount and takes payment directly. DealPass does not sell the products or services and is not part of the sale.',
      ],
    },
    {
      heading: 'How it works',
      paragraphs: [
        'Every deal is posted by the business itself and checked by a person before it goes live, so listings stay family-safe and honest. A deal only appears once it has been approved. From there you can browse deals near you, save one to your pass, and show it at the counter when you pay.',
      ],
    },
    {
      heading: 'Where our deals come from',
      paragraphs: [
        'Every deal on DealPass is posted by a real business. We do not invent deals, write fake reviews or publish made-up listings, and we do not show star ratings or review scores. What you see is what a business has chosen to offer. If a deal looks wrong or has expired, tell us and we will look into it.',
      ],
    },
    {
      heading: 'Family-safe by design',
      paragraphs: [
        'DealPass is built to be family-friendly. Offers are reviewed by a person before they go live, and we keep the site free of adult content and anything unsuitable for a general audience.',
      ],
    },
    {
      heading: 'Honest and private',
      paragraphs: [
        'We keep data collection to the minimum needed to run the service and we never sell your personal data. You can read the details in our Privacy Policy, see the terms that apply when you use DealPass in our Terms of Service, and reach us any time through our Contact page.',
      ],
    },
  ],
  cta: { label: 'Browse deals', href: '/offers' },
  note: 'Deals are listed by merchants and used at your own risk - please read our Terms.',
};

const TERMS_PAGE: TextPageInput = {
  meta: {
    title: 'Terms of Service - DealPass',
    description:
      'The terms that apply when you use DealPass: how deals and credits work, and the responsibilities of shoppers and merchants.',
    canonical: `${siteUrl}/terms`,
    image: OG_IMAGE,
    noindex: pageNoindex('/terms'),
    breadcrumbs: [
      { name: 'Home', url: `${siteUrl}/` },
      { name: 'Terms of Service', url: `${siteUrl}/terms` },
    ],
  },
  heading: 'Terms of Service',
  intro: 'Deals are listed by merchants and used at your own risk.',
  sections: [
    {
      heading: '1. General disclaimer',
      paragraphs: [
        'DealPass (the platform) acts solely as a discovery and connection platform. We do not sell the products or services listed on this app. We simply connect users with local businesses (merchants) who provide these offers.',
      ],
    },
    {
      heading: '2. Redemption and purchase',
      paragraphs: [
        'Any transaction, purchase or booking is made directly between you (the user) and the merchant. DealPass is not a party to these transactions and is not responsible for the quality, safety or legality of the items or services advertised.',
      ],
    },
    {
      heading: '3. Credits and unlocks',
      paragraphs: [
        'Credits are a virtual utility used to unlock coupon codes on the platform. Unlocking a deal reveals a coupon code but does not guarantee availability at the merchant, for example if a restaurant is fully booked. Book ahead where you can.',
      ],
    },
    {
      heading: '4. Merchant responsibility',
      paragraphs: [
        'Merchants are responsible for honouring the deals they list on DealPass. If a merchant refuses to honour a valid, unexpired coupon, report it through our support channels and we will investigate.',
      ],
    },
    {
      heading: '5. Changes to terms',
      paragraphs: [
        'We may update these terms from time to time. Continued use of the app means you accept the current terms.',
      ],
    },
  ],
  note: `Last updated: ${formatDate(new Date())}.`,
};

const PRIVACY_PAGE: TextPageInput = {
  meta: {
    title: 'Privacy Policy - DealPass',
    description:
      'What DealPass stores, why we store it, and the choices you have. We keep data collection to the minimum needed to run the service.',
    canonical: `${siteUrl}/privacy`,
    image: OG_IMAGE,
    noindex: pageNoindex('/privacy'),
    breadcrumbs: [
      { name: 'Home', url: `${siteUrl}/` },
      { name: 'Privacy Policy', url: `${siteUrl}/privacy` },
    ],
  },
  heading: 'Privacy Policy',
  intro:
    'DealPass is a family-friendly local deals platform. This page explains, in plain language, what information we store, why we store it, and the choices you have. We keep data collection to the minimum needed to run the service.',
  sections: [
    {
      heading: '1. What we store',
      paragraphs: ['When you use DealPass we may store the following:'],
      bullets: [
        'Account details: your email address and your name.',
        'Login credentials: a securely hashed password (we never store your raw password).',
        'Business information: if you register a business, the business name, address, contact details and the offers you publish.',
        'Activity: the deals you unlock and the redemptions you make, so coupons can be verified and your history shown to you.',
        'Credits and referrals: your credit balance and referral activity that powers the free-credits system.',
      ],
    },
    {
      heading: '2. Cookies and similar technologies',
      paragraphs: ['Here is what DealPass and its partners may store on your device, and why:'],
      bullets: [
        'Saved settings and favourites: your chosen region, language and the deals you save are kept in your browser storage, on your own device.',
        'Sign-in: a session token in your browser storage keeps you signed in between visits.',
        'Analytics: we use privacy-respecting, cookieless analytics that count page views in aggregate. It does not use cookies and does not identify you personally.',
        'Advertising: if you see advertising on DealPass, Google and its partners may set cookies or similar technologies to serve and measure ads, as described under "Advertising and cookies" below.',
      ],
    },
    {
      heading: 'Advertising and cookies',
      paragraphs: [
        'DealPass may show advertising, for example Google AdSense, and we will keep this page up to date.',
        'Third-party vendors, including Google, use cookies and similar technologies to serve ads based on your prior visits to this website or other websites.',
        "Google's use of advertising cookies enables it and its partners to serve ads to you based on your visits to this site and/or other sites on the Internet.",
        'You can opt out of personalised advertising by visiting Google Ads Settings at https://adssettings.google.com. You can also opt out of some third-party vendors\' use of cookies for personalised advertising at https://www.aboutads.info/choices/, and https://optout.networkadvertising.org works too. For more on how Google uses information from sites or apps that use its services, see https://policies.google.com/technologies/partner-sites.',
        'You can also block or delete cookies in your browser settings. Doing so may make some features, such as saved items, work less well.',
      ],
    },
    {
      heading: 'Visitors in the EEA, UK and Switzerland',
      paragraphs: [
        'Where the law requires it, we only use advertising and cookies after you give consent. That means visitors in the EEA, the UK and Switzerland are asked for consent before any advertising cookies are set, and you can change or withdraw your consent at any time.',
      ],
    },
    {
      heading: '3. How we use your data',
      paragraphs: [
        'Your data is used only to operate the service: to authenticate you, display your offers and redemptions, verify coupons with the business that issued them, and credit referrals. We do not sell or rent your personal data, and we do not share your account details with advertisers. Advertising partners may set their own cookies as described under "Advertising and cookies".',
      ],
    },
    {
      heading: '4. Your choices',
      paragraphs: [
        'You can request a copy of your data or ask us to delete your account at any time. Deleting your account removes your personal details from our systems, subject to any records we are legally required to keep, for example completed redemption records.',
      ],
    },
    {
      heading: '5. Contact',
      paragraphs: [
        'Questions about this policy, advertising or your data? Email support@dealpass.app or use our contact page and we will be happy to help.',
      ],
    },
  ],
  cta: { label: 'Contact us', href: '/contact' },
  note: `Last updated: ${formatDate(new Date())}.`,
};

const CONTACT_PAGE: TextPageInput = {
  meta: {
    title: 'Contact Us - DealPass',
    description:
      'Get in touch with DealPass about an account, privacy, billing or a business listing. Email support@dealpass.app.',
    canonical: `${siteUrl}/contact`,
    image: OG_IMAGE,
    noindex: pageNoindex('/contact'),
    breadcrumbs: [
      { name: 'Home', url: `${siteUrl}/` },
      { name: 'Contact Us', url: `${siteUrl}/contact` },
    ],
  },
  heading: 'Contact Us',
  intro:
    'We are happy to help with any question about DealPass, your account, or your business listing. Pick the option below that fits best, or email us directly.',
  sections: [
    {
      heading: 'Send us a message',
      paragraphs: [
        'Fill in the form below and we will open your email app with your message ready to send. You can also email support@dealpass.app directly.',
      ],
      html: `<form class="dp-form" action="mailto:support@dealpass.app" method="post" enctype="text/plain">
    <p>
      <label for="contact-name">Your name</label>
      <input id="contact-name" name="name" type="text" autocomplete="name" required />
    </p>
    <p>
      <label for="contact-email">Your email</label>
      <input id="contact-email" name="email" type="email" autocomplete="email" required />
    </p>
    <p>
      <label for="contact-topic">Topic</label>
      <input id="contact-topic" name="topic" type="text" placeholder="What is this about? (optional)" />
    </p>
    <p>
      <label for="contact-message">Message</label>
      <textarea id="contact-message" name="message" rows="6" required placeholder="How can we help?"></textarea>
    </p>
    <div class="dp-hp" aria-hidden="true">
      <label for="contact-website">Website</label>
      <input id="contact-website" name="website" type="text" tabindex="-1" autocomplete="off" />
    </div>
    <button type="submit">Send message</button>
  </form>`,
    },
    {
      heading: 'Email support',
      paragraphs: [
        'The best way to reach a person is email: write to support@dealpass.app and we will get back to you as soon as we can. To help us answer quickly, please include the following where it applies:',
      ],
      bullets: [
        'The email address on your account, if your question is about your account.',
        'The deal or business name and a link to the page, if your question is about a specific offer.',
        'A short description of the issue, and a screenshot if that makes it clearer.',
      ],
    },
    {
      heading: 'Quick answers',
      paragraphs: [
        'Have a quick question? Use the AI Concierge chat in the bottom-right corner of any page. It answers common questions about deals, credits and redemptions instantly.',
      ],
    },
    {
      heading: 'Businesses: report or change an offer',
      paragraphs: [
        'Businesses can ask us to change or remove an offer at any time. Email support@dealpass.app with a link to the deal and what you would like changed, and we will update it or take it down. If a shopper tells you a deal did not work as described, let us know and we will look into it.',
      ],
    },
    {
      heading: 'Businesses: list your business',
      paragraphs: [
        'Want to list your business and publish offers? Post your first deal free from the post a deal page - posting is free today.',
      ],
    },
    {
      heading: 'More about DealPass',
      paragraphs: [
        'You can learn more on our About page, read the Privacy Policy, and see the Terms of Service that apply when you use DealPass. The links to those pages are in the footer of every page.',
      ],
    },
  ],
  cta: { label: 'Post a deal', href: '/post' },
};

// Partner resources: the sales kit the React page shows, rendered as plain
// HTML so crawlers get a real page instead of the empty app shell. It is a
// public resource page with real content, so it stays indexable like /faq.
//
// The Q&A part of the kit lives in one list so the visible answers and the
// FAQPage structured data are always the same text.
const PARTNER_RESOURCES_FAQ: TextSection[] = [
  {
    heading: 'What is DealPass?',
    paragraphs: [
      "It's a digital deals and promotions app where local businesses can list special offers. Users unlock coupons using credits, so they are serious about visiting.",
    ],
  },
  {
    heading: 'How does it help my business?',
    bullets: [
      'You get more customers, especially in quiet times.',
      'You only "pay" by offering a discount to people who actually walk in.',
      "It's risk-free marketing compared to paying for clicks.",
    ],
  },
  {
    heading: 'Is this like Groupon?',
    paragraphs: [
      'No. Groupon usually takes 50% of your revenue. We take 0% commission - you keep 100% of the sale. Posting a deal on DealPass is free today.',
    ],
  },
];

/** The plain text of a section, matching what the visitor reads. */
const sectionText = (section: TextSection): string =>
  [...(section.paragraphs || []), ...(section.bullets || [])].join(' ');

const PARTNER_RESOURCES_PAGE: TextPageInput = {
  meta: {
    title: 'DealPass partner resources for local businesses',
    description:
      'Partner resources for DealPass: pitch local businesses with ready-made scripts, the core pitch, walk-in intro, retention ideas and common Q&A.',
    canonical: `${siteUrl}/partner-resources`,
    image: OG_IMAGE,
    imageAlt: 'DealPass logo - local deals worldwide',
    noindex: false,
    breadcrumbs: [
      { name: 'Home', url: `${siteUrl}/` },
      { name: 'Partner resources', url: `${siteUrl}/partner-resources` },
    ],
    // The page answers real partner questions, so it carries FAQPage data.
    jsonLd: [
      serialiseJsonLd(
        faqPage(
          PARTNER_RESOURCES_FAQ.map((item) => ({
            question: item.heading || '',
            answer: sectionText(item),
          }))
        )
      ),
    ],
  },
  heading: 'Partner Sales Kit',
  intro:
    'Resources for the "Local Deal-Maker": everything you need to pitch businesses for DealPass.',
  sections: [
    {
      heading: 'The core DealPass pitch',
      paragraphs: [
        'I run a platform called DealPass at dealpass.app.',
        'Instead of paying a lot for Google or Facebook ads where people might just scroll past, DealPass helps you run clear, trackable promotions that bring real customers to your door.',
        'We create a dedicated deal page and QR code for your offer. Customers can find it in the app or by scanning your QR in-store.',
        'When they redeem the offer, we record it, so you can see exactly how many people came from DealPass, and how many come back again when you run new promotions.',
        "It's like a smarter, digital version of the old coupon books, but easier for you and your customers.",
      ],
    },
    {
      heading: 'Cold walk-in script',
      paragraphs: [
        "Hi [Name], I'm a local partner in your area. I help restaurants fill their empty tables during the mid-week lull (like Tuesday-Wednesday nights).",
        'I don\'t sell ads. I actually build a "private club" promotion for you inside my app, DealPass.',
        'For example, we could offer a "Members Only: 2-for-1 Main" strictly between 5pm-7pm on Tuesdays.',
        "I'll handle the setup and the tech. You just serve the customers. If it works, we can talk about a longer partnership. Interested in a 15-min chat?",
      ],
    },
    {
      heading: 'The retention engine',
      paragraphs: [
        'The "Fish & Chips" strategy (retention): most apps just get you a customer once. We focus on bringing them back.',
        'Imagine this: you run a "Family Pack Special" this month and 20 people redeem it. Next month, you launch a new "$5 Off" deal. Our AI instantly notifies those 20 people: "Hey, you loved [Business Name] last month. Here is $5 off to go back!"',
        "It's automatic. You don't need to build an email list. We do the retargeting for you.",
      ],
    },
    ...PARTNER_RESOURCES_FAQ,
  ],
  cta: { label: 'Post a deal', href: '/post' },
  note: 'Posting a deal is free today.',
};

// Plain answers for businesses and shoppers. No unprovable claims (no invented
// customer numbers, no ratings). What costs today: free.
const HOW_IT_WORKS_PAGE: TextPageInput = {
  meta: {
    title: 'How DealPass Works: Free Local Deals & Passes for Businesses',
    description:
      'How DealPass works: local businesses post a deal free, we review it, and shoppers show the pass on their phone at the counter.',
    canonical: `${siteUrl}/how-it-works`,
    image: OG_IMAGE,
    noindex: pageNoindex('/how-it-works'),
    breadcrumbs: [
      { name: 'Home', url: `${siteUrl}/` },
      { name: 'How DealPass works', url: `${siteUrl}/how-it-works` },
    ],
    alternates: [
      { hreflang: 'en', href: `${siteUrl}/how-it-works` },
      { hreflang: 'x-default', href: `${siteUrl}/how-it-works` },
    ],
  },
  heading: 'How DealPass works',
  intro:
    'DealPass is a discovery platform for local deals. Deals are posted by the businesses themselves; DealPass does not sell the products or services.',
  sections: [
    {
      heading: 'For businesses',
      paragraphs: ['Four plain steps, and posting is free today.'],
      bullets: [
        'Post a deal: a short title, what the customer gets, and an end date.',
        'We review it: a person checks every deal before it goes live, so listings stay family-safe and honest.',
        'It goes live: your deal gets its own public page and QR code.',
        'Customers show the pass: they show the coupon or QR code on their phone at your counter.',
      ],
    },
    {
      heading: 'What it costs today',
      paragraphs: [
        'Posting a deal is free today. We are not charging businesses to list right now. If that ever changes we will say so plainly before any charge applies.',
      ],
    },
    {
      heading: 'How review works',
      paragraphs: [
        'Every deal is checked by a person before it appears on the site. Most reviews are quick. A deal only goes live once it has been approved, and you can ask us to change or remove it at any time.',
      ],
    },
    {
      heading: 'What a pass looks like',
      paragraphs: [
        'A pass is a coupon code with a QR code, shown on the shopper\'s phone. It carries the deal details, the dates it is valid and any conditions.',
      ],
    },
    {
      heading: 'How redemption works',
      paragraphs: [
        'The shopper opens the deal and shows the coupon or QR code when they pay. The business applies the discount and the shopper pays the business directly. DealPass does not take a payment and is not part of the sale.',
      ],
    },
    {
      heading: 'For shoppers',
      paragraphs: ['Find a deal near you, save it to your pass, and show it when you pay.'],
      bullets: [
        'Find deals near you: type a suburb or postcode and pick from a list, or use "Near me".',
        'Save the deal to your pass: it is kept on your own device.',
        'Show it at the business when you pay: the business applies the discount.',
      ],
    },
  ],
  cta: { label: 'Post a deal', href: '/post' },
};

const FOR_BUSINESSES_PAGE: TextPageInput = {
  meta: {
    title: 'For local businesses - DealPass',
    description:
      'Post a deal free on DealPass. We review it, it goes live with its own page and QR code, and customers show the pass at your counter. Free today.',
    canonical: `${siteUrl}/for-businesses`,
    image: OG_IMAGE,
    noindex: pageNoindex('/for-businesses'),
    breadcrumbs: [
      { name: 'Home', url: `${siteUrl}/` },
      { name: 'For local businesses', url: `${siteUrl}/for-businesses` },
    ],
  },
  heading: 'For local businesses',
  intro:
    'Post your first deal free. We review it, it goes live with its own page and QR code, and customers show the pass at your counter.',
  sections: [
    {
      heading: 'What it costs today',
      paragraphs: [
        'Posting a deal is free today. We are not charging businesses to list right now. If that ever changes we will say so plainly before any charge applies.',
      ],
    },
    {
      heading: 'How review works',
      paragraphs: [
        'A person checks every deal before it goes live, so listings stay family-safe and honest. Most reviews are quick. You will hear from us when your deal is approved.',
      ],
    },
    {
      heading: 'What a pass looks like',
      paragraphs: [
        'A pass is a coupon code with a QR code, shown on the shopper\'s phone at your counter. It carries the deal details, the dates it is valid and any conditions.',
      ],
    },
    {
      heading: 'How redemption works',
      paragraphs: [
        'The shopper shows the coupon or QR code when they pay. You apply the discount and take payment directly. DealPass does not take a payment and is not part of the sale.',
      ],
    },
    {
      heading: 'A counter card you can print',
      paragraphs: [
        'Print a counter card with a QR code that opens your deal on a phone. Put it on the counter, or in the window, so customers can grab the deal while they are with you.',
      ],
    },
  ],
  cta: { label: 'Post a deal', href: '/post' },
};

const COUNTER_CARD_PAGE: TextPageInput = {
  meta: {
    title: 'Printable counter card - DealPass',
    description:
      'Print a counter card with a QR code that opens your deal on a phone. Choose A5 or A4 and print at the counter.',
    canonical: `${siteUrl}/for-businesses/counter-card`,
    image: OG_IMAGE,
    noindex: pageNoindex('/for-businesses/counter-card'),
    breadcrumbs: [
      { name: 'Home', url: `${siteUrl}/` },
      { name: 'For local businesses', url: `${siteUrl}/for-businesses` },
      { name: 'Printable counter card', url: `${siteUrl}/for-businesses/counter-card` },
    ],
  },
  heading: 'Printable counter card',
  intro:
    'Print a counter card with a QR code that opens your deal on a phone. The card is generated in your browser; choose A5 or A4 and print.',
  sections: [
    {
      heading: 'How to use it',
      paragraphs: ['This page makes the card in your browser. Nothing is uploaded.'],
      bullets: [
        'Enter the deal link (or your deal code) for your live deal.',
        'Check the QR code opens the right deal on a phone.',
        'Choose A5 or A4 and print. The card prints on one page.',
        'Put it on the counter or in the window.',
      ],
    },
  ],
  cta: { label: 'Post a deal', href: '/post' },
};

// The listing policy is a trust page linked from the posting flow and listed in
// the sitemap, so it stays indexable like the live policy page it mirrors.
const LISTING_POLICY_PAGE: TextPageInput = {
  meta: {
    title: "What we can't list",
    description:
      "What we can't list: adult services, gambling, vape and tobacco, drugs, weapons, counterfeits, scams and other restricted listings.",
    canonical: `${siteUrl}/listing-policy/`,
    image: OG_IMAGE,
    imageAlt: 'DealPass logo - local deals worldwide',
    noindex: false,
    breadcrumbs: [
      { name: 'Home', url: `${siteUrl}/` },
      { name: "What we can't list", url: `${siteUrl}/listing-policy/` },
    ],
  },
  heading: "What we can't list",
  intro:
    'DealPass is a free directory for real, lawful businesses, places, events and listings. To keep it safe and useful for everyone, we do not list:',
  sections: [
    {
      bullets: [
        'Adult or sexual services, including adult shops, strip clubs, brothels, sexual entertainment and adult content.',
        'Escort services, and dating or companionship offered for pay.',
        'Gambling, casinos, betting and wagering.',
        'Tobacco, vapes, e-cigarettes, cannabis, CBD and related products.',
        'Illegal or recreational drugs, and drug paraphernalia.',
        'Weapons, firearms, ammunition and explosives.',
        'Counterfeit, replica or knock-off goods.',
        'Hacking or cracking services, and fake or forged documents such as IDs, licences or certificates.',
        'Get-rich-quick offers, multi-level marketing (MLM), crypto or investment schemes, and payday loans.',
        'Buying or selling airline miles, loyalty points, or reselling tickets.',
        'Hate, violence, or shocking or disturbing content.',
        'Medical claims that are not allowed, such as promising to cure a disease.',
        'Anything that is illegal where the listing is located.',
      ],
    },
    {
      paragraphs: [
        'This list follows common advertising rules, including the Google AdSense and publisher policies on prohibited and restricted content. It is not exhaustive. We may also decline listings that are misleading, spam, or not real.',
      ],
    },
    {
      heading: 'What happens if a listing breaks these rules',
      paragraphs: [
        'A listing may be held for review before it appears, edited, or removed. New listings and changes may be checked automatically, and a person may review them.',
      ],
    },
    {
      heading: 'Think we made a mistake?',
      paragraphs: [
        'If your listing was held or removed and you think it should be allowed, reply to the email you heard from us on, or contact our support team, and include the listing name and link.',
      ],
    },
  ],
  cta: { label: 'Contact us', href: '/contact' },
};

/**
 * Resolve a text page's robots rule at request time (rather than when this
 * module is first imported) so the INDEX_PUBLIC_PAGES switch takes effect
 * without a restart. Default (off) behaviour is unchanged: the page stays
 * noindex exactly as before.
 */
const withIndexing = (page: TextPageInput, path: string): TextPageInput => ({
  ...page,
  meta: { ...page.meta, noindex: pageNoindex(path) },
});

router.get('/about', (_req: Request, res: Response) => {
  sendHtml(res, renderTextPage(withIndexing(ABOUT_PAGE, '/about'), loadShell()));
});
router.get('/terms', (_req: Request, res: Response) => {
  sendHtml(res, renderTextPage(withIndexing(TERMS_PAGE, '/terms'), loadShell()));
});
router.get('/privacy', (_req: Request, res: Response) => {
  sendHtml(res, renderTextPage(withIndexing(PRIVACY_PAGE, '/privacy'), loadShell()));
});
router.get('/contact', (_req: Request, res: Response) => {
  sendHtml(res, renderTextPage(withIndexing(CONTACT_PAGE, '/contact'), loadShell()));
});
router.get('/how-it-works', (_req: Request, res: Response) => {
  sendHtml(res, renderTextPage(withIndexing(HOW_IT_WORKS_PAGE, '/how-it-works'), loadShell()));
});
router.get('/for-businesses', (_req: Request, res: Response) => {
  sendHtml(res, renderTextPage(withIndexing(FOR_BUSINESSES_PAGE, '/for-businesses'), loadShell()));
});
// The printable counter card is built in the browser; this server-rendered,
// noindex page is a plain fallback that boots the interactive card.
router.get('/for-businesses/counter-card', (_req: Request, res: Response) => {
  sendHtml(
    res,
    renderTextPage(withIndexing(COUNTER_CARD_PAGE, '/for-businesses/counter-card'), loadShell())
  );
});

// The partner sales kit is a public resource page, so it is rendered for
// crawlers and kept indexable on purpose (no withIndexing override).
router.get('/partner-resources', (_req: Request, res: Response) => {
  sendHtml(res, renderTextPage(PARTNER_RESOURCES_PAGE, loadShell()));
});

// The policy page is standalone plain HTML: it is not an SPA route, so it must
// never boot the React shell (which would render the app's not-found page).
router.get('/listing-policy/', (_req: Request, res: Response) => {
  sendHtml(res, renderTextPage(LISTING_POLICY_PAGE, null));
});

// GET /faq - a real, indexable FAQ page with FAQPage structured data.
// Served as plain HTML (never the SPA shell) so crawlers see the answers.
router.get('/faq', (_req: Request, res: Response) => {
  sendHtml(res, renderFaqPage(siteUrl));
});

// GET /deal/<id>-<slug> - public deal page (plain HTML, no JS bundle).
router.get('/deal/:slugId', async (req: Request, res: Response) => {
  try {
    const offer = await findOfferBySlug(req.params.slugId);
    if (!offer || offer.status !== 'ACTIVE') return sendNotFound(res);

    const expired = offer.validTo.getTime() < Date.now();
    const title = offer.title;
    const businessName = offer.business?.tradingName || 'Local business';

    const html = renderDealPage({
      title,
      businessName,
      area: areaOf(offer),
      description: offer.shortDescription || offer.longDescription || '',
      price: priceFromOffer(offer),
      terms: termsFromOffer(offer),
      expiryText: formatDate(offer.validTo),
      imageUrl: offer.imageUrl || null,
      expired,
      meta: {
        title: `${title} - ${businessName} | DealPass`,
        description: (offer.shortDescription || '').slice(0, 160),
        canonical: `${siteUrl}${dealPath(offer)}`,
        image: offer.imageUrl || null,
        noindex: pageNoindex(dealPath(offer), expired),
        breadcrumbs: [
          { name: 'Home', url: `${siteUrl}/` },
          { name: 'Local deals near you', url: `${siteUrl}/offers` },
          { name: title, url: `${siteUrl}${dealPath(offer)}` },
        ],
        jsonLd: expired
          ? undefined
          : [
              serialiseJsonLd({
                '@context': 'https://schema.org',
                '@type': 'Offer',
                name: title,
                description: (offer.shortDescription || offer.longDescription || '').slice(0, 300),
                url: `${siteUrl}${dealPath(offer)}`,
                validFrom: offer.validFrom.toISOString().slice(0, 10),
                validThrough: offer.validTo.toISOString().slice(0, 10),
                seller: { '@type': 'Organization', name: businessName },
                ...(areaOf(offer) ? { areaServed: areaOf(offer) } : {}),
              }),
              serialiseJsonLd(
                localBusiness({
                  name: businessName,
                  url: `${siteUrl}/biz/${offer.businessId}`,
                  telephone: (offer.business as any)?.phone || null,
                  image: offer.business?.logoUrl || offer.business?.coverImageUrl || null,
                  city: offer.business?.city || offer.city || null,
                  country: offer.business?.country || offer.country || null,
                })
              ),
            ],
      },
      saveUrl: `/offers/${offer.id}`,
      phone: (offer.business as any)?.phone || null,
    });

    sendHtml(res, html);
  } catch {
    return sendNotFound(res);
  }
});

// GET /biz/<slug> - public business page.
router.get('/biz/:slug', async (req: Request, res: Response) => {
  try {
    const business = await findBusinessBySlug(req.params.slug);
    if (!business || business.status !== 'ACTIVE') return sendNotFound(res);

    const now = new Date();
    const deals = await prisma.offer.findMany({
      where: { businessId: business.id, status: 'ACTIVE', validTo: { gte: now } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const businessUrl = `${siteUrl}/biz/${business.id}`;
    const html = renderBusinessPage({
      businessName: business.tradingName,
      area: [business.city, business.country].filter(Boolean).join(', '),
      description: business.description || '',
      deals: deals.map((d) => ({ title: d.title, url: dealPath(d), imageUrl: d.imageUrl || null })),
      postUrl: `/post?name=${encodeURIComponent(business.tradingName)}&city=${encodeURIComponent(business.city)}`,
      meta: {
        title: `${business.tradingName} | DealPass`,
        description: (business.description || `Deals from ${business.tradingName}`).slice(0, 160),
        canonical: businessUrl,
        image: business.coverImageUrl || business.logoUrl || null,
        noindex: pageNoindex(`/biz/${business.id}`),
        breadcrumbs: [
          { name: 'Home', url: `${siteUrl}/` },
          { name: business.tradingName, url: businessUrl },
        ],
        // This page is a real business with its own address and phone.
        jsonLd: [
          serialiseJsonLd(
            localBusiness({
              name: business.tradingName,
              url: businessUrl,
              description: (business.description || '').slice(0, 300) || undefined,
              telephone: business.phone || null,
              image: business.coverImageUrl || business.logoUrl || null,
              city: business.city || null,
              country: business.country || null,
            })
          ),
        ],
      },
      phone: business.phone || null,
    });

    sendHtml(res, html);
  } catch {
    return sendNotFound(res);
  }
});

// GET /deals/<country>/<city> - live deals in an area.
router.get('/deals/:country/:city', async (req: Request, res: Response) => {
  try {
    const country = String(req.params.country || '').slice(0, 60);
    const city = String(req.params.city || '').slice(0, 80);

    // Canonicalise case-variant paths to the preferred city URL.
    const preferred = CITY_LINKS.find(
      (c) => c.country.toLowerCase() === country.toLowerCase() && c.city.toLowerCase() === city.toLowerCase()
    );
    if (preferred && (preferred.country !== country || preferred.city !== city)) {
      return res.redirect(301, cityPath(preferred.country, preferred.city));
    }
    const canonicalCountry = preferred?.country || country;
    const canonicalCity = preferred?.city || city;

    const deals = await prisma.offer.findMany({
      where: liveDealsWhere(canonicalCountry, canonicalCity),
      include: { business: { select: { tradingName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });

    const postUrl = `/post?city=${encodeURIComponent(canonicalCity)}&source=city-page`;
    const cityUrl = `${siteUrl}${cityPath(canonicalCountry, canonicalCity)}`;
    const links = deals.map((d) => ({ name: d.title, url: `${siteUrl}${dealPath(d)}` }));

    // Link a few other city pages: the same country first, then the main list.
    const sameCountry = CITY_LINKS.filter(
      (c) =>
        c.country.toLowerCase() === country.toLowerCase() &&
        c.city.toLowerCase() !== city.toLowerCase()
    );
    const otherCities = (sameCountry.length ? sameCountry : CITY_LINKS.filter(
      (c) => c.city.toLowerCase() !== city.toLowerCase()
    ))
      .slice(0, 8)
      .map((c) => ({ name: c.city, url: cityPath(c.country, c.city) }));

    const html = renderCityPage({
      country: canonicalCountry,
      city: canonicalCity,
      deals: deals.map((d) => ({
        title: d.title,
        url: dealPath(d),
        imageUrl: d.imageUrl || null,
        businessName: (d as any).business?.tradingName || 'Local business',
      })),
      postUrl,
      meta: {
        title: `Deals in ${canonicalCity} - DealPass`,
        description: `Live local deals in ${canonicalCity}, ${canonicalCountry}. Updated daily.`,
        canonical: cityUrl,
        image: OG_IMAGE,
        noindex: pageNoindex(cityPath(canonicalCountry, canonicalCity)),
        breadcrumbs: [
          { name: 'Home', url: `${siteUrl}/` },
          { name: `Deals in ${canonicalCity}`, url: cityUrl },
        ],
        // The page is about a real place, and lists the live deals there.
        jsonLd: [
          serialiseJsonLd(place({ name: `${canonicalCity}, ${canonicalCountry}`, url: cityUrl, country: canonicalCountry })),
          ...(links.length
            ? [serialiseJsonLd(itemList(`Deals in ${canonicalCity}`, links))]
            : []),
        ],
      },
      otherCities,
    });

    sendHtml(res, html);
  } catch {
    return sendNotFound(res);
  }
});

// GET /post - one-minute posting flow. Values can be prefilled from the URL so
// support replies can send a business a ready-to-finish link. The `pf_` keys are
// the documented ones; the older `name`/`city` keys keep working.
router.get('/post', (req: Request, res: Response) => {
  const raw = (key: string): string => (typeof req.query[key] === 'string' ? (req.query[key] as string) : '');
  const firstOf = (...keys: string[]): string => {
    for (const key of keys) {
      const value = raw(key);
      if (value) return value;
    }
    return '';
  };

  // Validate (and bound) prefilled values. Rendering also HTML-escapes them.
  const name = clean(firstOf('pf_name', 'name'), 80);
  const email = clean(firstOf('pf_email', 'email'), 160);
  const city = clean(firstOf('pf_city', 'city'), 80);
  const web = clean(firstOf('pf_web', 'web', 'website'), 200);
  const phone = clean(firstOf('pf_phone', 'phone'), 40);
  const rawSource = raw('source');
  const rawListing = raw('listing');
  const source = /^[a-z0-9_-]{0,32}$/i.test(rawSource) ? rawSource : '';
  const listing = /^[a-z0-9_-]{0,64}$/i.test(rawListing) ? rawListing : '';

  const html = renderPostPage({
    name,
    email,
    city,
    web,
    phone,
    source,
    listing,
    countries: POST_COUNTRIES,
    meta: {
      title: 'Post a deal for your business - DealPass',
      description:
        'Post your first local deal free in about a minute. We review every deal before it goes live.',
      canonical: `${siteUrl}/post`,
      image: OG_IMAGE,
      noindex: pageNoindex('/post'),
      breadcrumbs: [
        { name: 'Home', url: `${siteUrl}/` },
        { name: 'Post a deal', url: `${siteUrl}/post` },
      ],
    },
  });

  // The GET form echoes prefilled values from the URL, so it is never cached.
  sendHtml(res, html, 200, 'private');
});

// POST /post - submit a deal for moderation (the one-minute mobile flow).
router.post('/post', async (req: Request, res: Response) => {
  const body = req.body || {};
  const email = clean(body.email, 160);
  const businessName = clean(body.businessName, 80);
  const city = clean(body.city, 80);
  const rawCountry = clean(body.country, 8).toUpperCase();
  const country = POST_COUNTRIES.some((c) => c.code === rawCountry) ? rawCountry : 'OTHER';
  const title = clean(body.title, 120);
  const whatYouGet = clean(body.whatYouGet, 600);
  const offerValue = clean(body.offerValue, 60);
  const expiry = clean(body.expiry, 10);
  const photoUrl = clean(body.photoUrl, 500);

  const renderError = (message: string) =>
    sendHtml(
      res,
      renderMessagePage({
        meta: {
          title: 'Post a deal - DealPass',
          description: 'Post a free local deal.',
          canonical: `${siteUrl}/post`,
          noindex: pageNoindex('/post'),
          breadcrumbs: [
            { name: 'Home', url: `${siteUrl}/` },
            { name: 'Post a deal', url: `${siteUrl}/post` },
          ],
        },
        heading: 'We could not post that',
        message,
        ctaHref: '/post',
        ctaLabel: 'Back to the form',
      }),
      400,
      'private'
    );

  if (!EMAIL_RE.test(email)) return renderError('Please enter a valid email address.');
  if (!businessName) return renderError('Please enter your business name.');
  if (!city) return renderError('Please enter your suburb or city.');
  if (!title) return renderError('Please enter a deal title.');
  if (!whatYouGet) return renderError('Please describe what the customer gets.');

  const validTo = new Date(`${expiry}T23:59:59.000Z`);
  if (!expiry || Number.isNaN(validTo.getTime())) return renderError('Please choose a valid expiry date.');

  const imageUrl = /^https?:\/\/\S+$/i.test(photoUrl) ? photoUrl : null;

  try {
    // Family-safe / AdSense-safe moderation. Prohibited categories are rejected
    // outright; everything else is queued for a human to approve.
    const businessModeration = await moderateBusinessProfile(businessName, whatYouGet, undefined);
    if (businessModeration.status === 'REJECTED') {
      return renderError(businessModeration.reasoning.join(' '));
    }
    const moderation = await moderateOfferContent(title, whatYouGet, 0);
    if (moderation.status === 'REJECTED') {
      return renderError(moderation.reasoning.join(' '));
    }

    const finalTitle = moderation.suggestedTitle || title;

    // Accounts are passwordless: the owner signs in through the emailed magic
    // link, so we create the user with a random password they never see.
    const passwordHash = await hashPassword(randomBytes(24).toString('hex'));

    const { userId, offerId } = await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { email } });
      if (!user) {
        user = await tx.user.create({
          data: {
            email,
            passwordHash,
            name: businessName,
            role: 'BUSINESS_OWNER',
            referralCode: `BIZ${randomBytes(4).toString('hex').toUpperCase()}`,
            city,
            country,
            emailVerified: false,
          },
        });
      }

      let business = await tx.business.findFirst({ where: { ownerUserId: user.id } });
      if (!business) {
        business = await tx.business.create({
          data: {
            ownerUserId: user.id,
            legalName: businessName,
            tradingName: businessName,
            city,
            country,
            currency: 'USD',
            timezone: 'UTC',
            email,
            categoryTags: '',
            status: 'PENDING_APPROVAL',
          } as any,
        });
      }

      const offer = await tx.offer.create({
        data: {
          businessId: business.id,
          title: finalTitle,
          shortDescription: whatYouGet,
          imageUrl: imageUrl ?? undefined,
          country,
          city,
          currency: 'USD',
          timezone: 'UTC',
          validFrom: new Date(),
          validTo,
          creditCost: 1,
          primaryPromotionTypeCode: 'DEAL',
          // Every posted deal lands in the moderation queue for a human to approve.
          status: 'PENDING_MODERATION',
          discountDetails: offerValue ? JSON.stringify({ offerValue }) : undefined,
          aiModerationResult: JSON.stringify({ score: moderation.score, reasoning: moderation.reasoning }),
        } as any,
      });

      await tx.offer.update({
        where: { id: offer.id },
        data: { publicUrlSlug: slugFor(finalTitle, offer.id) } as any,
      });

      return { userId: user.id, offerId: offer.id };
    });

    const link = buildMagicLink(userId);
    await sendEmail({
      to: email,
      subject: 'Your DealPass deal is in review',
      text: `Thanks for posting "${finalTitle}" on DealPass. It is now in review.\n\nSign in to manage your listing: ${link}\n`,
    });

    sendHtml(
      res,
      renderMessagePage({
        meta: {
          title: 'Deal submitted - DealPass',
          description: 'Your deal is in review.',
          canonical: `${siteUrl}/post`,
          noindex: pageNoindex('/post'),
          breadcrumbs: [
            { name: 'Home', url: `${siteUrl}/` },
            { name: 'Post a deal', url: `${siteUrl}/post` },
          ],
        },
        heading: 'Thanks - your deal is in review',
        message: `We have queued "${finalTitle}" (ref ${offerId.slice(0, 8)}) for review. We emailed a sign-in link to ${email} so you can manage it.`,
        ctaHref: '/',
        ctaLabel: 'Browse deals',
      }),
      200,
      'private'
    );
  } catch (error) {
    console.error('Public post error:', error);
    return renderError('Something went wrong submitting your deal. Please try again.');
  }
});

// GET /qr/<slug>.png - server-rendered QR code for the counter.
router.get('/qr/:slug', async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug).replace(/\.png$/i, '');
    const offer = await findOfferBySlug(slug);
    // Only approved deals get a QR code; pending/rejected deals 404.
    if (!offer || offer.status !== 'ACTIVE') return sendNotFound(res);

    const target = `${siteUrl}${dealPath(offer)}`;
    const buffer = await QRCode.toBuffer(target, { errorCorrectionLevel: 'H', width: 512 });

    res.set('Cache-Control', 'public, max-age=86400');
    res.status(200).type('image/png').send(buffer);
  } catch {
    return sendNotFound(res);
  }
});

export default router;
