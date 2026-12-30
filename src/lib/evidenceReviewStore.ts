/**
 * Local-first administrative evidence review workflow store.
 *
 * Allows a qualified human reviewer to record review role, date, status,
 * conflict notes, and expiration flags locally, and to export updated JSON
 * or Markdown governance reports.
 *
 * Hard safety invariant: automated actors / AI models are strictly prohibited
 * from setting a clinical claim to `VERIFIED`.
 */

import type { GovernanceStatus, GovernedClaim } from '../data/evidence/governance.ts';
import { summarizeGovernedClaims } from '../data/evidence/governance.ts';
import { BANGLADESH_EPI_SCHEDULE_METADATA } from '../data/evidence/scheduleMetadata.ts';
import { conflicts } from '../data/evidence/conflicts.ts';
import { KNOWLEDGE_BASE_VERSION, KNOWLEDGE_SCHEMA_VERSION } from '../data/evidence/index.ts';

export const REVIEW_STORE_KEY = 'tikatrack.evidence-review-overrides.v1';

export type ReviewActorType = 'human-clinical-reviewer' | 'ai-model' | 'automated-script';

export interface ClaimReviewOverride {
  claimId: string;
  status: GovernanceStatus;
  reviewerRole: string;
  actorType: ReviewActorType;
  reviewedAt: string;
  notes: string;
  conflictRef?: string;
}

export interface ReviewDecisionInput {
  claimId: string;
  status: GovernanceStatus;
  reviewerRole: string;
  actorType: ReviewActorType;
  notes: string;
  reviewedAt?: string;
  conflictRef?: string;
}

export type ReviewDecisionResult =
  | { ok: true; override: ClaimReviewOverride }
  | { ok: false; error: string };

/**
 * Validates and constructs a review override.
 * Throws/rejects if an AI model or automated script tries to approve a claim.
 */
export function createReviewDecision(input: ReviewDecisionInput): ReviewDecisionResult {
  const role = input.reviewerRole.trim();
  const notes = input.notes.trim();

  if (
    input.status === 'VERIFIED' &&
    (input.actorType === 'ai-model' || input.actorType === 'automated-script')
  ) {
    return {
      ok: false,
      error:
        'Automated scripts and AI models are strictly prohibited from marking clinical claims as VERIFIED.',
    };
  }

  if (!role) {
    return {
      ok: false,
      error: 'A qualified reviewer role is required before recording a review decision.',
    };
  }

  const aiRolePattern = /\b(ai|llm|gemini|gpt|claude|bot|assistant|automated)\b/i;
  if (input.status === 'VERIFIED' && aiRolePattern.test(role)) {
    return {
      ok: false,
      error:
        'AI or automated role labels cannot clinically verify a claim. Assign a qualified human clinical reviewer role.',
    };
  }

  const reviewedAt = input.reviewedAt?.trim() || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reviewedAt)) {
    return {
      ok: false,
      error: 'Review date must be an ISO YYYY-MM-DD date.',
    };
  }

  return {
    ok: true,
    override: {
      claimId: input.claimId,
      status: input.status,
      reviewerRole: role,
      actorType: input.actorType,
      reviewedAt,
      notes,
      conflictRef: input.conflictRef?.trim() || undefined,
    },
  };
}

export function loadReviewOverrides(): Record<string, ClaimReviewOverride> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(REVIEW_STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, ClaimReviewOverride>;
  } catch {
    return {};
  }
}

export function saveReviewOverrides(overrides: Record<string, ClaimReviewOverride>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(REVIEW_STORE_KEY, JSON.stringify(overrides));
  } catch {
    // Storage quota or private browsing — keep state in memory only.
  }
}

/** Removes a single claim override cleanly without wiping other local draft reviews. */
export function deleteReviewOverride(
  overrides: Record<string, ClaimReviewOverride>,
  claimId: string,
): Record<string, ClaimReviewOverride> {
  const next = { ...overrides };
  delete next[claimId];
  return next;
}

/** Serializes saved draft reviewer overrides to a portable JSON string. */
export function exportReviewOverridesJson(
  overrides: Record<string, ClaimReviewOverride>,
): string {
  return JSON.stringify(
    {
      schema: 'tikatrack-evidence-overrides-v1',
      exportedAt: new Date().toISOString(),
      knowledgeBaseVersion: KNOWLEDGE_BASE_VERSION,
      overrides,
    },
    null,
    2,
  );
}

export interface ImportOverridesResult {
  ok: boolean;
  overrides: Record<string, ClaimReviewOverride>;
  imported: number;
  rejected: number;
  errors: string[];
}

