import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../App';
import { translations } from '../i18n';
import { LANGUAGE_STORAGE_KEY } from '../i18n/storage';
import { buildAefiClinicNote, evaluateAefi } from '../lib/aefiGuide';
import { addDays, parseISODate, toISODate } from '../lib/format';
import { createSampleBangladeshFamily } from '../lib/sampleFamily';

const en = translations.en;

function renderAppAt(path: string) {
  window.history.replaceState({}, '', path);
  return render(<App />);
}

describe('AEFI triage engine, sample family starter, and Home DOB preview', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('classifies mild, caution, late-onset non-MR fever, and red-flag AEFI reactions accurately', () => {
    const mild = evaluateAefi({
      vaccine: 'pentavalent',
      timing: 'within_48h',
      symptoms: ['site_soreness', 'mild_fever'],
    });
    expect(mild.urgency).toBe('expected');
    expect(mild.call16263).toBe(false);

    const lateNonMr = evaluateAefi({
      vaccine: 'pcv',
      timing: 'days_3_14',
      symptoms: ['mild_fever'],
    });
    expect(lateNonMr.urgency).toBe('consult');
    expect(lateNonMr.call16263).toBe(true);

    const lateMr = evaluateAefi({
      vaccine: 'mr',
      timing: 'days_3_14',
      symptoms: ['mild_fever', 'delayed_rash'],
    });
    expect(lateMr.urgency).toBe('expected');
    expect(lateMr.call16263).toBe(false);

    const urgent = evaluateAefi({
      vaccine: 'pentavalent',
      timing: 'immediate',
      symptoms: ['mild_fever', 'breathing_swelling'],
    });
    expect(urgent.urgency).toBe('urgent');
    expect(urgent.call16263).toBe(true);

    const enNote = buildAefiClinicNote(
      { vaccine: 'bcg', timing: 'weeks_3_plus', symptoms: ['bcg_papule'] },
      mild,
      'Ayaan Rahman',
      'en',
    );
    expect(enNote).toContain('Ayaan Rahman');
    expect(enNote).toContain('16263');

    const bnNote = buildAefiClinicNote(
      { vaccine: 'bcg', timing: 'weeks_3_plus', symptoms: ['bcg_papule'] },
      mild,
      'আয়ান',
      'bn',
    );
    expect(bnNote).toContain('আয়ান');
    expect(bnNote).toContain('বিসিজি');
  });

  it('creates a deterministic 2-member Bangladesh sample family with EPI doses and WHO growth data', () => {
    const ref = parseISODate('2026-06-15')!;
    const family = createSampleBangladeshFamily(ref);
    expect(family).toHaveLength(2);
    expect(family[0].name).toBe('Ayaan Rahman');
    expect(family[0].dateOfBirth).toBe(toISODate(addDays(ref, -105)));
    expect(family[0].events?.length).toBeGreaterThanOrEqual(6);
    expect(family[0].growth).toHaveLength(2);
    expect(family[1].name).toBe('Nusrat Rahman');
    expect(family[1].events?.length).toBe(2);
  });

  it('loads Sample Bangladesh Family from empty tracker and drives AEFI Symptom Checker', async () => {
    const user = userEvent.setup();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:aefi-note');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    renderAppAt('/tracker');

    const sampleBtn = await screen.findByRole('button', { name: en['tracker.sample.cta'] });
    await user.click(sampleBtn);

    // Sample family members appear and AEFI section is rendered
    expect(await screen.findByRole('heading', { name: 'Ayaan Rahman' })).toBeInTheDocument();
    expect(screen.getAllByText('Nusrat Rahman').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(en['tracker.aefi.title'])).toBeInTheDocument();

    // Selecting a red-flag symptom escalates to urgent triage with 16263 helpline CTA
    const breathingToggle = screen.getByRole('button', {
      name: /Difficulty breathing, wheezing, or lip\/face swelling/i,
    });
    await user.click(breathingToggle);
    expect(breathingToggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Urgent Medical Attention Required/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '16263' })).toHaveAttribute('href', 'tel:16263');

    // Download clinic note triggers export toast
    await user.click(screen.getByRole('button', { name: en['tracker.aefi.downloadNote'] }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(en['tracker.aefi.noteDownloaded'])).toBeInTheDocument();

    // Clear resets back to expected baseline
    await user.click(screen.getByRole('button', { name: en['tracker.aefi.reset'] }));
    expect(screen.getByText(/Consistent with Expected Mild Post-Vaccine Response/i)).toBeInTheDocument();
  });

  it('computes DOB EPI preview on HomePage and prefills Add Member form via /tracker?dob=...&add=1', async () => {
    const user = userEvent.setup();
    renderAppAt('/');

    const newbornBtn = await screen.findByRole('button', { name: en['home.explorer.presetNewborn'] });
    await user.click(newbornBtn);

    const saveLink = screen.getByRole('link', { name: en['home.explorer.saveProfile'] });
    const href = saveLink.getAttribute('href') ?? '';
    expect(href).toMatch(/\/tracker\?dob=\d{4}-\d{2}-\d{2}&add=1/);

    await user.click(saveLink);

    const dobInput = (await screen.findByLabelText(en['tracker.add.dob'])) as HTMLInputElement;
    await waitFor(() => {
      expect(dobInput.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
    expect(screen.getByText(en['tracker.add.title'])).toBeInTheDocument();
  });
});
