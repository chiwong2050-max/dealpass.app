import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

// The QR library uses a canvas, which jsdom does not provide. We mock it so the
// test focuses on the page wiring (link -> QR image, print button, event).
vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,TESTQR'),
  },
}));

import CounterCard from './CounterCard';

const renderPage = (path = '/for-businesses/counter-card?deal=%2Fdeal%2Fabc-123') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <CounterCard />
    </MemoryRouter>
  );

describe('CounterCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.title = '';
  });

  it('builds a QR image for the deal in the link', async () => {
    renderPage();

    expect(screen.getByRole('heading', { name: /printable counter card/i })).toBeInTheDocument();
    expect(screen.getByText('Scan to get our deal on your phone')).toBeInTheDocument();

    await waitFor(() => {
      const img = screen.getByAltText(/qr code that opens the deal/i);
      expect(img).toHaveAttribute('src', 'data:image/png;base64,TESTQR');
    });
  });

  it('offers A5 and A4 and a print button that fires the Umami event', () => {
    renderPage();

    expect(screen.getByRole('button', { name: 'A5' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'A4' })).toBeInTheDocument();

    const print = screen.getByRole('button', { name: /print counter card/i });
    expect(print).toHaveAttribute('data-umami-event', 'Counter card opened');
  });
});
