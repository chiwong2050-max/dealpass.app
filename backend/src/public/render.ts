// Server-rendered public HTML for DealPass.
//
// These pages are intentionally dependency-free plain HTML with inlined CSS and
// NO JavaScript bundle: they must be readable by search/social crawlers and stay
// tiny (target: well under 50 KB) so they load fast on a phone. The "Save to my
// pass" button is a normal link that boots the SPA on demand.

import { breadcrumbList, faqPage, serialiseJsonLd, type Crumb } from './structuredData';
import { sisterApps, sisterDataBlock } from './sisters';

const SITE_NAME = 'DealPass';

/** Escape a value for safe interpolation into HTML text or attribute context. */
export const escapeHtml = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

export interface PageMeta {
  title: string;
  description: string;
  /** Absolute canonical URL. */
  canonical: string;
  /** Real image URL, or null to render a text-only social card. */
  image?: string | null;
  /** Plain-text description of the social image, for accessibility. */
  imageAlt?: string;
  /** When true, emit <meta name="robots" content="noindex">. */
  noindex: boolean;
  /**
   * Optional JSON-LD, embedded on this page only (e.g. Offer, LocalBusiness).
   * A BreadcrumbList is always added automatically from `breadcrumbs`.
   */
  jsonLd?: string | string[];
  /**
   * The visible path from the home page to this page, used to build a
   * BreadcrumbList. When omitted a single "Home" crumb is used.
   */
  breadcrumbs?: Crumb[];
  /**
   * Optional hreflang alternates. Only real, finished translations are listed,
   * so a page whose translation is unfinished is simply left out.
   */
  alternates?: Array<{ hreflang: string; href: string }>;
}

const BASE_CSS = `
:root{color-scheme:light dark}
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#0f172a;background:#f8fafc}
a{color:#2563eb}
.skip-link{position:absolute;left:-9999px;top:0;z-index:100;padding:10px 16px;border-radius:0 0 8px 0;background:#fff;color:#0f172a;font-weight:700;text-decoration:none}
.skip-link:focus{left:0;outline:2px solid #2563eb;outline-offset:2px}
.wrap{max-width:680px;margin:0 auto;padding:16px}
header.site{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 16px;padding:14px 16px;border-bottom:1px solid #e2e8f0;background:#fff}
header.site .brand{font-weight:700;font-size:18px;text-decoration:none;color:#0f172a}
header.site nav{display:flex;flex-wrap:wrap;gap:2px 14px}
header.site nav a{font-weight:600;font-size:14px;text-decoration:none;color:#334155}
header.site nav a:hover{color:#2563eb;text-decoration:underline}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:18px;margin:16px 0}
h1{font-size:24px;margin:0 0 6px}
h2{font-size:16px;margin:18px 0 6px}
.muted{color:#64748b;font-size:14px}
.area{color:#64748b;font-size:14px;margin:0 0 12px}
.hero-img{width:100%;border-radius:10px;display:block}
.textcard{border:2px dashed #cbd5e1;border-radius:10px;padding:22px;text-align:center;font-weight:700;color:#475569}
.price{font-size:22px;font-weight:800;color:#16a34a;margin:10px 0}
.badge{display:inline-block;font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:#fee2e2;color:#b91c1c}
.cta{display:inline-block;margin-top:14px;background:#2563eb;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;min-height:44px;font-size:16px;line-height:1.2;cursor:pointer}
.cta.alt{background:#fff;color:#2563eb;border:1px solid #2563eb}
button.cta{border:0}
.row{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid #f1f5f9}
.row:last-child{border-bottom:0}
.row img{width:56px;height:56px;object-fit:cover;border-radius:8px}
.row .t{font-weight:600;text-decoration:none;color:#0f172a}
.empty{text-align:center;padding:32px 16px}
ul.terms{padding-left:18px;margin:6px 0}
footer.site{color:#94a3b8;font-size:12px;text-align:center;padding:24px 16px}
footer.site a{color:#94a3b8;text-decoration:underline;margin:0 3px}
.dp-field{margin:0 0 14px}
.dp-field label{display:block;font-weight:600;font-size:14px;margin:0 0 6px;color:#0f172a}
.dp-field .req{color:#dc2626}
.dp-field input,.dp-field select,.dp-field textarea{width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:16px;line-height:1.4;min-height:44px;font-family:inherit;color:#0f172a;background:#fff}
.dp-field textarea{min-height:96px;resize:vertical}
.dp-field input:focus,.dp-field select:focus,.dp-field textarea:focus,.cta:focus-visible,a:focus-visible,button:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
.dp-field.has-error input,.dp-field.has-error select,.dp-field.has-error textarea{border-color:#dc2626;background:#fef2f2}
.dp-error{display:none;color:#b91c1c;font-size:13px;margin-top:6px}
.dp-field.has-error .dp-error{display:block}
.dp-policy-note{margin:14px 0 4px;font-size:14px;color:#334155}
.dp-policy-note a{font-weight:600}
@media (prefers-color-scheme:dark){
body{background:#0f172a;color:#e2e8f0}
header.site,.card{background:#1e293b;border-color:#334155}
header.site .brand,.row .t{color:#e2e8f0}
header.site nav a{color:#cbd5e1}
.muted,.area{color:#94a3b8}
.dp-field label{color:#e2e8f0}
.dp-field input,.dp-field select,.dp-field textarea{background:#0f172a;color:#e2e8f0;border-color:#475569}
.dp-field.has-error input,.dp-field.has-error select,.dp-field.has-error textarea{background:#450a0a;border-color:#f87171}
.dp-error{color:#fca5a5}
.dp-policy-note{color:#cbd5e1}
}
`;

