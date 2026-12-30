import { describe, expect, it } from 'vitest';
import {
  canonicalJson,
  createVerifiedBackupEnvelope,
  verifyBackupText,
} from '../lib/backupIntegrity';
import {
  DEFAULT_DEMO_ORG,
  DEFAULT_DEMO_WORKER,
  registerHousehold,
  type CommunityFollowUpTask,
  type HouseholdRecord,
} from '../lib/communityOutreach';
import {
  buildReminderMessage,
  buildSmsUri,
  buildWhatsAppUri,
  estimateSmsSegments,
  normalizeBdPhone,
} from '../lib/directMessaging';
import {
  buildLocalityMicroplan,
  findPotentialDuplicateHouseholds,
  nameSimilarity,
  parseHouseholdCsv,
  SAMPLE_HOUSEHOLD_CSV,
} from '../lib/outreachMicroplan';
import { auditFamilyRecords, auditProfileRecords } from '../lib/recordQualityAuditor';
import type { Profile, VaccinationEvent } from '../types';

function makeEvent(overrides: Partial<VaccinationEvent> & Pick<VaccinationEvent, 'id' | 'vaccineId' | 'date'>): VaccinationEvent {
  return {
    profileId: 'prof-1',
    scheduleVersion: '2026-01',
    seriesId: `${overrides.vaccineId}@2026-01`,
    doseNumber: 1,
    scheduledDoseId: null,
    createdAt: `${overrides.date}T10:00:00.000Z`,
    provenance: 'manual',
    ...overrides,
  };
}

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'prof-1',
    name: 'Amina',
    dateOfBirth: '2026-01-10',
    relationship: 'child',
    gender: 'female',
    records: {},
    events: [],
    createdAt: '2026-01-10T00:00:00.000Z',
    updatedAt: '2026-01-10T00:00:00.000Z',
    ...overrides,
  };
}

function makeHousehold(childName: string, dob: string, locality: string, cardRef = ''): HouseholdRecord {
  const res = registerHousehold({
    orgId: DEFAULT_DEMO_ORG,
    assignedWorkerId: DEFAULT_DEMO_WORKER,
    locality,
    preferredLanguage: 'bn',
    guardianLabel: 'Parent',
    guardianContact: '01711000111',
    consent: {
      enrolmentConsent: true,
      contactConsent: true,
      dataSharingConsent: false,
      smsOptIn: false,
      voiceOptIn: false,
      whatsappOptIn: false,
      consentAt: '2026-09-01T00:00:00.000Z',
    },
    childPreferredName: childName,
    childDateOfBirth: dob,
    hasEpiCard: Boolean(cardRef),
    epiCardRef: cardRef,
    historyProvenance: cardRef ? 'official_card_verified' : 'unknown',
    isDraft: false,
    isDemo: false,
  });
  if (!res.household) throw new Error(res.error ?? 'Failed to construct household fixture');
  return res.household;
}

describe('directMessaging', () => {
  it('classifies English SMS as GSM-7 (160/153) and Bangla SMS as UCS-2 (70/67)', () => {
    const enShort = estimateSmsSegments('A'.repeat(160));
    expect(enShort.encoding).toBe('GSM-7');
    expect(enShort.segments).toBe(1);
    expect(enShort.remainingInSegment).toBe(0);

    const enLong = estimateSmsSegments('A'.repeat(161));
    expect(enLong.encoding).toBe('GSM-7');
    expect(enLong.segments).toBe(2);

    const bnShort = estimateSmsSegments('টিকা রিমাইন্ডার');
    expect(bnShort.encoding).toBe('UCS-2');
    expect(bnShort.segments).toBe(1);
    expect(bnShort.charsPerSegment).toBe(70);

    const bnLong = estimateSmsSegments('ক'.repeat(71));
    expect(bnLong.encoding).toBe('UCS-2');
    expect(bnLong.segments).toBe(2);
    expect(bnLong.charsPerSegment).toBe(67);
  });

  it('normalizes Bangladesh phone numbers including Bengali digits', () => {
    expect(normalizeBdPhone('01711-000111')).toBe('8801711000111');
    expect(normalizeBdPhone('+880 1812 345678')).toBe('8801812345678');
    expect(normalizeBdPhone('০১৭১১০০০১১১')).toBe('8801711000111');
    expect(normalizeBdPhone('1913000333')).toBe('8801913000333');
    expect(normalizeBdPhone('01111000111')).toBeNull();
    expect(normalizeBdPhone('')).toBeNull();
  });

  it('omits child name when privacy-safe mode is enabled and builds valid URIs', () => {
    const safeMsg = buildReminderMessage({
      language: 'en',
      kind: 'upcoming',
      recipientLabel: 'Secret Child Name',
      doseLabel: 'Penta-1',
      dueDate: '2026-12-30',
      includePrivacySafeOnly: true,
    });
    expect(safeMsg).not.toContain('Secret Child Name');
    expect(safeMsg).toContain('16263');

    const namedMsg = buildReminderMessage({
      language: 'bn',
      kind: 'overdue',
      recipientLabel: 'আমিনা',
      doseLabel: 'MR-1',
      dueDate: '2026-11-01',
      includePrivacySafeOnly: false,
    });
    expect(namedMsg).toContain('আমিনা');
    expect(namedMsg).toContain('১৬২৬৩');

    expect(buildSmsUri(safeMsg, '01711000111')).toMatch(/^sms:\+8801711000111\?body=/);
    expect(buildWhatsAppUri(safeMsg, '01711000111')).toMatch(/^https:\/\/wa\.me\/8801711000111\?text=/);
  });
});

