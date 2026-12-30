import { describe, expect, it } from 'vitest';
import { ageBandForDob, buildAnonymizedCohortCsvRows } from '../lib/cohortExport';
import type { Profile } from '../types';

describe('cohortExport (PII-redacted CSV reporting)', () => {
  it('maps DOBs to age bands without exporting exact dates', () => {
    expect(ageBandForDob('2026-01-01', '2026-04-01')).toBe('0-5m');
    expect(ageBandForDob('2025-07-01', '2026-04-01')).toBe('6-11m');
    expect(ageBandForDob('2024-10-01', '2026-04-01')).toBe('12-23m');
    expect(ageBandForDob('2023-01-01', '2026-04-01')).toBe('24-59m');
    expect(ageBandForDob('2015-01-01', '2026-04-01')).toBe('5-17y');
    expect(ageBandForDob('1995-01-01', '2026-04-01')).toBe('18y+');
  });

  it('strips child names, exact DOBs, and phone numbers from exported CSV rows', () => {
    const profile: Profile = {
      id: 'child-secret-id',
      name: 'Secret Child Name',
      dateOfBirth: '2025-08-14',
      relationship: 'child',
      records: {},
      events: [],
      createdAt: '2025-08-14T00:00:00.000Z',
      updatedAt: '2026-04-01T00:00:00.000Z',
    };

    const rows = buildAnonymizedCohortCsvRows({
      cohortId: 'pilot-dhaka-w1',
      profiles: [profile],
      outreachTasks: [
        {
          id: 'out-1',
          orgId: 'org-1',
          childRef: profile.id,
          childDisplayName: profile.name,
          antigenId: 'penta',
          doseLabel: 'Penta-2',
          dueDate: '2026-02-01',
          daysOverdue: 20,
          status: 'attempted',
          assignedChwUid: 'chw-1',
          consentRecorded: true,
          consentAt: '2026-02-01T00:00:00.000Z',
          contactPhone: '+8801712345678',
          attemptCount: 2,
          barrierCode: 'unreachable',
          rescheduledDate: null,
          updatedAt: '2026-03-01T00:00:00.000Z',
          logs: [],
        },
      ],
      attestations: [],
      todayISO: '2026-04-01',
    });

    const flat = rows.flat().join(' ');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(['pilot-dhaka-w1', '6-11m', '0', '0', '2', 'attempted']);
    expect(flat).not.toContain('Secret Child Name');
    expect(flat).not.toContain('2025-08-14');
    expect(flat).not.toContain('01712345678');
    expect(flat).not.toContain('House 12');
  });
});
