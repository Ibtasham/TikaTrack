import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { AuthProvider } from '../contexts/AuthContext';
import { ProfilesProvider } from '../contexts/ProfilesContext';
import { I18nProvider } from '../i18n';
import { en } from '../i18n/dictionaries/impact.en';
import { bn } from '../i18n/dictionaries/impact.bn';
import ImpactPage from '../pages/ImpactPage';

function renderImpact(language: 'en' | 'bn' = 'en') {
  window.localStorage.setItem('tikatrack.language', language);
  return render(
    <MemoryRouter initialEntries={['/impact']}>
      <I18nProvider>
        <AuthProvider>
          <ProfilesProvider>
            <Routes>
              <Route path="/impact" element={<ImpactPage />} />
            </Routes>
          </ProfilesProvider>
        </AuthProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}

describe('Hult Prize Impact Hub (/impact)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders SDG 3 mission, honest disclaimer, business pillars, and live calculator', () => {
    renderImpact('en');

    expect(screen.getByText(en['impact.title'])).toBeTruthy();
    expect(screen.getByText(en['impact.calc.disclaimer'])).toBeTruthy();
    expect(screen.getByText(en['impact.model.p1Title'])).toBeTruthy();

    // Default: 50 clinics * 250 families = 12,500
    expect(screen.getByTestId('impact-out-families').textContent).toBe('12,500');

    // Move clinics slider to 100 -> 25,000 families
    const clinicsSlider = screen.getByLabelText(en['impact.calc.clinicsLabel']);
    fireEvent.change(clinicsSlider, { target: { value: '100' } });
    expect(screen.getByTestId('impact-out-families').textContent).toBe('25,000');
  });

  it('toggles judge demo checklist items and persists to localStorage', () => {
    renderImpact('en');

    const stepBtn = screen.getByRole('button', { name: en['impact.tour.step1Title'] });
    expect(stepBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(stepBtn);
    expect(stepBtn.getAttribute('aria-pressed')).toBe('true');

    const stored = JSON.parse(window.localStorage.getItem('tikatrack.hultPrizeTour.v1') || '[]');
    expect(stored).toContain('dob-preview');
  });

  it('renders Bangla copy cleanly', () => {
    renderImpact('bn');
    expect(screen.getByText(bn['impact.title'])).toBeTruthy();
    expect(screen.getByText(bn['impact.tour.title'])).toBeTruthy();
  });
});