// Styles for the public-page blocks that are injected into the SPA shell
// (inside #root). They are inlined into the page head so the pre-React paint
// is readable and laid out sensibly; React replaces the whole #root subtree.
const DP_CSS = `
.skip-link{position:absolute;left:-9999px;top:0;z-index:100;padding:10px 16px;border-radius:0 0 8px 0;background:#fff;color:#0f172a;font-weight:700;text-decoration:none}
.skip-link:focus{left:0;outline:2px solid #2563eb;outline-offset:2px}
.dp-hero{padding:4px 0 8px}
.dp-hero h1{font-size:26px;margin:0 0 8px}
.dp-hero p{font-size:15px;color:#475569;margin:0 0 14px}
.dp-card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:18px;margin:16px 0}
.dp-card h2{font-size:16px;margin:0 0 8px}
.dp-card ol,.dp-card ul{padding-left:18px;margin:6px 0}
.dp-card li{margin:4px 0}
.dp-btn{display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;margin:6px 8px 0 0}
.dp-btn-alt{background:#fff;color:#2563eb;border:1px solid #2563eb}
.dp-muted{color:#64748b;font-size:14px}
.dp-crumbs{font-size:13px;margin:0 0 12px}
.dp-crumbs ol{list-style:none;display:flex;flex-wrap:wrap;align-items:center;padding:0;margin:0}
.dp-crumbs li{display:flex;align-items:center}
.dp-crumbs li+li::before{content:"\\203A";margin:0 6px;color:#94a3b8}
.dp-crumbs a{color:#2563eb;text-decoration:none}
.dp-crumbs a:hover{text-decoration:underline}
.dp-crumbs [aria-current]{color:#64748b}
.dp-empty{text-align:center;padding:22px 12px}
.dp-offer{list-style:none;padding:12px 0;border-bottom:1px solid #f1f5f9}
.dp-offer:last-child{border-bottom:0}
.dp-offer-title{font-weight:600;text-decoration:none;color:#0f172a;display:block}
.dp-offer-meta{color:#64748b;font-size:14px}
.dp-loc{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin:12px 0}
.dp-loc label{display:block;font-size:13px;color:#475569;margin-bottom:4px}
.dp-loc input{flex:1 1 200px;min-width:0;padding:10px;border:1px solid #cbd5e1;border-radius:8px}
.dp-loc button{background:#2563eb;color:#fff;border:0;font-weight:700;padding:11px 18px;border-radius:8px;cursor:pointer}
.dp-form label{display:block;font-weight:600;font-size:14px;margin:12px 0 4px}
.dp-form input,.dp-form textarea{width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;background:#fff;color:#0f172a}
.dp-form textarea{min-height:120px;resize:vertical}
.dp-form button{background:#2563eb;color:#fff;border:0;font:inherit;font-weight:700;padding:12px 20px;border-radius:10px;cursor:pointer;margin-top:12px}
.dp-form .dp-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.dp-pager{margin:16px 0;display:flex;flex-wrap:wrap;gap:8px}
.dp-pager a,.dp-pager span{padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;text-decoration:none;color:#2563eb;font-size:14px}
.dp-pager .dp-cur{background:#2563eb;color:#fff;border-color:#2563eb}
.dp-links a{display:inline-block;margin:0 12px 6px 0;font-size:14px}
.dp-share{margin-top:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.dp-share a{padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;text-decoration:none;color:#2563eb;font-size:14px;font-weight:600}
.dp-share span{color:#64748b;font-size:14px}
.dp-foot{color:#94a3b8;font-size:12px;text-align:center;padding:24px 16px}
.dp-foot a{color:#94a3b8;text-decoration:underline;margin:0 3px}
.dp-sisters{margin:8px 0 0}
@media (prefers-color-scheme:dark){
.dp-card{background:#1e293b;border-color:#334155}
.dp-offer{border-color:#334155}
.dp-offer-title{color:#e2e8f0}
.dp-hero p,.dp-muted,.dp-offer-meta{color:#94a3b8}
.dp-form input,.dp-form textarea{background:#0f172a;color:#e2e8f0;border-color:#334155}
.dp-form label{color:#cbd5e1}
}
`;

/** The origin of a canonical URL, or '' when it is not an absolute URL. */
const originOf = (canonical: string): string => {
  try {
    return new URL(canonical).origin;
  } catch {
    return '';
  }
};

/** The crumbs for a page, defaulting to a single "Home" crumb. */
const crumbsFor = (meta: PageMeta): Crumb[] => {
  if (meta.breadcrumbs && meta.breadcrumbs.length) return meta.breadcrumbs;
  const origin = originOf(meta.canonical);
  return [{ name: 'Home', url: origin ? `${origin}/` : '/' }];
};

/**
 * A small visible breadcrumb matching the BreadcrumbList JSON-LD. Only pages
 * that declare a real path get one (a lone "Home" crumb is not a breadcrumb).
 */
const renderCrumbs = (meta: PageMeta): string => {
  const crumbs = meta.breadcrumbs || [];
  if (crumbs.length < 2) return '';
  const items = crumbs
    .map((crumb, index) => {
      const label = escapeHtml(crumb.name);
      return index === crumbs.length - 1
        ? `<li><span aria-current="page">${label}</span></li>`
        : `<li><a href="${escapeHtml(crumb.url)}">${label}</a></li>`;
    })
    .join('');
  return `<nav class="dp-crumbs" aria-label="Breadcrumb"><ol>${items}</ol></nav>`;
};

/**
 * Every page gets a BreadcrumbList, plus any page-specific JSON-LD (Offer,
 * LocalBusiness, Place, ItemList, FAQPage). Returned as ready-to-embed
 * <script> strings.
 */
const jsonLdScripts = (meta: PageMeta): string[] => {
  const blocks: string[] = [serialiseJsonLd(breadcrumbList(crumbsFor(meta)))];
  const extra = meta.jsonLd ? (Array.isArray(meta.jsonLd) ? meta.jsonLd : [meta.jsonLd]) : [];
  for (const block of extra) {
    if (block) blocks.push(block);
  }
  return blocks.map((block) => `<script type="application/ld+json">${block}</script>`);
};

// A discreet footer, shown on every server-rendered page (and inside the SPA
// shell before React takes over) so crawlers and no-JS visitors always have a
// route to the legal pages - and to the daily sister-apps list from the
// funnel feed (see sisters.ts). React replaces the whole #root subtree on
// boot, so the footer - and its sister-apps row - is never shown twice.
const sisterStrip = (): string => {
  const sisters = sisterApps();
  if (!sisters.length) return '';
  const links = sisters
    .map((s) => `<a href="${escapeHtml(s.url)}">${escapeHtml(s.name)} — ${escapeHtml(s.desc)}</a>`)
    .join(' · ');
  return `<p class="dp-sisters">Related free apps: ${links}</p>`;
};

const siteFooter = (): string =>
  `<footer class="site dp-foot">${SITE_NAME} - local deals worldwide. <a href="/about">About</a> · <a href="/contact">Contact</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/listing-policy/">What we can't list</a>${sisterStrip()}</footer>`;

