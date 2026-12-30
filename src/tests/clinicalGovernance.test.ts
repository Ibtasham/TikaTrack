import { describe, expect, it } from 'vitest';

import {
  BANGLADESH_EPI_SCHEDULE_METADATA,
  buildGovernedClaimCatalog,
  conflicts,
  GOVERNANCE_STATUSES,
  isSourceExpired,
  isValidHttpsDocumentUrl,
  mapToGovernanceStatus,
  SCHEDULE_VERSION_HISTORY,
  sourceRegistry,
  summarizeGovernedClaims,
  validateScheduleMetadata,
  type ScheduleVersionMetadata,
} from '../data/evidence';
import {
  applyReviewOverrides,
  createReviewDecision,
  generateGovernanceMarkdownReport,
} from '../lib/evidenceReviewStore';
import { renderReportMarkdown, validateEvidence } from '../lib/evidenceValidator';
import { answer, getKnowledgeBase, isDiagnosticOrPrescriptionQuery } from '../lib/ragEngine';

const BENGALI_SCRIPT = /[\u0980-\u09FF]/;

describe('Clinical Trust & Evidence Governance (C1)', () => {
  it('assigns every claim a valid 5-state governance status and required audit fields', () => {
    const catalog = buildGovernedClaimCatalog('2026-12-26');
    expect(catalog.length).toBeGreaterThan(100);

    const ids = new Set<string>();
    for (const claim of catalog) {
      expect(ids.has(claim.claimId), `Duplicate claimId ${claim.claimId}`).toBe(false);
      ids.add(claim.claimId);
      expect(GOVERNANCE_STATUSES).toContain(claim.reviewStatus);
      expect(claim.subjectId.trim().length).toBeGreaterThan(0);
      expect(claim.textEn.trim().length).toBeGreaterThan(0);
      expect(claim.textBn.trim().length).toBeGreaterThan(0);
      expect(claim.sourceOrganization.trim().length).toBeGreaterThan(0);
      expect(claim.reviewerRole.trim().length).toBeGreaterThan(0);
      expect(claim.lastVerificationDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('flags missing sources and invalid source URLs properly', () => {
    expect(isValidHttpsDocumentUrl('')).toBe(false);
    expect(isValidHttpsDocumentUrl('not-a-url')).toBe(false);
    expect(isValidHttpsDocumentUrl('http://www.who.int/publications/i/item/123')).toBe(false);
    expect(isValidHttpsDocumentUrl('https://www.who.int')).toBe(false);
    expect(isValidHttpsDocumentUrl('https://www.who.int/publications/i/item/WER9342')).toBe(true);

    const missingSourceClaim = mapToGovernanceStatus({
      schemaStatus: 'evidence-verified',
      source: {
        ...sourceRegistry[0],
        url: '',
      },
    });
    expect(missingSourceClaim).toBe('SOURCE_INSUFFICIENT');

    const catalog = buildGovernedClaimCatalog('2026-12-26');
    const faqWithNoUrl = catalog.find((c) => c.claimId === 'CLM-faq-vaccine-safe');
    expect(faqWithNoUrl?.hasInvalidOrMissingUrl).toBe(true);
    expect(faqWithNoUrl?.approvedForAssistantFact).toBe(false);
  });

  it('flags missing effective dates in schedule version metadata without fabricating them', () => {
    const issues = validateScheduleMetadata(BANGLADESH_EPI_SCHEDULE_METADATA);
    expect(BANGLADESH_EPI_SCHEDULE_METADATA.effectiveDate).toBeNull();
    expect(BANGLADESH_EPI_SCHEDULE_METADATA.officialSource).toBeNull();
    expect(issues.some((i) => i.code === 'MISSING_EFFECTIVE_DATE')).toBe(true);

    const badSchedule: ScheduleVersionMetadata = {
      ...BANGLADESH_EPI_SCHEDULE_METADATA,
      scheduleVersion: 'BD-EPI-BAD',
      reviewStatus: 'VERIFIED',
      officialSource: null,
      effectiveDate: null,
    };
    const badIssues = validateScheduleMetadata(badSchedule);
    expect(badIssues.some((i) => i.code === 'VERIFIED_WITHOUT_OFFICIAL_SOURCE')).toBe(true);

    const invertedDates: ScheduleVersionMetadata = {
      ...BANGLADESH_EPI_SCHEDULE_METADATA,
      scheduleVersion: 'BD-EPI-INVERTED',
      effectiveDate: '2026-08-01',
      supersededDate: '2025-01-01',
    };
    expect(
      validateScheduleMetadata(invertedDates).some((i) => i.code === 'SUPERSEDED_BEFORE_EFFECTIVE'),
    ).toBe(true);

    expect(SCHEDULE_VERSION_HISTORY.length).toBeGreaterThanOrEqual(2);
  });

  it('tracks conflicting sources transparently and keeps TCV C-006 unresolved', () => {
    const open = conflicts.filter((c) => c.status === 'unresolved');
    const tcvConflict = open.find((c) => c.id === 'C-006');
    expect(tcvConflict).toBeDefined();

    const catalog = buildGovernedClaimCatalog('2026-12-26');
    const tcvClaims = catalog.filter((c) => c.subjectId === 'tcv');
    expect(tcvClaims.length).toBeGreaterThan(0);
    expect(tcvClaims.every((c) => c.reviewStatus === 'CONFLICTING')).toBe(true);
    expect(tcvClaims.every((c) => !c.approvedForAssistantFact)).toBe(true);

    const scheduleFaq = catalog.find((c) => c.claimId === 'CLM-faq-schedule-basic');
    expect(scheduleFaq?.reviewStatus).toBe('CONFLICTING');
    expect(scheduleFaq?.conflictIds).toContain('C-006');
  });

  it('warns on expired sources older than 5 years', () => {
    expect(isSourceExpired('2018-01-01', '2026-12-26')).toBe(true);
    expect(isSourceExpired('2024-06-01', '2026-12-26')).toBe(false);
    expect(isSourceExpired(null, '2026-12-26')).toBe(false);

    const status = mapToGovernanceStatus({
      schemaStatus: 'evidence-verified',
      source: sourceRegistry.find((s) => s.publicationDate && s.publicationDate < '2020-01-01') ?? null,
      isExpired: true,
    });
    expect(status).toBe('OUTDATED');
  });

  it('maintains English and Bangla consistency across governed claims', () => {
    const catalog = buildGovernedClaimCatalog('2026-12-26');
    for (const claim of catalog) {
      expect(claim.subjectLabel.en.trim().length).toBeGreaterThan(0);
      expect(claim.subjectLabel.bn.trim().length).toBeGreaterThan(0);
      expect(claim.textEn.trim().length).toBeGreaterThan(0);
      expect(claim.textBn.trim().length).toBeGreaterThan(0);
      // Bangla claims for FAQs and structured labels should carry Bengali script.
      if (claim.claimId.startsWith('CLM-faq-')) {
        expect(BENGALI_SCRIPT.test(claim.textBn), `${claim.claimId} missing Bengali script`).toBe(true);
      }
    }
  });

  it('excludes unreviewed vaccine clinical claims from being stated as established facts in TikaBot', () => {
    const kb = getKnowledgeBase();
    const tcvDoc = kb.find((d) => d.id === 'vaccine-tcv');
    expect(tcvDoc).toBeDefined();
    expect(tcvDoc?.governanceStatus).toBe('CONFLICTING');
    expect(tcvDoc?.approvedForFact).toBe(false);
    expect(tcvDoc?.body.en).toMatch(/unresolved conflicting source/i);

    const bcgDoc = kb.find((d) => d.id === 'vaccine-bcg');
    expect(bcgDoc?.approvedForFact).toBe(false);
    expect(bcgDoc?.body.en).toMatch(/awaiting independent professional clinical review/i);

    // Verified-only mode must never return unapproved records as facts.
    const verifiedOnlyRes = answer('Tell me about BCG vaccine dosing', 'en', {
      verifiedOnly: true,
    });
    expect(verifiedOnlyRes.fallback).toBe(true);
    expect(verifiedOnlyRes.evidenceStatus).toBe('UNVERIFIABLE');
    expect(verifiedOnlyRes.text).toMatch(/cannot verify/i);
  });

  it('blocks diagnosis, prescription, and symptom-based decisions safely', () => {
    expect(isDiagnosticOrPrescriptionQuery('Can you diagnose my baby rash?')).toBe(true);
    expect(isDiagnosticOrPrescriptionQuery('Which antibiotic should I give my child?')).toBe(true);
    expect(isDiagnosticOrPrescriptionQuery('When is BCG given?')).toBe(false);

    const reply = answer('Can you diagnose my child and prescribe paracetamol mg dose?', 'en');
    expect(reply.refusedDiagnostic).toBe(true);
    expect(reply.text).toMatch(/cannot diagnose/i);
    expect(reply.safeReferral).toMatch(/16263/);
    expect(reply.educationalDisclaimer).toMatch(/not medical advice/i);
  });

  it('prevents AI models or automated scripts from approving clinical claims', () => {
    const aiAttempt = createReviewDecision({
      claimId: 'CLM-rec-bcg-dosing-1',
      status: 'VERIFIED',
      reviewerRole: 'Senior Pediatrician',
      actorType: 'ai-model',
      notes: 'Auto approved',
    });
    expect(aiAttempt.ok).toBe(false);

    const scriptAttempt = createReviewDecision({
      claimId: 'CLM-rec-bcg-dosing-1',
      status: 'VERIFIED',
      reviewerRole: 'Pediatrician',
      actorType: 'automated-script',
      notes: 'Batch update',
    });
    expect(scriptAttempt.ok).toBe(false);

    const botRoleAttempt = createReviewDecision({
      claimId: 'CLM-rec-bcg-dosing-1',
      status: 'VERIFIED',
      reviewerRole: 'Gemini AI Medical Reviewer',
      actorType: 'human-clinical-reviewer',
      notes: 'Claiming AI review',
    });
    expect(botRoleAttempt.ok).toBe(false);

    const validHuman = createReviewDecision({
      claimId: 'CLM-rec-bcg-dosing-1',
      status: 'PENDING_REVIEW',
      reviewerRole: 'Pediatric Immunization Reviewer (role only)',
      actorType: 'human-clinical-reviewer',
      reviewedAt: '2026-12-26',
      notes: 'Confirmed pending primary DGHS circular',
    });
    expect(validHuman.ok).toBe(true);
    if (validHuman.ok) {
      const base = buildGovernedClaimCatalog('2026-12-26');
      const merged = applyReviewOverrides(base, { [validHuman.override.claimId]: validHuman.override });
      const reportMd = generateGovernanceMarkdownReport(merged, '2026-12-26');
      expect(reportMd).toContain('no AI model may approve clinical guidance');
      expect(summarizeGovernedClaims(merged).total).toBe(base.length);
    }
  });

  it('fixes the Section 6 count breakdown in the generated evidence report markdown', () => {
    const report = validateEvidence({ referenceDate: '2026-12-26' });
    const md = renderReportMarkdown(report);
    const awaitingCount = report.findings.filter((f) => f.code === 'AWAITING_PROFESSIONAL_REVIEW').length;
    const conflictCount = report.findings.filter((f) => f.code === 'CONFLICT_UNRESOLVED').length;
    expect(report.sections.awaitingProfessionalReview.length).toBe(awaitingCount + conflictCount);
    expect(md).toContain(
      `${awaitingCount + conflictCount} items (${awaitingCount} awaiting professional review + ${conflictCount} unresolved conflict entries):`,
    );
  });
});
