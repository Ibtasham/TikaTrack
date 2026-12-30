import { describe, expect, it } from 'vitest';
import {
  createOutreachTask,
  logOutreachAttempt,
  mergeOutreachTasks,
  sortOutreachTasks,
} from '../lib/outreachQueue';

describe('outreachQueue (offline-first CHW missed-dose recovery)', () => {
  it('refuses to create an outreach task without caregiver consent', () => {
    const res = createOutreachTask(
      {
        childDisplayName: 'Rafi',
        antigenId: 'penta',
        doseLabel: 'Pentavalent Dose 2',
        dueDate: '2026-03-01',
        consentRecorded: false,
      },
      '2026-03-20',
    );
    expect(res.task).toBeNull();
    expect(res.error).toMatch(/consent/i);
  });

  it('sorts open overdue tasks ahead of closed outcomes and orders most-overdue first', () => {
    const t1 = createOutreachTask(
      {
        childDisplayName: 'A',
        antigenId: 'bcg',
        doseLabel: 'BCG',
        dueDate: '2026-03-10',
        consentRecorded: true,
      },
      '2026-03-20',
    ).task!;
    const t2 = createOutreachTask(
      {
        childDisplayName: 'B',
        antigenId: 'opv',
        doseLabel: 'OPV-1',
        dueDate: '2026-02-20',
        consentRecorded: true,
      },
      '2026-03-20',
    ).task!;
    const t3 = createOutreachTask(
      {
        childDisplayName: 'C',
        antigenId: 'mr',
        doseLabel: 'MR-1',
        dueDate: '2026-01-01',
        consentRecorded: true,
      },
      '2026-03-20',
    ).task!;
    const closedList = logOutreachAttempt([t1, t2, t3], t3.id, {
      channel: 'home_visit',
      outcome: 'completed',
      barrierCode: 'none',
      note: 'Dose received at outreach clinic',
    });

    const sorted = sortOutreachTasks(closedList, '2026-03-20');
    expect(sorted.map((t) => t.id)).toEqual([t2.id, t1.id, t3.id]);
    expect(sorted[2].logs).toHaveLength(1);
    expect(sorted[2].attemptCount).toBe(1);
  });

  it('merges remote and local copies idempotently while unioning append-only attempt logs', () => {
    const base = createOutreachTask(
      {
        childDisplayName: 'Nadia',
        antigenId: 'penta',
        doseLabel: 'Penta-3',
        dueDate: '2026-03-01',
        consentRecorded: true,
      },
      '2026-03-20',
    ).task!;

    const local = logOutreachAttempt([base], base.id, {
      channel: 'sms',
      outcome: 'attempted',
      barrierCode: 'unreachable',
    })[0];
    const remote = logOutreachAttempt([base], base.id, {
      channel: 'call',
      outcome: 'rescheduled',
      barrierCode: 'busy_work',
      rescheduledDate: '2026-03-25',
    })[0];

    const mergedOnce = mergeOutreachTasks([local], [remote]);
    const mergedTwice = mergeOutreachTasks(mergedOnce, [remote]);

    expect(mergedOnce).toHaveLength(1);
    expect(mergedOnce[0].logs).toHaveLength(2);
    expect(mergedTwice[0].logs).toHaveLength(2);
    expect(mergedTwice[0].attemptCount).toBe(2);
  });
});
