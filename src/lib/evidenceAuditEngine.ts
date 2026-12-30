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

export interface ReReviewWatchlistItem {
  sourceId: string;
  title: string;
  publisher: string;
  url: string;
  publicationDate: string;
  fiveYearDueDate: string;
  daysUntilDue: number;
  status: 'overdue' | 'due-soon' | 'current';
  note: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Classifies every dated active source by its 5-year re-review deadline so
 * medical advisors and judges can see exactly which WHO guidelines are overdue
 * or approaching refresh.
 */
export function buildReReviewWatchlist(
  referenceDate: string = DEFAULT_REF_DATE,
): ReReviewWatchlistItem[] {
  const refMs = Date.parse(referenceDate);
  if (Number.isNaN(refMs)) return [];

  const items: ReReviewWatchlistItem[] = [];
  for (const source of sourceRegistry) {
    if (source.verification === 'rejected-insufficient') continue;
    if (!source.publicationDate) continue;
    const pubMs = Date.parse(source.publicationDate);
    if (Number.isNaN(pubMs)) continue;

    const dueMs = pubMs + Math.round(365.25 * 5) * MS_PER_DAY;
    const dueDate = new Date(dueMs).toISOString().slice(0, 10);
    const daysUntilDue = Math.round((dueMs - refMs) / MS_PER_DAY);
    const status: ReReviewWatchlistItem['status'] =
      daysUntilDue < 0 ? 'overdue' : daysUntilDue <= 365 ? 'due-soon' : 'current';

    const note =
      source.id.startsWith('who-pp-') && status === 'overdue'
        ? 'No newer WHO position paper edition located as of Dec 2026; confirm during clinician sign-off.'
        : status === 'due-soon'
          ? 'Approaching 5-year guideline refresh window within 12 months.'
          : status === 'overdue'
            ? 'Older than 5 years — verify whether a newer official edition supersedes it.'
            : 'Published within the 5-year currency window.';

    items.push({
      sourceId: source.id,
      title: source.title,
      publisher: source.publisher,
      url: source.url,
      publicationDate: source.publicationDate,
      fiveYearDueDate: dueDate,
      daysUntilDue,
      status,
      note,
    });
  }

  return items.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a standalone, printable 1-page Evidence Governance Brief (HTML)
 * for Hult Prize judges and independent medical advisors. All dynamic fields
 * are HTML-escaped and blank signature lines are left unsigned.
 */
export function generatePrintableEvidenceBriefHtml(
  hygiene: EvidenceHygieneReport,
  claims: readonly GovernedClaim[],
  conflictList: readonly ConflictEntry[],
): string {
  const openConflicts = conflictList.filter((c) => c.status === 'unresolved');
  const epiCount = claims.filter((c) => c.isBangladeshRoutineEpi).length;
  const pendingCount = claims.filter((c) => c.reviewStatus !== 'VERIFIED').length;

  const pillarRows = hygiene.pillars
    .map(
      (p) => `<tr>
        <td>${escapeHtml(p.label.en)}</td>
        <td style="text-align:right;font-family:monospace;font-weight:700">${p.points}/${p.maxPoints}</td>
        <td style="color:#475569">${escapeHtml(p.detail.en)}</td>
      </tr>`,
    )
    .join('');

  const conflictRows = openConflicts
    .map(
      (c) => `<li><strong>${escapeHtml(c.id)}</strong> — ${escapeHtml(c.title.en)}<br/><span style="color:#475569">Required: ${escapeHtml(c.requiredAction)}</span></li>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>TikaTrack Evidence Governance Brief</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 820px; margin: 24px auto; padding: 0 20px; line-height: 1.45; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 20px 0 8px; }
  .meta { font-size: 12px; color: #475569; margin-bottom: 16px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; }
  .kpi .lbl { font-size: 11px; color: #64748b; }
  .kpi .val { font-size: 20px; font-weight: 800; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #f8fafc; font-size: 11px; text-transform: uppercase; }
  .note { background: #fffbeb; border: 1px solid #fcd34d; padding: 10px 12px; border-radius: 8px; font-size: 12px; margin-top: 12px; }
  .sig { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 14px; font-size: 12px; }
  .line { border-bottom: 1px solid #334155; height: 22px; margin-bottom: 4px; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <h1>TikaTrack — Evidence Governance &amp; Clinical Review Brief</h1>
  <div class="meta">Generated ${escapeHtml(hygiene.generatedAt)} · Schedule: <code>${escapeHtml(BANGLADESH_EPI_SCHEDULE_METADATA.scheduleVersion)}</code> · Knowledge Base ${escapeHtml(hygiene.validatorReport.knowledgeBaseVersion)}</div>

  <div class="grid">
    <div class="kpi"><div class="lbl">Metadata Hygiene</div><div class="val">${hygiene.score}/100 (${hygiene.grade})</div></div>
    <div class="kpi"><div class="lbl">Blocking Errors</div><div class="val">${hygiene.validatorReport.summary.errors}</div></div>
    <div class="kpi"><div class="lbl">Active Sources</div><div class="val">${hygiene.activeSources}</div></div>
    <div class="kpi"><div class="lbl">Open Conflicts</div><div class="val">${openConflicts.length}</div></div>
  </div>

  <div class="note">
    <strong>Clinical Safety Guarantee:</strong> The Hygiene Score measures source metadata and URL/date integrity only — it is <em>not</em> clinical approval. Zero AI models or automated scripts may promote claims to <code>VERIFIED</code>. Currently ${pendingCount} of ${claims.length} governed claims (${epiCount} Bangladesh routine EPI) await qualified human sign-off.
  </div>

  <h2>Hygiene Pillars</h2>
  <table>
    <thead><tr><th>Pillar</th><th style="text-align:right">Score</th><th>Detail</th></tr></thead>
    <tbody>${pillarRows}</tbody>
  </table>

  <h2>Open Conflicts Requiring Primary DGHS Circulars</h2>
  <ul style="font-size:12px;padding-left:18px">${conflictRows}</ul>

  <h2>Independent Human Clinician Attestation (Leave Blank Until Signed)</h2>
  <div class="sig">
    <div><div class="line"></div>Clinician Name &amp; Credentials</div>
    <div><div class="line"></div>BMDC / Council Registration No. (optional)</div>
    <div><div class="line"></div>Signature</div>
    <div><div class="line"></div>Review Date (YYYY-MM-DD)</div>
  </div>
</body>
</html>`;
}
