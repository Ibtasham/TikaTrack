import { describe, expect, it } from 'vitest';

import {
  buildGovernedClaimCatalog,
  conflicts,
  getSource,
  isValidHttpsDocumentUrl,
} from '../data/evidence';
import {
  buildConflictBriefMarkdown,
  buildReReviewWatchlist,
  buildSourceAuditList,
  computeEvidenceHygiene,
  generateClinicianSignOffCsv,
  generateClinicianSignOffPacketMarkdown,
  generatePrintableEvidenceBriefHtml,
} from '../lib/evidenceAuditEngine';
import {
  createConflictResolutionDraft,
  createReviewDecision,
  deleteReviewOverride,
  exportReviewOverridesJson,
  importReviewOverridesJson,
} from '../lib/evidenceReviewStore';

describe('Evidence hygiene deep-upgrade', () => {
  it('upgrades PCV to September 2025 WHO position paper and canonicalizes key sources', () => {
    expect(getSource('who-pp-pcv-2019')).toBeUndefined();
    const pcv2025 = getSource('who-pp-pcv-2025');
    expect(pcv2025).toBeDefined();
    expect(pcv2025?.publicationDate).toBe('2025-09-26');
    expect(pcv2025?.url).toBe('https://www.who.int/publications/i/item/who-wer10039-411-437');

    expect(getSource('who-pp-rubella-2020')?.url).toBe('https://www.who.int/publications/i/item/WHO-WER9527');
    expect(getSource('who-pp-hepb-2017')?.url).toBe('https://www.who.int/publications/i/item/WER9227');
    expect(getSource('who-pp-diphtheria-2017')?.url).toContain('apps.who.int/iris/');

    const malaria = getSource('who-fs-malaria');
    expect(malaria?.publicationDate).toBe('2026-12-09');
    expect(malaria?.verification).toBe('fetched-and-reviewed');

    const gaviBd = getSource('gavi-bangladesh-country');
    expect(gaviBd?.url).toBe('https://www.gavi.org/programmes-impact/country-hub/south-east-asia/bangladesh');
    expect(isValidHttpsDocumentUrl(gaviBd?.url)).toBe(true);

    const covidRoadmap = getSource('who-covid-sage-roadmap-2023');
    expect(covidRoadmap?.publicationDate).toBe('2023-11-10');
    expect(covidRoadmap?.verification).toBe('fetched-and-reviewed');
  });

  it('canonicalizes tetanus/pertussis WHO papers and verifies 2026 MR SIA reports', () => {
    expect(getSource('who-pp-tetanus-2017')?.url).toBe(
      'https://www.who.int/publications/i/item/tetanus-vaccines-who-position-paper-february-2017',
    );
    expect(getSource('who-pp-pertussis-2015')?.url).toBe(
      'https://www.who.int/publications/i/item/WER9035',
    );

    const mrSia = getSource('who-bd-mr-sia-2026');
    const mrRohingya = getSource('who-bd-mr-sia-rohingya-2026');
    expect(mrSia?.verification).toBe('fetched-and-reviewed');
    expect(mrRohingya?.verification).toBe('fetched-and-reviewed');

    const hygiene = computeEvidenceHygiene('2026-12-30');
    const depthPillar = hygiene.pillars.find((p) => p.id === 'review-depth');
    if (depthPillar) {
      expect(depthPillar.points).toBe(depthPillar.maxPoints);
    } else {
      const fullTextPillar = hygiene.pillars.find((p) => /full[- ]text|review depth/i.test(p.label.en));
      expect(fullTextPillar?.points).toBe(fullTextPillar?.maxPoints);
    }
  });

  it('computes hygiene scorecard with zero blocking errors and transparent non-approval disclaimer', () => {
    const hygiene = computeEvidenceHygiene('2026-12-30');
    expect(hygiene.validatorReport.summary.errors).toBe(0);
    expect(hygiene.score).toBeGreaterThanOrEqual(70);
    expect(hygiene.score).toBeLessThanOrEqual(100);
    expect(['A', 'B', 'C', 'D']).toContain(hygiene.grade);
    expect(hygiene.pillars.reduce((s, p) => s + p.maxPoints, 0)).toBe(100);
    expect(hygiene.nonDocUrlActiveSourceCount).toBe(0);
    expect(hygiene.rejectedGuards).toBe(4);
  });

  it('builds enriched source audit rows accurately', () => {
    const claims = buildGovernedClaimCatalog('2026-12-30');
    const rows = buildSourceAuditList(claims, '2026-12-30');
    const pcvRow = rows.find((r) => r.source.id === 'who-pp-pcv-2025');
    expect(pcvRow?.health).toBe('current');
    expect(pcvRow?.linkedClaimCount).toBeGreaterThan(5);
    expect(pcvRow?.linkedConflictIds).toContain('C-005');

    const dghsGuard = rows.find((r) => r.source.id === 'dghs-homepage');
    expect(dghsGuard?.health).toBe('rejected-guard');
  });

  it('builds a sorted 5-year re-review watchlist and XSS-escaped printable HTML brief', () => {
    const watchlist = buildReReviewWatchlist('2026-12-30');
    expect(watchlist.length).toBeGreaterThan(5);
    for (let i = 1; i < watchlist.length; i += 1) {
      expect(watchlist[i].daysUntilDue).toBeGreaterThanOrEqual(watchlist[i - 1].daysUntilDue);
    }
    expect(watchlist.some((w) => w.status === 'overdue')).toBe(true);
    expect(watchlist.some((w) => w.status === 'current')).toBe(true);

    const hygiene = computeEvidenceHygiene('2026-12-30');
    const claims = buildGovernedClaimCatalog('2026-12-30');
    const poisonedConflict = {
      ...conflicts[0],
      status: 'unresolved' as const,
      title: { en: '<script>alert(1)</script> Poisoned Conflict', bn: 'টেস্ট' },
      requiredAction: 'Attach <img src=x onerror=alert(2)> primary circular',
    };
    const html = generatePrintableEvidenceBriefHtml(hygiene, claims, [poisonedConflict]);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('<img src=x onerror=alert(2)>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(2)&gt;');
    expect(html).toContain('Leave Blank Until Signed');
    expect(html).toContain('BMDC');
  });

  it('validates local conflict resolution drafts and blocks AI roles, homepages, http URLs, and invalid dates', () => {
    const ok = createConflictResolutionDraft({
      conflictId: 'C-006',
      primarySourceUrl: 'https://dghs.gov.bd/epi/circulars/2026-tcv-routine.pdf',
      effectiveDate: '2026-04-01',
      reviewerRole: 'Pediatric Specialist (Consultant)',
      rationale: 'Verified routine TCV schedule transition circular signed by EPI.',
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.draft.conflictId).toBe('C-006');
      expect(ok.draft.primarySourceUrl).toBe('https://dghs.gov.bd/epi/circulars/2026-tcv-routine.pdf');
    }

    expect(
      createConflictResolutionDraft({
        conflictId: 'C-006',
        primarySourceUrl: 'https://dghs.gov.bd/epi/circular.pdf',
        effectiveDate: '2026-04-01',
        reviewerRole: 'Gemini Bot Reviewer',
        rationale: 'Automated draft from LLM review.',
      }).ok,
    ).toBe(false);

    expect(
      createConflictResolutionDraft({
        conflictId: 'C-006',
        primarySourceUrl: 'https://dghs.gov.bd',
        effectiveDate: '2026-04-01',
        reviewerRole: 'Pediatric Specialist',
        rationale: 'Root homepage should be rejected.',
      }).ok,
    ).toBe(false);

    expect(
      createConflictResolutionDraft({
        conflictId: 'C-006',
        primarySourceUrl: 'http://dghs.gov.bd/epi/circular.pdf',
        effectiveDate: '2026-04-01',
        reviewerRole: 'Pediatric Specialist',
        rationale: 'Plain HTTP URL should be rejected.',
      }).ok,
    ).toBe(false);

    expect(
      createConflictResolutionDraft({
        conflictId: 'C-006',
        primarySourceUrl: 'https://dghs.gov.bd/epi/circular.pdf',
        effectiveDate: '2026-13-45',
        reviewerRole: 'Pediatric Specialist',
        rationale: 'Invalid calendar date should fail.',
      }).ok,
    ).toBe(false);

    expect(
      createConflictResolutionDraft({
        conflictId: 'C-006',
        primarySourceUrl: 'https://dghs.gov.bd/epi/circular.pdf',
        effectiveDate: '2026-04-01',
        reviewerRole: 'Pediatric Specialist',
        rationale: 'Too short',
      }).ok,
    ).toBe(false);
  });

  it('round-trips valid human overrides while strictly blocking AI/automated VERIFIED imports', () => {
    const valid = createReviewDecision({
      claimId: 'CLM-bcg-dosing-1',
      status: 'PENDING_REVIEW',
      reviewerRole: 'Consultant Pediatrician (role placeholder)',
      actorType: 'human-clinical-reviewer',
      reviewedAt: '2026-12-30',
      notes: 'Awaiting DGHS circular PDF.',
    });
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const exported = exportReviewOverridesJson({
      [valid.override.claimId]: valid.override,
    });
    const parsed = JSON.parse(exported) as {
      overrides: Record<string, unknown>;
    };
    // Inject two tampered AI approval attempts
    parsed.overrides['CLM-tcv-dosing-1'] = {
      claimId: 'CLM-tcv-dosing-1',
      status: 'VERIFIED',
      reviewerRole: 'Pediatric Reviewer',
      actorType: 'ai-model',
      reviewedAt: '2026-12-30',
      notes: 'Tampered AI approval',
    };
    parsed.overrides['CLM-mr-dosing-1'] = {
      claimId: 'CLM-mr-dosing-1',
      status: 'VERIFIED',
      reviewerRole: 'Gemini Assistant Reviewer',
      actorType: 'human-clinical-reviewer',
      reviewedAt: '2026-12-30',
      notes: 'Tampered role approval',
    };

    const imported = importReviewOverridesJson(JSON.stringify(parsed));
    expect(imported.imported).toBe(1);
    expect(imported.rejected).toBe(2);
    expect(imported.overrides['CLM-bcg-dosing-1']).toBeDefined();
    expect(imported.overrides['CLM-tcv-dosing-1']).toBeUndefined();
    expect(imported.overrides['CLM-mr-dosing-1']).toBeUndefined();

    const afterDelete = deleteReviewOverride(
      { 'CLM-bcg-dosing-1': valid.override, 'CLM-other': { ...valid.override, claimId: 'CLM-other' } },
      'CLM-bcg-dosing-1',
    );
    expect(afterDelete['CLM-bcg-dosing-1']).toBeUndefined();
    expect(afterDelete['CLM-other']).toBeDefined();
  });

  it('exports blank clinician sign-off packets and conflict briefs with zero fabricated signatures', () => {
    const claims = buildGovernedClaimCatalog('2026-12-30');
    const md = generateClinicianSignOffPacketMarkdown(claims, '2026-12-30');
    expect(md).toContain('Leave Blank Until Signed by a Qualified Human Clinician');
    expect(md).toContain('C-005');
    expect(md).toContain('C-006');
    expect(md).toContain('BMDC');

    const csv = generateClinicianSignOffCsv(claims);
    const lines = csv.split('\n');
    expect(lines[0]).toContain('Clinician_Decision');
    expect(lines[1]).toContain(',YES,'); // BD routine EPI sorted first

    const c006 = conflicts.find((c) => c.id === 'C-006');
    expect(c006).toBeDefined();
    if (c006) {
      const brief = buildConflictBriefMarkdown(c006);
      expect(brief).toContain('Conflict Review Brief — C-006');
      expect(brief).toContain('dghs.gov.bd');
    }
  });
});
