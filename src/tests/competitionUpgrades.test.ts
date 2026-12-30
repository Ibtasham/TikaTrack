import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DEMO_ORG,
  DEFAULT_DEMO_WORKER,
  registerHousehold,
  type CommunityFollowUpTask,
} from '../lib/communityOutreach';
import {
  BANGLADESH_BARRIER_PLAYBOOKS,
  buildPriorityFollowUpQueue,
  scoreOperationalTaskRisk,
} from '../lib/dropoutRisk';
import {
  buildDhis2AggregateCsvRows,
  buildFhirR4ImmunizationBundle,
} from '../lib/fhirExport';
import { createImpactEvent, type ImpactActivityEvent } from '../lib/impactIntelligence';
import {
  computeBreakEvenCurve,
  computeUnitEconomics,
  HULT_MILLION_ALLOCATION,
  SCENARIO_PRESETS,
} from '../lib/unitEconomics';
import type { Profile } from '../types';

describe('unitEconomics', () => {
  it('allocates the $1M seed plan across exactly $1,000,000 and 100%', () => {
    const totalUsd = HULT_MILLION_ALLOCATION.reduce((s, t) => s + t.amountUsd, 0);
    const totalPct = HULT_MILLION_ALLOCATION.reduce((s, t) => s + t.sharePct, 0);
    expect(totalUsd).toBe(1_000_000);
    expect(totalPct).toBe(100);
    for (const tranche of HULT_MILLION_ALLOCATION) {
      expect(tranche.milestoneGate.en.length).toBeGreaterThan(10);
      expect(tranche.milestoneGate.bn.length).toBeGreaterThan(10);
    }
  });

  it('computes subsidy impact and profitability across scenario presets', () => {
    const zeroSubsidy = computeUnitEconomics({
      ...SCENARIO_PRESETS.sustainable.inputs,
      csrSubsidySharePct: 0,
    });
    const fullSubsidy = computeUnitEconomics({
      ...SCENARIO_PRESETS.sustainable.inputs,
      csrSubsidySharePct: 100,
    });

    expect(fullSubsidy.netMonthlySmsCostUsd).toBe(0);
    expect(fullSubsidy.monthlyContributionMarginUsd).toBeGreaterThan(
      zeroSubsidy.monthlyContributionMarginUsd,
    );
    expect(zeroSubsidy.annualizedRevenueUsd).toBe(zeroSubsidy.monthlyGrossRevenueUsd * 12);
    expect(computeUnitEconomics(SCENARIO_PRESETS.sustainable.inputs).isProfitable).toBe(true);
    expect(computeUnitEconomics(SCENARIO_PRESETS.conservative.inputs).isProfitable).toBe(false);
  });

  it('builds a 24-month break-even ramp curve with increasing reached families', () => {
    const curve = computeBreakEvenCurve(SCENARIO_PRESETS.sustainable.inputs, 24);
    expect(curve).toHaveLength(24);
    expect(curve[17].familiesReached).toBeGreaterThan(curve[0].familiesReached);
    expect(curve[23].revenueUsd).toBeGreaterThan(curve[0].revenueUsd);
  });
});

describe('dropoutRisk', () => {
  it('scores high-risk tasks transparently with operational factors only', () => {
    const hhRes = registerHousehold({
      orgId: DEFAULT_DEMO_ORG,
      assignedWorkerId: DEFAULT_DEMO_WORKER,
      locality: 'Korail Block B',
      preferredLanguage: 'bn',
      guardianLabel: 'Guardian',
      guardianContact: '',
      consent: {
        enrolmentConsent: true,
        contactConsent: false,
        dataSharingConsent: false,
        smsOptIn: false,
        voiceOptIn: false,
        whatsappOptIn: false,
        consentAt: '2026-08-01T00:00:00.000Z',
      },
      childPreferredName: 'Child X',
      childDateOfBirth: '2026-01-01',
      hasEpiCard: false,
      epiCardRef: '',
      historyProvenance: 'unknown',
      isDraft: false,
      isDemo: false,
    });
    const hh = hhRes.household!;
    const highRiskTask: CommunityFollowUpTask = {
      id: 't-high',
      dedupeKey: 'k-high',
      orgId: hh.orgId,
      householdId: hh.id,
      childId: hh.children[0].id,
      childName: 'Child X',
      antigenId: 'penta',
      doseLabel: 'Penta-2',
      taskType: 'record_verification',
      status: 'unable_to_contact',
      dueDate: '2026-10-01',
      visitScheduledFor: null,
      assignedWorkerId: hh.assignedWorkerId,
      contactAttempts: [
        {
          id: 'a1',
          channel: 'call',
          status: 'unable_to_contact',
          note: '',
          recordedAt: '2026-10-10T00:00:00.000Z',
          recordedBy: 'chw-1',
        },
        {
          id: 'a2',
          channel: 'sms',
          status: 'contact_attempted',
          note: '',
          recordedAt: '2026-10-15T00:00:00.000Z',
          recordedBy: 'chw-1',
        },
      ],
      reminderDisplayedCount: 1,
      outcome: '',
      verificationSource: 'unknown',
      createdAt: '2026-10-01T00:00:00.000Z',
      updatedAt: '2026-10-15T00:00:00.000Z',
      completedAt: null,
      isDemo: false,
      version: 1,
    };

    const doneTask: CommunityFollowUpTask = {
      ...highRiskTask,
      id: 't-done',
      status: 'completed',
      completedAt: '2026-11-01T00:00:00.000Z',
    };

    const assessment = scoreOperationalTaskRisk(highRiskTask, hh, '2026-12-30');
    expect(assessment.tier).toBe('priority');
    expect(assessment.score).toBe(100);
    expect(assessment.factors.some((f) => f.code === 'no_epi_card')).toBe(true);
    expect(assessment.factors.some((f) => f.code === 'no_phone_consent')).toBe(true);

    const queue = buildPriorityFollowUpQueue([doneTask, highRiskTask], [hh], '2026-12-30');
    expect(queue).toHaveLength(1);
    expect(queue[0].taskId).toBe('t-high');

    expect(BANGLADESH_BARRIER_PLAYBOOKS.length).toBeGreaterThanOrEqual(7);
  });
});