const renderPage = (meta: PageMeta, body: string): string => {
  const image = meta.image
    ? `
<meta property="og:image" content="${escapeHtml(meta.image)}" />${
        meta.imageAlt
          ? `
<meta property="og:image:alt" content="${escapeHtml(meta.imageAlt)}" />
<meta name="twitter:image:alt" content="${escapeHtml(meta.imageAlt)}" />`
          : ''
      }
<meta name="twitter:image" content="${escapeHtml(meta.image)}" />
<meta name="twitter:card" content="summary_large_image" />`
    : `
<meta name="twitter:card" content="summary" />`;

  const robots = meta.noindex ? '<meta name="robots" content="noindex" />' : '';
  // Every page carries a BreadcrumbList, plus any page-specific structured data.
  const jsonLd = jsonLdScripts(meta)
    .map((script) => `\n${script}`)
    .join('');
  // hreflang alternates, listing only real translations.
  const alternates = (meta.alternates || [])
    .map((a) => `\n<link rel="alternate" hreflang="${escapeHtml(a.hreflang)}" href="${escapeHtml(a.href)}" />`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<title>${escapeHtml(meta.title)}</title>
<meta name="description" content="${escapeHtml(meta.description)}" />
${robots}
<link rel="canonical" href="${escapeHtml(meta.canonical)}" />${alternates}
<meta property="og:site_name" content="${SITE_NAME}" />
<meta property="og:title" content="${escapeHtml(meta.title)}" />
<meta property="og:description" content="${escapeHtml(meta.description)}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${escapeHtml(meta.canonical)}" />${image}${jsonLd}
<style>${BASE_CSS}${DP_CSS}</style>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site"><a class="brand" href="/">${SITE_NAME}</a><nav aria-label="Main"><a href="/offers">Browse deals</a><a href="/how-it-works">How it works</a><a href="/for-businesses">For businesses</a><a href="/post">Post a deal</a></nav></header>
<main id="main" class="wrap" tabindex="-1">
${body}
</main>
${siteFooter()}
</body>
</html>`;
};

/**
 * A "Call" link, rendered only when the listing carries a real dialable number.
 * When there is no usable number we render nothing (never a dead button).
 */
const renderCallLink = (phone?: string | null): string => {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  const match = raw.match(/\+?[0-9][0-9\s().-]{5,}/);
  if (!match) return '';
  const digits = match[0].replace(/[^0-9]/g, '');
  if (digits.length < 7) return '';
  const tel = match[0].replace(/[^+0-9]/g, '');
  return `<a class="cta alt" href="tel:${escapeHtml(tel)}">Call</a>`;
};

/**
 * "Share this deal" links. They always point at the clean deal URL (never a
 * tracking URL) so the share does not split the page's strength.
 */
const renderShareActions = (cleanUrl: string, title: string): string => {
  const message = `${title} on DealPass: ${cleanUrl}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(message)}`;
  const sms = `sms:?&body=${encodeURIComponent(message)}`;
  return `<div class="dp-share">
    <span>Share this deal:</span>
    <a data-umami-event="Share deal" href="${escapeHtml(wa)}" rel="nofollow noopener" target="_blank">WhatsApp</a>
    <a data-umami-event="Share deal" href="${escapeHtml(sms)}">SMS</a>
    <a data-umami-event="Share deal" href="${escapeHtml(cleanUrl)}">Copy link</a>
  </div>`;
};

export interface DealPageInput {
  title: string;
  businessName: string;
  area: string;
  description: string;
  price: string | null;
  terms: string[];
  expiryText: string;
  imageUrl: string | null;
  expired: boolean;
  meta: PageMeta;
  /** SPA route that opens the offer with the pass-saving flow. */
  saveUrl: string;
  /** Real business phone number, or null/undefined when there is none. */
  phone?: string | null;
}

export const renderDealPage = (input: DealPageInput): string => {
  const hero = input.imageUrl
    ? `<img class="hero-img" src="${escapeHtml(input.imageUrl)}" alt="${escapeHtml(input.title)}" />`
    : `<div class="textcard">${escapeHtml(input.businessName)}</div>`;

  const expiredBadge = input.expired
    ? `<p><span class="badge">Expired</span></p>`
    : '';

  const terms = input.terms.length
    ? `<h2>Terms</h2><ul class="terms">${input.terms
        .map((t) => `<li>${escapeHtml(t)}</li>`)
        .join('')}</ul>`
    : '';

  const body = `
${hero}
<div class="card">
  ${expiredBadge}
  <h1>${escapeHtml(input.title)}</h1>
  <p class="area">${escapeHtml(input.businessName)} &middot; ${escapeHtml(input.area)}</p>
  ${input.price ? `<p class="price">${escapeHtml(input.price)}</p>` : ''}
  <p>${escapeHtml(input.description)}</p>
  <h2>Valid until</h2>
  <p class="muted">${escapeHtml(input.expiryText)}</p>
  ${terms}
  <a class="cta" data-umami-event="Save deal" href="${escapeHtml(input.saveUrl)}">Save to my pass</a>
  ${renderCallLink(input.phone)}
  ${input.expired ? '' : renderShareActions(input.meta.canonical, input.title)}
</div>`;

  return renderPage(input.meta, body);
};

export interface BusinessPageInput {
  businessName: string;
  area: string;
  description: string;
  deals: Array<{ title: string; url: string; imageUrl: string | null }>;
  meta: PageMeta;
  postUrl: string;
  /** Real business phone number, or null/undefined when there is none. */
  phone?: string | null;
}

export const renderBusinessPage = (input: BusinessPageInput): string => {
  const list = input.deals.length
    ? input.deals
        .map(
          (d) => `<div class="row">
    ${d.imageUrl ? `<img src="${escapeHtml(d.imageUrl)}" alt="" />` : ''}
    <a class="t" href="${escapeHtml(d.url)}">${escapeHtml(d.title)}</a>
  </div>`
        )
        .join('')
    : `<p class="muted">No live deals right now.</p>`;

  const body = `
<div class="card">
  <h1>${escapeHtml(input.businessName)}</h1>
  <p class="area">${escapeHtml(input.area)}</p>
  ${input.description ? `<p>${escapeHtml(input.description)}</p>` : ''}
  ${renderCallLink(input.phone)}
</div>
<div class="card">
  <h2>Live deals</h2>
  ${list}
  <a class="cta alt" href="${escapeHtml(input.postUrl)}">Post a free deal</a>
</div>`;

  return renderPage(input.meta, body);
};

export interface CityPageInput {
  country: string;
  city: string;
  deals: Array<{ title: string; url: string; imageUrl: string | null; businessName: string }>;
  meta: PageMeta;
  postUrl: string;
  /** Nearby city pages to link from this one. */
  otherCities?: Array<{ name: string; url: string }>;
}

export const renderCityPage = (input: CityPageInput): string => {
  const list = input.deals.length
    ? input.deals
        .map(
          (d) => `<div class="row">
    ${d.imageUrl ? `<img src="${escapeHtml(d.imageUrl)}" alt="" />` : ''}
    <div>
      <a class="t" href="${escapeHtml(d.url)}">${escapeHtml(d.title)}</a>
      <div class="muted">${escapeHtml(d.businessName)}</div>
    </div>
  </div>`
        )
        .join('')
    : `<div class="empty">
    <p><strong>No deals here yet.</strong></p>
    <p class="muted">Own a local business? List your first deal free.</p>
    <a class="cta" href="${escapeHtml(input.postUrl)}">Are you a local business? Post a free deal</a>
  </div>`;

  const otherCities = (input.otherCities || []).length
    ? `<div class="card">
  <h2>Other cities</h2>
  <p>${input.otherCities!
    .map((c) => `<a href="${escapeHtml(c.url)}">${escapeHtml(c.name)}</a>`)
    .join(' · ')}</p>
</div>`
    : '';

  const body = `
<div class="card">
  <h1>Deals in ${escapeHtml(input.city)}</h1>
  <p class="area">${escapeHtml(input.city)}, ${escapeHtml(input.country)}</p>
  ${list}
  ${input.deals.length ? `<a class="cta alt" href="${escapeHtml(input.postUrl)}">Are you a local business? Post a free deal</a>` : ''}
</div>
${otherCities}`;

  return renderPage(input.meta, body);
};

export interface PostPageInput {
  /** Prefilled values echoed back into the form (already validated + escaped). */
  name: string;
  email: string;
  city: string;
  web: string;
  phone: string;
  source: string;
  listing: string;
  countries: Array<{ code: string; name: string }>;
  meta: PageMeta;
}

const inputStyle = 'width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:16px;min-height:44px;line-height:1.4';

/**
 * The one-minute posting flow for a business owner. Three steps shown on a
 * single mobile screen: 1) contact email, 2) business details, 3) the offer.
 * Values in the URL (pf_name, pf_email, pf_city, pf_web, pf_phone) prefill the
 * matching fields so support replies can send a ready-to-finish link.
 */
export const renderPostPage = (input: PostPageInput): string => {
  const countryOptions = input.countries
    .map((c) => `<option value="${escapeHtml(c.code)}">${escapeHtml(c.name)}</option>`)
    .join('');

  const body = `
<div class="card">
  <h1>Post a deal for your business</h1>
  <p class="muted">One minute, three steps. We review every deal before it goes live.</p>
  <p>Posting is free. We only need your contact email, a few details about your business,
  and the offer itself. Sign-in is by email link - there is no password to remember.</p>
</div>
<div class="card">
  <h2>What we need</h2>
  <ul class="terms">
    <li>A contact email so you can sign in and manage the listing.</li>
    <li>Your business name and the suburb or city where you trade.</li>
    <li>The offer: a short title, what the customer gets, and an end date.</li>
    <li>A photo is optional. Use a real photo of your business or offer.</li>
  </ul>
  <h2>How review works</h2>
  <p>Every deal is checked by a person before it goes live. We keep listings family-safe and
  honest, so most reviews are quick. You will get an email when your deal is approved.</p>
</div>
<div class="card">
  <h2>Tips for a deal that gets approved</h2>
  <ul class="terms">
    <li>Say what the customer gets in the title, for example "2-for-1 burgers" rather than "Great deal".</li>
    <li>Describe exactly what is included, and list any conditions such as one per customer or weekdays only.</li>
    <li>Choose a realistic end date, and keep the deal available while it runs.</li>
    <li>Add a real photo of your business or the offer if you have one.</li>
    <li>Make sure the price or discount is accurate and the offer is lawful where you trade.</li>
  </ul>
  <p class="muted">Before you submit, check <a href="/listing-policy/">what we can't list</a>.</p>
</div>
<form class="card" id="post-deal-form" data-growth="growth-theme-4" method="post" action="/post">
  <h2>Step 1 - Your email</h2>
  <div class="dp-field">
    <label for="post-email">Contact email <span class="req" aria-hidden="true">*</span></label>
    <input id="post-email" name="email" type="email" required autocomplete="email" inputmode="email" value="${escapeHtml(input.email)}" placeholder="you@example.com" aria-describedby="post-email-error" />
    <p class="dp-error" id="post-email-error" aria-live="polite"></p>
  </div>

  <h2>Step 2 - Your business</h2>
  <div class="dp-field">
    <label for="post-businessName">Business name <span class="req" aria-hidden="true">*</span></label>
    <input id="post-businessName" name="businessName" type="text" required autocomplete="organization" value="${escapeHtml(input.name)}" placeholder="Business name" aria-describedby="post-businessName-error" />
    <p class="dp-error" id="post-businessName-error" aria-live="polite"></p>
  </div>
  <div class="dp-field">
    <label for="post-city">Suburb or city <span class="req" aria-hidden="true">*</span></label>
    <input id="post-city" name="city" type="text" required autocomplete="address-level2" value="${escapeHtml(input.city)}" placeholder="Suburb or city" aria-describedby="post-city-error" />
    <p class="dp-error" id="post-city-error" aria-live="polite"></p>
  </div>
  <div class="dp-field">
    <label for="post-phone">Phone <span class="muted" style="font-weight:400">(optional)</span></label>
    <input id="post-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" value="${escapeHtml(input.phone)}" placeholder="e.g. 0412 345 678" aria-describedby="post-phone-error" />
    <p class="dp-error" id="post-phone-error" aria-live="polite"></p>
  </div>
  <div class="dp-field">
    <label for="post-website">Website <span class="muted" style="font-weight:400">(optional)</span></label>
    <input id="post-website" name="website" type="url" autocomplete="url" inputmode="url" value="${escapeHtml(input.web)}" placeholder="https://example.com" aria-describedby="post-website-error" />
    <p class="dp-error" id="post-website-error" aria-live="polite"></p>
  </div>
  <div class="dp-field">
    <label for="post-country">Country</label>
    <select id="post-country" name="country" aria-describedby="post-country-error">${countryOptions}</select>
    <p class="dp-error" id="post-country-error" aria-live="polite"></p>
  </div>

  <h2>Step 3 - Your offer</h2>
  <div class="dp-field">
    <label for="post-title">Deal title <span class="req" aria-hidden="true">*</span></label>
    <input id="post-title" name="title" type="text" required placeholder="e.g. 2-for-1 burgers" aria-describedby="post-title-error" />
    <p class="dp-error" id="post-title-error" aria-live="polite"></p>
  </div>
  <div class="dp-field">
    <label for="post-whatYouGet">What the customer gets <span class="req" aria-hidden="true">*</span></label>
    <textarea id="post-whatYouGet" name="whatYouGet" required rows="3" placeholder="Describe the offer and any conditions" aria-describedby="post-whatYouGet-error"></textarea>
    <p class="dp-error" id="post-whatYouGet-error" aria-live="polite"></p>
  </div>
  <div class="dp-field">
    <label for="post-offerValue">Price or % off <span class="muted" style="font-weight:400">(optional)</span></label>
    <input id="post-offerValue" name="offerValue" type="text" placeholder="e.g. 50% off, $15" aria-describedby="post-offerValue-error" />
    <p class="dp-error" id="post-offerValue-error" aria-live="polite"></p>
  </div>
  <div class="dp-field">
    <label for="post-expiry">End date <span class="req" aria-hidden="true">*</span></label>
    <input id="post-expiry" name="expiry" type="date" required aria-describedby="post-expiry-error" />
    <p class="dp-error" id="post-expiry-error" aria-live="polite"></p>
  </div>
  <div class="dp-field">
    <label for="post-photoUrl">Photo URL <span class="muted" style="font-weight:400">(optional)</span></label>
    <input id="post-photoUrl" name="photoUrl" type="url" inputmode="url" placeholder="https://..." aria-describedby="post-photoUrl-error" />
    <p class="dp-error" id="post-photoUrl-error" aria-live="polite"></p>
  </div>

  <input type="hidden" name="source" value="${escapeHtml(input.source)}" />
  <input type="hidden" name="listing" value="${escapeHtml(input.listing)}" />
  <p class="dp-policy-note">Please check <a href="/listing-policy/">what we can't list</a> before submitting.</p>
  <button class="cta" type="submit">Submit for review</button>
</form>
<script>
(function () {
  var form = document.getElementById('post-deal-form');
  if (!form) return;
  form.setAttribute('novalidate', '');
  function msg(field) {
    var v = field.value.trim();
    if (field.hasAttribute('required') && !v) return 'This field is required.';
    if (!v) return '';
    if (field.type === 'email' && field.validity.typeMismatch) return 'Please enter a valid email address (like name@example.com).';
    if (field.type === 'url' && field.validity.typeMismatch) return 'Please enter a valid URL starting with https://';
    return '';
  }
  function show(field) {
    var err = document.getElementById(field.id + '-error');
    var wrap = field.closest('.dp-field');
    var m = msg(field);
    if (err) err.textContent = m;
    if (wrap) wrap.classList.toggle('has-error', !!m);
    return !m;
  }
  form.addEventListener('submit', function (e) {
    var fields = form.querySelectorAll('input, textarea, select');
    var firstBad = null;
    for (var i = 0; i < fields.length; i++) {
      if (!show(fields[i]) && !firstBad) firstBad = fields[i];
    }
    if (firstBad) {
      e.preventDefault();
      firstBad.focus({ preventScroll: false });
      firstBad.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  });
  form.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.id && t.closest('.dp-field')) show(t);
  });
  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.id && t.closest('.dp-field')) show(t);
  });
})();
</script>`;

  return renderPage(input.meta, body);
};

export interface MessagePageInput {
  meta: PageMeta;
  heading: string;
  message: string;
  ctaHref?: string;
  ctaLabel?: string;
}

/** A small standalone page used for post-flow success and validation errors. */
export const renderMessagePage = (input: MessagePageInput): string => {
  const cta =
    input.ctaHref && input.ctaLabel
      ? `<a class="cta" href="${escapeHtml(input.ctaHref)}">${escapeHtml(input.ctaLabel)}</a>`
      : '';
  const body = `
