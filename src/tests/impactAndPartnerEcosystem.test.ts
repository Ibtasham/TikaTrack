import { describe, expect, it } from 'vitest';
import {
  addPilotEvaluation,
  buildPublicImpactReport,
  computeEvidenceBreakdown,
  computeGeographicEquity,
  computeImpactKpis,
  createDemoImpactEvents,
  createImpactEvent,
  deriveImpactEventsFromOutreach,
  filterEventsByEnvironment,
} from '../lib/impactIntelligence';
import { createDemoOutreachDataset } from '../lib/communityOutreach';
import {
  addPartnerProspect,
  calculatePricingScenario,
  canAccessOrgRecord,
  canManageOrgStaff,
  DEFAULT_PRICING_ASSUMPTIONS,
  defaultLocalPartnerOrg,
  inviteStaffMember,
  setStaffStatus,
  validatePartnerDemoRequest,
} from '../lib/partnerEcosystem';

describe('C3 — Impact Intelligence & Measurement', () => {
  it('strictly separates synthetic demo events from real pilot calculations', () => {
    const demoEvents = createDemoImpactEvents();
    const realEvent = createImpactEvent({
      eventType: 'child_enrolled',
      relatedRecordId: 'real-child-1',
      actorRole: 'community_worker',
      source: 'community_outreach',
      location: { district: 'Rajshahi', setting: 'rural' },
      isDemo: false,
    });
    const combined = [...demoEvents, realEvent];

    const realOnly = filterEventsByEnvironment(combined, 'real_pilot');
    expect(realOnly).toHaveLength(1);
    expect(realOnly[0].relatedRecordId).toBe('real-child-1');

    const demoOnly = filterEventsByEnvironment(combined, 'demo_synthetic');
    expect(demoOnly.every((e) => e.isDemo)).toBe(true);
    expect(demoOnly.length).toBeGreaterThanOrEqual(12);
  });

  it('tracks four distinct verification levels separately without collapsing them', () => {
    const demoEvents = createDemoImpactEvents();
    const breakdown = computeEvidenceBreakdown(demoEvents, 'demo_synthetic');
    expect(breakdown.caregiverReported).toBeGreaterThan(0);
    expect(breakdown.workerRecorded).toBeGreaterThan(0);
    expect(breakdown.cardReviewed).toBeGreaterThan(0);
    expect(breakdown.partnerConfirmed).toBeGreaterThan(0);
    expect(computeEvidenceBreakdown(demoEvents, 'real_pilot')).toEqual({
      caregiverReported: 0,
      workerRecorded: 0,
      cardReviewed: 0,
      partnerConfirmed: 0,
    });
  });

  it('computes all 6 KPIs with formulas, rules, and limitations', () => {
    const demo = createDemoOutreachDataset('2026-12-26');
    const derived = deriveImpactEventsFromOutreach(demo.households, demo.tasks);
    const kpis = computeImpactKpis({
      events: derived,
      tasks: demo.tasks,
      households: demo.households,
      env: 'demo_synthetic',
      periodLabel: '2026-12 Test',
    });
    expect(kpis).toHaveLength(6);
    for (const kpi of kpis) {
      expect(kpi.formula.length).toBeGreaterThan(5);
      expect(kpi.verificationRule.length).toBeGreaterThan(5);
      expect(kpi.limitation.length).toBeGreaterThan(5);
      expect(kpi.period).toBe('2026-12 Test');
    }
  });

  it('suppresses geographic equity cells below k-anonymity floor (<5 children)', () => {
    const smallEvents = [
      createImpactEvent({
        eventType: 'child_enrolled',
        relatedRecordId: 'c1',
        actorRole: 'community_worker',
        source: 'community_outreach',
        location: { district: 'Bandarban', setting: 'rural' },
        isDemo: false,
      }),
      createImpactEvent({
        eventType: 'child_enrolled',
        relatedRecordId: 'c2',
        actorRole: 'community_worker',
        source: 'community_outreach',
        location: { district: 'Bandarban', setting: 'rural' },
        isDemo: false,
      }),
    ];
    const equity = computeGeographicEquity(smallEvents, 'real_pilot');
    expect(equity).toHaveLength(1);
    expect(equity[0].suppressed).toBe(true);
    expect(equity[0].enrolledChildren).toBe(0);

    // Demo dataset has 6 children per district — should not be suppressed.
    const demoEquity = computeGeographicEquity(createDemoImpactEvents(), 'demo_synthetic');
    expect(demoEquity.every((r) => !r.suppressed && r.enrolledChildren === 6)).toBe(true);
  });

  it('enforces required fields and non-causal note on pilot evaluation records', () => {
    const bad = addPilotEvaluation([], {
      cohortPeriod: '',
      interventionDurationWeeks: 8,
      baselineObservation: '',
      followUpObservation: '',
      operationalContext: '',
      sampleSize: 0,
    });
    expect(bad.error).not.toBeNull();

    const good = addPilotEvaluation([], {
      cohortPeriod: 'Q1 2027',
      interventionDurationWeeks: 12,
      baselineObservation: 'Baseline noted',
      followUpObservation: 'Follow-up noted',
      operationalContext: 'Winter campaign overlapped',
      sampleSize: 20,
    });
    expect(good.error).toBeNull();
    expect(good.records[0].limitationsNote).toMatch(/does NOT establish causation/i);
  });

  it('generates a zero-PII public aggregated report', () => {
    const demoEvents = createDemoImpactEvents();
    const report = buildPublicImpactReport({
      events: demoEvents,
      tasks: [],
      households: [],
      env: 'demo_synthetic',
      reportingPeriod: '2026-Q4',
    });
    expect(report.containsPii).toBe(false);
    expect(report.sdgAlignment).toContain('SDG 3');
    expect(report.limitations.length).toBeGreaterThanOrEqual(2);
    expect(report.sampleSizeChildren).toBe(12);
  });
});

