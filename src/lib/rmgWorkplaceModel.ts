/**
 * RMG Workplace & Maternal-Shift Immunization Partnership Planner
 *
 * Models an illustrative B2B2C / CSR workplace health-desk model targeting
 * Ready-Made Garment (RMG) industrial clusters (e.g., Gazipur, Ashulia, Narayanganj)
 * where female workers face severe shift-hour time poverty and surrogate-caregiver
 * handoffs.
 *
 * STRICT HONESTY NOTICE: All ratios and pricing inputs are UNVALIDATED planning
 * assumptions—no factory contracts or letters of intent exist today.
 */

export interface RmgPlannerInputs {
  factoryWorkers: number;
  mothersWithYoungChildPct: number; // e.g., 12%
  avgShiftDaysPerMonth: number; // e.g., 26
  popupSessionsPerMonth: number; // e.g., 2
  monthlySponsorFeeUsd: number; // e.g., 250
  expectedAttendancePct: number; // e.g., 65%
}

export interface RmgPlannerOutput {
  estimatedEligibleFamilies: number;
  estimatedMonthlyVisitsReached: number;
  sponsorCostPerReachedFamilyUsd: number;
  workerHoursSavedPerMonth: number;
  recommendedSessionSlots: string[];
  loiBriefText: string;
  validationStatus: 'UNVALIDATED_PLANNING_MODEL';
}

export const DEFAULT_RMG_INPUTS: RmgPlannerInputs = {
  factoryWorkers: 1800,
  mothersWithYoungChildPct: 12,
  avgShiftDaysPerMonth: 26,
  popupSessionsPerMonth: 2,
  monthlySponsorFeeUsd: 250,
  expectedAttendancePct: 65,
};

export function computeRmgWorkplacePlan(inputs: RmgPlannerInputs): RmgPlannerOutput {
  const safeWorkers = Math.max(100, Math.round(inputs.factoryWorkers));
  const safePct = Math.max(1, Math.min(40, inputs.mothersWithYoungChildPct));
  const safeAttendance = Math.max(10, Math.min(95, inputs.expectedAttendancePct));
  const safeFee = Math.max(50, inputs.monthlySponsorFeeUsd);
  const safeSessions = Math.max(1, Math.min(8, Math.round(inputs.popupSessionsPerMonth)));

  const estimatedEligibleFamilies = Math.round(safeWorkers * (safePct / 100));
  const estimatedMonthlyVisitsReached = Math.round(
    estimatedEligibleFamilies * (safeAttendance / 100)
  );
  const sponsorCostPerReachedFamilyUsd =
    estimatedMonthlyVisitsReached > 0
      ? Number((safeFee / estimatedMonthlyVisitsReached).toFixed(2))
      : 0;

  // Illustrative assumption: 2.5 hrs away from work saved per linked evening/on-site check
  const workerHoursSavedPerMonth = Math.round(estimatedMonthlyVisitsReached * 2.5);

  const recommendedSessionSlots =
    safeSessions >= 4
      ? [
          'Shift-change desk (5:30 PM – 7:00 PM)',
          'Friday afternoon clinic referral (2:30 PM – 6:00 PM)',
          'Mid-week morning surrogate caregiver check',
          'Pre-monsoon catch-up orientation',
        ]
      : [
          'Shift-change health desk (5:30 PM – 7:00 PM)',
          'Friday afternoon family clinic referral (2:30 PM – 6:00 PM)',
        ];

  const loiBriefText = [
    'TikaTrack × Factory Medical Room — Draft Partnership Brief (NOT A SIGNED LOI)',
    `Estimated Workforce: ${safeWorkers.toLocaleString('en-US')} | Eligible Young-Child Families (est. ${safePct}%): ${estimatedEligibleFamilies}`,
    `Proposed Model: ${safeSessions} shift-friendly referral/check sessions/month + Bangla SMS/IVR reminders`,
    `Illustrative Sponsor Budget: $${safeFee}/mo (~$${sponsorCostPerReachedFamilyUsd.toFixed(2)} per reached family/mo, UNVALIDATED)`,
    'Safeguards: Zero NID/BRN stored; strictly voluntary caregiver consent; refers directly to authorized EPI/NGO vaccinators.',
    'Note: Non-binding planning brief for stakeholder interviews only.',
  ].join('\n');

  return {
    estimatedEligibleFamilies,
    estimatedMonthlyVisitsReached,
    sponsorCostPerReachedFamilyUsd,
    workerHoursSavedPerMonth,
    recommendedSessionSlots,
    loiBriefText,
    validationStatus: 'UNVALIDATED_PLANNING_MODEL',
  };
}
