import { sql } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from './index.ts';
import { childProfiles, doseAttestations, outreachTasks } from './schema.ts';
import { emptyImpactSummary, MIN_K_ANONYMITY_COHORT, type ImpactCohortSummary } from '../lib/impactMetrics.ts';

/**
 * Fetches anonymized aggregate pilot metrics from PostgreSQL when configured.
 * Returns an honest `empty` zero-state when Cloud SQL is not configured so no
 * numbers are ever fabricated.
 */
export async function getServerImpactSummary(): Promise<ImpactCohortSummary> {
  if (!isDatabaseConfigured()) {
    return emptyImpactSummary();
  }

  try {
    const db = getDb();
    const [profileCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(childProfiles);
    const [attemptRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(outreachTasks)
      .where(sql`${outreachTasks.attemptCount} > 0`);
    const [recoveredRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(outreachTasks)
      .where(sql`${outreachTasks.status} = 'completed'`);
    const [attestationRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(doseAttestations)
      .where(sql`${doseAttestations.revokedAt} IS NULL`);

    const enrolledChildren = profileCountRow?.count ?? 0;
    const outreachAttempted = attemptRow?.count ?? 0;
    const recoveredDoses = recoveredRow?.count ?? 0;
    const verifiedDoses = attestationRow?.count ?? 0;

    if (enrolledChildren === 0 && outreachAttempted === 0 && verifiedDoses === 0) {
      return emptyImpactSummary();
    }

    const suppressedForPrivacy = enrolledChildren > 0 && enrolledChildren < MIN_K_ANONYMITY_COHORT;

    return {
      dataSource: 'server_pilot',
      enrolledChildren: suppressedForPrivacy ? 0 : enrolledChildren,
      dueDoses: 0,
      overdueDoses: 0,
      outreachAttempted: suppressedForPrivacy ? 0 : outreachAttempted,
      recoveredDoses: suppressedForPrivacy ? 0 : recoveredDoses,
      selfReportedDoses: 0,
      verifiedDoses: suppressedForPrivacy ? 0 : verifiedDoses,
      recoveryRatePct:
        !suppressedForPrivacy && outreachAttempted >= MIN_K_ANONYMITY_COHORT
          ? Math.round((recoveredDoses / outreachAttempted) * 100)
          : null,
      verificationRatioPct: null,
      suppressedForPrivacy,
      measuredAt: new Date().toISOString(),
    };
  } catch {
    return emptyImpactSummary();
  }
}
