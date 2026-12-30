/**
 * Evidence Hygiene Audit Engine.
 *
 * Computes transparent metadata-hygiene scores, source-level audit rows,
 * conflict review briefs, and blank clinician sign-off packets (Markdown + CSV).
 *
 * Safety invariant: Hygiene score measures *citation metadata & technical
 * integrity* ONLY — it never represents clinician sign-off or marks any
 * clinical claim as VERIFIED.
 */

import {
  conflicts,
  isSourceExpired,
  isValidHttpsDocumentUrl,
  sourceRegistry,
  type GovernedClaim,
} from '../data/evidence';
import { BANGLADESH_EPI_SCHEDULE_METADATA } from '../data/evidence/scheduleMetadata';
import type { ConflictEntry, SourceRecord } from '../data/evidence/types';
import { validateEvidence, type EvidenceReport, type FindingCode } from './evidenceValidator';

export interface HygienePillar {
  id:
    | 'blocking-integrity'
    | 'document-urls'
    | 'publication-dates'
    | 'currency'
    | 'bilingual'
    | 'review-depth';
  label: { en: string; bn: string };
  points: number;
  maxPoints: number;
  detail: { en: string; bn: string };
}

export interface EvidenceHygieneReport {
  generatedAt: string;
  /** 0–100 metadata/citation hygiene score (NOT clinical verification). */
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  pillars: HygienePillar[];
  validatorReport: EvidenceReport;
  activeSources: number;
  rejectedGuards: number;
  outdatedSourceCount: number;
  undatedActiveSourceCount: number;
  nonDocUrlActiveSourceCount: number;
  findingCounts: Array<{ code: FindingCode; count: number; severity: 'error' | 'warning' | 'gap' }>;
}

export type SourceAuditHealth =
  | 'current'
  | 'outdated'
  | 'undated'
  | 'unverified'
  | 'rejected-guard';

export interface SourceAuditRow {
  source: SourceRecord;
  linkedClaimCount: number;
  linkedConflictIds: string[];
  isHttpsDocumentUrl: boolean;
  isExpired: boolean;
  health: SourceAuditHealth;
}

const DEFAULT_REF_DATE = '2026-12-30';

