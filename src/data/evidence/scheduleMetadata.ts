/**
 * Versioned national immunization schedule metadata.
 *
 * Encodes schedule provenance transparently without inventing primary DGHS
 * circular URLs or effective dates that have not been verified in this repo.
 */

import type { LocalizedText } from './types.ts';
import type { GovernanceStatus } from './governance.ts';
import { isDocumentLevelSourceUrl } from './sources.ts';

export interface ScheduleVersionMetadata {
  /** Machine-readable schedule identifier and version. */
  scheduleVersion: string;
  /** ISO 3166-1 alpha-2 / human country label. */
  country: string;
  /** Authoritative issuing body. */
  issuingAuthority: string;
  /** Registered source id in `sourceRegistry`, or `null` if circular is unobtained. */
  officialSourceId: string | null;
  /** Exact official document URL when verified, or `null` when unavailable. */
  officialSource: string | null;
  /** Human-readable label describing the official source state. */
  officialSourceLabel: LocalizedText;
  /** ISO publication date when available. */
  publicationDate: string | null;
  /** ISO effective date when formally verified; never fabricated. */
  effectiveDate: string | null;
  /** ISO date superseded by a newer national schedule, or `null` while active. */
  supersededDate: string | null;
  /** Governance review status of this schedule version. */
  reviewStatus: GovernanceStatus;
  /** Known gaps or unresolved conflicts affecting this schedule version. */
  openConflictIds: string[];
  /** Plain-language summary of what still requires official verification. */
  verificationNote: LocalizedText;
}

export const BANGLADESH_EPI_SCHEDULE_METADATA: ScheduleVersionMetadata = {
  scheduleVersion: 'BD-EPI-2026.1-provisional',
  country: 'Bangladesh (BD)',
  issuingAuthority:
    'Expanded Programme on Immunization (EPI), Directorate General of Health Services (DGHS), Ministry of Health and Family Welfare (MOHFW)',
  officialSourceId: 'no-official-schedule-document',
  officialSource: null,
  officialSourceLabel: {
    en: 'Primary DGHS/MOHFW routine immunization circular not yet registered in TikaTrack',
    bn: 'টিকাট্র্যাকে প্রাথমিক ডিজিএইচএস/স্বাস্থ্য মন্ত্রণালয়ের নিয়মিত ইপিআই সার্কুলার এখনো নিবন্ধিত হয়নি',
  },
  publicationDate: null,
  effectiveDate: null,
  supersededDate: null,
  reviewStatus: 'PENDING_REVIEW',
  openConflictIds: ['C-005', 'C-006'],
  verificationNote: {
    en: 'Core routine antigens (BCG, Pentavalent, OPV, PCV, fIPV, MR) reflect the established Bangladesh EPI schedule metadata and await clinician sign-off against the current primary DGHS circular. The reported August 2026 routine TCV introduction remains qualified under conflict C-006 because only secondary news reports (BSS, Daily Star) are currently registered — no primary DGHS circular URL or effective date has been fabricated.',
    bn: 'মূল নিয়মিত টিকাগুলো (বিসিজি, পেন্টাভ্যালেন্ট, ওপিভি, পিসিভি, এফআইপিভি, এমআর) প্রচলিত বাংলাদেশ ইপিআই সূচির ওপর ভিত্তি করে যুক্ত এবং বর্তমান প্রাথমিক ডিজিএইচএস সার্কুলারের বিপরীতে চিকিৎসক পর্যালোচনার অপেক্ষায় রয়েছে। আগস্ট ২০২৬-এর নিয়মিত টিসিভি অন্তর্ভুক্তির বিষয়টি C-006 দ্বন্দ্বের অধীনে সীমাবদ্ধ রাখা হয়েছে, কারণ বর্তমানে কেবল সংবাদমাধ্যমের সূত্র (BSS, Daily Star) নিবন্ধিত আছে — কোনো প্রাথমিক সার্কুলার লিংক বা কার্যকর তারিখ বানানো হয়নি।',
  },
};