<div class="card empty">
  <h1>${escapeHtml(input.heading)}</h1>
  <p class="muted">${escapeHtml(input.message)}</p>
  ${cta}
</div>`;
  return renderPage(input.meta, body);
};

export const renderNotFoundPage = (): string => {
  const body = `
<div class="card empty">
  <h1>Page not found</h1>
  <p class="muted">We could not find that page. It may have moved or never existed.</p>
  <p>
    <a class="cta" href="/">Home</a>
    <a class="cta alt" href="/offers">Deals</a>
    <a class="cta alt" href="/post">Post a deal</a>
  </p>
</div>`;
  return renderPage(
    {
      title: `Page not found - ${SITE_NAME}`,
      description: 'The page you requested could not be found.',
      canonical: '/',
      noindex: true,
    },
    body
  );
};

export interface FaqItem {
  question: string;
  answer: string;
}

/**
 * The frequently asked questions. Kept family-safe and plain-spoken. The same
 * list feeds the on-page answers and the FAQPage structured data.
 */
export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'How do deals work?',
    answer:
      'Pick your city or area, browse deals by category, then open a deal to see the details, dates and conditions. When you unlock a deal you get a coupon or QR code to show at the business when you pay.',
  },
  {
    question: 'Do I buy the deal from DealPass?',
    answer:
      'No. DealPass is a discovery platform. Deals are listed by the merchants themselves, and any purchase, booking or redemption is made directly with the merchant. DealPass does not sell the products or services.',
  },
  {
    question: 'How much does it cost a business to post a deal?',
    answer:
      'Posting a deal is free today. We are not charging businesses to list right now. If that ever changes we will say so plainly on this site before any charge applies.',
  },
  {
    question: 'How does the review work when a business posts a deal?',
    answer:
      'Every deal is checked by a person before it goes live. We keep listings family-safe and honest, so most reviews are quick. A deal only appears on the site once it has been approved.',
  },
  {
    question: 'What does a DealPass pass look like?',
    answer:
      'A pass is a coupon code with a QR code, shown on your phone. It carries the deal details, the dates it is valid and any conditions, so the business can check it at the counter in seconds.',
  },
  {
    question: 'How does redemption work?',
    answer:
      'Open the deal and show the coupon or QR code when you pay. The business applies the discount and you pay them directly. DealPass does not take a payment and is not part of the sale.',
  },
  {
    question: 'Does DealPass use my current location?',
    answer:
      'No. You can always type a suburb or postcode and pick from a list. The "Near me" option only uses your device location if you tap it, and it is never the only way to search.',
  },
  {
    question: 'How do I report a problem with a deal?',
    answer:
      'Open the deal and tap "Report a problem". Choose a reason such as the deal has ended, the price or details look wrong, or it is a duplicate, and add an optional note. We review every report by hand and nothing changes until we have checked it.',
  },
  {
    question: 'Can I save deals for later?',
    answer:
      'Yes. Tap "Save" on any deal to keep it in My list. Your saved deals are kept on your own device only, so no account is needed, and you can remove items at any time.',
  },
  {
    question: 'How can I support DealPass?',
    answer:
      'You can support DealPass by sharing deals with friends and family, or by telling a local business about us. Thank you for helping local businesses.',
  },
];

/**
 * The short FAQ shown on the home page. The same list feeds the visible
 * questions and the FAQPage structured data, so they can never drift apart.
 */
export const HOME_FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What is DealPass?',
    answer:
      'DealPass is a local deals site. Shoppers browse deals from nearby businesses, and local businesses post deals for free today. We review each deal by hand before it goes live.',
  },
  {
    question: 'How do I find deals near me?',
    answer:
      'Open the deals page and type your suburb or postcode, or pick a city from the list. You can also tap Near me if you want to use your device location. Then browse by category and open any deal to see the details, dates and conditions.',
  },
  {
    question: 'How much does it cost a business to post a deal?',
    answer:
      'Posting a deal is free today. We are not charging businesses to list right now. If that ever changes we will say so plainly on the site before any charge applies.',
  },
  {
    question: 'Do I pay DealPass or the business?',
    answer:
      'You pay the business directly. DealPass is a discovery platform and does not sell the products or services, take a payment, or take part in the sale.',
  },
  {
    question: 'How do I redeem a deal?',
    answer:
      'Open the deal and show the coupon or QR code on your phone when you pay. The business applies the discount and checks the pass at the counter.',
  },
  {
    question: 'Can I save deals for later?',
    answer:
      'Yes. Tap Save on any deal to keep it in My list. Saved deals stay on your own device, so no account is needed, and you can remove them at any time.',
  },
];

export const renderFaqPage = (siteUrl = ''): string => {
  const base = siteUrl.replace(/\/+$/, '');
  const items = FAQ_ITEMS.map(
    (item) => `<h2>${escapeHtml(item.question)}</h2>
  <p>${escapeHtml(item.answer)}</p>`
  ).join('\n  ');

  const body = `