describe('fhirExport', () => {
  it('pseudonymizes patient identity and includes draft governance tag in HL7 FHIR R4 Bundle', () => {
    const profile: Profile = {
      id: 'raw-profile-secret-id',
      name: 'Confidential Child Name',
      dateOfBirth: '2026-04-19',
      gender: 'female',
      records: {},
      events: [
        {
          id: 'ev-secret-1',
          profileId: 'raw-profile-secret-id',
          vaccineId: 'bcg',
          scheduleVersion: '2026-01',
          seriesId: 'bcg@2026-01',
          doseNumber: 1,
          scheduledDoseId: null,
          date: '2026-04-21',
          centre: 'Dhaka EPI Desk',
          batch: 'BCG-99',
          createdAt: '2026-04-21T00:00:00.000Z',
          provenance: 'verified',
        },
      ],
    };

    const bundle = buildFhirR4ImmunizationBundle([profile]);
    const serialized = JSON.stringify(bundle);
    expect(bundle.resourceType).toBe('Bundle');
    expect(bundle.total).toBe(2);
    expect(serialized).not.toContain('Confidential Child Name');
    expect(serialized).not.toContain('2026-04-19'); // day suppressed
    expect(serialized).toContain('2026-04'); // month retained
    expect(serialized).toContain('http://hl7.org/fhir/sid/cvx');
    expect(serialized).toContain('draft-not-certified');

    const namedBundle = buildFhirR4ImmunizationBundle([profile], { pseudonymize: false });
    expect(JSON.stringify(namedBundle)).toContain('Confidential Child Name');
  });

  it('suppresses DHIS2 aggregate district counts below k=5 and excludes demo events by default', () => {
    const events: ImpactActivityEvent[] = [];
    // 3 real children in Sylhet (<5 -> suppressed)
    for (let i = 0; i < 3; i += 1) {
      events.push(
        createImpactEvent({
          eventType: 'child_enrolled',
          relatedRecordId: `syl-${i}`,
          actorRole: 'community_worker',
          source: 'community_outreach',
          location: { district: 'Sylhet', setting: 'urban' },
          isDemo: false,
        }),
      );
    }
    // 6 real children in Dhaka (>=5 -> reported)
    for (let i = 0; i < 6; i += 1) {
      events.push(
        createImpactEvent({
          eventType: 'child_enrolled',
          relatedRecordId: `dhk-${i}`,
          actorRole: 'community_worker',
          source: 'community_outreach',
          location: { district: 'Dhaka', setting: 'urban' },
          isDemo: false,
        }),
      );
    }
    // 2 demo children in Khulna (excluded by default)
    for (let i = 0; i < 2; i += 1) {
      events.push(
        createImpactEvent({
          eventType: 'child_enrolled',
          relatedRecordId: `khl-${i}`,
          actorRole: 'community_worker',
          source: 'demo_seed',
          location: { district: 'Khulna', setting: 'peri_urban' },
          isDemo: true,
        }),
      );
    }

    const rows = buildDhis2AggregateCsvRows(events, { period: '202612' });
    expect(rows).toHaveLength(2);
    const dhaka = rows.find((r) => r.orgUnit === 'Dhaka');
    const sylhet = rows.find((r) => r.orgUnit === 'Sylhet');
    expect(dhaka?.childrenEnrolled).toBe(6);
    expect(dhaka?.suppressionApplied).toBe('NO');
    expect(sylhet?.childrenEnrolled).toBe('<5 (suppressed)');
    expect(sylhet?.suppressionApplied).toBe('YES');
  });
});
