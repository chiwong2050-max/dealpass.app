import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  isTrackingParam,
  stripTrackingFromSearch,
  readReferralFromUrl,
  getStoredReferral,
  cleanTrackingParams,
} from './trackingParams';

describe('tracking parameters (JOB 1)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('recognises ref and utm_ parameters', () => {
    expect(isTrackingParam('ref')).toBe(true);
    expect(isTrackingParam('REF')).toBe(true);
    expect(isTrackingParam('utm_source')).toBe(true);
    expect(isTrackingParam('utm_campaign')).toBe(true);
    expect(isTrackingParam('city')).toBe(false);
    expect(isTrackingParam('referrer')).toBe(false);
  });

  it('strips tracking parameters but keeps real ones', () => {
    expect(stripTrackingFromSearch('?ref=listnear')).toBe('');
    expect(stripTrackingFromSearch('?utm_source=news&utm_medium=email')).toBe('');
    expect(stripTrackingFromSearch('?ref=listnear&city=Leeds')).toBe('city=Leeds');
    expect(stripTrackingFromSearch('?city=Leeds')).toBe('city=Leeds');
    expect(stripTrackingFromSearch('')).toBe('');
  });

  it('reads the referral value from the URL and ignores other params', () => {
    expect(readReferralFromUrl('?ref=listnear')).toBe('listnear');
    expect(readReferralFromUrl('?city=Leeds')).toBeNull();
    expect(readReferralFromUrl('')).toBeNull();
  });

  it('replaces the address bar with the clean URL and remembers the ref', () => {
    window.history.replaceState(null, '', '/?ref=listnear');

    cleanTrackingParams();

    expect(window.location.pathname).toBe('/');
    expect(window.location.search).toBe('');
    expect(getStoredReferral()).toBe('listnear');
  });

  it('keeps genuine query parameters while removing tracking ones', () => {
    window.history.replaceState(null, '', '/offers?ref=beautytherapy.app&city=Leeds');

    cleanTrackingParams();

    expect(window.location.pathname).toBe('/offers');
    expect(window.location.search).toBe('?city=Leeds');
    expect(getStoredReferral()).toBe('beautytherapy.app');
  });

  it('does nothing when there are no tracking parameters', () => {
    const replaceState = vi.spyOn(window.history, 'replaceState');
    window.history.replaceState(null, '', '/offers?city=Leeds');
    replaceState.mockClear();

    cleanTrackingParams();

    expect(replaceState).not.toHaveBeenCalled();
    replaceState.mockRestore();
  });
});
