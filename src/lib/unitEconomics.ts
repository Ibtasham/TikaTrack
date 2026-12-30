/* ---------------------------------------------------------------------------
 * Hult Prize Unit Economics, Break-Even Projection & $1M Capital Allocation
 *
 * All numbers are editable, UNVALIDATED planning scenarios — never represented
 * as actual revenue, signed contracts, or guaranteed financial forecasts.
 * Currency defaults: USD (with approximate BDT conversion at user-editable FX).
 * ------------------------------------------------------------------------- */

export type ScenarioPresetId = 'conservative' | 'sustainable' | 'hybrid_grant';

export interface UnitEconomicsInputs {
  partnerClinics: number;
  clinicMonthlyFeeUsd: number;
  ngoChws: number;
  chwMonthlyFeeUsd: number;
  familiesPerChw: number;
  familiesPerClinic: number;
  dosesPerFamilyPerYear: number;
  smsCostPerDoseUsd: number;
  csrSubsidySharePct: number; // 0..100 share of SMS cost covered by CSR/grants
  monthlyFixedOpsUsd: number;
  bdtPerUsd: number;
}

export interface UnitEconomicsSnapshot {
  monthlyClinicRevenueUsd: number;
  monthlyNgoRevenueUsd: number;
  monthlyGrossRevenueUsd: number;
  activeFamilies: number;
  monthlySmsVolume: number;
  grossMonthlySmsCostUsd: number;
  netMonthlySmsCostUsd: number;
  cloudAndSupportEstimateUsd: number;
  monthlyContributionMarginUsd: number;
  monthlyNetOperatingUsd: number;
  grossMarginPct: number;
  breakEvenClinicsEquivalent: number;
  costPerActiveFamilyPerYearUsd: number;
  estimatedAnnualCostPerCompletedFollowUpUsd: number;
  annualizedRevenueUsd: number;
  annualizedRevenueBdt: number;
  isProfitable: boolean;
}

export interface BreakEvenPoint {
  month: number;
  label: string;
  revenueUsd: number;
  totalCostUsd: number;
  cumulativeNetUsd: number;
  familiesReached: number;
}

export interface SeedTranche {
  id: string;
  title: { en: string; bn: string };
  amountUsd: number;
  sharePct: number;
  windowLabel: string;
  summary: { en: string; bn: string };
  milestoneGate: { en: string; bn: string };
}

export const SCENARIO_PRESETS: Record<
  ScenarioPresetId,
  {
    label: { en: string; bn: string };
    description: { en: string; bn: string };
    inputs: UnitEconomicsInputs;
  }
> = {
  conservative: {
    label: { en: 'Pilot Year (Conservative)', bn: 'পাইলট বছর (রক্ষণশীল)' },
    description: {
      en: 'Single urban catchment pilot with small NGO team and early clinic testers.',
      bn: 'একটি শহুরে এলাকায় ছোট এনজিও দল ও প্রাথমিক ক্লিনিক নিয়ে পাইলট।',
    },
    inputs: {
      partnerClinics: 12,
      clinicMonthlyFeeUsd: 45,
      ngoChws: 25,
      chwMonthlyFeeUsd: 8,
      familiesPerChw: 180,
      familiesPerClinic: 220,
      dosesPerFamilyPerYear: 4,
      smsCostPerDoseUsd: 0.015,
      csrSubsidySharePct: 40,
      monthlyFixedOpsUsd: 4200,
      bdtPerUsd: 120,
    },
  },
  sustainable: {
    label: { en: 'Break-Even Scale', bn: 'ব্রেক-ইভেন স্কেল' },
    description: {
      en: 'Multi-district clinics + NGO contracts reaching operating self-sufficiency.',
      bn: 'একাধিক জেলার ক্লিনিক ও এনজিও চুক্তির মাধ্যমে স্বনির্ভর পরিচালনা।',
    },
    inputs: {
      partnerClinics: 120,
      clinicMonthlyFeeUsd: 55,
      ngoChws: 350,
      chwMonthlyFeeUsd: 10,
      familiesPerChw: 220,
      familiesPerClinic: 300,
      dosesPerFamilyPerYear: 4,
      smsCostPerDoseUsd: 0.012,
      csrSubsidySharePct: 30,
      monthlyFixedOpsUsd: 7800,
      bdtPerUsd: 120,
    },
  },
  hybrid_grant: {
    label: { en: 'Urban Equity Hybrid', bn: 'শহুরে সমতা হাইব্রিড' },
    description: {
      en: 'CSR/foundation-subsidized SMS messaging paired with paid clinic SaaS.',
      bn: 'পেইড ক্লিনিক SaaS-এর সাথে CSR অনুদানভিত্তিক SMS রিমাইন্ডার।',
    },
    inputs: {
      partnerClinics: 80,
      clinicMonthlyFeeUsd: 60,
      ngoChws: 600,
      chwMonthlyFeeUsd: 7,
      familiesPerChw: 250,
      familiesPerClinic: 320,
      dosesPerFamilyPerYear: 4,
      smsCostPerDoseUsd: 0.01,
      csrSubsidySharePct: 75,
      monthlyFixedOpsUsd: 8200,
      bdtPerUsd: 120,
    },
  },
};