<div class="card">
  <h1>Frequently asked questions</h1>
  <p class="muted">How DealPass works, what it costs, how review and redemption work, and how to save deals.</p>
  ${items}
  <p><a class="cta" href="/offers">Browse deals</a>
  <a class="cta alt" href="/post">Post a deal</a></p>
</div>`;

  const jsonLd = serialiseJsonLd(faqPage(FAQ_ITEMS));

  return renderPage(
    {
      title: `Frequently asked questions - ${SITE_NAME}`,
      description:
        'Answers about how DealPass deals work, what posting costs, how review and redemption work, and how to save deals.',
      canonical: `${base}/faq`,
      image: base ? `${base}/pwa-512x512.png` : null,
      // The FAQ page is always indexable: it was indexable before the
      // INDEX_PUBLIC_PAGES switch was added and must stay that way, whatever
      // INDEX_PUBLIC_PAGES or the thin-page switch says.
      noindex: false,
      jsonLd,
      breadcrumbs: [
        { name: 'Home', url: `${base}/` },
        { name: 'Frequently asked questions', url: `${base}/faq` },
      ],
      alternates: [
        { hreflang: 'en', href: `${base}/faq` },
        { hreflang: 'x-default', href: `${base}/faq` },
      ],
    },
    body
  );
};

// ---------------------------------------------------------------------------
// Pages that live inside the single-page app.
//
// For these the router passes the built SPA shell (dist/index.html). We replace
// the shell's title/description/canonical/OG tags with this page's values and
// drop the real body inside <div id="root">. The SPA bundle then takes over on
// load and React renders the same page, so the visitor never sees an empty
// shell and crawlers get the content without running JavaScript. When the shell
// is not available (dev, tests) the same body is served as a standalone page.
// ---------------------------------------------------------------------------

/** Replace one head tag, or insert it if the pattern is not present. */
const swapTag = (html: string, pattern: RegExp, replacement: string): string =>
  pattern.test(html) ? html.replace(pattern, replacement) : html;

const injectIntoShell = (shell: string, meta: PageMeta, body: string): string => {
  let html = shell;

  html = swapTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);
  html = swapTag(
    html,
    /<meta\s+name="description"[^>]*>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );
  html = swapTag(
    html,
    /<link\s+rel="canonical"[^>]*>/i,
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`
  );
  html = swapTag(
    html,
    /<meta\s+property="og:title"[^>]*>/i,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
  );
  html = swapTag(
    html,
    /<meta\s+property="og:description"[^>]*>/i,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
  );
  html = swapTag(
    html,
    /<meta\s+property="og:url"[^>]*>/i,
    `<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`
  );

  // Build the extra head tags for this page.
  const extra: string[] = [
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:type" content="website" />`,
  ];

  if (meta.image) {
    html = swapTag(
      html,
      /<meta\s+property="og:image"[^>]*>/i,
      `<meta property="og:image" content="${escapeHtml(meta.image)}" />`
    );
    if (meta.imageAlt) {
      extra.push(`<meta property="og:image:alt" content="${escapeHtml(meta.imageAlt)}" />`);
      extra.push(`<meta name="twitter:image:alt" content="${escapeHtml(meta.imageAlt)}" />`);
    }
    extra.push(`<meta name="twitter:card" content="summary_large_image" />`);
    extra.push(`<meta name="twitter:image" content="${escapeHtml(meta.image)}" />`);
  } else {
    // Remove the shell's default OG image so no page-level image is implied.
    html = html.replace(/\s*<meta\s+property="og:image"[^>]*>/i, '');
    extra.push(`<meta name="twitter:card" content="summary" />`);
  }

  // Exactly one robots directive per page.
  html = html.replace(/<meta\s+name="robots"[^>]*>\s*/i, '');
  if (meta.noindex) extra.push(`<meta name="robots" content="noindex" />`);
  // A BreadcrumbList on every page, plus any page-specific structured data.
  for (const script of jsonLdScripts(meta)) extra.push(script);
  for (const alt of meta.alternates || []) {
    extra.push(
      `<link rel="alternate" hreflang="${escapeHtml(alt.hreflang)}" href="${escapeHtml(alt.href)}" />`
    );
  }

  // Add the page-specific head tags and our layout CSS in one pass.
  const head = [...extra, `<style>${DP_CSS}</style>`].join('\n    ');
  html = html.replace(/<\/head>/i, `    ${head}\n  </head>`);

  // Every shell page gets the same keyboard skip link, even when the shell was
  // built before it existed.
  if (!/class="skip-link"/i.test(html)) {
    html = html.replace(/<body([^>]*)>/i, `<body$1><a class="skip-link" href="#main">Skip to content</a>`);
  }

  // Drop the real page into the app mount point, wrapped in the main landmark,
  // with a discreet footer so a crawler that does not run JavaScript still sees
  // the legal links (and the sister-apps row). React replaces the whole #root
  // subtree on boot, so visitors never see it twice.
  html = html.replace(/<div id="root"><\/div>/i, `<div id="root"><main id="main" tabindex="-1">${body}</main>${siteFooter()}</div>`);

  // The React footer reads this JSON data block (never an executable script,
  // so the CSP's script-src is unaffected) to render the same sister-apps row
  // from the same daily list. The function replacer keeps a "$" inside feed
  // text from ever being read as a replace pattern.
  html = html.replace(/<\/body>/i, (close) => `\n  ${sisterDataBlock()}\n  ${close}`);

  return html;
};

