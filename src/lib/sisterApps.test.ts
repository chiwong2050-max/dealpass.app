import { describe, it, expect, afterEach } from 'vitest';
import { readSisterApps, FALLBACK_SISTERS } from './sisterApps';

/** Drop a server-style sister data block into the document (or remove it). */
const setSisterData = (value: unknown): void => {
  document.getElementById('dp-sister-apps')?.remove();
  if (value === null) return;
  const el = document.createElement('script');
  el.id = 'dp-sister-apps';
  el.type = 'application/json';
  el.textContent = typeof value === 'string' ? value : JSON.stringify(value);
  document.head.appendChild(el);
};

describe('sister apps (footer strip)', () => {
  afterEach(() => {
    setSisterData(null);
  });

  it('reads the server-injected list and adds utm_source when missing', () => {
    setSisterData({
      sisters: [{ n: 'EatZap', p: 'last-minute local food deals', u: 'https://eatzap.app/' }],
    });

    const apps = readSisterApps();

    expect(apps).toHaveLength(1);
    expect(apps[0]).toEqual({
      name: 'EatZap',
      desc: 'last-minute local food deals',
      url: 'https://eatzap.app/?utm_source=dealpass.app',
    });
  });

  it('keeps a utm_source the feed already added instead of duplicating it', () => {
    setSisterData({
      sisters: [{ n: 'EatZap', p: 'deals', u: 'https://eatzap.app/?utm_source=dealpass.app' }],
    });

    expect(readSisterApps()[0].url).toBe('https://eatzap.app/?utm_source=dealpass.app');
  });

  it('never links to this site, drops unsafe links and caps the list at 5', () => {
    setSisterData({
      sisters: [
        { n: 'This site', p: 'never linked', u: 'https://dealpass.app/' },
        { n: 'Not https', p: 'never linked', u: 'http://insecure.example/' },
        { n: 'Broken', p: 'no url' },
        ...['0', '1', '2', '3', '4', '5', '6'].map((i) => ({
          n: `Sister ${i}`,
          p: 'same-topic app',
          u: `https://sister-${i}.example/`,
        })),
      ],
    });

    const apps = readSisterApps();

    expect(apps).toHaveLength(5);
    for (const app of apps) {
      expect(app.url).toMatch(/^https:\/\//);
      expect(new URL(app.url).hostname).not.toBe('dealpass.app');
    }
  });

  it('falls back to the bundled links when the data block is missing or broken', () => {
    expect(readSisterApps()).toEqual(FALLBACK_SISTERS);

    setSisterData('{not valid json');
    expect(readSisterApps()).toEqual(FALLBACK_SISTERS);

    setSisterData({ sisters: [] });
    expect(readSisterApps()).toEqual(FALLBACK_SISTERS);
  });
});