export const HULT_MILLION_ALLOCATION: SeedTranche[] = [
  {
    id: 'clinical_product',
    title: {
      en: 'Clinical Governance, Offline Engineering & Security',
      bn: 'ক্লিনিকাল গভর্ন্যান্স, অফলাইন ইঞ্জিনিয়ারিং ও নিরাপত্তা',
    },
    amountUsd: 260_000,
    sharePct: 26,
    windowLabel: 'Months 1–18',
    summary: {
      en: 'Independent pediatric/public-health review panel, HL7 FHIR R4 / DHIS2 interoperability layer, live multi-tenant RLS deployment, penetration testing, and accessibility hardening.',
      bn: 'স্বাধীন শিশুরোগ/জনস্বাস্থ্য পর্যালোচনা প্যানেল, FHIR/DHIS2 ইন্টারঅপারেবিলিটি, ক্লাউড RLS ডিপ্লয়মেন্ট, পেনিট্রেশন টেস্টিং ও অ্যাক্সেসিবিলিটি উন্নয়ন।',
    },
    milestoneGate: {
      en: 'Gate: 100% of routine dosing claims clinically signed off; C-005 & C-006 closed; independent security audit passed.',
      bn: 'শর্ত: ১০০% নিয়মিত ডোজ তথ্য চিকিৎসক কর্তৃক অনুমোদিত; C-005 ও C-006 সমাধান; স্বাধীন নিরাপত্তা অডিট সম্পন্ন।',
    },
  },
  {
    id: 'field_pilot',
    title: {
      en: 'Urban-Slum Pilot & Frontline CHW Operations',
      bn: 'শহুরে বস্তি পাইলট ও স্বাস্থ্যকর্মী কার্যক্রম',
    },
    amountUsd: 280_000,
    sharePct: 28,
    windowLabel: 'Months 3–24',
    summary: {
      en: 'Ethics-approved 12-week catchment pilot, CHW training, printed pocket continuity cards, low-end Android testing, and independent baseline/endline evaluation.',
      bn: 'নীতিগত অনুমোদনসহ ১২ সপ্তাহের পাইলট, স্বাস্থ্যকর্মী প্রশিক্ষণ, প্রিন্ট করা পকেট কার্ড, বাজেট অ্যান্ড্রয়েড পরীক্ষা ও নিরপেক্ষ মূল্যায়ন।',
    },
    milestoneGate: {
      en: 'Gate: >= 1,000 consented households tracked across 12 weeks with verified dropout-recovery tracking and privacy compliance.',
      bn: 'শর্ত: ১২ সপ্তাহে ১,০০০+ সম্মতিপ্রাপ্ত পরিবার ট্র্যাক ও যাচাইকৃত ফলো-আপ সম্পন্ন।',
    },
  },
  {
    id: 'gtm_partnerships',
    title: {
      en: 'Clinic Sales, NGO Partnerships & B2B2C Growth',
      bn: 'ক্লিনিক বিক্রয়, এনজিও পার্টনারশিপ ও B2B2C প্রবৃদ্ধি',
    },
    amountUsd: 210_000,
    sharePct: 21,
    windowLabel: 'Months 6–30',
    summary: {
      en: 'Onboarding pediatric clinics and NGO health networks, customer success desk, bilingual clinic posters, and transparent fee-for-service pilots.',
      bn: 'শিশুরোগ ক্লিনিক ও এনজিও নেটওয়ার্ক যুক্তকরণ, সাপোর্ট ডেস্ক, দ্বিভাষিক পোস্টার ও সেবাভিত্তিক পাইলট।',
    },
    milestoneGate: {
      en: 'Gate: >= 25 paying clinic/NGO accounts with >= 80% 6-month retention before scaling sales headcount.',
      bn: 'শর্ত: ৬ মাসে ৮০%+ রিটেনশনসহ ২৫+ পেইং ক্লিনিক/এনজিও অ্যাকাউন্ট।',
    },
  },
  {
    id: 'sms_equity_pool',
    title: {
      en: 'Subsidized SMS / Voice Continuity Pool',
      bn: 'ভর্তুকিযুক্ত SMS / ভয়েস ফলো-আপ তহবিল',
    },
    amountUsd: 150_000,
    sharePct: 15,
    windowLabel: 'Months 6–36',
    summary: {
      en: 'Funds zero-cost reminders for low-income families using feature phones while matching CSR/foundation grants expand coverage.',
      bn: 'ফিচার ফোন ব্যবহারকারী নিম্ন-আয়ের পরিবারের জন্য বিনামূল্যে রিমাইন্ডার তহবিল (CSR ম্যাচিং গ্রান্টসহ)।',
    },
    milestoneGate: {
      en: 'Gate: Tracked delivery rate >= 90% and opt-out compliance before expanding to each new district.',
      bn: 'শর্ত: নতুন জেলায় সম্প্রসারণের আগে ৯০%+ ডেলিভারি রেট ও অপ্ট-আউট কমপ্লায়েন্স।',
    },
  },
  {
    id: 'reserve_compliance',
    title: {
      en: 'Operating Reserve, Legal & Data Protection',
      bn: 'অপারেটিং রিজার্ভ, আইন ও ডেটা সুরক্ষা',
    },
    amountUsd: 100_000,
    sharePct: 10,
    windowLabel: 'Months 1–36',
    summary: {
      en: 'Working capital buffer, Bangladesh data-protection legal counsel, IRB/ethics submissions, and contingency runway.',
      bn: 'চলতি মূলধন রিজার্ভ, ডেটা সুরক্ষা আইনি পরামর্শ, নীতিগত অনুমোদন ও আপৎকালীন তহবিল।',
    },
    milestoneGate: {
      en: 'Gate: Quarterly board/advisor review maintaining >= 6 months minimum cash runway.',
      bn: 'শর্ত: ত্রৈমাসিক রিভিউতে ন্যূনতম ৬ মাসের রানওয়ে সংরক্ষণ।',
    },
  },
];

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export function computeUnitEconomics(raw: UnitEconomicsInputs): UnitEconomicsSnapshot {
  const partnerClinics = clamp(raw.partnerClinics, 0, 50_000);
  const clinicMonthlyFeeUsd = clamp(raw.clinicMonthlyFeeUsd, 0, 5_000);
  const ngoChws = clamp(raw.ngoChws, 0, 100_000);
  const chwMonthlyFeeUsd = clamp(raw.chwMonthlyFeeUsd, 0, 500);
  const familiesPerChw = clamp(raw.familiesPerChw, 0, 2_000);
  const familiesPerClinic = clamp(raw.familiesPerClinic, 0, 5_000);
  const dosesPerFamilyPerYear = clamp(raw.dosesPerFamilyPerYear, 0, 20);
  const smsCostPerDoseUsd = clamp(raw.smsCostPerDoseUsd, 0, 1);
  const csrSubsidySharePct = clamp(raw.csrSubsidySharePct, 0, 100);
  const monthlyFixedOpsUsd = clamp(raw.monthlyFixedOpsUsd, 0, 500_000);
  const bdtPerUsd = clamp(raw.bdtPerUsd, 1, 500);

  const monthlyClinicRevenueUsd = partnerClinics * clinicMonthlyFeeUsd;
  const monthlyNgoRevenueUsd = ngoChws * chwMonthlyFeeUsd;
  const monthlyGrossRevenueUsd = monthlyClinicRevenueUsd + monthlyNgoRevenueUsd;

  const activeFamilies = Math.round(ngoChws * familiesPerChw + partnerClinics * familiesPerClinic);
  // Assume 2 reminder touchpoints (7-day ahead + day-due / follow-up) per scheduled dose
  const monthlySmsVolume = Math.round((activeFamilies * dosesPerFamilyPerYear * 2) / 12);
  const grossMonthlySmsCostUsd = monthlySmsVolume * smsCostPerDoseUsd;
  const netMonthlySmsCostUsd = grossMonthlySmsCostUsd * (1 - csrSubsidySharePct / 100);

  // Conservative cloud + support allowance: $0.008 per active family / month
  const cloudAndSupportEstimateUsd = activeFamilies * 0.008;
  const variableCostUsd = netMonthlySmsCostUsd + cloudAndSupportEstimateUsd;

  const monthlyContributionMarginUsd = monthlyGrossRevenueUsd - variableCostUsd;
  const monthlyNetOperatingUsd = monthlyContributionMarginUsd - monthlyFixedOpsUsd;
  const grossMarginPct =
    monthlyGrossRevenueUsd > 0
      ? Math.round((monthlyContributionMarginUsd / monthlyGrossRevenueUsd) * 1000) / 10
      : 0;

  // Approximate break-even expressed as number of clinic-fee equivalents
  const unitClinicContribution =
    clinicMonthlyFeeUsd > 0
      ? Math.max(
          1,
          clinicMonthlyFeeUsd -
            ((familiesPerClinic * dosesPerFamilyPerYear * 2) / 12) *
              smsCostPerDoseUsd *
              (1 - csrSubsidySharePct / 100) -
            familiesPerClinic * 0.008,
        )
      : 1;
  const breakEvenClinicsEquivalent =
    monthlyFixedOpsUsd > 0 ? Math.ceil(monthlyFixedOpsUsd / unitClinicContribution) : 0;

  const totalAnnualCostUsd = (variableCostUsd + monthlyFixedOpsUsd) * 12;
  const costPerActiveFamilyPerYearUsd =
    activeFamilies > 0 ? Math.round((totalAnnualCostUsd / activeFamilies) * 100) / 100 : 0;
  // Illustrative operational estimate assuming 15% of active families trigger a missed-dose follow-up loop
  const annualMissedFollowUps = activeFamilies * 0.15;
  const estimatedAnnualCostPerCompletedFollowUpUsd =
    annualMissedFollowUps > 0
      ? Math.round((totalAnnualCostUsd / annualMissedFollowUps) * 100) / 100
      : 0;

  const annualizedRevenueUsd = monthlyGrossRevenueUsd * 12;

  return {
    monthlyClinicRevenueUsd: Math.round(monthlyClinicRevenueUsd),
    monthlyNgoRevenueUsd: Math.round(monthlyNgoRevenueUsd),
    monthlyGrossRevenueUsd: Math.round(monthlyGrossRevenueUsd),
    activeFamilies,
    monthlySmsVolume,
    grossMonthlySmsCostUsd: Math.round(grossMonthlySmsCostUsd),
    netMonthlySmsCostUsd: Math.round(netMonthlySmsCostUsd),
    cloudAndSupportEstimateUsd: Math.round(cloudAndSupportEstimateUsd),
    monthlyContributionMarginUsd: Math.round(monthlyContributionMarginUsd),
    monthlyNetOperatingUsd: Math.round(monthlyNetOperatingUsd),
    grossMarginPct,
    breakEvenClinicsEquivalent,
    costPerActiveFamilyPerYearUsd,
    estimatedAnnualCostPerCompletedFollowUpUsd,
    annualizedRevenueUsd: Math.round(annualizedRevenueUsd),
    annualizedRevenueBdt: Math.round(annualizedRevenueUsd * bdtPerUsd),
    isProfitable: monthlyNetOperatingUsd >= 0,
  };
}

