import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import App from '../App';
import { translations } from '../i18n';
import { LANGUAGE_STORAGE_KEY } from '../i18n/storage';
import { buildQuickReplies } from '../lib/quickReplies';

const en = translations.en;
const bn = translations.bn;

function renderAt(path: string) {
  window.history.replaceState({}, '', path);
  return render(<App />);
}

describe('buildQuickReplies', () => {
  it('returns bilingual starter greetings and topics on an empty chat', () => {
    const enChips = buildQuickReplies({ messages: [], language: 'en' });
    expect(enChips).toHaveLength(4);
    expect(enChips[0]).toMatchObject({ kind: 'greeting', label: 'Hello!' });
    expect(enChips.some((c) => c.id === 'qr-baby-schedule')).toBe(true);

    const bnChips = buildQuickReplies({ messages: [], language: 'bn', profileName: 'আয়েশা' });
    expect(bnChips).toHaveLength(4);
    expect(bnChips[0].label).toBe('হ্যালো!');
    expect(bnChips.some((c) => c.id === 'qr-profile-next' && c.label.includes('আয়েশা'))).toBe(
      true,
    );
  });

  it('adapts follow-ups after a conversational greeting vs gratitude or farewell', () => {
    const afterHi = buildQuickReplies({
      language: 'en',
      messages: [
        { role: 'user', text: 'hi' },
        { role: 'bot', text: 'Assalamu Alaikum! Hello — I am TikaBot.', category: 'conversation' },
      ],
    });
    expect(afterHi.map((c) => c.id)).toEqual([
      'qr-baby-schedule',
      'qr-free-vaccines',
      'qr-missed-dose',
      'qr-epi-centres',
    ]);

    const afterThanks = buildQuickReplies({
      language: 'en',
      messages: [
        { role: 'user', text: 'Thank you!' },
        { role: 'bot', text: "You're very welcome!", category: 'conversation' },
      ],
    });
    expect(afterThanks[0].id).toBe('qr-bye');

    const afterBye = buildQuickReplies({
      language: 'en',
      messages: [
        { role: 'user', text: 'Goodbye' },
        { role: 'bot', text: 'Take care and stay protected!', category: 'conversation' },
      ],
    });
    expect(afterBye[0].id).toBe('qr-hello');
  });

  it('suggests topic-specific follow-ups for urgent, missed-dose, TT, and travel contexts without repeating the user query', () => {
    const afterUrgent = buildQuickReplies({
      language: 'en',
      messages: [
        { role: 'user', text: 'What if my child has high fever after vaccination?' },
        { role: 'bot', text: 'URGENT: If fever above 40°C...', category: 'urgent' },
      ],
    });
    expect(afterUrgent.map((c) => c.id)).toContain('qr-soothe-pain');
    expect(afterUrgent.every((c) => c.id !== 'qr-urgent-fever')).toBe(true);

    const afterSchedule = buildQuickReplies({
      language: 'en',
      messages: [
        { role: 'user', text: 'What vaccines does my child need?' },
        {
          role: 'bot',
          text: 'Bangladesh follows the national EPI schedule.',
          category: 'schedule',
          relatedQuestions: ['Are vaccines free in Bangladesh?'],
        },
      ],
    });
    expect(afterSchedule[0].query).toBe('Are vaccines free in Bangladesh?');

    const afterPregnancy = buildQuickReplies({
      language: 'bn',
      messages: [
        { role: 'user', text: 'গর্ভাবস্থায় টিটি টিকা কখন দেব?' },
        { role: 'bot', text: 'গর্ভাবস্থায় টিটি/টিডি ডোজ দেওয়া হয়।', category: 'schedule' },
      ],
    });
    expect(afterPregnancy.map((c) => c.id)).toContain('qr-pregnancy-tt');
  });
});

describe('TikabotPage quick-reply chip UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
  });

  it('renders quick-reply chips above the chat input and updates them dynamically on interaction', async () => {
    const user = userEvent.setup();
    renderAt('/tikabot');

    const quickReplyBar = await screen.findByRole('region', {
      name: en['tikabot.quickReplies.label'],
    });
    const input = screen.getByLabelText(en['tikabot.inputPlaceholder']);
    const form = input.closest('form');
    expect(form).not.toBeNull();
    expect(form!.contains(quickReplyBar)).toBe(true);
    // Quick-reply region appears before the textarea in DOM order (above chat input).
    expect(
      Boolean(
        quickReplyBar.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);

    // Initial state offers starter greeting chip.
    const helloChip = within(quickReplyBar).getByRole('button', { name: 'Hello!' });
    await user.click(helloChip);

    await waitFor(
      () => expect(screen.queryByText(en['tikabot.thinking'])).toBeNull(),
      { timeout: 3000 },
    );

    expect(screen.getByText(/your family vaccination assistant/i)).toBeInTheDocument();

    // After greeting, quick-reply chips shift to vaccine follow-up questions.
    const scheduleChip = within(quickReplyBar).getByRole('button', {
      name: 'Baby EPI schedule',
    });
    await user.click(scheduleChip);

    await waitFor(
      () => expect(screen.queryByText(en['tikabot.thinking'])).toBeNull(),
      { timeout: 3000 },
    );
    expect(
      screen.getByText(/Bangladesh follows the national EPI schedule/i),
    ).toBeInTheDocument();

    // Asking about high fever updates chips to urgent/comfort follow-ups.
    await user.type(input, 'What if my child has high fever after vaccination?');
    await user.click(screen.getByRole('button', { name: en['tikabot.send'] }));

    await waitFor(
      () => expect(screen.queryByText(en['tikabot.thinking'])).toBeNull(),
      { timeout: 3000 },
    );

    expect(
      within(quickReplyBar).getByRole('button', { name: 'Soothe fever & soreness' }),
    ).toBeInTheDocument();
  }, 15_000);

  it('renders localized Bangla quick-reply chips above the chat input', async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'bn');
    const user = userEvent.setup();
    renderAt('/tikabot');

    const quickReplyBar = await screen.findByRole('region', {
      name: bn['tikabot.quickReplies.label'],
    });

    const bnHelloChip = within(quickReplyBar).getByRole('button', { name: 'হ্যালো!' });
    await user.click(bnHelloChip);

    await waitFor(
      () => expect(screen.queryByText(bn['tikabot.thinking'])).toBeNull(),
      { timeout: 3000 },
    );

    expect(within(quickReplyBar).getByRole('button', { name: 'শিশুর ইপিআই সূচি' })).toBeVisible();
  });
});