const VALID_STATUSES = new Set<GovernanceStatus>([
  'VERIFIED',
  'PENDING_REVIEW',
  'SOURCE_INSUFFICIENT',
  'OUTDATED',
  'CONFLICTING',
]);

/**
 * Safely imports reviewer override JSON, passing every single entry through
 * `createReviewDecision()` so tampered JSON can never sneak in an AI/automated
 * VERIFIED promotion.
 */
export function importReviewOverridesJson(rawText: string): ImportOverridesResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      overrides: {},
      imported: 0,
      rejected: 0,
      errors: ['File is not valid JSON.'],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      overrides: {},
      imported: 0,
      rejected: 0,
      errors: ['Expected a JSON object containing review overrides.'],
    };
  }

  const envelope = parsed as Record<string, unknown>;
  const mapCandidate =
    envelope.overrides && typeof envelope.overrides === 'object' && !Array.isArray(envelope.overrides)
      ? (envelope.overrides as Record<string, unknown>)
      : envelope;

  const accepted: Record<string, ClaimReviewOverride> = {};
  const errors: string[] = [];
  let rejected = 0;

  for (const [key, value] of Object.entries(mapCandidate)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      rejected += 1;
      errors.push(`${key}: invalid entry format.`);
      continue;
    }
    const row = value as Record<string, unknown>;
    const claimId = typeof row.claimId === 'string' && row.claimId.trim() ? row.claimId.trim() : key;
    const status = row.status as GovernanceStatus;
    if (!VALID_STATUSES.has(status)) {
      rejected += 1;
      errors.push(`${claimId}: unsupported status "${String(row.status)}".`);
      continue;
    }
    const actorType: ReviewActorType =
      row.actorType === 'ai-model' || row.actorType === 'automated-script'
        ? row.actorType
        : 'human-clinical-reviewer';

    const decision = createReviewDecision({
      claimId,
      status,
      reviewerRole: typeof row.reviewerRole === 'string' ? row.reviewerRole : '',
      actorType,
      notes: typeof row.notes === 'string' ? row.notes : '',
      reviewedAt: typeof row.reviewedAt === 'string' ? row.reviewedAt : undefined,
      conflictRef: typeof row.conflictRef === 'string' ? row.conflictRef : undefined,
    });

    if (!decision.ok) {
      rejected += 1;
      errors.push(`${claimId}: ${decision.error}`);
      continue;
    }
    accepted[claimId] = decision.override;
  }

  const imported = Object.keys(accepted).length;
  return {
    ok: imported > 0 || errors.length === 0,
    overrides: accepted,
    imported,
    rejected,
    errors,
  };
}

/** Merges saved reviewer overrides onto the base catalog for display and export. */
export function applyReviewOverrides(
  baseClaims: readonly GovernedClaim[],
  overrides: Record<string, ClaimReviewOverride>,
): GovernedClaim[] {
  return baseClaims.map((claim) => {
    const ov = overrides[claim.claimId];
    if (!ov) return claim;
    // Double-check AI-approval block on load in case localStorage was tampered with.
    const safeStatus: GovernanceStatus =
      ov.status === 'VERIFIED' && ov.actorType !== 'human-clinical-reviewer'
        ? 'PENDING_REVIEW'
        : ov.status;
    return {
      ...claim,
      reviewStatus: safeStatus,
      reviewerRole: ov.reviewerRole,
      reviewDate: ov.reviewedAt,
      clinicalContext: ov.notes ? `${claim.clinicalContext} | Review note: ${ov.notes}` : claim.clinicalContext,
      conflictIds: ov.conflictRef
        ? [...new Set([...claim.conflictIds, ov.conflictRef])]
        : claim.conflictIds,
      approvedForAssistantFact:
        safeStatus === 'VERIFIED' && !claim.hasInvalidOrMissingUrl && !claim.isSourceExpired,
    };
  });
}

