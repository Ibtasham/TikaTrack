import type { Profile } from '../types';
import type { OutreachTask } from './outreachQueue';
import { generatePersonalizedSchedule } from './smartScheduler';

/** Minimum cohort size before aggregated rates are displayed (privacy floor). */
export const MIN_K_ANONYMITY_COHORT = 5;

export interface ImpactCohortSummary {
  /** Whether real server/pilot data is attached vs. local-only or empty zero-state. */
  dataSource: 'server_pilot' | 'local_preview' | 'empty';
  enrolledChildren: number;
  dueDoses: number;
  overdueDoses: number;
  outreachAttempted: number;
  recoveredDoses: number;
  selfReportedDoses: number;
  verifiedDoses: number;
  /** Suppressed (`null`) when denominator < MIN_K_ANONYMITY_COHORT. */
  recoveryRatePct: number | null;
  /** Suppressed (`null`) when total doses < MIN_K_ANONYMITY_COHORT. */
  verificationRatioPct: number | null;
  suppressedForPrivacy: boolean;
  measuredAt: string;
}

export function emptyImpactSummary(): ImpactCohortSummary {
  return {
    dataSource: 'empty',
    enrolledChildren: 0,
    dueDoses: 0,
    overdueDoses: 0,
    outreachAttempted: 0,
    recoveredDoses: 0,
    selfReportedDoses: 0,
    verifiedDoses: 0,
    recoveryRatePct: null,
    verificationRatioPct: null,
    suppressedForPrivacy: false,
    measuredAt: new Date().toISOString(),
  };
}

/**
 * Computes privacy-safe aggregate continuity metrics strictly from actual
 * supplied profiles, outreach tasks, and optional server-verified dose count.
 * Never fabricates baseline or outcome figures.
 */
export function computeImpactSummary(input: {
  profiles: readonly Profile[];
  outreachTasks: readonly OutreachTask[];
  dataSource?: ImpactCohortSummary['dataSource'];
  verifiedAttestationCount?: number;
}): ImpactCohortSummary {
  const enrolledChildren = input.profiles.length;
  const tasks = input.outreachTasks;

  let dueDoses = 0;
  let overdueDoses = 0;
  let selfReportedDoses = 0;
  let verifiedDoses = Math.max(0, input.verifiedAttestationCount ?? 0);

  for (const profile of input.profiles) {
    const schedule = generatePersonalizedSchedule(profile.dateOfBirth, profile);
    for (const dose of schedule) {
      if (dose.status === 'due-today' || dose.status === 'upcoming') dueDoses += 1;
      if (dose.status === 'overdue') overdueDoses += 1;
    }
    for (const ev of profile.events ?? []) {
      if (ev.provenance === 'verified') {
        verifiedDoses += 1;
      } else {
        selfReportedDoses += 1;
      }
    }
  }

  const outreachAttempted = tasks.filter((t) => t.attemptCount > 0).length;
  const recoveredDoses = tasks.filter((t) => t.status === 'completed').length;
  const totalLoggedDoses = selfReportedDoses + verifiedDoses;

  const hasAnyData =
    enrolledChildren > 0 || tasks.length > 0 || totalLoggedDoses > 0;
  if (!hasAnyData) {
    return emptyImpactSummary();
  }

  const suppressedForPrivacy =
    (input.dataSource === 'server_pilot' && enrolledChildren < MIN_K_ANONYMITY_COHORT) ||
    false;

  const recoveryRatePct =
    !suppressedForPrivacy && outreachAttempted >= MIN_K_ANONYMITY_COHORT
      ? Math.round((recoveredDoses / outreachAttempted) * 100)
      : null;

  const verificationRatioPct =
    !suppressedForPrivacy && totalLoggedDoses >= MIN_K_ANONYMITY_COHORT
      ? Math.round((verifiedDoses / totalLoggedDoses) * 100)
      : null;

  return {
    dataSource: input.dataSource ?? 'local_preview',
    enrolledChildren: suppressedForPrivacy ? 0 : enrolledChildren,
    dueDoses: suppressedForPrivacy ? 0 : dueDoses,
    overdueDoses: suppressedForPrivacy ? 0 : overdueDoses,
    outreachAttempted: suppressedForPrivacy ? 0 : outreachAttempted,
    recoveredDoses: suppressedForPrivacy ? 0 : recoveredDoses,
    selfReportedDoses: suppressedForPrivacy ? 0 : selfReportedDoses,
    verifiedDoses: suppressedForPrivacy ? 0 : verifiedDoses,
    recoveryRatePct,
    verificationRatioPct,
    suppressedForPrivacy,
    measuredAt: new Date().toISOString(),
  };
}
