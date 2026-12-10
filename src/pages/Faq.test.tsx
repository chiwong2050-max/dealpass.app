import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import Faq from './Faq';

describe('Faq page', () => {
  it('shows a real FAQ with 8 to 10 questions', () => {
    render(
      <MemoryRouter>
        <Faq />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/frequently asked questions/i);

    const questions = screen.getAllByRole('button').filter((el) => /[?]$/.test(el.textContent || ''));
    expect(questions.length).toBeGreaterThanOrEqual(8);
    expect(questions.length).toBeLessThanOrEqual(10);
  });

  it('adds FAQPage structured data that matches the visible questions', () => {
    render(
      <MemoryRouter>
        <Faq />
      </MemoryRouter>
    );

    const script = document.head.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    const data = JSON.parse(script!.textContent || '{}');
    expect(data['@type']).toBe('FAQPage');
    expect(Array.isArray(data.mainEntity)).toBe(true);
    expect(data.mainEntity.length).toBeGreaterThanOrEqual(8);
    expect(data.mainEntity[0]).toHaveProperty('name');
    expect(data.mainEntity[0].acceptedAnswer).toHaveProperty('text');
  });
});