describe('recordQualityAuditor', () => {
  it('returns score 100 for a clean profile with complete metadata', () => {
    const profile = makeProfile({
      events: [
        makeEvent({
          id: 'ev-1',
          vaccineId: 'bcg',
          doseNumber: 1,
          date: '2026-01-12',
          centre: 'Dhaka Medical EPI',
          batch: 'BCG-2026A',
        }),
        makeEvent({
          id: 'ev-2',
          vaccineId: 'penta',
          doseNumber: 1,
          date: '2026-02-22',
          centre: 'Dhaka Medical EPI',
          batch: 'PNT-2026B',
        }),
      ],
    });
    const summary = auditProfileRecords(profile, '2026-12-27');
    expect(summary.score).toBe(100);
    expect(summary.issues).toHaveLength(0);
  });

  it('flags date before DOB, future date, duplicates, chronology inversion, and unknown dose', () => {
    const profile = makeProfile({
      events: [
        makeEvent({
          id: 'e1',
          vaccineId: 'bcg',
          doseNumber: 1,
          date: '2025-12-31',
          centre: '',
          batch: '',
        }),
        makeEvent({
          id: 'e2',
          vaccineId: 'mr',
          doseNumber: 1,
          date: '2027-02-01',
          centre: 'Clinic A',
          batch: 'MR-1',
        }),
        makeEvent({
          id: 'e3',
          vaccineId: 'penta',
          doseNumber: 1,
          date: '2026-03-01',
          centre: 'Clinic A',
          batch: 'P1',
        }),
        makeEvent({
          id: 'e4',
          vaccineId: 'penta',
          doseNumber: 1,
          date: '2026-03-02',
          centre: 'Clinic A',
          batch: 'P1',
        }),
        makeEvent({
          id: 'e5',
          vaccineId: 'penta',
          doseNumber: 2,
          date: '2026-02-20',
          centre: 'Clinic A',
          batch: 'P2',
        }),
        makeEvent({
          id: 'e6',
          vaccineId: 'opv',
          doseNumber: null,
          date: '2026-02-25',
          centre: 'Clinic A',
          batch: 'OPV',
          needsReview: true,
        }),
      ],
    });

    const report = auditFamilyRecords([profile], '2026-12-27');
    const codes = new Set(report.issues.map((i) => i.code));
    expect(codes.has('date_before_dob')).toBe(true);
    expect(codes.has('future_date')).toBe(true);
    expect(codes.has('duplicate_dose_slot')).toBe(true);
    expect(codes.has('chronology_inversion')).toBe(true);
    expect(codes.has('unknown_dose_number')).toBe(true);
    expect(codes.has('needs_review_flag')).toBe(true);
    expect(report.criticalCount).toBe(2);
    expect(report.overallScore).toBeLessThan(100);
  });
});