/** Standalone page when no SPA shell is available, otherwise injected into it. */
const compose = (meta: PageMeta, body: string, shell: string | null): string =>
  shell ? injectIntoShell(shell, meta, body) : renderPage(meta, body);

export interface OfferLink {
  title: string;
  businessName: string;
  area: string;
  url: string;
}

const offerRows = (offers: OfferLink[]): string =>
  `<ul>${offers
    .map(
      (o) => `<li class="dp-offer">
    <a class="dp-offer-title" href="${escapeHtml(o.url)}">${escapeHtml(o.title)}</a>
    <span class="dp-offer-meta">${escapeHtml(o.businessName)}${
        o.area ? ` &middot; ${escapeHtml(o.area)}` : ''
      }</span>
  </li>`
    )
    .join('')}</ul>`;

/** The shared, honest empty state used on the home and deals pages. */
const EMPTY_DEALS = `<div class="dp-empty">
    <p><strong>No deals here yet.</strong> We only list real deals posted by local businesses - we never show placeholder deals.</p>
    <p class="dp-muted">Know a business that should be here? Send them this link.</p>
    <a class="dp-btn" data-umami-event="Post a deal" href="/post">Post a deal</a>
    <a class="dp-btn dp-btn-alt" href="/for-businesses">For businesses</a>
  </div>`;

