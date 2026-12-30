import { describe, expect, it } from 'vitest';
import {
  estimateChwWorkloadSavings,
  summarizeCampaignEquity,
} from '../lib/campaignCompanion';
import { buildVoiceReminderScript } from '../lib/voiceIvrBuilder';
import {
  summarizeDakAlignment,
  VAXEPI_COMPLEMENTARY_MATRIX,
  WHO_DAK_COMPONENTS,
} from '../lib/whoDakAlignment';

describe('whoDakAlignment', () => {
  it('covers all 8 WHO Immunization DAK components and summarizes honestly', () => {
    expect(WHO_DAK_COMPONENTS).toHaveLength(8);
    const summary = summarizeDakAlignment();
    expect(summary.total).toBe(8);
    expect(summary.implemented + summary.partial + summary.pendingExternal).toBe(8);
    expect(summary.readinessPct).toBeGreaterThan(0);
    expect(summary.readinessPct).toBeLessThanOrEqual(100);
    expect(VAXEPI_COMPLEMENTARY_MATRIX.length).toBeGreaterThanOrEqual(4);
  });
});

describe('campaignCompanion', () => {
  it('summarizes BRN gaps, out-of-school/madrasa cohorts, and evening/weekend demand', () => {
    const summary = summarizeCampaignEquity([
      {
        householdId: 'h1',
        brnStatus: 'none_reported',
        schoolingCohort: 'out_of_school',
        preferredWindow: 'evening',
        updatedAt: '2026-12-30T00:00:00.000Z',
      },
      {
        householdId: 'h2',
        brnStatus: 'pending',
        schoolingCohort: 'madrasa',
        preferredWindow: 'weekend',
        updatedAt: '2026-12-30T00:00:00.000Z',
      },
      {
        householdId: 'h3',
        brnStatus: 'has_brn',
        schoolingCohort: 'in_school',
        preferredWindow: 'morning',
        updatedAt: '2026-12-30T00:00:00.000Z',
      },
    ]);

    expect(summary.totalTagged).toBe(3);
    expect(summary.brnGapCount).toBe(2);
    expect(summary.outOfSchoolOrMadrasaCount).toBe(2);
    expect(summary.eveningOrWeekendCount).toBe(2);
    expect(summary.byWindow.morning).toBe(1);
    expect(summary.byWindow.evening).toBe(1);
    expect(summary.byWindow.weekend).toBe(1);
  });

  it('estimates illustrative CHW workload hours saved and incentive pool', () => {
    const est = estimateChwWorkloadSavings({
      households: 120,
      manualMinutesPerHousehold: 11,
      digitalMinutesPerHousehold: 3,
      incentivePerCompletedVisitBdt: 25,
      assumedMonthlyVisitsPct: 0.25,
    });
    expect(est.estimatedHoursSavedPerMonth).toBe(16);
    expect(est.estimatedMonthlyIncentivePoolBdt).toBe(750);
  });
});

describe('voiceIvrBuilder', () => {
  it('omits child name in privacy-safe mode and includes opt-out DTMF menu', () => {
    const safeBn = buildVoiceReminderScript({
      kind: 'evening_clinic',
      language: 'bn',
      childName: 'Secret Child',
      privacySafe: true,
    });
    expect(safeBn.language).toBe('bn-BD');
    expect(safeBn.gatewayStatus).toBe('not_connected_preview_only');
    expect(safeBn.spokenText).not.toContain('Secret Child');
    expect(safeBn.spokenText).toContain('১৬২৬৩');
    expect(safeBn.dtmfMenu.some((m) => m.key === '9')).toBe(true);

    const namedEn = buildVoiceReminderScript({
      kind: 'overdue',
      language: 'en',
      childName: 'Amina',
      doseLabel: 'MR-1',
      dueDate: '2026-12-01',
      privacySafe: false,
    });
    expect(namedEn.spokenText).toContain('Amina');
    expect(namedEn.spokenText).toContain('MR-1');
    expect(namedEn.spokenText).toContain('16263');
  });
});