/** Computes the weighted 0–100 Evidence Hygiene Scorecard from live data. */
export function computeEvidenceHygiene(referenceDate: string = DEFAULT_REF_DATE): EvidenceHygieneReport {
  const validatorReport = validateEvidence({ referenceDate });
  const active = sourceRegistry.filter((s) => s.verification !== 'rejected-insufficient');
  const rejectedGuards = sourceRegistry.length - active.length;

  const docUrlOk = active.filter((s) => isValidHttpsDocumentUrl(s.url)).length;
  const pubDateOk = active.filter((s) => Boolean(s.publicationDate)).length;
  const datedActive = active.filter((s) => Boolean(s.publicationDate));
  const currentDated = datedActive.filter((s) => !isSourceExpired(s.publicationDate, referenceDate)).length;
  const reviewedActive = active.filter((s) => s.verification === 'fetched-and-reviewed').length;
  const outdatedSourceCount = datedActive.length - currentDated;
  const undatedActiveSourceCount = active.length - pubDateOk;
  const nonDocUrlActiveSourceCount = active.length - docUrlOk;

  const blockingErrors = validatorReport.summary.errors;
  const translationGaps = validatorReport.summary.TRANSLATION_GAP;

  const ratio = (num: number, den: number) => (den <= 0 ? 1 : num / den);

  const pillars: HygienePillar[] = [
    {
      id: 'blocking-integrity',
      label: { en: 'Zero blocking validator errors', bn: 'ব্লকিং ভ্যালিডেটর ত্রুটি শূন্য' },
      points: blockingErrors === 0 ? 25 : Math.max(0, 25 - blockingErrors * 10),
      maxPoints: 25,
      detail: {
        en: `${blockingErrors} blocking errors across all records and sources`,
        bn: `সকল রেকর্ড ও উৎসে ${blockingErrors}টি ব্লকিং ত্রুটি`,
      },
    },
    {
      id: 'document-urls',
      label: { en: 'HTTPS document-level URLs', bn: 'HTTPS ডকুমেন্ট-পর্যায়ের লিংক' },
      points: Math.round(ratio(docUrlOk, active.length) * 20),
      maxPoints: 20,
      detail: {
        en: `${docUrlOk}/${active.length} active sources resolve to HTTPS document URLs`,
        bn: `${active.length}টির মধ্যে ${docUrlOk}টি সক্রিয় উৎসে HTTPS ডকুমেন্ট লিংক রয়েছে`,
      },
    },
    {
      id: 'publication-dates',
      label: { en: 'Publication dates recorded', bn: 'প্রকাশনার তারিখ সংরক্ষিত' },
      points: Math.round(ratio(pubDateOk, active.length) * 15),
      maxPoints: 15,
      detail: {
        en: `${pubDateOk}/${active.length} active sources carry verified publication dates`,
        bn: `${active.length}টির মধ্যে ${pubDateOk}টি সক্রিয় উৎসের প্রকাশনার তারিখ যাচাইকৃত`,
      },
    },
    {
      id: 'currency',
      label: { en: 'Source currency (≤5 years)', bn: 'উৎসের সাম্প্রতিকতা (≤৫ বছর)' },
      points: Math.round(ratio(currentDated, datedActive.length) * 15),
      maxPoints: 15,
      detail: {
        en: `${currentDated}/${datedActive.length} dated sources published within 5 years`,
        bn: `${datedActive.length}টি তারিখযুক্ত উৎসের মধ্যে ${currentDated}টি গত ৫ বছরের মধ্যে প্রকাশিত`,
      },
    },
    {
      id: 'bilingual',
      label: { en: 'English / Bangla parity', bn: 'ইংরেজি / বাংলা সমতা' },
      points: translationGaps === 0 ? 15 : Math.max(0, 15 - translationGaps * 3),
      maxPoints: 15,
      detail: {
        en: `${translationGaps} translation gaps across structured clinical records`,
        bn: `কাঠামোবদ্ধ ক্লিনিক্যাল রেকর্ডে ${translationGaps}টি অনুবাদ ঘাটতি`,
      },
    },
    {
      id: 'review-depth',
      label: { en: 'Full-text review depth', bn: 'পূর্ণপাঠ পর্যালোচনার গভীরতা' },
      points: Math.round(ratio(reviewedActive, active.length) * 10),
      maxPoints: 10,
      detail: {
        en: `${reviewedActive}/${active.length} active sources opened and reviewed`,
        bn: `${active.length}টির মধ্যে ${reviewedActive}টি সক্রিয় উৎস পূর্ণপাঠ পর্যালোচিত`,
      },
    },
  ];

  const score = Math.min(
    100,
    pillars.reduce((sum, p) => sum + p.points, 0),
  );
  const grade: 'A' | 'B' | 'C' | 'D' =
    score >= 88 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D';

  const codeSeverity = new Map<FindingCode, 'error' | 'warning' | 'gap'>();
  for (const f of validatorReport.findings) {
    if (!codeSeverity.has(f.code)) {
      codeSeverity.set(f.code, f.severity);
    }
  }
  const findingCounts = [...codeSeverity.entries()]
    .map(([code, severity]) => ({
      code,
      severity,
      count: validatorReport.summary[code] ?? 0,
    }))
    .filter((row) => row.count > 0)
    .sort((a, b) => {
      const rank = { error: 0, warning: 1, gap: 2 };
      return rank[a.severity] - rank[b.severity] || b.count - a.count;
    });

  return {
    generatedAt: referenceDate,
    score,
    grade,
    pillars,
    validatorReport,
    activeSources: active.length,
    rejectedGuards,
    outdatedSourceCount,
    undatedActiveSourceCount,
    nonDocUrlActiveSourceCount,
    findingCounts,
  };
}

