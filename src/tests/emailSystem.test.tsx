import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../App';
import { translations } from '../i18n';
import { LANGUAGE_STORAGE_KEY } from '../i18n/storage';
import {
  buildEmlDraft,
  buildMailtoUrl,
  buildVaccinationEmail,
  escapeHtml,
  isValidEmailAddress,
  stripHeaderCRLF,
} from '../lib/emailTemplates';
import { createSampleBangladeshFamily } from '../lib/sampleFamily';
import { STORAGE_KEYS, writeJSON } from '../lib/storage';

const en = translations.en;

function renderAppAt(path: string) {
  window.history.replaceState({}, '', path);
  return render(<App />);
}

describe('Vendor-neutral email sending system (no Gmail OAuth)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/email/status')) {
        return new Response(
          JSON.stringify({ configured: false, provider: 'none', fromAddress: null }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates email addresses, strips CRLF header injection, and escapes HTML', () => {
    expect(isValidEmailAddress('parent@example.com')).toBe(true);
    expect(isValidEmailAddress('bad-email')).toBe(false);
    expect(isValidEmailAddress('parent@example.com\r\nBcc:evil@x.com')).toBe(false);

    expect(stripHeaderCRLF('Hello\r\nBcc: attacker@evil.com')).toBe('Hello Bcc: attacker@evil.com');
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;',
    );
  });

  it('builds escaped bilingual HTML/text emails, RFC 5322 .eml drafts, and safe mailto links', () => {
    const email = buildVaccinationEmail({
      kind: 'digest',
      language: 'en',
      appUrl: 'javascript:alert(1)',
      customNote: '<b>Bring yellow card</b>',
      doses: [
        {
          profileName: 'Ayaan <Test>',
          vaccineName: 'Pentavalent',
          doseLabel: 'Pentavalent-2',
          scheduledDate: '2026-12-28',
          status: 'upcoming',
        },
      ],
    });

    expect(email.subject).toContain('TikaTrack Vaccination Reminders');
    expect(email.html).toContain('Ayaan &lt;Test&gt;');
    expect(email.html).toContain('&lt;b&gt;Bring yellow card&lt;/b&gt;');
    expect(email.html).not.toContain('javascript:alert(1)');

    const bnEmail = buildVaccinationEmail({
      kind: 'member_summary',
      language: 'bn',
      appUrl: 'https://tikatrack.app/tracker',
      memberSummary: {
        name: 'আয়ান রহমান',
        ageText: '১৫ সপ্তাহ',
        completedCount: 6,
        overdueCount: 0,
        upcomingCount: 4,
        completedLabels: ['বিসিজি'],
        overdueLabels: [],
        nextDue: { label: 'পেন্টাভ্যালেন্ট-২', dateText: '২৮ ডিসেম্বর ২০২৬' },
      },
    });
    expect(bnEmail.subject).toContain('আয়ান রহমান');
    expect(bnEmail.html).toContain('https://tikatrack.app/tracker');

    const eml = buildEmlDraft({ to: 'parent@example.com', email });
    expect(eml).toContain('To: parent@example.com');
    expect(eml).toContain('MIME-Version: 1.0');
    expect(eml).toContain('Content-Type: multipart/alternative');
    expect(eml).toContain('X-Unsent: 1');

    const mailto = buildMailtoUrl({
      to: 'parent@example.com',
      subject: email.subject,
      body: email.text,
    });
    expect(mailto.startsWith('mailto:parent%40example.com?subject=')).toBe(true);
  });

  it('renders EmailReminderPanel on RemindersPage with preview, mailto link, and .eml download', async () => {
    const family = createSampleBangladeshFamily();
    writeJSON(STORAGE_KEYS.profiles, family);

    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:eml-draft');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const user = userEvent.setup();
    renderAppAt('/reminders');

    expect(await screen.findByText(en['reminders.email.title'])).toBeInTheDocument();
    expect(await screen.findByText(en['reminders.email.modeDraft'])).toBeInTheDocument();

    const toInput = screen.getByLabelText(en['reminders.email.recipientLabel']);
    await user.type(toInput, 'guardian@example.com');

    await user.click(screen.getByRole('button', { name: en['reminders.email.previewToggle'] }));
    expect(screen.getByText(/TikaTrack Vaccination Reminders/i)).toBeInTheDocument();

    const mailtoLink = screen.getByRole('link', { name: en['reminders.email.openMailApp'] });
    expect(mailtoLink.getAttribute('href')).toContain('mailto:guardian%40example.com');

    await user.click(screen.getByRole('button', { name: en['reminders.email.downloadEml'] }));
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(en['reminders.email.emlDownloaded'])).toBeInTheDocument();
  });

  it('opens the Email summary modal from MemberActions in TrackerPage', async () => {
    const family = createSampleBangladeshFamily();
    writeJSON(STORAGE_KEYS.profiles, family);

    const user = userEvent.setup();
    renderAppAt('/tracker');

    const emailBtn = await screen.findByRole('button', { name: en['tracker.email.button'] });
    await user.click(emailBtn);

    const dialog = await screen.findByRole('dialog', { name: en['tracker.email.title'] });
    expect(dialog).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: en['reminders.email.downloadEml'] })).toBeInTheDocument();
    });
  });
});
