/**
 * Normalized clinical evidence governance layer (C1).
 *
 * Maps TikaTrack's existing structured records, legacy bridge entries,
 * conflicts, and FAQ items onto the 5-state governance taxonomy:
 *   - VERIFIED
 *   - PENDING_REVIEW
 *   - SOURCE_INSUFFICIENT
 *   - OUTDATED
 *   - CONFLICTING
 *
 * Important safety guarantee: no AI model or automated process may ever mark
 * a clinical claim as VERIFIED. This module is strictly deterministic and
 * never fabricates reviewer names, credentials, publication dates, or URLs.
 */

import { faqDatabase } from '../tikabot.ts';
import { allVaccines } from '../vaccines.ts';
import { legacyBridge } from './bridge.ts';
import { conflicts, getConflict } from './conflicts.ts';
import { claimsOf, getRecordByLegacyId, REVIEW_DATE } from './records.ts';
import { getSource, isDocumentLevelSourceUrl, isSufficientForClinicalClaim, sourceRegistry } from './sources.ts';
import type { Claim, ProgrammeClass, ReviewStatus, SourceRecord, SourceSufficiency } from './types.ts';

export type GovernanceStatus =
  | 'VERIFIED'
  | 'PENDING_REVIEW'
  | 'SOURCE_INSUFFICIENT'
  | 'OUTDATED'
  | 'CONFLICTING';

export const GOVERNANCE_STATUSES: readonly GovernanceStatus[] = [
  'VERIFIED',
  'PENDING_REVIEW',
  'SOURCE_INSUFFICIENT',
  'OUTDATED',
  'CONFLICTING',
] as const;

/** Default source expiration threshold (in years) matching `evidenceValidator.ts`. */
export const SOURCE_EXPIRATION_YEARS = 5;

export interface GovernedClaim {
  /** Unique deterministic claim ID. */
  claimId: string;
  /** Vaccine legacy id, record id, or FAQ subject id. */
  subjectId: string;
  /** Human-readable vaccine or subject name. */
  subjectLabel: { en: string; bn: string };
  /** Claim category (`dosing`, `age`, `interval`, `faq`, `programme-fact`, etc.). */
  claimKind: string;
  /** Programme classification (Bangladesh routine EPI vs. other). */
  programme: ProgrammeClass | 'general-guidance';
  /** True when the entry belongs to Bangladesh's routine EPI programme. */
  isBangladeshRoutineEpi: boolean;
  /** Claim statement in English. */
  textEn: string;
  /** Claim statement in Bangla. */
  textBn: string;
  /** Primary supporting source organisation(s). */
  sourceOrganization: string;
  /** Exact document-level URL when registered, or empty string when absent. */
  sourceUrl: string;
  /** Primary source registry id when registered, or null. */
  sourceId: string | null;
  /** ISO publication date of the source when available. */
  publicationDate: string | null;
  /** ISO effective date of the claim/schedule when applicable. */
  effectiveDate: string | null;
  /** Source type / sufficiency classification. */
  sourceType: SourceSufficiency | 'unregistered';
  /** Normalized 5-state governance review status. */
  reviewStatus: GovernanceStatus;
  /** Original granular schema review status. */
  schemaReviewStatus: ReviewStatus;
  /** ISO date the claim was last reviewed, or null when unreviewed by a clinician. */
  reviewDate: string | null;
  /** Role of reviewer — never a fabricated personal name or credential. */
  reviewerRole: string;
  /** Relevant clinical context (caveats, conflicts, review notes). */
  clinicalContext: string;
  /** ISO date of last verification check against the source register. */
  lastVerificationDate: string;
  /** Whether the cited source is older than the expiration threshold. */
  isSourceExpired: boolean;
  /** Whether the source URL is missing or fails strict HTTPS/document-level checks. */
  hasInvalidOrMissingUrl: boolean;
  /** Unresolved conflict IDs affecting this claim. */
  conflictIds: string[];
  /** Whether TikaBot may present this claim as established verified fact. */
  approvedForAssistantFact: boolean;
}

/** Strict URL check for authoritative HTTPS document-level citations. */
export function isValidHttpsDocumentUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    return isDocumentLevelSourceUrl(trimmed);
  } catch {
    return false;
  }
}