/**
 * Projects a transparent 24-month linear ramp from 15% of target inputs in
 * Month 1 to 100% by Month 18, holding fixed overhead constant.
 */
export function computeBreakEvenCurve(target: UnitEconomicsInputs, months = 24): BreakEvenPoint[] {
  const points: BreakEvenPoint[] = [];
  let cumulativeNetUsd = 0;

  for (let m = 1; m <= months; m += 1) {
    const ramp = Math.min(1, 0.12 + (0.88 * (m - 1)) / Math.max(1, 17));
    const snap = computeUnitEconomics({
      ...target,
      partnerClinics: Math.round(target.partnerClinics * ramp),
      ngoChws: Math.round(target.ngoChws * ramp),
    });
    const totalCostUsd =
      snap.netMonthlySmsCostUsd + snap.cloudAndSupportEstimateUsd + target.monthlyFixedOpsUsd;
    cumulativeNetUsd += snap.monthlyGrossRevenueUsd - totalCostUsd;

    points.push({
      month: m,
      label: `M${m}`,
      revenueUsd: snap.monthlyGrossRevenueUsd,
      totalCostUsd: Math.round(totalCostUsd),
      cumulativeNetUsd: Math.round(cumulativeNetUsd),
      familiesReached: snap.activeFamilies,
    });
  }

  return points;
}
