import { describe, it, expect } from 'vitest';
import { FALLBACK_SISTERS, normaliseSisters, sisterApps, sisterDataBlock } from './sisters';

describe('sister apps feed (footer links)', () => {
  it('normalises the feed list: https only, no self links, at most five, utm_source added', () => {
    const list = normaliseSisters([
      { n: 'EatZap', p: 'Find food places and last-minute food deals near you.', u: 'https://eatzap.app/' },
      { n: 'ClassiFind', p: 'Free classifieds.', u: 'https://classifind.online/' },
      { n: 'This site', p: 'Never linked.', u: 'https://dealpass.app/' },
      { n: 'Not https', p: 'Never linked.', u: 'http://insecure.example/' },
      { n: 'Broken', p: 'No url.' },
      ...['0', '1', '2', '3', '4'].map((i) => ({
        n: `Sister ${i}`,
        p: 'same-topic app',
        u: `https://sister-${i}.example/`,
      })),
    ]);

    expect(list).toHaveLength(5);
    expect(list[0]).toEqual({
      name: 'EatZap',
      desc: 'Find food places and last-minute food deals near you.',
      url: 'https://eatzap.app/?utm_source=dealpass.app',
    });
    for (const app of list) {
      expect(app.url).toMatch(/^https:\/\//);
      expect(new URL(app.url).hostname).not.toBe('dealpass.app');
    }
  });

  it('ignores invalid input and duplicate hosts', () => {
    expect(normaliseSisters(null)).toEqual([]);
    expect(normaliseSisters('nope')).toEqual([]);
    expect(normaliseSisters([null, 42, {}, { n: 'No url', p: 'x' }])).toEqual([]);

    const dup = normaliseSisters([
      { n: 'A', p: 'first', u: 'https://a.example/' },
      { n: 'A again', p: 'same host', u: 'https://www.a.example/' },
      { n: 'B', p: 'kept', u: 'https://b.example/' },
    ]);
    expect(dup).toHaveLength(2);
    expect(dup[1].name).toBe('B');
  });

  it('serves the bundled fallback links until the feed answers', () => {
    expect(sisterApps()).toEqual(FALLBACK_SISTERS);
  });

  it('serialises the list as a JSON data block that feed text cannot close early', () => {
    const html = sisterDataBlock();

    expect(html).toMatch(/^<script type="application\/json" id="dp-sister-apps">/);
    expect(html.endsWith('</script>')).toBe(true);
    const json = html.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '');
    expect(json).not.toContain('<');
    expect(JSON.parse(json)).toEqual({ sisters: FALLBACK_SISTERS });
  });
});
