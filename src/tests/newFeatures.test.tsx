import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../App';
import { translations } from '../i18n';
import { LANGUAGE_STORAGE_KEY } from '../i18n/storage';
import { todayISO } from '../lib/format';
import { createProfile, recordDoseEvent } from '../lib/profileStore';
import { readJSON, STORAGE_KEYS, writeJSON } from '../lib/storage';
import type { Profile } from '../types';

const en = translations.en;

function renderAppAt(path: string) {
  window.history.replaceState({}, '', path);
  return render(<App />);
}

function daysAgoISO(days: number): string {
  const [year, month, day] = todayISO().split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day - days));
  return date.toISOString().slice(0, 10);
}

describe('New comparison, dose history, and smart tracker features', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hydrates ComparePage from ?ids=, filters to differing attributes, and copies a shareable link', async () => {
    const user = userEvent.setup();
    const writeTextSpy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    renderAppAt('/compare?ids=bcg,pentavalent');

    // Both vaccines appear in the comparison table headers
    const table = await screen.findByRole('table');
    expect(within(table).getByRole('link', { name: /BCG/i })).toBeInTheDocument();
    expect(within(table).getByRole('link', { name: /Pentavalent/i })).toBeInTheDocument();

    // Identical attributes (such as category and source) are shown initially
    expect(within(table).getByText(en['compare.attribute.category'])).toBeInTheDocument();
    expect(within(table).getByText(en['compare.attribute.source'])).toBeInTheDocument();

    // Toggle "Differences only" to hide attributes identical across BCG and Pentavalent
    const diffToggle = screen.getByRole('button', { name: en['compare.differencesOnly'] });
    await user.click(diffToggle);
    expect(diffToggle).toHaveAttribute('aria-pressed', 'true');
    expect(within(table).queryByText(en['compare.attribute.category'])).toBeNull();
    expect(within(table).queryByText(en['compare.attribute.source'])).toBeNull();
    expect(within(table).getByText(en['compare.attribute.doses'])).toBeInTheDocument();

    // Copy shareable link copies full ?ids= URL and announces confirmation
    await user.click(screen.getByRole('button', { name: en['compare.copyLink'] }));
    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    expect(writeTextSpy.mock.calls[0][0]).toContain('/compare?ids=bcg,pentavalent');
    expect(await screen.findByText(en['compare.linkCopied'])).toBeInTheDocument();
  });

  it('searches, filters needs-review records, and exports CSV inside DoseHistory', async () => {
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-csv');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const member = createProfile({
      name: 'Nadia Islam',
      dateOfBirth: '2024-03-01',
      relationship: 'child',
    }).profile!;
    let profiles = [member];
    profiles = recordDoseEvent(profiles, member.id, {
      vaccineId: 'bcg',
      doseNumber: 1,
      date: '2024-03-05',
      centre: 'Mirpur EPI Clinic',
      provenance: 'manual',
    }).profiles;
    profiles = recordDoseEvent(profiles, member.id, {
      vaccineId: 'opv',
      doseNumber: null,
      date: '2024-04-15',
      centre: 'Uttara Health Complex',
      provenance: 'manual',
    }).profiles;
    writeJSON(STORAGE_KEYS.profiles, profiles);

    const user = userEvent.setup();
    renderAppAt('/tracker');

    const searchInput = await screen.findByPlaceholderText(
      en['tracker.dose.history.searchPlaceholder'],
    );
    expect(screen.getByText(/Mirpur EPI Clinic/)).toBeInTheDocument();
    expect(screen.getByText(/Uttara Health Complex/)).toBeInTheDocument();

    // Search narrows down to matching centre/notes/vaccine
    await user.type(searchInput, 'Mirpur');
    expect(screen.getByText(/Mirpur EPI Clinic/)).toBeInTheDocument();
    expect(screen.queryByText(/Uttara Health Complex/)).toBeNull();

    // Clear search inline
    await user.click(screen.getByRole('button', { name: en['vaccines.compare.clear'] }));
    expect(screen.getByText(/Uttara Health Complex/)).toBeInTheDocument();

    // Needs-review filter shows only the unnumbered OPV record
    const reviewFilterBtn = screen.getByRole('button', {
      name: en['tracker.dose.history.reviewOnly'].replace('{0}', '1'),
    });
    await user.click(reviewFilterBtn);
    expect(reviewFilterBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(/Mirpur EPI Clinic/)).toBeNull();
    expect(screen.getByText(/Uttara Health Complex/)).toBeInTheDocument();

    // Export CSV creates a CSV blob and triggers download
    await user.click(screen.getByRole('button', { name: en['tracker.dose.history.exportCsv'] }));
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    const blobArg = createObjectUrlSpy.mock.calls[0][0] as Blob;
    expect(blobArg.type).toContain('text/csv');
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);

    // Avoid unused warning if timeout hasn't run yet
    expect(revokeObjectUrlSpy).toBeDefined();
  });

  it('batch-records all due visit doses and filters/expands Timeline events in SmartTracker', async () => {
    const infant = createProfile({
      name: 'Farhan Ahmed',
      dateOfBirth: daysAgoISO(50),
      relationship: 'child',
    }).profile!;
    writeJSON(STORAGE_KEYS.profiles, [infant]);

    const user = userEvent.setup();
    renderAppAt('/tracker');

    // Multiple due doses at 7 weeks old expose the "Mark all given today" button
    const markAllButton = await screen.findByRole('button', {
      name: /Mark all given today \(\d+\)/,
    });
    await user.click(markAllButton);

    await waitFor(() => {
      const stored = readJSON<Profile[]>(STORAGE_KEYS.profiles, []);
      expect((stored[0]?.events ?? []).length).toBeGreaterThan(1);
    });
    expect(await screen.findByText(/Recorded \d+ doses from this visit/)).toBeInTheDocument();

    // Switch to Timeline tab and exercise status filters + Show all toggle
    await user.click(screen.getByRole('tab', { name: new RegExp(en['tracker.timeline']) }));

    const timelineGroup = await screen.findByRole('group', { name: en['tracker.timeline'] });
    const completedBtn = within(timelineGroup).getByRole('button', {
      name: new RegExp(`^${en['tracker.status.completed']} \\(`),
    });
    await user.click(completedBtn);
    expect(completedBtn).toHaveAttribute('aria-pressed', 'true');

    const allBtn = within(timelineGroup).getByRole('button', { name: /^All \(/ });
    await user.click(allBtn);
    expect(allBtn).toHaveAttribute('aria-pressed', 'true');

    const showAllBtn = screen.queryByRole('button', { name: /Show all \d+ events/ });
    if (showAllBtn) {
      await user.click(showAllBtn);
      expect(
        await screen.findByRole('button', { name: en['tracker.timeline.showRecent'] }),
      ).toBeInTheDocument();
    }
  });

  it('formats family overdue and on-track insight strings cleanly on AnalyticsPage', async () => {
    const child = createProfile({
      name: 'Nabil Hasan',
      dateOfBirth: daysAgoISO(120),
      relationship: 'child',
    }).profile!;
    writeJSON(STORAGE_KEYS.profiles, [child]);

    renderAppAt('/analytics');

    const insight = await screen.findByText(/Nabil Hasan has \d+ overdue dose\(s\)/);
    expect(insight.textContent).not.toContain('{0}');
    expect(insight.textContent).not.toContain('{1}');
  });
});