/** Generates a downloadable Markdown governance audit report reflecting current review state. */
export function generateGovernanceMarkdownReport(
  claims: readonly GovernedClaim[],
  generatedAt: string = new Date().toISOString().slice(0, 10),
): string {
  const stats = summarizeGovernedClaims(claims);
  const openConflicts = conflicts.filter((c) => c.status === 'unresolved');
  const lines: string[] = [
    '# TikaTrack Clinical Evidence Governance Report',
    '',
    `Generated: ${generatedAt} · Knowledge base: ${KNOWLEDGE_BASE_VERSION} · Schema: ${KNOWLEDGE_SCHEMA_VERSION}`,
    `Schedule version: \`${BANGLADESH_EPI_SCHEDULE_METADATA.scheduleVersion}\` (${BANGLADESH_EPI_SCHEDULE_METADATA.reviewStatus})`,
    '',
    '## Summary',
    '',
    `- Total governed claims: **${stats.total}**`,
    `- VERIFIED: **${stats.byStatus.VERIFIED}**`,
    `- PENDING_REVIEW: **${stats.byStatus.PENDING_REVIEW}**`,
    `- SOURCE_INSUFFICIENT: **${stats.byStatus.SOURCE_INSUFFICIENT}**`,
    `- OUTDATED: **${stats.byStatus.OUTDATED}**`,
    `- CONFLICTING: **${stats.byStatus.CONFLICTING}**`,
    `- Expired source warnings (>5 yrs): **${stats.expiredSources}**`,
    `- Missing or invalid document URLs: **${stats.missingOrInvalidUrls}**`,
    `- Open unresolved conflicts: **${openConflicts.length}**`,
    '',
    '## Open Conflicts',
    '',
  ];

  for (const conflict of openConflicts) {
    lines.push(`### ${conflict.id} — ${conflict.title.en}`);
    lines.push('');
    lines.push(`- **Required action:** ${conflict.requiredAction}`);
    lines.push('');
  }

  lines.push('## Claims Pending / Conflicting / Outdated / Insufficient');
  lines.push('');
  lines.push('| Claim ID | Subject | Kind | Status | Source | Pub Date | Reviewer Role |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const claim of claims) {
    if (claim.reviewStatus === 'VERIFIED') continue;
    lines.push(
      `| \`${claim.claimId}\` | ${claim.subjectLabel.en.replace(/\|/g, '/')} | ${claim.claimKind} | \`${claim.reviewStatus}\` | ${claim.sourceOrganization.replace(/\|/g, '/')} | ${claim.publicationDate ?? '—'} | ${claim.reviewerRole.replace(/\|/g, '/')} |`,
    );
  }
  lines.push('');
  lines.push(
    '> Note: This report is a local governance draft. Only qualified human clinical reviewers may promote claims to VERIFIED; no AI model may approve clinical guidance.',
  );
  lines.push('');
  return lines.join('\n');
}

export const CONFLICT_DRAFTS_STORE_KEY = 'tikatrack.conflict-resolution-drafts.v1';

export interface ConflictResolutionDraft {
  conflictId: string;
  primarySourceUrl: string;
  effectiveDate: string;
  reviewerRole: string;
  rationale: string;
  stagedAt: string;
}

export type ConflictDraftResult =
  | { ok: true; draft: ConflictResolutionDraft }
  | { ok: false; error: string };

const AI_ACTOR_RE = /\b(ai|llm|gemini|gpt|claude|bot|assistant|automated)\b/i;

/**
 * Validates a local-only draft resolution for an open conflict.
 * Enforces HTTPS non-homepage document URLs, ISO dates, and human reviewer roles.
 */
export function createConflictResolutionDraft(input: {
  conflictId: string;
  primarySourceUrl: string;
  effectiveDate: string;
  reviewerRole: string;
  rationale: string;
}): ConflictDraftResult {
  const url = input.primarySourceUrl.trim();
  const effectiveDate = input.effectiveDate.trim();
  const reviewerRole = input.reviewerRole.trim();
  const rationale = input.rationale.trim();

  if (!reviewerRole) {
    return { ok: false, error: 'A qualified human reviewer role is required.' };
  }
  if (AI_ACTOR_RE.test(reviewerRole)) {
    return { ok: false, error: 'AI or automated roles cannot stage clinical conflict resolutions.' };
  }
  if (!/^https:\/\/[^/\s]+\/.+/.test(url)) {
    return {
      ok: false,
      error: 'Enter an HTTPS document-level URL (not a root homepage).',
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) {
    return { ok: false, error: 'Effective date must be in YYYY-MM-DD format.' };
  }
  const parsedDate = new Date(`${effectiveDate}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== effectiveDate) {
    return { ok: false, error: 'Effective date must be a valid calendar date.' };
  }
  if (rationale.length < 10) {
    return { ok: false, error: 'Provide a concise rationale (at least 10 characters).' };
  }

  return {
    ok: true,
    draft: {
      conflictId: input.conflictId,
      primarySourceUrl: url,
      effectiveDate,
      reviewerRole,
      rationale,
      stagedAt: new Date().toISOString().slice(0, 10),
    },
  };
}

export function loadConflictDrafts(): Record<string, ConflictResolutionDraft> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CONFLICT_DRAFTS_STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, ConflictResolutionDraft>;
  } catch {
    return {};
  }
}

export function saveConflictDrafts(drafts: Record<string, ConflictResolutionDraft>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CONFLICT_DRAFTS_STORE_KEY, JSON.stringify(drafts));
  } catch {
    // Storage quota or private browsing.
  }
}
