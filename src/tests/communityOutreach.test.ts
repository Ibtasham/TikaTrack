import { describe, expect, it } from 'vitest';
import {
  assessVaccinationHistory,
  buildPrivacySafePairingPayload,
  canAccessTask,
  canCreatePairingCode,
  canReadHousehold,
  canViewOrgMetrics,
  canWriteHousehold,
  computeOutreachMetrics,
  createDemoOutreachDataset,
  createFamilyPairingCode,
  createFollowUpTask,
  DEFAULT_DEMO_ORG,
  DEFAULT_DEMO_WORKER,
  enqueueSyncOperation,
  filterAuthorizedHouseholds,
  filterAuthorizedTasks,
  logFollowUpContact,
  makeTaskDedupeKey,
  markSyncItemFailed,
  recordReminderDisplayed,
  redeemFamilyPairingCode,
  registerHousehold,
  resolveTaskConflict,
  retryFailedSyncItems,
  type CommunityFollowUpTask,
  type HouseholdConsent,
  type HouseholdRecord,
  type OutreachPrincipal,
} from '../lib/communityOutreach';
import { buildPrivacySafeReminderBody } from '../lib/notificationProvider';

const fullConsent: HouseholdConsent = {
  enrolmentConsent: true,
  contactConsent: true,
  dataSharingConsent: true,
  smsOptIn: true,
  voiceOptIn: false,
  whatsappOptIn: false,
  consentAt: '2026-12-01T00:00:00.000Z',
};

const workerA: OutreachPrincipal = {
  uid: 'chw-a',
  displayName: 'CHW A',
  role: 'community_worker',
  orgId: 'org-1',
};

const workerB: OutreachPrincipal = {
  uid: 'chw-b',
  displayName: 'CHW B',
  role: 'community_worker',
  orgId: 'org-1',
};

const adminOrg1: OutreachPrincipal = {
  uid: 'admin-1',
  displayName: 'Admin 1',
  role: 'partner_admin',
  orgId: 'org-1',
};

const adminOrg2: OutreachPrincipal = {
  uid: 'admin-2',
  displayName: 'Admin 2',
  role: 'partner_admin',
  orgId: 'org-2',
};

const caregiverA: OutreachPrincipal = {
  uid: 'cg-a',
  displayName: 'Caregiver A',
  role: 'caregiver',
  orgId: 'org-1',
};

const caregiverOther: OutreachPrincipal = {
  uid: 'cg-other',
  displayName: 'Caregiver Other',
  role: 'caregiver',
  orgId: 'org-1',
};