describe('C4 — Commercial Partner Ecosystem', () => {
  it('enforces tenant isolation, admin RBAC, suspension, and audit trail', () => {
    const org = defaultLocalPartnerOrg();
    const admin = org.members[0];
    const otherOrgAdmin = { orgId: 'other-org', role: 'org_admin' as const, status: 'active' as const };
    const clinician = { orgId: org.id, role: 'clinician' as const, status: 'active' as const };

    expect(canAccessOrgRecord(admin, org.id)).toBe(true);
    expect(canAccessOrgRecord(otherOrgAdmin, org.id)).toBe(false);
    expect(canManageOrgStaff(clinician, org.id)).toBe(false);

    const invited = inviteStaffMember(org, admin, {
      name: 'Nurse A',
      email: 'nurse@clinic.org',
      role: 'clinician',
    });
    expect(invited.error).toBeNull();
    const nurse = invited.org.members.find((m) => m.email === 'nurse@clinic.org')!;
    expect(invited.org.auditLog[0].action).toBe('staff_invited');

    // Admin cannot suspend self
    const selfSuspend = setStaffStatus(invited.org, admin, admin.id, 'suspended');
    expect(selfSuspend.error).toMatch(/own active session/i);

    // Admin can suspend nurse and suspended nurse loses access
    const suspended = setStaffStatus(invited.org, admin, nurse.id, 'suspended');
    expect(suspended.error).toBeNull();
    const updatedNurse = suspended.org.members.find((m) => m.id === nurse.id)!;
    expect(canAccessOrgRecord(updatedNurse, org.id)).toBe(false);
    expect(suspended.org.auditLog[0].action).toBe('staff_suspended');
  });

  it('calculates scenario unit economics accurately and marks as scenario projection', () => {
    const result = calculatePricingScenario(DEFAULT_PRICING_ASSUMPTIONS);
    expect(result.isScenarioProjection).toBe(true);
    // 10*25 + 40*2 + 2500*0.05 = 250 + 80 + 125 = 455
    expect(result.mrrUsd).toBe(455);
    expect(result.arrUsd).toBe(5460);
    // variable = 2500 * 0.02 = 50; total = 60 + 220 + 50 = 330
    expect(result.variableOperatingCostUsd).toBe(50);
    expect(result.totalMonthlyCostUsd).toBe(330);
    expect(result.grossProfitMonthlyUsd).toBe(125);
    expect(result.breakEvenOrganizations).toBeGreaterThan(0);
    expect(result.estimatedUpfrontCashRequirementUsd).toBe(280 * 3 + 10 * 40);
  });

  it('keeps prospect pipeline empty-first and validates demo request privacy consent', () => {
    expect(addPartnerProspect([], {
      organization: '   ',
      prospectType: 'private_clinic',
      contactStatus: 'not_contacted',
      interviewCompleted: false,
      productInterest: 'unknown',
      willingnessToPay: '',
      mainObjections: '',
      nextAction: '',
    }).error).not.toBeNull();

    expect(
      validatePartnerDemoRequest({
        organizationName: 'Test Clinic',
        organizationType: 'private_clinic',
        contactName: 'Dr. Test',
        contactEmail: 'dr@test.org',
        privacyConsent: false,
      }),
    ).toMatch(/consent/i);

    expect(
      validatePartnerDemoRequest({
        organizationName: 'Test Clinic',
        organizationType: 'private_clinic',
        contactName: 'Dr. Test',
        contactEmail: 'invalid-email',
        privacyConsent: true,
      }),
    ).toMatch(/email/i);

    expect(
      validatePartnerDemoRequest({
        organizationName: 'Test Clinic',
        organizationType: 'private_clinic',
        contactName: 'Dr. Test',
        contactEmail: 'dr@test.org',
        privacyConsent: true,
      }),
    ).toBeNull();
  });
});