describe('outreachMicroplan', () => {
  it('detects exact card ref and fuzzy name+locality duplicates across household children', () => {
    const existing = [
      makeHousehold('Amina Khatun', '2026-08-15', 'Mirpur Ward 11', 'EPI-MP-001'),
    ];

    expect(nameSimilarity('Amina Khatun', 'Amina Khatoon')).toBeGreaterThan(0.8);

    const exactCard = findPotentialDuplicateHouseholds(
      { childPreferredName: 'Different Name', epiCardRef: 'epi-mp-001' },
      existing,
    );
    expect(exactCard?.reason).toBe('exact_card_ref');

    const fuzzy = findPotentialDuplicateHouseholds(
      { childPreferredName: 'Amina Khatoon', locality: 'Mirpur Ward 11' },
      existing,
    );
    expect(fuzzy?.reason).toBe('fuzzy_name_and_locality');
  });

  it('parses RFC-4180 CSV rows, validates phones, and flags duplicates', () => {
    const existing = [
      makeHousehold('Amina Khatun', '2026-08-15', 'Mirpur Ward 11', 'EPI-MP-001'),
    ];
    const parsed = parseHouseholdCsv(SAMPLE_HOUSEHOLD_CSV, existing);
    expect(parsed.headerError).toBeNull();
    expect(parsed.rows).toHaveLength(3);
    expect(parsed.rows[0].duplicate?.reason).toBe('exact_card_ref');
    expect(parsed.rows[1].error).toBeNull();

    const bad = parseHouseholdCsv('child_name,phone\n"Rahman, Jr.",12345', []);
    expect(bad.rows[0].childPreferredName).toBe('Rahman, Jr.');
    expect(bad.rows[0].error).toMatch(/valid Bangladesh mobile/i);

    const missingCol = parseHouseholdCsv('locality,phone\nMirpur,01711000111', []);
    expect(missingCol.headerError).toMatch(/child_name/i);
  });

  it('ranks localities by priority score and applies 10% operational buffer', () => {
    const h1 = makeHousehold('Amina', '2026-01-01', 'Ward 1', 'C-1');
    const h2 = makeHousehold('Rafi', '2026-01-01', 'Ward 2', '');
    const tasks: CommunityFollowUpTask[] = [
      {
        id: 't1',
        dedupeKey: 'k1',
        orgId: h1.orgId,
        householdId: h1.id,
        childId: h1.children[0].id,
        childName: 'Amina',
        antigenId: 'penta',
        doseLabel: 'Penta-1',
        taskType: 'potentially_overdue',
        status: 'pending',
        dueDate: '2026-05-01',
        visitScheduledFor: null,
        assignedWorkerId: h1.assignedWorkerId,
        contactAttempts: [],
        reminderDisplayedCount: 0,
        outcome: '',
        verificationSource: 'unknown',
        createdAt: '2026-05-01T00:00:00.000Z',
        updatedAt: '2026-05-01T00:00:00.000Z',
        completedAt: null,
        isDemo: false,
        version: 1,
      },
      {
        id: 't2',
        dedupeKey: 'k2',
        orgId: h2.orgId,
        householdId: h2.id,
        childId: h2.children[0].id,
        childName: 'Rafi',
        antigenId: 'mr',
        doseLabel: 'MR-1',
        taskType: 'upcoming_reminder',
        status: 'pending',
        dueDate: '2027-01-10',
        visitScheduledFor: null,
        assignedWorkerId: h2.assignedWorkerId,
        contactAttempts: [],
        reminderDisplayedCount: 0,
        outcome: '',
        verificationSource: 'unknown',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        completedAt: null,
        isDemo: false,
        version: 1,
      },
    ];

    const plan = buildLocalityMicroplan([h1, h2], tasks, '2026-12-27');
    expect(plan).toHaveLength(2);
    // Ward 1 has overdue (3) + open (1) = 4; Ward 2 has open (1) + missing card (2) = 3
    expect(plan[0].locality).toBe('Ward 1');
    expect(plan[0].priorityScore).toBe(4);
    expect(plan[0].estimatedDoseUnits).toBe(2); // Math.ceil(1 * 1.1)
    expect(plan[1].locality).toBe('Ward 2');
    expect(plan[1].priorityScore).toBe(3);
  });
});

describe('backupIntegrity', () => {
  it('produces order-independent canonical JSON', () => {
    expect(canonicalJson({ b: 1, a: { y: 2, x: 3 } })).toBe(
      canonicalJson({ a: { x: 3, y: 2 }, b: 1 }),
    );
  });

  it('verifies valid SHA-256 signed envelopes, catches tampering, and accepts legacy unsigned backups', () => {
    const profile = makeProfile({
      events: [
        makeEvent({
          id: 'ev-1',
          vaccineId: 'bcg',
          doseNumber: 1,
          date: '2026-01-12',
          centre: 'EPI',
          batch: 'B1',
        }),
      ],
    });
    const env = createVerifiedBackupEnvelope([profile]);
    const valid = verifyBackupText(JSON.stringify(env));
    expect(valid.valid).toBe(true);
    expect(valid.hasChecksum).toBe(true);
    expect(valid.profileCount).toBe(1);
    expect(valid.doseCount).toBe(1);

    const tamperedEnv = structuredClone(env);
    tamperedEnv.payload.profiles[0].name = 'Altered Name';
    const tampered = verifyBackupText(JSON.stringify(tamperedEnv));
    expect(tampered.valid).toBe(false);
    expect(tampered.hasChecksum).toBe(true);
    expect(tampered.reason).toMatch(/mismatch/i);

    const legacy = verifyBackupText(JSON.stringify(env.payload));
    expect(legacy.valid).toBe(true);
    expect(legacy.hasChecksum).toBe(false);
    expect(legacy.profileCount).toBe(1);
  });
});
