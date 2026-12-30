/**
 * Multi-Country Immunization Replication Packs (Architectural Blueprint Only)
 *
 * Demonstrates how TikaTrack's schedule, messaging, and interoperability layers
 * are cleanly decoupled from Bangladesh-specific EPI configuration so the same
 * codebase can replicate across LMIC immunization programs as a Digital Public Good.
 *
 * IMPORTANT CLINICAL & GOVERNANCE NOTICE:
 * - Only Bangladesh (`bd-epi`) aligns with this app's active clinical dataset.
 * - Non-Bangladesh packs (`in-uip`, `ke-kepi`, `ng-npi`, `pk-epi`) are ILLUSTRATIVE
 *   ARCHITECTURAL BLUEPRINTS showing localization effort, registry integration
 *   analogs, SMS encoding economics, and linguistic requirements. They MUST NOT be
 *   presented as clinically approved schedules for patient care without local
 *   Ministry of Health / NITAG review.
 */

export type CountryPackId = 'bd-epi' | 'in-uip' | 'ke-kepi' | 'ng-npi' | 'pk-epi';

export type ApprovalStatus = 'ACTIVE_PRIMARY_MARKET' | 'ILLUSTRATIVE_BLUEPRINT_ONLY';

export interface BilingualText {
  en: string;
  bn: string;
}

export interface CountrySchedulePack {
  id: CountryPackId;
  isoCode: 'BD' | 'IN' | 'KE' | 'NG' | 'PK';
  flag: string;
  name: BilingualText;
  programName: BilingualText;
  approvalStatus: ApprovalStatus;
  primaryLanguages: string[];
  smsEncoding: 'GSM-7' | 'UCS-2';
  /** Typical segments needed for a short bilingual reminder message */
  typicalSmsSegments: number;
  estimatedSmsCostUsd: number;
  currencyCode: string;
  registryAnalog: string;
  fhirProfileNote: string;
  offlineSyncPriority: 'HIGH' | 'CRITICAL';
  targetInfantCohortAnnualLabel: string;
  cohortDataYear: string;
  cohortSourceNote: string;
  illustrativeMilestoneCount: number;
  localizationEffortWeeks: number;
  keyAdaptationNeeds: { en: string[]; bn: string[] };
  /** Whether a pack can ever be activated for live dosing without MoH sign-off */
  liveDosingAllowed: boolean;
}

export interface ReplicationCostEstimate {
  packId: CountryPackId;
  monthsActive: number;
  familiesReached: number;
  engineeringLocalizationUsd: number;
  clinicalGovernanceReviewUsd: number;
  translationAndIvrRecordingUsd: number;
  messagingCostUsd: number;
  totalIllustrativeUsd: number;
  costPerFamilyUsd: number;
  disclaimer: string;
}

