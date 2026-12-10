// Unit tests for the shared indexing rules behind the INDEX_PUBLIC_PAGES switch.
// They prove that, by default, nothing changes, and that switching it on flips
// ONLY the five named content pages - never /offers or any search/filter page.
import '../test/setup';
import { describe, it, expect, afterEach } from 'vitest';
import { config } from '../config';
import { INDEXABLE_WHEN_ENABLED, isIndexable, pageNoindex, normalisePath } from './indexing';

describe('indexing rules', () => {
  const originalIndexPublicPages = config.indexPublicPages;
  const originalPublicPagesIndexing = config.publicPagesIndexing;

  afterEach(() => {
    config.indexPublicPages = originalIndexPublicPages;
    config.publicPagesIndexing = originalPublicPagesIndexing;
  });

  it('names exactly the five pages that the switch may turn on', () => {
    expect([...INDEXABLE_WHEN_ENABLED].sort()).toEqual(
      ['/', '/about', '/faq', '/how-it-works', '/post'].sort()
    );
  });

  it('normalises paths (query strings, trailing slashes, missing slash)', () => {
    expect(normalisePath('/faq?ref=x')).toBe('/faq');
    expect(normalisePath('/about/')).toBe('/about');
    expect(normalisePath('post')).toBe('/post');
    expect(normalisePath('')).toBe('/');
  });

  it('default (off): nothing is indexable, so every page is noindex', () => {
    config.indexPublicPages = false;
    config.publicPagesIndexing = false;

    for (const path of ['/', '/about', '/faq', '/how-it-works', '/post', '/offers', '/terms']) {
      expect(pageNoindex(path)).toBe(true);
      expect(isIndexable(path)).toBe(false);
    }
  });

  it('on: isIndexable is true for the five named pages only', () => {
    config.indexPublicPages = true;
    config.publicPagesIndexing = false;

    for (const path of ['/', '/about', '/faq', '/how-it-works', '/post']) {
      expect(pageNoindex(path)).toBe(false);
    }

    for (const path of [
      '/offers',
      '/offers/abc',
      '/deal/example',
      '/terms',
      '/privacy',
      '/contact',
      '/for-businesses',
      '/for-businesses/counter-card',
    ]) {
      expect(pageNoindex(path)).toBe(true);
    }
  });

  it('a forced noindex always wins (expired deals, search pages)', () => {
    config.indexPublicPages = true;
    expect(pageNoindex('/offers/abc', true)).toBe(true);
    expect(pageNoindex('/', true)).toBe(true);
  });
});
