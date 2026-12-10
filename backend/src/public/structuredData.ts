// Structured data (JSON-LD) helpers for the server-rendered public pages.
//
// We only ever describe what the page really shows: a breadcrumb for every
// page, an ItemList where the page lists real items, a LocalBusiness for a real
// merchant, a Place for a real area, and a FAQPage for the FAQ. No ratings or
// review scores are emitted anywhere (there are none to prove).

export interface Crumb {
  name: string;
  url: string;
}

export const SCHEMA_CONTEXT = 'https://schema.org';

/** Serialise a JSON-LD object for safe embedding inside a <script> tag. */
export const serialiseJsonLd = (value: unknown): string =>
  JSON.stringify(value).replace(/</g, '\\u003c');

export const breadcrumbList = (crumbs: Crumb[]): Record<string, unknown> => ({
  '@context': SCHEMA_CONTEXT,
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((crumb, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: crumb.name,
    item: crumb.url,
  })),
});

export const itemList = (name: string, items: Crumb[]): Record<string, unknown> => ({
  '@context': SCHEMA_CONTEXT,
  '@type': 'ItemList',
  name,
  numberOfItems: items.length,
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    url: item.url,
  })),
});

export interface LocalBusinessInput {
  name: string;
  url: string;
  description?: string;
  telephone?: string | null;
  image?: string | null;
  /** Real locality, e.g. the business city. */
  city?: string | null;
  /** Real country name or code, when known. */
  country?: string | null;
}

export const localBusiness = (input: LocalBusinessInput): Record<string, unknown> => {
  const address: Record<string, unknown> = { '@type': 'PostalAddress' };
  if (input.city) address.addressLocality = input.city;
  if (input.country) address.addressCountry = input.country;

  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'LocalBusiness',
    name: input.name,
    url: input.url,
    ...(input.description ? { description: input.description } : {}),
    ...(input.telephone ? { telephone: input.telephone } : {}),
    ...(input.image ? { image: input.image } : {}),
    ...(input.city || input.country ? { address } : {}),
  };
};

export interface PlaceInput {
  name: string;
  url?: string;
  country?: string | null;
}

export const place = (input: PlaceInput): Record<string, unknown> => ({
  '@context': SCHEMA_CONTEXT,
  '@type': 'Place',
  name: input.name,
  ...(input.url ? { url: input.url } : {}),
  ...(input.country
    ? { address: { '@type': 'PostalAddress', addressCountry: input.country } }
    : {}),
});

export const faqPage = (
  items: Array<{ question: string; answer: string }>
): Record<string, unknown> => ({
  '@context': SCHEMA_CONTEXT,
  '@type': 'FAQPage',
  mainEntity: items.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: { '@type': 'Answer', text: item.answer },
  })),
});

/** True when a value looks like a valid, non-empty JSON-LD object. */
export const isJsonLd = (value: unknown): boolean => {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return record['@context'] === SCHEMA_CONTEXT && typeof record['@type'] === 'string';
};