export interface HomePageInput {
  meta: PageMeta;
  offers: OfferLink[];
}

export const renderHomePage = (input: HomePageInput, shell: string | null = null): string => {
  const dealsSection = input.offers.length
    ? offerRows(input.offers)
    : EMPTY_DEALS;

  const body = `
<section class="dp-hero">
  <h1>Post your first deal free</h1>
  <p>Local businesses post a deal on DealPass for free. We review it, it goes live, and customers
  show a pass on their phone. Shoppers can find deals near them and redeem on their phone -
  DealPass does not sell anything, you pay the business directly.</p>
  <a class="dp-btn" data-umami-event="Post a deal" href="/post">Post a deal</a>
  <a class="dp-btn dp-btn-alt" data-umami-event="Find deals near me" href="/offers">Find deals near me</a>
</section>
<section class="dp-card">
  <h2>What is DealPass?</h2>
  <p>DealPass is a local deals site that brings shoppers and small businesses together. Shoppers can
  browse offers from nearby restaurants, cafes, salons, studios and shops, while local businesses get a
  simple way to fill quiet times and meet new customers. Every deal is posted by the business itself and
  checked by a person before it appears on the site.</p>
  <p>Finding a deal is easy. Open the <a href="/offers">deals page</a>, type your suburb or postcode, or
  pick a city from the list, then browse by category. Each deal page shows what is included, when it is
  valid and any conditions, so you know what to expect before you visit. When you are ready, show the
  pass on your phone at the counter.</p>
  <p>If you run a local business, you can post a deal free today. Add the details, we review it by hand,
  and it goes live with its own page and QR code. Customers redeem it at your counter, and you keep
  control of your offer. Read <a href="/how-it-works">how it works</a>, see the
  <a href="/for-businesses">business page</a>, or check the <a href="/faq">FAQ</a>.</p>
</section>
<section class="dp-card">
  <h2>For businesses</h2>
  <ol>
    <li>Post a deal - free.</li>
    <li>We review it.</li>
    <li>It goes live.</li>
    <li>Customers show the pass at your counter.</li>
  </ol>
  <a class="dp-btn" data-umami-event="Post a deal" href="/post">Post a deal</a>
</section>
<section class="dp-card">
  <h2>For shoppers</h2>
  <ol>
    <li>Find deals near you.</li>
    <li>Save the deal to your pass.</li>
    <li>Show it at the business when you pay.</li>
  </ol>
  <a class="dp-btn dp-btn-alt" data-umami-event="Find deals near me" href="/offers">Find deals near me</a>
</section>
<section class="dp-card">
  <h2>Newest deals</h2>
  ${dealsSection}
</section>
<section class="dp-card">
  <h2>Frequently asked questions</h2>
  ${HOME_FAQ_ITEMS.map(
    (item) => `<h3>${escapeHtml(item.question)}</h3>
  <p>${escapeHtml(item.answer)}</p>`
  ).join('\n  ')}
  <p><a href="/faq">See all frequently asked questions</a></p>
</section>
<section class="dp-card dp-links">
  <a href="/how-it-works">How it works</a>
  <a href="/for-businesses">For businesses</a>
  <a href="/post">Post a deal</a>
  <a href="/faq">FAQ</a>
  <a href="/about">About</a>
</section>`;

  return compose(input.meta, body, shell);
};

export interface OffersPageInput {
  meta: PageMeta;
  /** The suburb/postcode the visitor typed, echoed back into the location box. */
  location: string;
  /** Real city values from live offers, offered as autocomplete choices. */
  cities: string[];
  offers: OfferLink[];
  page: number;
  pageCount: number;
  /** Total number of live deals matching the search, shown to the visitor. */
  total: number;
  /** Main city pages, grouped by country, linked from this page. */
  cityGroups?: Array<{ country: string; cities: Array<{ name: string; url: string }> }>;
}

