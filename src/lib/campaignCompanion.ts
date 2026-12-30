/* ---------------------------------------------------------------------------
 * BRN-Gap, Out-of-School Campaign Companion & Shift-Aware Urban Outreach
 *
 * Addresses documented last-mile gaps observed during Bangladesh's 2024–2025
 * school-based HPV and TCV campaigns:
 *   - Children without digital Birth Registration Numbers (BRN) needing spot
 *     registration guidance (NO BRN number is EVER collected or stored here!).
 *   - Out-of-school / informal madrasa / transient urban-slum children.
 *   - Working-parent clinic-hour preferences (evening / weekend sessions).
 *   - Illustrative CHW manual-vs-digital workload estimator (pilot hypothesis).
 * ------------------------------------------------------------------------- */
import { readJSON, STORAGE_PREFIX, writeJSON } from './storage';

export type BrnReadinessStatus = 'has_brn' | 'pending' | 'none_reported' | 'unknown';
export type SchoolingCohort = 'under_5' | 'in_school' | 'out_of_school' | 'madrasa' | 'unknown';
export type PreferredVisitWindow = 'morning' | 'afternoon' | 'evening' | 'weekend';

export interface CampaignEquityTag {
  householdId: string;
  brnStatus: BrnReadinessStatus;
  schoolingCohort: SchoolingCohort;
  preferredWindow: PreferredVisitWindow;
  updatedAt: string;
}

const EQUITY_TAG_KEY = `${STORAGE_PREFIX}campaign-equity-tags.v1`;

export function loadCampaignEquityTags(): Record<string, CampaignEquityTag> {
  const raw = readJSON<Record<string, CampaignEquityTag> | null>(EQUITY_TAG_KEY, null);
  return raw && typeof raw === 'object' ? raw : {};
}

export function saveCampaignEquityTags(tags: Record<string, CampaignEquityTag>): boolean {
  return writeJSON(EQUITY_TAG_KEY, tags);
}

export interface CampaignEquitySummary {
  totalTagged: number;
  brnGapCount: number; // pending or none_reported
  outOfSchoolOrMadrasaCount: number;
  eveningOrWeekendCount: number;
  byWindow: Record<PreferredVisitWindow, number>;
}

export function summarizeCampaignEquity(
  tags: readonly CampaignEquityTag[],
): CampaignEquitySummary {
  const byWindow: Record<PreferredVisitWindow, number> = {
    morning: 0,
    afternoon: 0,
    evening: 0,
    weekend: 0,
  };
  let brnGapCount = 0;
  let outOfSchoolOrMadrasaCount = 0;
  let eveningOrWeekendCount = 0;

  for (const tag of tags) {
    byWindow[tag.preferredWindow] += 1;
    if (tag.brnStatus === 'pending' || tag.brnStatus === 'none_reported') {
      brnGapCount += 1;
    }
    if (tag.schoolingCohort === 'out_of_school' || tag.schoolingCohort === 'madrasa') {
      outOfSchoolOrMadrasaCount += 1;
    }
    if (tag.preferredWindow === 'evening' || tag.preferredWindow === 'weekend') {
      eveningOrWeekendCount += 1;
    }
  }

  return {
    totalTagged: tags.length,
    brnGapCount,
    outOfSchoolOrMadrasaCount,
    eveningOrWeekendCount,
    byWindow,
  };
}

export interface ChwWorkloadEstimate {
  households: number;
  manualMinutesPerMonth: number;
  digitalMinutesPerMonth: number;
  estimatedHoursSavedPerMonth: number;
  estimatedMonthlyIncentivePoolBdt: number;
}

/**
 * Pure illustrative planning model comparing paper register transcription vs.
 * offline digital tracking (UNVALIDATED hypothesis to verify in field pilot).
 */
export function estimateChwWorkloadSavings(params: {
  households: number;
  manualMinutesPerHousehold?: number;
  digitalMinutesPerHousehold?: number;
  incentivePerCompletedVisitBdt?: number;
  assumedMonthlyVisitsPct?: number;
}): ChwWorkloadEstimate {
  const households = Math.max(0, Math.round(params.households));
  const manualMin = params.manualMinutesPerHousehold ?? 11; // VaxEPI baseline ~11.6 min paper/legacy
  const digitalMin = params.digitalMinutesPerHousehold ?? 3; // Illustrative offline workflow target
  const incentiveBdt = params.incentivePerCompletedVisitBdt ?? 25;
  const visitPct = params.assumedMonthlyVisitsPct ?? 0.25;

  const manualMinutesPerMonth = households * manualMin;
  const digitalMinutesPerMonth = households * digitalMin;
  const estimatedHoursSavedPerMonth =
    Math.round(((manualMinutesPerMonth - digitalMinutesPerMonth) / 60) * 10) / 10;
  const estimatedMonthlyIncentivePoolBdt = Math.round(households * visitPct * incentiveBdt);

  return {
    households,
    manualMinutesPerMonth,
    digitalMinutesPerMonth,
    estimatedHoursSavedPerMonth: Math.max(0, estimatedHoursSavedPerMonth),
    estimatedMonthlyIncentivePoolBdt,
  };
}