export const COUNTRY_SCHEDULE_PACKS: readonly CountrySchedulePack[] = [
  {
    id: 'bd-epi',
    isoCode: 'BD',
    flag: '🇧🇩',
    name: { en: 'Bangladesh', bn: 'বাংলাদেশ' },
    programName: { en: 'Expanded Programme on Immunization (EPI)', bn: 'সম্প্রসারিত টিকাদান কর্মসূচি (ইপিআই)' },
    approvalStatus: 'ACTIVE_PRIMARY_MARKET',
    primaryLanguages: ['Bangla (bn)', 'English (en)'],
    smsEncoding: 'UCS-2',
    typicalSmsSegments: 2,
    estimatedSmsCostUsd: 0.009,
    currencyCode: 'BDT',
    registryAnalog: 'DGHS EPI / VaxEPI (complementary, non-replacing)',
    fhirProfileNote: 'HL7 FHIR R4 Immunization & Patient (pseudonymized export)',
    offlineSyncPriority: 'HIGH',
    targetInfantCohortAnnualLabel: '~3.0M live births / yr (order of magnitude)',
    cohortDataYear: 'Illustrative planning band',
    cohortSourceNote: 'Planning magnitude only; verify exact annual denominator with BBS/EPI before contracting.',
    illustrativeMilestoneCount: 10,
    localizationEffortWeeks: 0,
    keyAdaptationNeeds: {
      en: [
        'Primary active dataset with C1 evidence governance',
        'Bangla UCS-2 SMS length optimization + Voice/IVR fallback',
        'Complementary BRN-gap household continuity workflow',
      ],
      bn: [
        'C1 প্রমাণ-শাসনসহ মূল সক্রিয় ডেটাসেট',
        'বাংলা UCS-2 এসএমএস দৈর্ঘ্য অপ্টিমাইজেশন ও ভয়েস/আইভিআর বিকল্প',
        'জন্ম নিবন্ধনহীন পরিবারের জন্য পরিপূরক ধারাবাহিকতা কর্মপ্রবাহ',
      ],
    },
    liveDosingAllowed: true,
  },
  {
    id: 'in-uip',
    isoCode: 'IN',
    flag: '🇮🇳',
    name: { en: 'India (Blueprint)', bn: 'ভারত (নকশা)' },
    programName: { en: 'Universal Immunization Programme (UIP)', bn: 'সার্বজনীন টিকাদান কর্মসূচি (ইউআইপি)' },
    approvalStatus: 'ILLUSTRATIVE_BLUEPRINT_ONLY',
    primaryLanguages: ['Hindi', 'Bengali', 'Tamil', 'English'],
    smsEncoding: 'UCS-2',
    typicalSmsSegments: 2,
    estimatedSmsCostUsd: 0.004,
    currencyCode: 'INR',
    registryAnalog: 'U-WIN / RCH Portal (companion export layer)',
    fhirProfileNote: 'ABDM-ready FHIR R4 bundle mapping (requires MoHFW validation)',
    offlineSyncPriority: 'HIGH',
    targetInfantCohortAnnualLabel: '~23M+ live births / yr (order of magnitude)',
    cohortDataYear: 'Illustrative planning band',
    cohortSourceNote: 'Order-of-magnitude benchmark; NOT an operational commitment.',
    illustrativeMilestoneCount: 12,
    localizationEffortWeeks: 8,
    keyAdaptationNeeds: {
      en: [
        'State-specific antigen pack overrides (JE, PCV phasing)',
        'Regional script voice/IVR packs for ASHA worker workflows',
        'ABDM / U-WIN interoperability mapping & legal review',
      ],
      bn: [
        'রাজ্যভিত্তিক অ্যান্টিজেন প্যাক কনফিগারেশন (JE, PCV ধাপ)',
        'আশা (ASHA) কর্মীদের জন্য আঞ্চলিক ভাষায় ভয়েস/আইভিআর প্যাক',
        'ABDM / U-WIN আন্তঃকার্যকারিতা ম্যাপিং ও আইনি পর্যালোচনা',
      ],
    },
    liveDosingAllowed: false,
  },
  {
    id: 'ke-kepi',
    isoCode: 'KE',
    flag: '🇰🇪',
    name: { en: 'Kenya (Blueprint)', bn: 'কেনিয়া (নকশা)' },
    programName: { en: 'Kenya Expanded Programme on Immunization (KEPI)', bn: 'কেনিয়া সম্প্রসারিত টিকাদান কর্মসূচি (KEPI)' },
    approvalStatus: 'ILLUSTRATIVE_BLUEPRINT_ONLY',
    primaryLanguages: ['Swahili (sw)', 'English (en)'],
    smsEncoding: 'GSM-7',
    typicalSmsSegments: 1,
    estimatedSmsCostUsd: 0.007,
    currencyCode: 'KES',
    registryAnalog: 'Chanjo Kenya / KHIS (DHIS2 aggregate export)',
    fhirProfileNote: 'Kenya Digital Health Act & FHIR R4 alignment needed',
    offlineSyncPriority: 'CRITICAL',
    targetInfantCohortAnnualLabel: '~1.4M live births / yr (order of magnitude)',
    cohortDataYear: 'Illustrative planning band',
    cohortSourceNote: 'Order-of-magnitude benchmark; requires MoH Kenya review.',
    illustrativeMilestoneCount: 11,
    localizationEffortWeeks: 6,
    keyAdaptationNeeds: {
      en: [
        'GSM-7 Swahili SMS halves messaging cost vs UCS-2 scripts',
        'Regional malaria vaccine cohort configuration flag',
        'M-Pesa / micro-partner SaaS billing adapter (optional)',
      ],
      bn: [
        'GSM-7 সোয়াহিলি এসএমএস বার্তা খরচ প্রায় অর্ধেক করে',
        'আঞ্চলিক ম্যালেরিয়া টিকা কোহর্ট কনফিগারেশন ফ্ল্যাগ',
        'অংশীদার সংস্থার জন্য ঐচ্ছিক স্থানীয় পেমেন্ট অ্যাডাপ্টার',
      ],
    },
    liveDosingAllowed: false,
  },
  {
    id: 'ng-npi',
    isoCode: 'NG',
    flag: '🇳🇬',
    name: { en: 'Nigeria (Blueprint)', bn: 'নাইজেরিয়া (নকশা)' },
    programName: { en: 'National Programme on Immunization (NPI)', bn: 'জাতীয় টিকাদান কর্মসূচি (NPI)' },
    approvalStatus: 'ILLUSTRATIVE_BLUEPRINT_ONLY',
    primaryLanguages: ['English', 'Hausa', 'Yoruba', 'Igbo'],
    smsEncoding: 'GSM-7',
    typicalSmsSegments: 1,
    estimatedSmsCostUsd: 0.011,
    currencyCode: 'NGN',
    registryAnalog: 'DHIS2 / NPHCDA Electronic Immunization Register',
    fhirProfileNote: 'State-level PHC offline-first sync & DHIS2 CSV bridge',
    offlineSyncPriority: 'CRITICAL',
    targetInfantCohortAnnualLabel: '~7.3M live births / yr (order of magnitude)',
    cohortDataYear: 'Illustrative planning band',
    cohortSourceNote: 'Order-of-magnitude benchmark; requires NPHCDA review.',
    illustrativeMilestoneCount: 11,
    localizationEffortWeeks: 10,
    keyAdaptationNeeds: {
      en: [
        'Extended offline-first queue for intermittent northern PHC coverage',
        'Hausa/Yoruba/Igbo audio reminders for low-literacy households',
        'Zero-dose settlement outreach microplan templates',
      ],
      bn: [
        'দুর্বল নেটওয়ার্ক এলাকার জন্য বর্ধিত অফলাইন-ফার্স্ট সিঙ্ক কিউ',
        'স্বল্প সাক্ষর পরিবারের জন্য হাউসা/ইয়োরুবা/ইগবো অডিও রিমাইন্ডার',
        'জিরো-ডোজ বসতিতে আউটরিচ মাইক্রোপ্ল্যান টেমপ্লেট',
      ],
    },
    liveDosingAllowed: false,
  },
  {
    id: 'pk-epi',
    isoCode: 'PK',
    flag: '🇵🇰',
    name: { en: 'Pakistan (Blueprint)', bn: 'পাকিস্তান (নকশা)' },
    programName: { en: 'Expanded Programme on Immunization (Pakistan)', bn: 'সম্প্রসারিত টিকাদান কর্মসূচি (পাকিস্তান)' },
    approvalStatus: 'ILLUSTRATIVE_BLUEPRINT_ONLY',
    primaryLanguages: ['Urdu (ur)', 'Punjabi / Pashto audio', 'English'],
    smsEncoding: 'UCS-2',
    typicalSmsSegments: 2,
    estimatedSmsCostUsd: 0.006,
    currencyCode: 'PKR',
    registryAnalog: 'Zindagi Mehfooz / Provincial EIP (companion export)',
    fhirProfileNote: 'Provincial DHIS2 aggregate suppression (k < 5)',
    offlineSyncPriority: 'CRITICAL',
    targetInfantCohortAnnualLabel: '~6.0M live births / yr (order of magnitude)',
    cohortDataYear: 'Illustrative planning band',
    cohortSourceNote: 'Order-of-magnitude benchmark; requires Federal/Provincial EPI review.',
    illustrativeMilestoneCount: 10,
    localizationEffortWeeks: 9,
    keyAdaptationNeeds: {
      en: [
        'RTL layout support (`dir="rtl"`) for Urdu caregiver cards',
        'Provincial schedule variation flags (e.g., TCV phasing)',
        'Female health worker (LHW) voice-first outreach mode',
      ],
      bn: [
        'উর্দু অভিভাবক কার্ডের জন্য ডান-থেকে-বাম (RTL) লেআউট সাপোর্ট',
        'প্রাদেশিক সময়সূচি পার্থক্য ফ্ল্যাগ (যেমন TCV ধাপ)',
        'মহিলা স্বাস্থ্যকর্মীদের (LHW) জন্য ভয়েস-ফার্স্ট আউটরিচ মোড',
      ],
    },
    liveDosingAllowed: false,
  },
];

