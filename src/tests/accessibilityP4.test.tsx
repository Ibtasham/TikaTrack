import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { I18nProvider } from '../i18n';
import { PrintEpiCard } from '../components/PrintEpiCard';
import { SimpleModeToggle, SimpleNextDoseCard } from '../components/SimpleModeToggle';
import type { Profile } from '../types';

const sampleProfile: Profile = {
  id: 'child-1',
  name: 'Ayan',
  dateOfBirth: '2025-11-01',
  relationship: 'child',
  records: {},
  events: [],
  createdAt: '2025-11-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('P4 accessibility components (Simple Mode & Printable Pocket EPI Card)', () => {
  it('toggles Simple Mode and renders next-dose summary in English and Bangla', () => {
    const onToggle = vi.fn();
    window.localStorage.setItem('tikatrack.language', 'en');
    const { rerender } = render(
      <I18nProvider>
        <SimpleModeToggle enabled={false} onToggle={onToggle} />
        <SimpleNextDoseCard profile={sampleProfile} />
      </I18nProvider>,
    );

    const toggle = screen.getByRole('button', { name: /Simple mode/i });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ayan')).toBeTruthy();
    expect(screen.getByText(/16263/)).toBeTruthy();

    window.localStorage.setItem('tikatrack.language', 'bn');
    rerender(
      <I18nProvider>
        <SimpleModeToggle enabled onToggle={onToggle} />
        <SimpleNextDoseCard profile={sampleProfile} />
      </I18nProvider>,
    );
    expect(screen.getByRole('button', { pressed: true })).toBeTruthy();
  });

  it('renders a printable pocket EPI card with a declarative QR SVG and disclaimer', () => {
    window.localStorage.setItem('tikatrack.language', 'en');
    render(
      <I18nProvider>
        <PrintEpiCard profile={sampleProfile} />
      </I18nProvider>,
    );
    expect(screen.getByText(/Printable Pocket EPI Card/i)).toBeTruthy();
    expect(screen.getByRole('img', { name: /TikaTrack companion QR/i })).toBeTruthy();
    expect(screen.getByText(/not an official DGHS card/i)).toBeTruthy();
  });
});
