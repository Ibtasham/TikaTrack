import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { AuthProvider } from '../contexts/AuthContext';
import { ProfilesProvider } from '../contexts/ProfilesContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import { ToastProvider } from '../contexts/ToastContext';
import { I18nProvider } from '../i18n';
import { en } from '../i18n/dictionaries/home.en';
import { en as aboutEn } from '../i18n/dictionaries/about.en';
import { bn as aboutBn } from '../i18n/dictionaries/about.bn';
import HomePage from '../pages/HomePage';
import AboutPage from '../pages/AboutPage';
import CentresPage from '../pages/CentresPage';

function renderWithProviders(ui: React.ReactElement, initialEntry = '/', language: 'en' | 'bn' = 'en') {
  window.localStorage.setItem('tikatrack.language', language);
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ThemeProvider>
        <I18nProvider>
          <ToastProvider>
            <AuthProvider>
              <ProfilesProvider>
                <Routes>
                  <Route path="*" element={ui} />
                </Routes>
              </ProfilesProvider>
            </AuthProvider>
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('Website upgrade', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders editorial clinic showcase, 8-division explorer links, and cold-chain spotlight on HomePage', () => {
    renderWithProviders(<HomePage />);

    expect(screen.getByText(en['home.story.title'])).toBeTruthy();
    expect(screen.getByText(en['home.divisions.title'])).toBeTruthy();
    expect(screen.getByText(en['home.spotlight.title'])).toBeTruthy();

    const dhakaLink = screen.getByRole('link', { name: /Dhaka/i });
    expect(dhakaLink.getAttribute('href')).toBe('/centres?division=Dhaka');

    const labLink = screen.getByRole('link', { name: en['home.spotlight.cta'] });
    expect(labLink.getAttribute('href')).toBe('/cold-chain');
  });

  it('renders live Evidence KB v3.1.0 open conflicts and downloadable resources on AboutPage', () => {
    renderWithProviders(<AboutPage />, '/about');

    expect(screen.getByText(aboutEn['about.evidence.title'])).toBeTruthy();
    expect(screen.getByText('C-005')).toBeTruthy();
    expect(screen.getByText('C-006')).toBeTruthy();

    const pdfLink = screen.getByRole('link', { name: /Full Project Analysis/i });
    expect(pdfLink.getAttribute('href')).toBe('/TikaTrack-Full-Project-Analysis.pdf');

    const docxLink = screen.getByRole('link', { name: /Complete Overview/i });
    expect(docxLink.getAttribute('href')).toBe('/TikaTrack-Complete-Overview.docx');

    const videoLink = screen.getByRole('link', { name: /Demo Walkthrough/i });
    expect(videoLink.getAttribute('href')).toBe('/tikatrack-linkedin-demo.mp4');
  });

  it('supports Bangla copy for the new About sections', () => {
    renderWithProviders(<AboutPage />, '/about', 'bn');
    expect(screen.getByText(aboutBn['about.evidence.title'])).toBeTruthy();
    expect(screen.getByText(aboutBn['about.resources.title'])).toBeTruthy();
  });

  it('initializes CentresPage division filter from ?division= query parameter', () => {
    renderWithProviders(<CentresPage />, '/centres?division=Sylhet');
    const select = screen.getByLabelText(/Division/i) as HTMLSelectElement;
    expect(select.value).toBe('Sylhet');
  });
});