export function getCountryPack(id: CountryPackId): CountrySchedulePack {
  return COUNTRY_SCHEDULE_PACKS.find((p) => p.id === id) ?? COUNTRY_SCHEDULE_PACKS[0];
}

/**
 * Computes an illustrative, non-binding localization & messaging cost envelope
 * for replicating the TikaTrack engine to a selected country blueprint.
 */
export function estimateReplicationCost(
  packId: CountryPackId,
  familiesReached: number,
  monthsActive = 12,
  remindersPerFamilyPerMonth = 1.5
): ReplicationCostEstimate {
  const pack = getCountryPack(packId);
  const safeFamilies = Math.max(100, Math.round(familiesReached));
  const safeMonths = Math.max(1, Math.min(36, Math.round(monthsActive)));

  const engineeringLocalizationUsd = pack.localizationEffortWeeks * 1800;
  const clinicalGovernanceReviewUsd = pack.id === 'bd-epi' ? 0 : 8500;
  const translationAndIvrRecordingUsd = pack.id === 'bd-epi' ? 0 : pack.primaryLanguages.length * 1400;

  const totalMessages = safeFamilies * safeMonths * remindersPerFamilyPerMonth;
  const messagingCostUsd = Math.round(totalMessages * pack.estimatedSmsCostUsd);

  const totalIllustrativeUsd =
    engineeringLocalizationUsd +
    clinicalGovernanceReviewUsd +
    translationAndIvrRecordingUsd +
    messagingCostUsd;

  return {
    packId: pack.id,
    monthsActive: safeMonths,
    familiesReached: safeFamilies,
    engineeringLocalizationUsd,
    clinicalGovernanceReviewUsd,
    translationAndIvrRecordingUsd,
    messagingCostUsd,
    totalIllustrativeUsd,
    costPerFamilyUsd: Number((totalIllustrativeUsd / safeFamilies).toFixed(2)),
    disclaimer:
      'Illustrative planning estimate only (USD, unvalidated vendor rates). Does not represent committed pricing or Ministry of Health endorsement.',
  };
}