describe('Community Outreach Network (C2)', () => {
  describe('Offline household registration & privacy minimization', () => {
    it('strips guardian contact when contact consent is false and never collects GPS', () => {
      const res = registerHousehold({
        orgId: 'org-1',
        assignedWorkerId: 'chw-a',
        locality: 'Mirpur 10',
        preferredLanguage: 'bn',
        guardianContact: '+8801711111111',
        consent: {
          ...fullConsent,
          contactConsent: false,
        },
        childPreferredName: 'Child One',
        childApproxAgeMonths: 8,
        hasEpiCard: false,
        historyProvenance: 'unknown',
        isDraft: false,
      });

      expect(res.error).toBeNull();
      expect(res.household).not.toBeNull();
      expect(res.household?.guardianContact).toBe('');
      expect(res.household?.gpsCollected).toBe(false);
    });

    it('rejects completed registration without enrolment consent, DOB/age, or locality', () => {
      const noConsent = registerHousehold({
        orgId: 'org-1',
        assignedWorkerId: 'chw-a',
        locality: 'Mirpur 10',
        preferredLanguage: 'en',
        consent: { ...fullConsent, enrolmentConsent: false },
        childPreferredName: 'Child One',
        childDateOfBirth: '2026-06-01',
        hasEpiCard: false,
        historyProvenance: 'unknown',
        isDraft: false,
      });
      expect(noConsent.household).toBeNull();
      expect(noConsent.error).toMatch(/consent/i);

      const noAge = registerHousehold({
        orgId: 'org-1',
        assignedWorkerId: 'chw-a',
        locality: 'Mirpur 10',
        preferredLanguage: 'en',
        consent: fullConsent,
        childPreferredName: 'Child One',
        hasEpiCard: false,
        historyProvenance: 'unknown',
        isDraft: false,
      });
      expect(noAge.household).toBeNull();
      expect(noAge.error).toMatch(/date of birth/i);

      const noLocality = registerHousehold({
        orgId: 'org-1',
        assignedWorkerId: 'chw-a',
        locality: '   ',
        preferredLanguage: 'en',
        consent: fullConsent,
        childPreferredName: 'Child One',
        childApproxAgeMonths: 6,
        hasEpiCard: false,
        historyProvenance: 'unknown',
        isDraft: false,
      });
      expect(noLocality.household).toBeNull();
      expect(noLocality.error).toMatch(/locality/i);
    });

    it('allows saving an incomplete draft without consent or DOB and resuming with same id', () => {
      const draft = registerHousehold({
        orgId: 'org-1',
        assignedWorkerId: 'chw-a',
        locality: '',
        preferredLanguage: 'bn',
        consent: { ...fullConsent, enrolmentConsent: false, contactConsent: false },
        childPreferredName: '',
        hasEpiCard: false,
        historyProvenance: 'unknown',
        isDraft: true,
      });
      expect(draft.error).toBeNull();
      expect(draft.household?.isDraft).toBe(true);
      expect(draft.household?.children[0].preferredName).toBe('Draft Child');

      const resumed = registerHousehold({
        id: draft.household!.id,
        orgId: 'org-1',
        assignedWorkerId: 'chw-a',
        locality: 'Dhanmondi',
        preferredLanguage: 'bn',
        consent: fullConsent,
        childPreferredName: 'Child Resumed',
        childApproxAgeMonths: 5,
        hasEpiCard: true,
        historyProvenance: 'official_card_verified',
        isDraft: false,
      });
      expect(resumed.error).toBeNull();
      expect(resumed.household?.id).toBe(draft.household!.id);
      expect(resumed.household?.isDraft).toBe(false);
    });
  });

  describe('Vaccination history provenance safety invariants', () => {
    it('never assumes zero-dose and blocks catch-up when history is unknown', () => {
      const res = assessVaccinationHistory({
        provenance: 'unknown',
        hasOfficialCard: false,
        doseRecords: [],
      });
      expect(res.classification).toBe('unknown');
      expect(res.isZeroDoseAssumed).toBe(false);
      expect(res.requiresVerification).toBe(true);
      expect(res.canGenerateCatchUp).toBe(false);
    });

    it('blocks catch-up recommendations for caregiver-reported history only', () => {
      const res = assessVaccinationHistory({
        provenance: 'caregiver_reported',
        hasOfficialCard: false,
        doseRecords: [
          {
            vaccineId: 'bcg',
            doseNumber: 1,
            dateGiven: '2026-04-12',
            provenance: 'caregiver_reported',
            recordedAt: '2026-12-01T00:00:00.000Z',
            recordedByRole: 'community_worker',
          },
        ],
      });
      expect(res.classification).toBe('caregiver_reported');
      expect(res.isZeroDoseAssumed).toBe(false);
      expect(res.requiresVerification).toBe(true);
      expect(res.canGenerateCatchUp).toBe(false);
    });

    it('allows catch-up only with verified official card records', () => {
      const res = assessVaccinationHistory({
        provenance: 'official_card_verified',
        hasOfficialCard: true,
        doseRecords: [
          {
            vaccineId: 'bcg',
            doseNumber: 1,
            dateGiven: '2026-04-12',
            provenance: 'official_card_verified',
            recordedAt: '2026-12-01T00:00:00.000Z',
            recordedByRole: 'community_worker',
          },
        ],
      });
      expect(res.classification).toBe('official_card_verified');
      expect(res.isZeroDoseAssumed).toBe(false);
      expect(res.requiresVerification).toBe(false);
      expect(res.canGenerateCatchUp).toBe(true);
    });
  });

  describe('Follow-up task engine & duplicate prevention', () => {
    it('prevents duplicate active follow-up tasks using deterministic dedupeKey', () => {
      const first = createFollowUpTask(
        {
          orgId: 'org-1',
          householdId: 'hh-1',
          childId: 'chd-1',
          childName: 'Child One',
          antigenId: 'Penta',
          doseLabel: 'Pentavalent 2',
          taskType: 'potentially_overdue',
          dueDate: '2026-12-01',
          assignedWorkerId: 'chw-a',
        },
        [],
      );
      expect(first.task).not.toBeNull();
      expect(first.duplicate).toBe(false);
      expect(first.task?.dedupeKey).toBe(
        makeTaskDedupeKey({
          householdId: 'hh-1',
          childId: 'chd-1',
          taskType: 'potentially_overdue',
          antigenId: 'penta',
          dueDate: '2026-12-01',
        }),
      );

      const second = createFollowUpTask(
        {
          orgId: 'org-1',
          householdId: 'hh-1',
          childId: 'chd-1',
          childName: 'Child One',
          antigenId: 'penta',
          doseLabel: 'Pentavalent 2',
          taskType: 'potentially_overdue',
          dueDate: '2026-12-01',
          assignedWorkerId: 'chw-a',
        },
        [first.task!],
      );
      expect(second.task).toBeNull();
      expect(second.duplicate).toBe(true);
    });

    it('never marks a task completed merely because a reminder was displayed', () => {
      const created = createFollowUpTask(
        {
          orgId: 'org-1',
          householdId: 'hh-1',
          childId: 'chd-1',
          childName: 'Child One',
          doseLabel: 'MR 1',
          taskType: 'upcoming_reminder',
          dueDate: '2026-12-28',
          assignedWorkerId: 'chw-a',
        },
        [],
      ).task!;

      const afterDisplay = recordReminderDisplayed([created], created.id)[0];
      expect(afterDisplay.status).toBe('pending');
      expect(afterDisplay.completedAt).toBeNull();
      expect(afterDisplay.reminderDisplayedCount).toBe(1);
      expect(afterDisplay.verificationSource).toBe('reminder_only');
    });

    it('connects to smartScheduler and generates record_verification for unknown history', () => {
      const demo = createDemoOutreachDataset('2026-12-26');
      expect(demo.households.length).toBeGreaterThanOrEqual(3);
      expect(demo.tasks.some((t) => t.taskType === 'record_verification')).toBe(true);
      // Draft household (demo-hh-03) must not generate tasks.
      expect(demo.tasks.some((t) => t.householdId === 'demo-hh-03')).toBe(false);
    });
  });

  describe('Role-based access control & unauthorized access rejection', () => {
    it('enforces assigned-only CHW, org-only partner_admin, and linked-only caregiver access', () => {
      const household: HouseholdRecord = registerHousehold({
        orgId: 'org-1',
        assignedWorkerId: 'chw-a',
        locality: 'Uttara',
        preferredLanguage: 'en',
        consent: fullConsent,
        childPreferredName: 'Child A',
        childApproxAgeMonths: 9,
        hasEpiCard: true,
        historyProvenance: 'official_card_verified',
        isDraft: false,
      }).household!;
      const linkedHousehold: HouseholdRecord = { ...household, linkedCaregiverUid: caregiverA.uid };

      const task: CommunityFollowUpTask = createFollowUpTask(
        {
          orgId: 'org-1',
          householdId: linkedHousehold.id,
          childId: linkedHousehold.children[0].id,
          childName: 'Child A',
          doseLabel: 'MR 1',
          taskType: 'upcoming_reminder',
          dueDate: '2026-12-30',
          assignedWorkerId: 'chw-a',
        },
        [],
      ).task!;

      expect(canReadHousehold(workerA, linkedHousehold)).toBe(true);
      expect(canWriteHousehold(workerA, linkedHousehold)).toBe(true);
      expect(canReadHousehold(workerB, linkedHousehold)).toBe(false);
      expect(canWriteHousehold(workerB, linkedHousehold)).toBe(false);
      expect(canReadHousehold(adminOrg1, linkedHousehold)).toBe(true);
      expect(canReadHousehold(adminOrg2, linkedHousehold)).toBe(false);
      expect(canReadHousehold(caregiverA, linkedHousehold)).toBe(true);
      expect(canWriteHousehold(caregiverA, linkedHousehold)).toBe(false);
      expect(canReadHousehold(caregiverOther, linkedHousehold)).toBe(false);

      expect(canAccessTask(workerA, task, linkedHousehold)).toBe(true);
      expect(canAccessTask(workerB, task, linkedHousehold)).toBe(false);
      expect(canAccessTask(adminOrg1, task, linkedHousehold)).toBe(true);
      expect(canAccessTask(adminOrg2, task, linkedHousehold)).toBe(false);
      expect(canAccessTask(caregiverA, task, linkedHousehold)).toBe(true);
      expect(canAccessTask(caregiverOther, task, linkedHousehold)).toBe(false);

      expect(canViewOrgMetrics(adminOrg1, 'org-1')).toBe(true);
      expect(canViewOrgMetrics(adminOrg2, 'org-1')).toBe(false);
      expect(canViewOrgMetrics(caregiverA, 'org-1')).toBe(false);

      expect(filterAuthorizedHouseholds(workerB, [linkedHousehold])).toHaveLength(0);
      expect(filterAuthorizedTasks(caregiverOther, [task], [linkedHousehold])).toHaveLength(0);
    });
  });

  describe('Offline sync queue & conflict resolution', () => {
    it('coalesces repeated offline mutations, tracks failures, and retries cleanly', () => {
      const q1 = enqueueSyncOperation([], {
        entityType: 'task',
        entityId: 't-1',
        operation: 'upsert',
        payload: { version: 1 },
      });
      const q2 = enqueueSyncOperation(q1, {
        entityType: 'task',
        entityId: 't-1',
        operation: 'upsert',
        payload: { version: 2 },
      });
      expect(q2).toHaveLength(1);
      expect(q2[0].payload).toEqual({ version: 2 });

      const failed = markSyncItemFailed(q2, q2[0].id, 'Network timeout');
      expect(failed[0].status).toBe('failed');
      expect(failed[0].retryCount).toBe(1);
      expect(failed[0].lastError).toBe('Network timeout');

      const retried = retryFailedSyncItems(failed);
      expect(retried[0].status).toBe('queued');
      expect(retried[0].lastError).toBeNull();
      expect(retried[0].retryCount).toBe(1);
    });

    it('resolves conflicts using keep_local, accept_remote, and merge_logs', () => {
      const base = createFollowUpTask(
        {
          orgId: 'org-1',
          householdId: 'hh-1',
          childId: 'chd-1',
          childName: 'Child One',
          doseLabel: 'MR 1',
          taskType: 'potentially_overdue',
          dueDate: '2026-12-01',
          assignedWorkerId: 'chw-a',
        },
        [],
      ).task!;

      const local = logFollowUpContact([base], base.id, {
        channel: 'call',
        status: 'contact_attempted',
        note: 'No answer',
        recordedBy: 'CHW A',
      })[0];

      const remote: CommunityFollowUpTask = {
        ...base,
        status: 'visit_planned',
        outcome: 'Visit agreed',
        reminderDisplayedCount: 3,
        updatedAt: '2099-01-01T00:00:00.000Z',
        contactAttempts: [
          ...local.contactAttempts,
          {
            id: 'att-remote-2',
            channel: 'home_visit',
            status: 'visit_planned',
            note: 'Scheduled Friday',
            recordedAt: '2099-01-01T00:00:00.000Z',
            recordedBy: 'CHW B',
          },
        ],
      };

      expect(resolveTaskConflict(local, remote, 'keep_local').status).toBe('contact_attempted');
      expect(resolveTaskConflict(local, remote, 'accept_remote').status).toBe('visit_planned');
      const merged = resolveTaskConflict(local, remote, 'merge_logs');
      expect(merged.status).toBe('visit_planned');
      expect(merged.reminderDisplayedCount).toBe(3);
      expect(merged.contactAttempts).toHaveLength(2);
    });
  });

  describe('Secure family pairing codes & zero-PII QR payloads', () => {
    it('blocks code creation without consent/auth and keeps QR payloads free of PII', () => {
      const hh = registerHousehold({
        orgId: 'org-1',
        assignedWorkerId: 'chw-a',
        locality: 'Sylhet',
        preferredLanguage: 'en',
        consent: { ...fullConsent, dataSharingConsent: false },
        childPreferredName: 'Private Child Name',
        childDateOfBirth: '2026-03-01',
        hasEpiCard: true,
        historyProvenance: 'official_card_verified',
        isDraft: false,
      }).household!;

      expect(canCreatePairingCode(workerA, hh)).toBe(false);
      expect(createFamilyPairingCode(workerA, hh).pairing).toBeNull();

      const consentedHh = { ...hh, consent: fullConsent };
      expect(createFamilyPairingCode(workerB, consentedHh).pairing).toBeNull();

      const nowMs = Date.parse('2026-12-26T00:00:00.000Z');
      const created = createFamilyPairingCode(workerA, consentedHh, 24, nowMs);
      expect(created.pairing).not.toBeNull();

      const qrPayload = buildPrivacySafePairingPayload(created.pairing!.codeDisplay);
      expect(JSON.parse(qrPayload)).toEqual({
        v: 1,
        type: 'tt-pair',
        code: created.pairing!.codeDisplay,
      });
      expect(qrPayload).not.toContain('Private Child Name');
      expect(qrPayload).not.toContain('2026-03-01');
      expect(qrPayload).not.toContain('Sylhet');

      // Requires explicit caregiver consent
      const noConsentRedeem = redeemFamilyPairingCode({
        code: created.pairing!.codeDisplay,
        caregiverUid: caregiverA.uid,
        explicitCaregiverConsent: false,
        pairings: [created.pairing!],
        households: [consentedHh],
        nowMs,
      });
      expect(noConsentRedeem.ok).toBe(false);

      // Expired code rejected
      const expiredRedeem = redeemFamilyPairingCode({
        code: created.pairing!.codeDisplay,
        caregiverUid: caregiverA.uid,
        explicitCaregiverConsent: true,
        pairings: [created.pairing!],
        households: [consentedHh],
        nowMs: nowMs + 25 * 3_600_000,
      });
      expect(expiredRedeem.ok).toBe(false);
      expect(expiredRedeem.error).toMatch(/expired/i);

      // Valid redemption succeeds once, then second attempt fails
      const firstRedeem = redeemFamilyPairingCode({
        code: created.pairing!.codeDisplay,
        caregiverUid: caregiverA.uid,
        explicitCaregiverConsent: true,
        pairings: [created.pairing!],
        households: [consentedHh],
        nowMs: nowMs + 1000,
      });
      expect(firstRedeem.ok).toBe(true);
      expect(firstRedeem.households[0].linkedCaregiverUid).toBe(caregiverA.uid);

      const secondRedeem = redeemFamilyPairingCode({
        code: created.pairing!.codeDisplay,
        caregiverUid: caregiverOther.uid,
        explicitCaregiverConsent: true,
        pairings: firstRedeem.pairings,
        households: firstRedeem.households,
        nowMs: nowMs + 2000,
      });
      expect(secondRedeem.ok).toBe(false);
      expect(secondRedeem.error).toMatch(/already been used/i);

      // Revoked code rejected
      const revoked = { ...created.pairing!, revokedAt: new Date(nowMs).toISOString() };
      const revokedRedeem = redeemFamilyPairingCode({
        code: revoked.codeDisplay,
        caregiverUid: caregiverA.uid,
        explicitCaregiverConsent: true,
        pairings: [revoked],
        households: [consentedHh],
        nowMs,
      });
      expect(revokedRedeem.ok).toBe(false);
      expect(revokedRedeem.error).toMatch(/revoked/i);
    });
  });

  describe('Metrics separation (demo vs real, verified vs caregiver-reported)', () => {
    it('excludes DEMO DATA by default and splits verified vs caregiver-reported outcomes', () => {
      const demo = createDemoOutreachDataset('2026-12-26');
      const realHh = registerHousehold({
        orgId: DEFAULT_DEMO_ORG,
        assignedWorkerId: DEFAULT_DEMO_WORKER,
        locality: 'Rajshahi',
        preferredLanguage: 'bn',
        consent: fullConsent,
        childPreferredName: 'Real Child',
        childDateOfBirth: '2026-08-01',
        hasEpiCard: true,
        historyProvenance: 'official_card_verified',
        isDraft: false,
        isDemo: false,
      }).household!;

      const t1Base = createFollowUpTask(
        {
          orgId: DEFAULT_DEMO_ORG,
          householdId: realHh.id,
          childId: realHh.children[0].id,
          childName: 'Real Child',
          antigenId: 'penta1',
          doseLabel: 'Penta 1',
          taskType: 'appointment_follow_up',
          dueDate: '2026-12-10',
          assignedWorkerId: DEFAULT_DEMO_WORKER,
        },
        [],
      ).task!;
      const t2Base = createFollowUpTask(
        {
          orgId: DEFAULT_DEMO_ORG,
          householdId: realHh.id,
          childId: realHh.children[0].id,
          childName: 'Real Child',
          antigenId: 'penta2',
          doseLabel: 'Penta 2',
          taskType: 'appointment_follow_up',
          dueDate: '2026-12-20',
          assignedWorkerId: DEFAULT_DEMO_WORKER,
        },
        [t1Base],
      ).task!;

      const t1Done = logFollowUpContact([t1Base], t1Base.id, {
        channel: 'clinic_desk',
        status: 'completed',
        note: 'Seen on card',
        recordedBy: 'CHW',
        verificationSource: 'official_card_verified',
      })[0];
      const t2Done = logFollowUpContact([t2Base], t2Base.id, {
        channel: 'call',
        status: 'completed',
        note: 'Parent reported completed',
        recordedBy: 'CHW',
        verificationSource: 'caregiver_reported',
      })[0];

      const realOnly = computeOutreachMetrics({
        households: [...demo.households, realHh],
        tasks: [...demo.tasks, t1Done, t2Done],
        includeDemo: false,
      });
      expect(realOnly.householdsEnrolled).toBe(1);
      expect(realOnly.outcomesRecordedVerified).toBe(1);
      expect(realOnly.outcomesRecordedCaregiverReported).toBe(1);
      expect(realOnly.demoRecordsExcluded).toBe(demo.households.length + demo.tasks.length);

      const withDemo = computeOutreachMetrics({
        households: [...demo.households, realHh],
        tasks: [...demo.tasks, t1Done, t2Done],
        includeDemo: true,
      });
      expect(withDemo.householdsEnrolled).toBe(3); // realHh + 2 non-draft demo households
      expect(withDemo.draftHouseholds).toBe(1);
      expect(withDemo.demoRecordsExcluded).toBe(0);
    });
  });

  describe('Bilingual reminder templates', () => {
    it('builds privacy-safe visit_instructions reminder text in English and Bangla', () => {
      const en = buildPrivacySafeReminderBody('visit_instructions', 'en', '2026-12-30');
      const bn = buildPrivacySafeReminderBody('visit_instructions', 'bn', '2026-12-30');
      expect(en).toContain('2026-12-30');
      expect(bn).toContain('2026-12-30');
      expect(en.length).toBeGreaterThan(20);
      expect(bn.length).toBeGreaterThan(20);
    });
  });
});
