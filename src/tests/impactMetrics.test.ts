import { describe, expect, it } from 'vitest';
import {
  computeImpactSummary,
  emptyImpactSummary,
  MIN_K_ANONYMITY_COHORT,
} from '../lib/impactMetrics';
import type { Profile } from '../types';
import { createOutreachTask, logOutreachAttempt } from '../lib/outreachQueue';

function makeProfile(id: string, verifiedCount = 0): Profile {
  const events = Array.from({ length: verifiedCount }, (_, idx) => ({
    id: `ev-${id}-${idx}`,
    profileId: id,
    vaccineId: 'bcg',
    seriesId: 'bcg',
    scheduleVersion: 'bd-epi-2026',
    doseNumber: 1,
    scheduledDoseId: null,
    date: '2026-01-10',
    createdAt: '2026-01-10T00:00:00.000Z',
    updatedAt: '2026-01-10T00:00:00.000Z',
    provenance: 'verified' as const,
    needsReview: false,
  }));
  return {
    id,
    name: `Child ${id}`,
    dateOfBirth: '2025-10-01',
    relationship: 'child',
    records: {},
    events,
    createdAt: '2025-10-01T00:00:00.000Z',
    updatedAt: '2026-01-10T00:00:00.000Z',
  };
}

describe('impactMetrics (honest zero-state & k-anonymity)', () => {
  it('returns strictly zero counts with no fabricated rates when empty', () => {
    const empty = emptyImpactSummary();
    expect(empty.dataSource).toBe('empty');
    expect(empty.enrolledChildren).toBe(0);
    expect(empty.recoveryRatePct).toBeNull();
    expect(empty.verificationRatioPct).toBeNull();

    const computed = computeImpactSummary({ profiles: [], outreachTasks: [] });
    expect(computed.dataSource).toBe('empty');
    expect(computed.recoveryRatePct).toBeNull();
  });

  it('suppresses server_pilot counts below k-anonymity floor', () => {
    const summary = computeImpactSummary({
      profiles: [makeProfile('p1'), makeProfile('p2')],
      outreachTasks: [],
      dataSource: 'server_pilot',
    });
    expect(summary.suppressedForPrivacy).toBe(true);
    expect(summary.enrolledChildren).toBe(0);
    expect(summary.recoveryRatePct).toBeNull();
    expect(summary.verificationRatioPct).toBeNull();
  });

  it('computes recovery and verification percentages once sample reaches MIN_K_ANONYMITY_COHORT', () => {
    const profiles = Array.from({ length: MIN_K_ANONYMITY_COHORT }, (_, i) =>
      makeProfile(`p-${i}`, 1),
    );
    const tasks = profiles.map((p, idx) => {
      const task = createOutreachTask(
        {
          childRef: p.id,
          childDisplayName: p.name,
          antigenId: 'penta',
          doseLabel: 'Penta-1',
          dueDate: '2026-01-15',
          consentRecorded: true,
        },
        '2026-03-01',
      ).task!;
      return logOutreachAttempt([task], task.id, {
        channel: 'call',
        outcome: idx < 3 ? 'completed' : 'attempted',
        barrierCode: idx < 3 ? 'none' : 'unreachable',
      })[0];
    });

    const summary = computeImpactSummary({
      profiles,
      outreachTasks: tasks,
      dataSource: 'server_pilot',
    });
    expect(summary.suppressedForPrivacy).toBe(false);
    expect(summary.enrolledChildren).toBe(MIN_K_ANONYMITY_COHORT);
    expect(summary.outreachAttempted).toBe(MIN_K_ANONYMITY_COHORT);
    expect(summary.recoveredDoses).toBe(3);
    expect(summary.recoveryRatePct).toBe(60);
    expect(summary.verificationRatioPct).toBe(100);
  });
});