/** Returns true when a source's publication date exceeds `maxAgeYears`. */
export function isSourceExpired(
  publicationDate: string | null | undefined,
  referenceDate: string = new Date().toISOString().slice(0, 10),
  maxAgeYears: number = SOURCE_EXPIRATION_YEARS,
): boolean {
  if (!publicationDate) return false;
  const pubMs = Date.parse(publicationDate);
  const refMs = Date.parse(referenceDate);
  if (Number.isNaN(pubMs) || Number.isNaN(refMs)) return false;
  const ageYears = (refMs - pubMs) / (365.25 * 24 * 60 * 60 * 1000);
  return ageYears > maxAgeYears;
}

/** Formats a claim's value cleanly in English or Bangla without inventing content. */
function formatClaimValue(claim: Claim<unknown>, lang: 'en' | 'bn'): string {
  const value = claim.value;
  if (value === null || value === undefined) {
    return claim.note
      ? claim.note
      : lang === 'en'
        ? 'Not established — requires primary source verification.'
        : 'নির্ধারিত হয়নি — প্রাথমিক উৎস যাচাই প্রয়োজন।';
  }
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.en === 'string' && typeof obj.bn === 'string') {
      return lang === 'en' ? obj.en : obj.bn;
    }
    if (obj.label && typeof obj.label === 'object') {
      const label = obj.label as Record<string, unknown>;
      if (typeof label[lang] === 'string') return label[lang] as string;
    }
    if (typeof obj.value === 'string') {
      const extra = [obj.population, obj.endpoint, obj.asOf].filter(Boolean).join(' · ');
      return extra ? `${obj.value} (${extra})` : obj.value;
    }
    if (typeof obj.days === 'number' && typeof obj.from === 'string') {
      return lang === 'en'
        ? `Minimum ${obj.days} days from ${obj.from}`
        : `${obj.from} থেকে ন্যূনতম ${obj.days} দিন`;
    }
  }
  return JSON.stringify(value);
}

/** Maps a schema `ReviewStatus` + source metadata onto the 5-state C1 taxonomy. */
export function mapToGovernanceStatus(params: {
  schemaStatus: ReviewStatus;
  source?: SourceRecord | null;
  hasOpenConflict?: boolean;
  isExpired?: boolean;
}): GovernanceStatus {
  const { schemaStatus, source, hasOpenConflict, isExpired } = params;
  if (hasOpenConflict || schemaStatus === 'conflict-unresolved') {
    return 'CONFLICTING';
  }
  if (source?.verification === 'rejected-insufficient' || source?.sufficiency === 'insufficient-for-clinical') {
    return 'SOURCE_INSUFFICIENT';
  }
  if (isExpired) {
    return 'OUTDATED';
  }
  if (schemaStatus === 'evidence-verified') {
    // Only authoritative sufficient sources can yield VERIFIED; otherwise downgrade honestly.
    if (source && isDocumentLevelSourceUrl(source.url)) {
      return 'VERIFIED';
    }
    return 'SOURCE_INSUFFICIENT';
  }
  return 'PENDING_REVIEW';
}

function resolvePrimarySource(claim: Claim<unknown>): SourceRecord | null {
  for (const ref of claim.evidence) {
    const src = getSource(ref.sourceId);
    if (src && src.url) return src;
  }
  if (claim.evidence.length > 0) {
    return getSource(claim.evidence[0].sourceId) ?? null;
  }
  return null;
}

/**
 * Deterministically builds the complete auditable catalog of clinical &
 * programme claims across structured records, legacy catalogue entries, and
 * TikaBot FAQs.
 */
