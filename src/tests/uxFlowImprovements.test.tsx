import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../App';
import { translations } from '../i18n';
import { LANGUAGE_STORAGE_KEY } from '../i18n/storage';
import { createProfile } from '../lib/profileStore';
import { STORAGE_KEYS, writeJSON } from '../lib/storage';

const en = translations.en;

function renderAppAt(path: string) {
  window.history.replaceState({}, '', path);
  return render(<App />);
}

describe('UX flow improvements & regression guards', () => {
  const originalOnLine = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalOnLine) {
      Object.defineProperty(Navigator.prototype, 'onLine', originalOnLine);
    } else {
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true });
    }
  });

  it('honors ?member=&view=catchup on SmartTracker and keeps user on chosen tab/member after recording a dose', async () => {
    const first = createProfile({
      name: 'Nabil Khan',
      dateOfBirth: '2025-06-01',
      relationship: 'child',
      gender: 'male',
    }).profile!;
    const second = createProfile({
      name: 'Zoya Khan',
      dateOfBirth: '2024-01-15',
      relationship: 'child',
      gender: 'female',
    }).profile!;
    writeJSON(STORAGE_KEYS.profiles, [first, second]);

    const user = userEvent.setup();
    renderAppAt(`/tracker?member=${encodeURIComponent(second.id)}&view=catchup`);

    // Opens directly on Catch-Up view for the requested member
    const catchupHeading = await screen.findByRole('heading', { name: en['tracker.catchUpTitle'] });
    expect(catchupHeading).toBeInTheDocument();

    // Catch-up cards include a direct Record dose button that switches to overview and opens the pre-filled form
    const recordButtons = screen.getAllByRole('button', { name: en['tracker.member.recordDose'] });
    expect(recordButtons.length).toBeGreaterThan(0);
    await user.click(recordButtons[0]);

    await waitFor(() => {
      expect(document.getElementById('dose-recorder-form')).not.toBeNull();
    });

    // Switch to the first member and record a dose; UI should remain on first member instead of snapping back to Zoya
    const firstMemberTab = screen.getByRole('tab', { name: new RegExp(first.name) });
    await user.click(firstMemberTab);

    const openBtn = screen.queryByRole('button', { name: en['tracker.member.recordDose'] });
    if (openBtn) await user.click(openBtn);

    await user.selectOptions(document.getElementById('dose-vaccine') as HTMLSelectElement, 'bcg');
    await user.selectOptions(document.getElementById('dose-number') as HTMLSelectElement, '1');
    fireEvent.change(document.getElementById('dose-date') as HTMLInputElement, {
      target: { value: '2025-06-02' },
    });
    await user.click(screen.getByRole('button', { name: en['tracker.dose.submit'] }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: first.name })).toBeInTheDocument();
    });
    expect(screen.queryByRole('heading', { name: second.name })).toBeNull();
  });

  it('honors ?scenario=&member= on ReadinessPage and preserves explicit Guest selection', async () => {
    const member = createProfile({
      name: 'Rasheda Begum',
      dateOfBirth: '1995-03-10',
      relationship: 'self',
      gender: 'female',
    }).profile!;
    writeJSON(STORAGE_KEYS.profiles, [member]);

    const user = userEvent.setup();
    renderAppAt(`/readiness?scenario=pregnancy&member=${encodeURIComponent(member.id)}`);

    const memberSelect = (await screen.findByLabelText(en['readiness.memberLabel'])) as HTMLSelectElement;
    expect(memberSelect.value).toBe(member.id);
    expect(screen.getAllByText(/Maternal RSV/i).length).toBeGreaterThan(0);

    // Switching explicitly to Guest checklist sticks
    await user.selectOptions(memberSelect, '');
    expect(memberSelect.value).toBe('');
  });

  it('reads ?q= and ?programme= on VaccinesPage and clears query with the inline clear button', async () => {
    const user = userEvent.setup();
    renderAppAt('/vaccines?q=BCG&programme=epi');

    const searchInput = (await screen.findByPlaceholderText(
      en['vaccines.searchPlaceholder'],
    )) as HTMLInputElement;
    expect(searchInput.value).toBe('BCG');

    const programmeSelect = document.getElementById('vaccine-programme') as HTMLSelectElement;
    expect(programmeSelect.value).toBe('epi');

    const inlineClear = screen.getByRole('button', { name: en['vaccines.compare.clear'] });
    await user.click(inlineClear);
    expect(searchInput.value).toBe('');
  });

  it('copies the full Q&A transcript in TikaBotPage', async () => {
    const user = userEvent.setup();
    const writeTextSpy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    renderAppAt('/tikabot');

    const input = await screen.findByLabelText(en['tikabot.inputPlaceholder']);
    await user.type(input, 'hello');
    await user.click(screen.getByRole('button', { name: en['tikabot.send'] }));

    await waitFor(
      () => expect(screen.queryByText(en['tikabot.thinking'])).toBeNull(),
      { timeout: 3000 },
    );

    const copyChatBtn = screen.getByRole('button', { name: en['tikabot.copyChat'] });
    await user.click(copyChatBtn);

    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    const copied = writeTextSpy.mock.calls[0][0] as string;
    expect(copied).toContain('You: hello');
    expect(copied).toContain('TikaBot:');
    expect(await screen.findByText(en['tikabot.chatCopied'])).toBeInTheDocument();
  });

  it('cycles curated offline EPI reminder notes in PosterStudio without calling /api/ai/chat when offline', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const user = userEvent.setup();
    renderAppAt('/tikabot');

    const studioTab = await screen.findByRole('tab', { name: en['tikabot.tab.studio'] });
    await user.click(studioTab);

    const noteField = (await screen.findByLabelText(en['tikabot.studio.note'])) as HTMLTextAreaElement;
    const initialTip = noteField.value;

    await user.click(screen.getByRole('button', { name: en['tikabot.studio.aiTip'] }));

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(noteField.value).not.toBe(initialTip);
    expect(await screen.findByText(en['tikabot.studio.tipUpdated'])).toBeInTheDocument();
  });

  it('scrolls keyboard-selected options into view and clears query cleanly inside CommandPalette', async () => {
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    const user = userEvent.setup();
    renderAppAt('/');

    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    const input = (await screen.findByPlaceholderText(en['cmd.placeholder'])) as HTMLInputElement;

    act(() => {
      fireEvent.keyDown(input, { key: 'ArrowDown' });
    });

    await waitFor(() => {
      expect(scrollIntoViewMock).toHaveBeenCalled();
    });

    await user.type(input, 'Dhaka');
    expect(input.value).toBe('Dhaka');

    await user.click(screen.getByRole('button', { name: en['vaccines.clearFilters'] }));
    expect(input.value).toBe('');
  });
});