export const SCHEDULE_VERSION_HISTORY: readonly ScheduleVersionMetadata[] = [
  {
    scheduleVersion: 'BD-EPI-2024.0-legacy',
    country: 'Bangladesh (BD)',
    issuingAuthority: 'DGHS / EPI Bangladesh (legacy TikaTrack 2.x transcription)',
    officialSourceId: 'who-bd-immunization',
    officialSource: 'https://www.who.int/bangladesh/health-topics/immunization',
    officialSourceLabel: {
      en: 'WHO Bangladesh Immunization Topic Page (programme context only)',
      bn: 'ডব্লিউএইচও বাংলাদেশ টিকাদান পাতা (শুধু কর্মসূচি তথ্য)',
    },
    publicationDate: null,
    effectiveDate: null,
    supersededDate: '2026-01-01',
    reviewStatus: 'OUTDATED',
    openConflictIds: [],
    verificationNote: {
      en: 'Legacy baseline transcribed prior to TikaTrack 3.0 structured evidence governance. Retained strictly for audit history.',
      bn: 'টিকাট্র্যাক ৩.০ প্রমাণ-ব্যবস্থার আগে সংরক্ষিত পুরোনো বেসলাইন। শুধুমাত্র অডিট ইতিহাসের জন্য রাখা হয়েছে।',
    },
  },
  BANGLADESH_EPI_SCHEDULE_METADATA,
];

export interface ScheduleMetadataIssue {
  code:
    | 'INVALID_SCHEDULE_VERSION'
    | 'INVALID_OFFICIAL_URL'
    | 'MISSING_EFFECTIVE_DATE'
    | 'SUPERSEDED_BEFORE_EFFECTIVE'
    | 'VERIFIED_WITHOUT_OFFICIAL_SOURCE';
  severity: 'error' | 'warning';
  message: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates structural integrity and honesty constraints of schedule version metadata. */
export function validateScheduleMetadata(
  meta: ScheduleVersionMetadata,
): ScheduleMetadataIssue[] {
  const issues: ScheduleMetadataIssue[] = [];

  if (!meta.scheduleVersion.trim() || !meta.country.trim() || !meta.issuingAuthority.trim()) {
    issues.push({
      code: 'INVALID_SCHEDULE_VERSION',
      severity: 'error',
      message: 'Schedule metadata must include non-empty version, country, and issuing authority.',
    });
  }

  if (meta.officialSource !== null && !isDocumentLevelSourceUrl(meta.officialSource)) {
    issues.push({
      code: 'INVALID_OFFICIAL_URL',
      severity: 'error',
      message: `Official source URL "${meta.officialSource}" is not a valid document-level URL.`,
    });
  }

  if (meta.effectiveDate === null) {
    issues.push({
      code: 'MISSING_EFFECTIVE_DATE',
      severity: 'warning',
      message: `${meta.scheduleVersion} has no verified effectiveDate; primary issuing circular is still required.`,
    });
  } else if (!ISO_DATE_RE.test(meta.effectiveDate)) {
    issues.push({
      code: 'MISSING_EFFECTIVE_DATE',
      severity: 'error',
      message: `${meta.scheduleVersion} effectiveDate "${meta.effectiveDate}" is not a valid ISO YYYY-MM-DD date.`,
    });
  }

  if (
    meta.effectiveDate &&
    meta.supersededDate &&
    ISO_DATE_RE.test(meta.effectiveDate) &&
    ISO_DATE_RE.test(meta.supersededDate) &&
    meta.supersededDate < meta.effectiveDate
  ) {
    issues.push({
      code: 'SUPERSEDED_BEFORE_EFFECTIVE',
      severity: 'error',
      message: `${meta.scheduleVersion} supersededDate (${meta.supersededDate}) precedes effectiveDate (${meta.effectiveDate}).`,
    });
  }

  if (meta.reviewStatus === 'VERIFIED' && (!meta.officialSource || !meta.effectiveDate)) {
    issues.push({
      code: 'VERIFIED_WITHOUT_OFFICIAL_SOURCE',
      severity: 'error',
      message: `${meta.scheduleVersion} cannot be marked VERIFIED without both officialSource and effectiveDate.`,
    });
  }

  return issues;
}