export function buildGovernedClaimCatalog(
  referenceDate: string = new Date().toISOString().slice(0, 10),
): GovernedClaim[] {
  const result: GovernedClaim[] = [];
  const legacyById = new Map(allVaccines.map((v) => [v.id, v]));

  // 1. Structured claims from `legacyBridge` & `vaccineRecords`
  for (const entry of legacyBridge) {
    const vaccine = legacyById.get(entry.legacyId);
    if (!vaccine) continue;

    const record = getRecordByLegacyId(entry.legacyId);
    const openConflictIds = entry.conflicts.filter((id) => getConflict(id)?.status === 'unresolved');
    const isRoutine = entry.programme === 'bd-nip-routine';

    if (record) {
      const claims = claimsOf(record);
      claims.forEach((claim, index) => {
        const primarySource = resolvePrimarySource(claim);
        const claimOpenConflicts = (claim.conflicts ?? []).filter(
          (id) => getConflict(id)?.status === 'unresolved',
        );
        const effectiveConflicts = [...new Set([...openConflictIds, ...claimOpenConflicts])];
        const expired = isSourceExpired(primarySource?.publicationDate, referenceDate);
        const isClinical =
          claim.kind !== 'programme-fact' &&
          claim.kind !== 'disease-burden' &&
          claim.kind !== 'general-description';

        let status = mapToGovernanceStatus({
          schemaStatus: claim.reviewStatus,
          source: primarySource,
          hasOpenConflict: effectiveConflicts.length > 0,
          isExpired: expired,
        });

        // Clinical claims backed only by non-authoritative sources are SOURCE_INSUFFICIENT.
        if (
          status !== 'CONFLICTING' &&
          isClinical &&
          primarySource &&
          !isSufficientForClinicalClaim(primarySource.id) &&
          primarySource.url !== ''
        ) {
          status = 'SOURCE_INSUFFICIENT';
        }

        const hasValidUrl = isValidHttpsDocumentUrl(primarySource?.url);
        const claimId = `CLM-${entry.legacyId}-${claim.kind}-${index + 1}`;
        const contextParts: string[] = [];
        if (claim.note) contextParts.push(claim.note);
        if (record.reviewNote && index === 0) contextParts.push(record.reviewNote);
        if (effectiveConflicts.length > 0) {
          contextParts.push(`Open conflict: ${effectiveConflicts.join(', ')}`);
        }

        result.push({
          claimId,
          subjectId: entry.legacyId,
          subjectLabel: { en: record.names.en, bn: record.names.bn },
          claimKind: claim.kind,
          programme: entry.programme,
          isBangladeshRoutineEpi: isRoutine,
          textEn: formatClaimValue(claim, 'en'),
          textBn: formatClaimValue(claim, 'bn'),
          sourceOrganization: primarySource?.publisher ?? 'Unregistered source',
          sourceUrl: primarySource?.url ?? '',
          sourceId: primarySource?.id ?? null,
          publicationDate: primarySource?.publicationDate ?? null,
          effectiveDate: record.dates.effectiveFrom,
          sourceType: primarySource?.sufficiency ?? 'unregistered',
          reviewStatus: status,
          schemaReviewStatus: claim.reviewStatus,
          reviewDate: record.dates.lastReviewed,
          reviewerRole:
            record.dates.reviewedBy && record.dates.reviewedBy.trim()
              ? record.dates.reviewedBy
              : 'Unassigned — awaiting qualified clinical reviewer',
          clinicalContext:
            contextParts.join(' | ') ||
            (isRoutine
              ? 'Bangladesh routine EPI record.'
              : `Classified as ${entry.programme}.`),
          lastVerificationDate: primarySource?.accessedDate ?? REVIEW_DATE,
          isSourceExpired: expired,
          hasInvalidOrMissingUrl: !hasValidUrl,
          conflictIds: effectiveConflicts,
          approvedForAssistantFact: status === 'VERIFIED' && hasValidUrl && !expired,
        });
      });
    } else {
      // Legacy-only catalogue entry without a full structured record yet.
      const sourceUrl = vaccine.sourceUrl ?? '';
      const hasValidUrl = isValidHttpsDocumentUrl(sourceUrl);
      const sourceMatch = sourceRegistry.find((s) => s.url && s.url === sourceUrl) ?? null;
      const expired = isSourceExpired(sourceMatch?.publicationDate, referenceDate);
      const status =
        openConflictIds.length > 0
          ? 'CONFLICTING'
          : !hasValidUrl
            ? 'SOURCE_INSUFFICIENT'
            : expired
              ? 'OUTDATED'
              : 'PENDING_REVIEW';

      result.push({
        claimId: `CLM-legacy-${entry.legacyId}-summary`,
        subjectId: entry.legacyId,
        subjectLabel: { en: vaccine.name.en, bn: vaccine.name.bn },
        claimKind: 'legacy-summary',
        programme: entry.programme,
        isBangladeshRoutineEpi: isRoutine,
        textEn: `${vaccine.fullName.en}: ${vaccine.schedule.en}. Efficacy: ${vaccine.efficacy}.`,
        textBn: `${vaccine.fullName.bn}: ${vaccine.schedule.bn}। কার্যকারিতা: ${vaccine.efficacy}।`,
        sourceOrganization: sourceMatch?.publisher ?? (vaccine.source || 'Unregistered source'),
        sourceUrl,
        sourceId: sourceMatch?.id ?? null,
        publicationDate: sourceMatch?.publicationDate ?? null,
        effectiveDate: null,
        sourceType: sourceMatch?.sufficiency ?? 'unregistered',
        reviewStatus: status,
        schemaReviewStatus: entry.reviewStatus,
        reviewDate: null,
        reviewerRole: 'Unassigned — awaiting qualified clinical reviewer',
        clinicalContext: `Legacy catalogue entry (${entry.programme}). Requires full structured record and clinical review before presenting clinical specifics as verified facts.`,
        lastVerificationDate: sourceMatch?.accessedDate ?? REVIEW_DATE,
        isSourceExpired: expired,
        hasInvalidOrMissingUrl: !hasValidUrl,
        conflictIds: openConflictIds,
        approvedForAssistantFact: false,
      });
    }
  }

  // 2. TikaBot FAQ entries — every FAQ item is explicitly tracked in governance
  for (const faq of faqDatabase) {
    const involvesTcv = faq.id === 'schedule-basic';
    const faqConflicts = involvesTcv ? ['C-006'] : [];
    const sourceOrg = faq.sources?.join(', ') || 'Unregistered source';
    result.push({
      claimId: `CLM-faq-${faq.id}`,
      subjectId: faq.id,
      subjectLabel: { en: faq.question.en, bn: faq.question.bn },
      claimKind: `faq-${faq.category}`,
      programme: 'general-guidance',
      isBangladeshRoutineEpi: faq.id === 'schedule-basic' || faq.id === 'vaccine-free',
      textEn: faq.answer.en,
      textBn: faq.answer.bn,
      sourceOrganization: sourceOrg,
      sourceUrl: '',
      sourceId: null,
      publicationDate: null,
      effectiveDate: null,
      sourceType: 'unregistered',
      reviewStatus: faqConflicts.length > 0 ? 'CONFLICTING' : 'PENDING_REVIEW',
      schemaReviewStatus: faqConflicts.length > 0 ? 'conflict-unresolved' : 'requires-professional-review',
      reviewDate: null,
      reviewerRole: 'Unassigned — awaiting qualified clinical reviewer',
      clinicalContext:
        'Educational FAQ summary citing organization names without a document-level URL. Must be presented with educational framing and clinical referral guidance.',
      lastVerificationDate: REVIEW_DATE,
      isSourceExpired: false,
      hasInvalidOrMissingUrl: true,
      conflictIds: faqConflicts,
      approvedForAssistantFact: false,
    });
  }

  return result;
}

/** Returns summary counts across all 5 governance statuses and warning flags. */
export function summarizeGovernedClaims(claims: readonly GovernedClaim[]) {
  const byStatus: Record<GovernanceStatus, number> = {
    VERIFIED: 0,
    PENDING_REVIEW: 0,
    SOURCE_INSUFFICIENT: 0,
    OUTDATED: 0,
    CONFLICTING: 0,
  };
  let expiredSources = 0;
  let missingOrInvalidUrls = 0;
  let approvedForAssistant = 0;

  for (const claim of claims) {
    byStatus[claim.reviewStatus] += 1;
    if (claim.isSourceExpired) expiredSources += 1;
    if (claim.hasInvalidOrMissingUrl) missingOrInvalidUrls += 1;
    if (claim.approvedForAssistantFact) approvedForAssistant += 1;
  }

  return {
    total: claims.length,
    byStatus,
    expiredSources,
    missingOrInvalidUrls,
    approvedForAssistant,
    openConflicts: conflicts.filter((c) => c.status === 'unresolved').length,
    resolvedConflicts: conflicts.filter((c) => c.status !== 'unresolved').length,
    totalSources: sourceRegistry.length,
  };
}