/** Builds an enriched audit table of every registered source with claim/conflict usage counts. */
export function buildSourceAuditList(
  claims: readonly GovernedClaim[],
  referenceDate: string = DEFAULT_REF_DATE,
): SourceAuditRow[] {
  const claimCounts = new Map<string, number>();
  for (const claim of claims) {
    if (!claim.sourceId) continue;
    claimCounts.set(claim.sourceId, (claimCounts.get(claim.sourceId) ?? 0) + 1);
  }

  const conflictLinks = new Map<string, Set<string>>();
  for (const conflict of conflicts) {
    for (const stmt of conflict.statements) {
      for (const ref of stmt.evidence) {
        if (!conflictLinks.has(ref.sourceId)) conflictLinks.set(ref.sourceId, new Set());
        conflictLinks.get(ref.sourceId)!.add(conflict.id);
      }
    }
    if (conflict.resolution) {
      for (const ref of conflict.resolution.evidence) {
        if (!conflictLinks.has(ref.sourceId)) conflictLinks.set(ref.sourceId, new Set());
        conflictLinks.get(ref.sourceId)!.add(conflict.id);
      }
    }
  }

  return sourceRegistry.map((source) => {
    const expired = isSourceExpired(source.publicationDate, referenceDate);
    const isDocUrl = isValidHttpsDocumentUrl(source.url);
    const health: SourceAuditHealth =
      source.verification === 'rejected-insufficient'
        ? 'rejected-guard'
        : source.verification !== 'fetched-and-reviewed'
          ? 'unverified'
          : expired
            ? 'outdated'
            : !source.publicationDate
              ? 'undated'
              : 'current';

    return {
      source,
      linkedClaimCount: claimCounts.get(source.id) ?? 0,
      linkedConflictIds: [...(conflictLinks.get(source.id) ?? [])].sort(),
      isHttpsDocumentUrl: isDocUrl,
      isExpired: expired,
      health,
    };
  });
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/** Generates a copyable review brief for one conflict register item. */
export function buildConflictBriefMarkdown(conflict: ConflictEntry): string {
  const lines: string[] = [
    `# Conflict Review Brief — ${conflict.id}`,
    '',
    `**Title:** ${conflict.title.en}`,
    `**Status:** ${conflict.status}`,
    `**Opened:** ${conflict.openedDate}`,
    `**Affected records:** ${conflict.affectedRecordIds.join(', ') || 'None'}`,
    `**Affected catalogue IDs:** ${conflict.affectedLegacyIds.join(', ') || 'None'}`,
    '',
    '## Competing Statements',
    '',
  ];
  conflict.statements.forEach((s, idx) => {
    lines.push(`${idx + 1}. ${s.statement}`);
    lines.push(`   - Origin: ${s.origin}`);
    if (s.evidence.length > 0) {
      lines.push(`   - Evidence IDs: ${s.evidence.map((e) => e.sourceId).join(', ')}`);
    }
  });
  lines.push('');
  lines.push(`## Required Action`);
  lines.push(conflict.requiredAction);
  if (conflict.resolution) {
    lines.push('');
    lines.push(`## Resolution (${conflict.resolution.decidedOn})`);
    lines.push(`- Decided by: ${conflict.resolution.decidedBy}`);
    lines.push(`- Decision: ${conflict.resolution.decision}`);
  }
  lines.push('');
  lines.push('> Reviewer Note: Record official circular URL, publication date, and BMDC/role sign-off before closing.');
  return lines.join('\n');
}

/**
 * Generates a blank, printable Clinician Sign-Off Packet (Markdown) with
 * Bangladesh Routine EPI priority claims first. Contains NO fabricated names,
 * credentials, or approvals.
 */
export function generateClinicianSignOffPacketMarkdown(
  claims: readonly GovernedClaim[],
  referenceDate: string = DEFAULT_REF_DATE,
): string {
  const hygiene = computeEvidenceHygiene(referenceDate);
  const openConflicts = conflicts.filter((c) => c.status === 'unresolved');
  const priorityClaims = claims
    .filter((c) => c.reviewStatus !== 'VERIFIED')
    .sort((a, b) => Number(b.isBangladeshRoutineEpi) - Number(a.isBangladeshRoutineEpi));

  const lines: string[] = [
    '# TikaTrack — Independent Clinician Sign-Off Packet',
    '',
    `Generated: ${referenceDate} · Schedule version: \`${BANGLADESH_EPI_SCHEDULE_METADATA.scheduleVersion}\``,
    `Metadata Hygiene Score (not clinical approval): **${hygiene.score}/100 (Grade ${hygiene.grade})**`,
    '',
    '## 1. Reviewer Attestation (Leave Blank Until Signed by a Qualified Human Clinician)',
    '',
    '- Full Name / Credentials: ________________________________________',
    '- Institutional Role (e.g., Pediatrician / EPI Specialist): ________________________________________',
    '- Registration Number (BMDC / Professional Council, optional): ________________________________________',
    '- Review Date (YYYY-MM-DD): ____________________',
    '- Primary DGHS Circular URL Reviewed: ________________________________________',
    '- Signature: ________________________________________',
    '',
    '> **Safety Policy:** No AI model, automated script, or unverified third-party source may promote clinical dosing/safety claims to `VERIFIED`.',
    '',
    '## 2. Open Source Conflicts Requiring Primary Documentation',
    '',
  ];

  for (const conflict of openConflicts) {
    lines.push(`### ${conflict.id} — ${conflict.title.en}`);
    lines.push(`- **Required action:** ${conflict.requiredAction}`);
    lines.push('- [ ] Primary document URL attached   - [ ] Effective date confirmed   - [ ] Resolved / Deferred');
    lines.push('');
  }

  lines.push('## 3. Priority Review Queue (Bangladesh Routine EPI First)');
  lines.push('');
  lines.push(`Total claims pending/conflicting/outdated/insufficient: **${priorityClaims.length}**`);
  lines.push('');
  lines.push('| Claim ID | EPI? | Subject | Kind | Current Status | Source URL | Decision (Fill In) |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const claim of priorityClaims.slice(0, 120)) {
    lines.push(
      `| \`${claim.claimId}\` | ${claim.isBangladeshRoutineEpi ? 'YES' : 'no'} | ${claim.subjectLabel.en.replace(/\|/g, '/')} | ${claim.claimKind} | \`${claim.reviewStatus}\` | ${claim.sourceUrl || 'MISSING'} | [ ] VERIFY / [ ] HOLD |`,
    );
  }
  lines.push('');
  if (priorityClaims.length > 120) {
    lines.push(`_(Showing top 120 of ${priorityClaims.length}; download CSV for the complete worksheet.)_`);
    lines.push('');
  }
  return lines.join('\n');
}

/** Generates an RFC-4180 CSV clinician review worksheet with blank sign-off columns. */
export function generateClinicianSignOffCsv(claims: readonly GovernedClaim[]): string {
  const headers = [
    'Claim_ID',
    'BD_Routine_EPI',
    'Subject_EN',
    'Claim_Kind',
    'Current_Status',
    'Claim_Text_EN',
    'Source_Organization',
    'Source_URL',
    'Publication_Date',
    'Open_Conflicts',
    'Clinician_Decision',
    'Reviewer_Role',
    'Registration_No_Optional',
    'Signed_Date_YYYY_MM_DD',
    'Clinician_Notes',
  ];

  const rows = [...claims]
    .sort((a, b) => Number(b.isBangladeshRoutineEpi) - Number(a.isBangladeshRoutineEpi))
    .map((c) =>
      [
        c.claimId,
        c.isBangladeshRoutineEpi ? 'YES' : 'NO',
        c.subjectLabel.en,
        c.claimKind,
        c.reviewStatus,
        c.textEn,
        c.sourceOrganization,
        c.sourceUrl,
        c.publicationDate ?? '',
        c.conflictIds.join('; '),
        '',
        '',
        '',
        '',
        '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );

  return [headers.join(','), ...rows].join('\n');
}
