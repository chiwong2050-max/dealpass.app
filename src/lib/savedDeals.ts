// Favourites / My list. Saved deals live on the visitor's own device only
// (localStorage) - no account is needed. At most 50 deals are kept.

export interface SavedDeal {
  id: string;
  title: string;
  /** The deal's own page URL (not the home page). */
  url: string;
  imageUrl?: string | null;
}

const STORAGE_KEY = 'dealpass:savedDeals';
const CHANGE_EVENT = 'dealpass:saveddeals';

export const MAX_SAVED_DEALS = 50;

/** The canonical, shareable URL for a deal (its own page). */
export const buildDealUrl = (id: string): string =>
  typeof window === 'undefined' ? `/offers/${id}` : `${window.location.origin}/offers/${id}`;

const read = (): SavedDeal[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedDeal =>
          !!item &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.url === 'string',
      )
      .slice(0, MAX_SAVED_DEALS);
  } catch {
    return [];
  }
};

const write = (items: SavedDeal[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_SAVED_DEALS)));
  } catch {
    /* ignore storage failures */
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
};

export const getSavedDeals = (): SavedDeal[] => read();

export const isDealSaved = (id: string): boolean => read().some((deal) => deal.id === id);

export const saveDeal = (deal: SavedDeal): void => {
  const withoutDuplicate = read().filter((item) => item.id !== deal.id);
  write([deal, ...withoutDuplicate].slice(0, MAX_SAVED_DEALS));
};

export const removeSavedDeal = (id: string): void => {
  write(read().filter((item) => item.id !== id));
};

/** Add or remove a deal. Returns true when the deal is now saved. */
export const toggleSavedDeal = (deal: SavedDeal): boolean => {
  const saved = isDealSaved(deal.id);
  if (saved) removeSavedDeal(deal.id);
  else saveDeal(deal);
  return !saved;
};

/** Subscribe to changes, including across tabs. Returns an unsubscribe fn. */
export const subscribeSavedDeals = (callback: () => void): (() => void) => {
  const handler = () => callback();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
};
