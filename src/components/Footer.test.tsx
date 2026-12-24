import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import Footer from './Footer';

// The footer prints the build's app version; tests do not run the vite
// define step, so provide the global here.
vi.stubGlobal('__APP_VERSION__', '0.0.0-test');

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

const renderFooter = () =>
  render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>
  );

describe('Footer sister-apps strip', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    setSisterData(null);
  });

  it('renders the server-injected sister links with name and description', () => {
    setSisterData({
      sisters: [{ n: 'EatZap', p: 'last-minute local food deals near you', u: 'https://eatzap.app/' }],
    });

    renderFooter();

    expect(screen.getByText(/Related free apps/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /EatZap — last-minute local food deals near you/ });
    expect(link).toHaveAttribute('href', 'https://eatzap.app/?utm_source=dealpass.app');
  });

  it('falls back to the bundled links when the data block is absent', () => {
    renderFooter();

    expect(screen.getByRole('link', { name: /ClassiFind — free classifieds in Australia/ })).toHaveAttribute(
      'href',
      'https://classifind.online/?utm_source=dealpass.app'
    );
    expect(screen.getByRole('link', { name: /ListNear — free local classifieds/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /EatZap — last-minute local food deals/ })).toBeInTheDocument();
  });

  it('keeps exactly one strip, at most five links, and never links to this site', () => {
    setSisterData({
      sisters: [
        { n: 'This site', p: 'never linked', u: 'https://dealpass.app/' },
        { n: 'Not https', p: 'never linked', u: 'http://insecure.example/' },
        ...['0', '1', '2', '3', '4', '5', '6'].map((i) => ({
          n: `Sister ${i}`,
          p: 'same-topic app',
          u: `https://sister-${i}.example/`,
        })),
      ],
    });

    renderFooter();

    const strips = document.querySelectorAll('nav.related-free-apps');
    expect(strips).toHaveLength(1);
    const links = within(strips[0]).queryAllByRole('link');
    expect(links).toHaveLength(5);
    for (const link of links) {
      const href = link.getAttribute('href') || '';
      expect(href).toMatch(/^https:\/\//);
      expect(new URL(href).hostname).not.toBe('dealpass.app');
    }
  });
});