const offersPager = (location: string, page: number, pageCount: number): string => {
  if (pageCount <= 1) return '';
  const href = (p: number) => {
    const params = new URLSearchParams();
    if (location) params.set('location', location);
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    return `/offers${qs ? `?${qs}` : ''}`;
  };
  const links: string[] = [];
  for (let p = 1; p <= pageCount; p += 1) {
    links.push(
      p === page
        ? `<span class="dp-cur">${p}</span>`
        : `<a href="${escapeHtml(href(p))}">${p}</a>`
    );
  }
  return `<nav class="dp-pager" aria-label="Pages">${links.join('')}</nav>`;
};

export const renderOffersPage = (input: OffersPageInput, shell: string | null = null): string => {
  const options = input.cities
    .map((c) => `<option value="${escapeHtml(c)}"></option>`)
    .join('');

  const countLine = input.total > 0
    ? `<p class="dp-muted" aria-live="polite">${input.total} ${input.total === 1 ? 'deal' : 'deals'} found${
        input.location ? ` near ${escapeHtml(input.location)}` : ''
      }.</p>`
    : '';

  const cityGroups = (input.cityGroups || []).length
    ? `<section class="dp-card">
  <h2>Deals by city</h2>
  ${input.cityGroups!
    .map(
      (group) => `<p><strong>${escapeHtml(group.country)}</strong></p>
  <p class="dp-links">${group.cities
    .map((c) => `<a href="${escapeHtml(c.url)}">${escapeHtml(c.name)}</a>`)
    .join('')}</p>`
    )
    .join('')}
</section>`
    : '';

  const body = `
<div class="dp-card">
  <h1>Local deals near you</h1>
  <p>DealPass lists live deals from local restaurants, cafes, salons, gyms, studios and shops.
  Type your suburb or postcode to narrow the list, or browse the newest offers below. Every deal
  is posted by the business itself and checked by a person before it appears here.</p>
  <form class="dp-loc" method="get" action="/offers">
    <div style="flex:1 1 220px;min-width:0">
      <label for="location">Type your suburb or postcode</label>
      <input id="location" name="location" list="dp-cities" value="${escapeHtml(input.location)}" placeholder="e.g. Bendigo or 3550" />
      <datalist id="dp-cities">${options}</datalist>
    </div>
    <button type="submit" data-umami-event="Find deals near me">Search</button>
  </form>
  <p class="dp-muted">Type a suburb or postcode and pick from the list. We only use your device
  location if you tap "Near me" inside the app.</p>
  ${countLine}
</div>
<section class="dp-card">
  ${input.offers.length ? offerRows(input.offers) : EMPTY_DEALS}
  ${offersPager(input.location, input.page, input.pageCount)}
</section>
<section class="dp-card">
  <h2>How to find deals near you</h2>
  <ol>
    <li>Type your suburb or postcode in the box above and pick it from the list.</li>
    <li>Browse the deals that come back, or use the city links below to explore a whole area.</li>
    <li>Open a deal to see what is included, when it is valid and any conditions.</li>
    <li>Save it to your pass and show it on your phone when you pay.</li>
  </ol>
  <p class="dp-muted">"Near me" only uses your device location if you tap it - typing a place always works.</p>
</section>
${cityGroups}`;

  return compose(input.meta, body, shell);
};

export interface OfferDetailInput {
  meta: PageMeta;
  title: string;
  businessName: string;
  area: string;
  description: string;
  price: string | null;
  terms: string[];
  /** Human-readable validity window, e.g. "1 Dec 2026 to 31 Dec 2026". */
  validity: string;
  expired: boolean;
  /** App route that opens the offer with the save / report flow. */
  appUrl: string;
}

export const renderOfferDetailPage = (input: OfferDetailInput, shell: string | null = null): string => {
  const terms = input.terms.length
    ? `<h2>Terms</h2><ul>${input.terms.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`
    : '';

  const ended = input.expired
    ? `<p><strong>This deal has ended.</strong> It is shown for reference only.</p>`
    : '';

  const actions = input.expired
    ? `<p><a class="dp-btn dp-btn-alt" href="/offers">See live deals</a></p>`
    : `<p>
    <a class="dp-btn" data-umami-event="Save deal" href="${escapeHtml(input.appUrl)}">Save to my pass</a>
    <a href="${escapeHtml(input.appUrl)}">Report a problem</a>
  </p>
  ${renderShareActions(input.meta.canonical, input.title)}`;

  const body = `
<div class="dp-card">
  ${ended}
  <h1>${escapeHtml(input.title)}</h1>
  <p class="dp-muted">${escapeHtml(input.businessName)}${
    input.area ? ` &middot; ${escapeHtml(input.area)}` : ''
  }</p>
  ${input.price ? `<p class="price">${escapeHtml(input.price)}</p>` : ''}
  <p>${escapeHtml(input.description)}</p>
  <h2>Valid</h2>
  <p class="dp-muted">${escapeHtml(input.validity)}</p>
  ${terms}
  ${actions}
</div>`;

  return compose(input.meta, body, shell);
};

export interface TextSection {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
  /** Trusted HTML block (for example a form), rendered as-is. Never pass user input. */
  html?: string;
}

export interface TextPageInput {
  meta: PageMeta;
  heading: string;
  intro: string;
  sections: TextSection[];
  cta?: { label: string; href: string };
  note?: string;
}

/** About / Terms / Privacy / Contact (and similar) plain-text pages. */
export const renderTextPage = (input: TextPageInput, shell: string | null = null): string => {
  const sections = input.sections
    .map((s) => {
      const heading = s.heading ? `<h2>${escapeHtml(s.heading)}</h2>` : '';
      const paragraphs = (s.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('');
      const bullets =
        s.bullets && s.bullets.length
          ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
          : '';
      return `<section class="dp-card">${heading}${paragraphs}${bullets}${s.html || ''}</section>`;
    })
    .join('\n');

  const cta = input.cta
    ? `<p><a class="dp-btn" href="${escapeHtml(input.cta.href)}">${escapeHtml(input.cta.label)}</a></p>`
    : '';
  const note = input.note ? `<p class="dp-muted">${escapeHtml(input.note)}</p>` : '';

  const body = `
${renderCrumbs(input.meta)}
<div class="dp-card">
  <h1>${escapeHtml(input.heading)}</h1>
  <p class="dp-muted">${escapeHtml(input.intro)}</p>
</div>
${sections}
<div class="dp-card">${cta}${note}</div>`;

  return compose(input.meta, body, shell);
};
