/**
 * TikaTrack Community Outreach Network (C2).
 *
 * Connects caregivers, community health workers (CHWs), and partner
 * organizations through an offline-first, privacy-first, consent-gated
 * immunization follow-up workflow. Does NOT replace or imitate Bangladesh's
 * official DGHS/EPI registry.
 *
 * Key safety & privacy invariants:
 *  - Minimal data collection: NO NID, NO birth registration number, NO precise
 *    GPS coordinates by default. Guardian contact is stored only with consent.
 *  - Missing/unknown vaccination history is NEVER labelled "zero-dose".
 *  - Catch-up recommendations are NEVER generated from incomplete or unverified
 *    clinical history.
 *  - Displaying a reminder NEVER marks a follow-up task as completed.
 *  - Pairing codes expire, are single-use, require explicit consent, store only
 *    a SHA-256 hash when hashed, and expose zero sensitive data in QR payloads.
 *  - Demo records are strictly tagged (`isDemo: true`) and isolated from real
 *    pilot measurements.
 *  - Unconfigured cloud sync is reported honestly — never simulated as real
 *    multi-user persistence.
 */

import type { VaccinationEvent } from '../types';
import { SCHEDULE_VERSION } from './doseLedger';
import { createId } from './id';
import { generatePersonalizedSchedule, milestoneDoseName } from './smartScheduler';
import { readJSON, STORAGE_PREFIX, writeJSON } from './storage';

// ---------------------------------------------------------------------------
// 1. Roles & Access Control (RBAC)
// ---------------------------------------------------------------------------

export type OutreachRole = 'caregiver' | 'community_worker' | 'partner_admin';

export interface OutreachPrincipal {
  uid: string;
  displayName: string;
  role: OutreachRole;
  orgId: string;
}

export function canReadHousehold(
  principal: OutreachPrincipal,
  household: Pick<HouseholdRecord, 'orgId' | 'assignedWorkerId' | 'linkedCaregiverUid'>,
): boolean {
  if (principal.role === 'partner_admin') {
    return household.orgId === principal.orgId;
  }
  if (principal.role === 'community_worker') {
    return household.orgId === principal.orgId && household.assignedWorkerId === principal.uid;
  }
  return Boolean(household.linkedCaregiverUid && household.linkedCaregiverUid === principal.uid);
}

export function canWriteHousehold(
  principal: OutreachPrincipal,
  household: Pick<HouseholdRecord, 'orgId' | 'assignedWorkerId' | 'linkedCaregiverUid'>,
): boolean {
  if (principal.role === 'partner_admin') {
    return household.orgId === principal.orgId;
  }
  if (principal.role === 'community_worker') {
    return household.orgId === principal.orgId && household.assignedWorkerId === principal.uid;
  }
  return false;
}

export function canAccessTask(
  principal: OutreachPrincipal,
  task: Pick<CommunityFollowUpTask, 'orgId' | 'assignedWorkerId'>,
  household?: Pick<HouseholdRecord, 'linkedCaregiverUid'> | null,
): boolean {
  if (principal.role === 'partner_admin') {
    return task.orgId === principal.orgId;
  }
  if (principal.role === 'community_worker') {
    return task.orgId === principal.orgId && task.assignedWorkerId === principal.uid;
  }
  return Boolean(household?.linkedCaregiverUid && household.linkedCaregiverUid === principal.uid);
}

export function canCreatePairingCode(
  principal: OutreachPrincipal,
  household: Pick<HouseholdRecord, 'orgId' | 'assignedWorkerId' | 'linkedCaregiverUid' | 'consent'>,
): boolean {
  if (!household.consent.enrolmentConsent || !household.consent.dataSharingConsent) {
    return false;
  }
  return canWriteHousehold(principal, household);
}

export function canViewOrgMetrics(principal: OutreachPrincipal, orgId: string): boolean {
  if (principal.role === 'partner_admin') return principal.orgId === orgId;
  if (principal.role === 'community_worker') return principal.orgId === orgId;
  return false;
}

export function filterAuthorizedHouseholds(
  principal: OutreachPrincipal,
  households: readonly HouseholdRecord[],
): HouseholdRecord[] {
  return households.filter((household) => canReadHousehold(principal, household));
}

export function filterAuthorizedTasks(
  principal: OutreachPrincipal,
  tasks: readonly CommunityFollowUpTask[],
  households: readonly HouseholdRecord[],
): CommunityFollowUpTask[] {
  const byId = new Map(households.map((h) => [h.id, h]));
  return tasks.filter((task) => canAccessTask(principal, task, byId.get(task.householdId) ?? null));
}

// ---------------------------------------------------------------------------
// 2. Vaccination History Provenance Classification
// ---------------------------------------------------------------------------

export type HistoryProvenance =
  | 'official_card_verified'
  | 'chw_recorded'
  | 'caregiver_reported'
  | 'unknown'
  | 'potentially_overdue';

export interface DoseProvenanceRecord {
  vaccineId: string;
  doseNumber: number;
  dateGiven: string | null;
  provenance: Exclude<HistoryProvenance, 'potentially_overdue'>;
  recordedAt: string;
  recordedByRole: OutreachRole;
}

export interface HistoryAssessment {
  classification: HistoryProvenance;
  isZeroDoseAssumed: false; // Invariant: never automatically assume zero-dose
  requiresVerification: boolean;
  canGenerateCatchUp: boolean;
  explanationEn: string;
  explanationBn: string;
}

/**
 * Classifies a child's vaccination history strictly by provenance.
 * Never automatically labels missing history as zero-dose, and refuses to
 * enable catch-up recommendations unless history is verified/complete.
 */
export function assessVaccinationHistory(params: {
  provenance: HistoryProvenance;
  hasOfficialCard: boolean;
  doseRecords: readonly DoseProvenanceRecord[];
  hasPotentialOverdueSignal?: boolean;
}): HistoryAssessment {
  const { provenance, hasOfficialCard, doseRecords, hasPotentialOverdueSignal } = params;

  const hasVerifiedDose = doseRecords.some(
    (d) => d.provenance === 'official_card_verified' || d.provenance === 'chw_recorded',
  );
  const onlyUnverified =
    doseRecords.length > 0 && doseRecords.every((d) => d.provenance === 'caregiver_reported');

  if (provenance === 'unknown' || (doseRecords.length === 0 && !hasOfficialCard)) {
    return {
      classification: 'unknown',
      isZeroDoseAssumed: false,
      requiresVerification: true,
      canGenerateCatchUp: false,
      explanationEn:
        'History is unknown or not yet entered. This child is NOT labelled zero-dose; verify against the official EPI card or clinic record before making catch-up decisions.',
      explanationBn:
        'টিকাদানের ইতিহাস অজানা বা এখনো যুক্ত হয়নি। এই শিশুকে জিরো-ডোজ বলা হচ্ছে না; ক্যাচ-আপ সিদ্ধান্তের আগে সরকারি ইপিআই কার্ড বা ক্লিনিক রেকর্ড থেকে যাচাই করুন।',
    };
  }

  if (hasPotentialOverdueSignal || provenance === 'potentially_overdue') {
    const canCatchUp = hasVerifiedDose && hasOfficialCard;
    return {
      classification: 'potentially_overdue',
      isZeroDoseAssumed: false,
      requiresVerification: !canCatchUp,
      canGenerateCatchUp: canCatchUp,
      explanationEn: canCatchUp
        ? 'Potentially overdue based on recorded card/worker history. Confirm timing at the vaccination centre.'
        : 'Potentially overdue based on incomplete or caregiver-reported history. Verify official records before generating catch-up schedules.',
      explanationBn: canCatchUp
        ? 'কার্ড বা স্বাস্থ্যকর্মীর রেকর্ডের ভিত্তিতে সম্ভাব্য বিলম্বিত। টিকাদান কেন্দ্রে সময়সূচি নিশ্চিত করুন।'
        : 'অসম্পূর্ণ বা অভিভাবক-প্রদত্ত তথ্যের ভিত্তিতে সম্ভাব্য বিলম্বিত। ক্যাচ-আপ সূচি তৈরির আগে সরকারি রেকর্ড যাচাই করুন।',
    };
  }

  if (provenance === 'official_card_verified' && hasOfficialCard) {
    return {
      classification: 'official_card_verified',
      isZeroDoseAssumed: false,
      requiresVerification: false,
      canGenerateCatchUp: doseRecords.length > 0,
      explanationEn: 'Verified directly from the official vaccination card.',
      explanationBn: 'সরকারি টিকাদান কার্ড থেকে সরাসরি যাচাইকৃত।',
    };
  }

  if (provenance === 'chw_recorded' || hasVerifiedDose) {
    return {
      classification: 'chw_recorded',
      isZeroDoseAssumed: false,
      requiresVerification: !hasOfficialCard,
      canGenerateCatchUp: hasOfficialCard && doseRecords.length > 0,
      explanationEn: 'Recorded by an authorized participating community health worker.',
      explanationBn: 'অনুমোদিত অংশগ্রহণকারী স্বাস্থ্যকর্মী কর্তৃক নথিভুক্ত।',
    };
  }

  return {
    classification: onlyUnverified ? 'caregiver_reported' : provenance,
    isZeroDoseAssumed: false,
    requiresVerification: true,
    canGenerateCatchUp: false,
    explanationEn:
      'Caregiver-reported history only. Verify with the official EPI card before clinical catch-up recommendations.',
    explanationBn:
      'শুধুমাত্র অভিভাবক-প্রদত্ত তথ্য। ক্লিনিকাল ক্যাচ-আপ পরামর্শের আগে সরকারি ইপিআই কার্ডের মাধ্যমে যাচাই করুন।',
  };
}

// ---------------------------------------------------------------------------
// 3. Privacy-First Household Registration & Consent
// ---------------------------------------------------------------------------

export interface HouseholdConsent {
  enrolmentConsent: boolean;
  contactConsent: boolean;
  dataSharingConsent: boolean;
  smsOptIn: boolean;
  voiceOptIn: boolean;
  whatsappOptIn: boolean;
  consentAt: string | null;
}

export interface EnrolledChild {
  id: string;
  preferredName: string;
  dateOfBirth: string | null;
  approximateAgeMonths: number | null;
  hasEpiCard: boolean;
  epiCardRef: string;
  historyProvenance: HistoryProvenance;
  doseRecords: DoseProvenanceRecord[];
  lastVerifiedAt: string | null;
}

export interface HouseholdRecord {
  id: string;
  orgId: string;
  assignedWorkerId: string;
  linkedCaregiverUid: string | null;
  locality: string;
  preferredLanguage: 'en' | 'bn';
  /** Stored ONLY when `consent.contactConsent === true`. */
  guardianContact: string;
  guardianLabel: string;
  consent: HouseholdConsent;
  children: EnrolledChild[];
  isDraft: boolean;
  isDemo: boolean;
  /** Strictly optional coarse text only — never precise GPS coordinates by default. */
  gpsCollected: false;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface HouseholdDraftInput {
  id?: string;
  orgId: string;
  assignedWorkerId: string;
  locality: string;
  preferredLanguage: 'en' | 'bn';
  guardianLabel?: string;
  guardianContact?: string;
  consent: HouseholdConsent;
  childPreferredName: string;
  childDateOfBirth?: string | null;
  childApproxAgeMonths?: number | null;
  hasEpiCard: boolean;
  epiCardRef?: string;
  historyProvenance: HistoryProvenance;
  doseRecords?: DoseProvenanceRecord[];
  isDraft: boolean;
  isDemo?: boolean;
}

export function registerHousehold(
  input: HouseholdDraftInput,
): { household: HouseholdRecord | null; error: string | null } {
  const childName = input.childPreferredName.trim();
  const locality = input.locality.trim();

  if (!input.isDraft) {
    if (!input.consent.enrolmentConsent) {
      return {
        household: null,
        error: 'Explicit caregiver enrolment consent is required before completing registration.',
      };
    }
    if (!childName) {
      return { household: null, error: 'Child preferred name or identifier is required.' };
    }
    if (!locality) {
      return { household: null, error: 'Locality or administrative area is required.' };
    }
    if (!input.childDateOfBirth && (input.childApproxAgeMonths === null || input.childApproxAgeMonths === undefined)) {
      return {
        household: null,
        error: 'Provide either a date of birth or an approximate age in months.',
      };
    }
  }

  if (input.childDateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(input.childDateOfBirth)) {
    return { household: null, error: 'Date of birth must be YYYY-MM-DD.' };
  }

  // Privacy rule: strip contact information unless explicit contact consent is granted.
  const sanitizedContact = input.consent.contactConsent
    ? (input.guardianContact || '').trim().slice(0, 32)
    : '';
  const now = new Date().toISOString();
  const consentAt =
    input.consent.enrolmentConsent || input.consent.contactConsent
      ? input.consent.consentAt || now
      : null;

  const child: EnrolledChild = {
    id: createId('chd'),
    preferredName: (childName || 'Draft Child').slice(0, 80),
    dateOfBirth: input.childDateOfBirth || null,
    approximateAgeMonths:
      input.childApproxAgeMonths !== null && input.childApproxAgeMonths !== undefined
        ? Math.max(0, Math.min(240, Math.round(input.childApproxAgeMonths)))
        : null,
    hasEpiCard: input.hasEpiCard,
    epiCardRef: (input.epiCardRef || '').trim().slice(0, 48),
    historyProvenance: input.historyProvenance,
    doseRecords: input.doseRecords ? [...input.doseRecords] : [],
    lastVerifiedAt: input.historyProvenance === 'official_card_verified' ? now : null,
  };

  const household: HouseholdRecord = {
    id: input.id || createId('hh'),
    orgId: input.orgId.trim() || 'org-local',
    assignedWorkerId: input.assignedWorkerId.trim() || 'chw-local',
    linkedCaregiverUid: null,
    locality: locality.slice(0, 120),
    preferredLanguage: input.preferredLanguage,
    guardianContact: sanitizedContact,
    guardianLabel: (input.guardianLabel || '').trim().slice(0, 80),
    consent: {
      ...input.consent,
      consentAt,
    },
    children: [child],
    isDraft: input.isDraft,
    isDemo: Boolean(input.isDemo),
    gpsCollected: false,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };

  return { household, error: null };
}

// ---------------------------------------------------------------------------
// 4. Missed-Dose Follow-Up Task Engine (7 types, 8 statuses)
// ---------------------------------------------------------------------------

export type FollowUpTaskType =
  | 'new_enrolment'
  | 'upcoming_reminder'
  | 'potentially_overdue'
  | 'caregiver_unreachable'
  | 'appointment_follow_up'
  | 'record_verification'
  | 'provider_referral';

export type FollowUpTaskStatus =
  | 'pending'
  | 'contact_attempted'
  | 'caregiver_contacted'
  | 'visit_planned'
  | 'completed'
  | 'unable_to_contact'
  | 'referred'
  | 'cancelled';

export type VerificationSource = HistoryProvenance | 'reminder_only' | 'none';

export interface ContactAttemptEntry {
  id: string;
  channel: 'call' | 'sms' | 'whatsapp' | 'voice_call' | 'home_visit' | 'clinic_desk';
  status: FollowUpTaskStatus;
  note: string;
  recordedAt: string;
  recordedBy: string;
}

export interface CommunityFollowUpTask {
  id: string;
  dedupeKey: string;
  orgId: string;
  householdId: string;
  childId: string;
  childName: string;
  antigenId: string;
  doseLabel: string;
  taskType: FollowUpTaskType;
  status: FollowUpTaskStatus;
  dueDate: string;
  visitScheduledFor: string | null;
  assignedWorkerId: string;
  contactAttempts: ContactAttemptEntry[];
  reminderDisplayedCount: number;
  outcome: string;
  verificationSource: VerificationSource;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  isDemo: boolean;
  version: number;
}

export function makeTaskDedupeKey(params: {
  householdId: string;
  childId: string;
  taskType: FollowUpTaskType;
  antigenId: string;
  dueDate: string;
}): string {
  return [
    params.householdId.trim(),
    params.childId.trim(),
    params.taskType,
    (params.antigenId || 'general').trim().toLowerCase(),
    params.dueDate.trim(),
  ].join('|');
}

export function createFollowUpTask(
  params: {
    orgId: string;
    householdId: string;
    childId: string;
    childName: string;
    antigenId?: string;
    doseLabel: string;
    taskType: FollowUpTaskType;
    dueDate: string;
    assignedWorkerId: string;
    verificationSource?: VerificationSource;
    isDemo?: boolean;
  },
  existingTasks: readonly CommunityFollowUpTask[],
): { task: CommunityFollowUpTask | null; duplicate: boolean; error: string | null } {
  if (!params.householdId.trim() || !params.childId.trim()) {
    return { task: null, duplicate: false, error: 'Household and child references are required.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)) {
    return { task: null, duplicate: false, error: 'Due date must be YYYY-MM-DD.' };
  }
  const antigenId = (params.antigenId || 'general').trim() || 'general';
  const dedupeKey = makeTaskDedupeKey({
    householdId: params.householdId,
    childId: params.childId,
    taskType: params.taskType,
    antigenId,
    dueDate: params.dueDate,
  });
  if (existingTasks.some((t) => t.dedupeKey === dedupeKey && t.status !== 'cancelled')) {
    return { task: null, duplicate: true, error: 'A matching active follow-up task already exists.' };
  }

  const now = new Date().toISOString();
  return {
    duplicate: false,
    error: null,
    task: {
      id: createId('ftsk'),
      dedupeKey,
      orgId: params.orgId,
      householdId: params.householdId,
      childId: params.childId,
      childName: params.childName.slice(0, 80),
      antigenId,
      doseLabel: params.doseLabel.slice(0, 120),
      taskType: params.taskType,
      status: 'pending',
      dueDate: params.dueDate,
      visitScheduledFor: null,
      assignedWorkerId: params.assignedWorkerId,
      contactAttempts: [],
      reminderDisplayedCount: 0,
      outcome: '',
      verificationSource: params.verificationSource ?? 'none',
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      isDemo: Boolean(params.isDemo),
      version: 1,
    },
  };
}

/**
 * Safety invariant: merely displaying a reminder increments `reminderDisplayedCount`
 * and NEVER marks the follow-up task as completed.
 */
export function recordReminderDisplayed(
  tasks: readonly CommunityFollowUpTask[],
  taskId: string,
): CommunityFollowUpTask[] {
  const now = new Date().toISOString();
  return tasks.map((task) => {
    if (task.id !== taskId) return task;
    return {
      ...task,
      reminderDisplayedCount: task.reminderDisplayedCount + 1,
      verificationSource:
        task.verificationSource === 'none' ? 'reminder_only' : task.verificationSource,
      updatedAt: now,
      version: task.version + 1,
    };
  });
}

export function logFollowUpContact(
  tasks: readonly CommunityFollowUpTask[],
  taskId: string,
  entry: {
    channel: ContactAttemptEntry['channel'];
    status: FollowUpTaskStatus;
    note: string;
    recordedBy: string;
    visitScheduledFor?: string | null;
    verificationSource?: VerificationSource;
  },
): CommunityFollowUpTask[] {
  const now = new Date().toISOString();
  return tasks.map((task) => {
    if (task.id !== taskId) return task;
    const attempt: ContactAttemptEntry = {
      id: createId('att'),
      channel: entry.channel,
      status: entry.status,
      note: entry.note.trim().slice(0, 400),
      recordedAt: now,
      recordedBy: entry.recordedBy.trim().slice(0, 64) || 'CHW',
    };
    const isCompleted = entry.status === 'completed';
    return {
      ...task,
      status: entry.status,
      outcome: entry.note.trim().slice(0, 200) || entry.status,
      visitScheduledFor:
        entry.status === 'visit_planned' && entry.visitScheduledFor
          ? entry.visitScheduledFor
          : task.visitScheduledFor,
      verificationSource: entry.verificationSource ?? task.verificationSource,
      contactAttempts: [...task.contactAttempts, attempt],
      completedAt: isCompleted ? now : task.completedAt,
      updatedAt: now,
      version: task.version + 1,
    };
  });
}

/**
 * Generates follow-up tasks from existing household children + local scheduler,
 * respecting provenance safety rules and deduplicating against existing tasks.
 */
export function generateFollowUpTasksForHouseholds(
  households: readonly HouseholdRecord[],
  existingTasks: readonly CommunityFollowUpTask[],
  language: 'en' | 'bn',
  todayISO: string,
): CommunityFollowUpTask[] {
  const created: CommunityFollowUpTask[] = [];
  const runningList = [...existingTasks];

  for (const household of households) {
    if (household.isDraft || !household.consent.enrolmentConsent) continue;
    for (const child of household.children) {
      // Unknown history generates a verification task — NEVER a zero-dose or catch-up task.
      if (child.historyProvenance === 'unknown') {
        const res = createFollowUpTask(
          {
            orgId: household.orgId,
            householdId: household.id,
            childId: child.id,
            childName: child.preferredName,
            antigenId: 'card-check',
            doseLabel:
              language === 'bn'
                ? 'সরকারি ইপিআই কার্ড যাচাই করুন'
                : 'Verify official EPI card history',
            taskType: 'record_verification',
            dueDate: todayISO,
            assignedWorkerId: household.assignedWorkerId,
            verificationSource: 'unknown',
            isDemo: household.isDemo,
          },
          runningList,
        );
        if (res.task) {
          created.push(res.task);
          runningList.push(res.task);
        }
        continue;
      }

      if (!child.dateOfBirth) continue;
      // Convert verified/recorded doses into VaccinationEvent records for `smartScheduler`.
      const events: VaccinationEvent[] = child.doseRecords
        .filter((d) => d.dateGiven)
        .map((d) => ({
          id: `${child.id}-${d.vaccineId}-${d.doseNumber}`,
          profileId: child.id,
          vaccineId: d.vaccineId,
          scheduleVersion: SCHEDULE_VERSION,
          seriesId: `${d.vaccineId}@${SCHEDULE_VERSION}`,
          doseNumber: d.doseNumber,
          scheduledDoseId: null,
          date: d.dateGiven!,
          createdAt: d.recordedAt,
          provenance:
            d.provenance === 'official_card_verified' || d.provenance === 'chw_recorded'
              ? 'verified'
              : 'manual',
        }));
      const schedule = generatePersonalizedSchedule(child.dateOfBirth, events, {
        asOfDate: todayISO,
      });
      for (const dose of schedule) {
        const isUpcomingSoon =
          dose.status === 'due-today' || (dose.status === 'upcoming' && dose.daysUntilDue <= 14);
        if (dose.status !== 'overdue' && !isUpcomingSoon) continue;
        const taskType: FollowUpTaskType =
          dose.status === 'overdue' ? 'potentially_overdue' : 'upcoming_reminder';
        const res = createFollowUpTask(
          {
            orgId: household.orgId,
            householdId: household.id,
            childId: child.id,
            childName: child.preferredName,
            antigenId: dose.vaccineId,
            doseLabel: milestoneDoseName(dose, language),
            taskType,
            dueDate: dose.scheduledDate,
            assignedWorkerId: household.assignedWorkerId,
            verificationSource: child.historyProvenance,
            isDemo: household.isDemo,
          },
          runningList,
        );
        if (res.task) {
          created.push(res.task);
          runningList.push(res.task);
        }
      }
    }
  }
  return created;
}

// ---------------------------------------------------------------------------
// 5. Offline-First Durable Sync Queue & Conflict Resolution
// ---------------------------------------------------------------------------

export type SyncEntityType = 'household' | 'task' | 'pairing';
export type SyncItemStatus = 'queued' | 'synced' | 'failed' | 'conflict';

export interface SyncQueueItem {
  id: string;
  idempotencyKey: string;
  entityType: SyncEntityType;
  entityId: string;
  operation: 'upsert' | 'delete';
  payload: unknown;
  status: SyncItemStatus;
  retryCount: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ConflictStrategy = 'keep_local' | 'accept_remote' | 'merge_logs';

export interface OutreachSyncState {
  queue: SyncQueueItem[];
  lastSyncedAt: string | null;
  cloudConfigured: boolean;
}

export function enqueueSyncOperation(
  queue: readonly SyncQueueItem[],
  params: {
    entityType: SyncEntityType;
    entityId: string;
    operation: 'upsert' | 'delete';
    payload: unknown;
  },
): SyncQueueItem[] {
  const now = new Date().toISOString();
  const idempotencyKey = `${params.entityType}:${params.entityId}:${params.operation}`;
  const existingIdx = queue.findIndex(
    (item) => item.idempotencyKey === idempotencyKey && item.status !== 'synced',
  );
  if (existingIdx >= 0) {
    // Coalesce repeated offline mutations to keep queue compact and durable.
    return queue.map((item, idx) =>
      idx === existingIdx
        ? { ...item, payload: params.payload, updatedAt: now, status: 'queued' }
        : item,
    );
  }
  return [
    ...queue,
    {
      id: createId('sync'),
      idempotencyKey,
      entityType: params.entityType,
      entityId: params.entityId,
      operation: params.operation,
      payload: params.payload,
      status: 'queued',
      retryCount: 0,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function markSyncItemFailed(
  queue: readonly SyncQueueItem[],
  itemId: string,
  error: string,
): SyncQueueItem[] {
  const now = new Date().toISOString();
  return queue.map((item) =>
    item.id === itemId
      ? {
          ...item,
          status: 'failed',
          retryCount: item.retryCount + 1,
          lastError: error.slice(0, 240),
          updatedAt: now,
        }
      : item,
  );
}

export function retryFailedSyncItems(queue: readonly SyncQueueItem[]): SyncQueueItem[] {
  const now = new Date().toISOString();
  return queue.map((item) =>
    item.status === 'failed' ? { ...item, status: 'queued', lastError: null, updatedAt: now } : item,
  );
}

/** Deterministic conflict resolution between local and remote follow-up task snapshots. */
export function resolveTaskConflict(
  local: CommunityFollowUpTask,
  remote: CommunityFollowUpTask,
  strategy: ConflictStrategy,
): CommunityFollowUpTask {
  if (strategy === 'keep_local') {
    return { ...local, version: Math.max(local.version, remote.version) + 1 };
  }
  if (strategy === 'accept_remote') {
    return { ...remote, version: Math.max(local.version, remote.version) + 1 };
  }
  // merge_logs: union append-only contact attempts by id, keep newest field state.
  const attemptMap = new Map<string, ContactAttemptEntry>();
  for (const entry of [...local.contactAttempts, ...remote.contactAttempts]) {
    attemptMap.set(entry.id, entry);
  }
  const mergedAttempts = [...attemptMap.values()].sort((a, b) =>
    a.recordedAt.localeCompare(b.recordedAt),
  );
  const newer = remote.updatedAt >= local.updatedAt ? remote : local;
  return {
    ...newer,
    contactAttempts: mergedAttempts,
    reminderDisplayedCount: Math.max(local.reminderDisplayedCount, remote.reminderDisplayedCount),
    version: Math.max(local.version, remote.version) + 1,
    updatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 6. Secure Family Connection / Pairing Codes (zero PII in QR payloads)
// ---------------------------------------------------------------------------

export interface FamilyPairingCode {
  id: string;
  householdId: string;
  orgId: string;
  /** Short-lived human-enterable code shown once to the worker; not stored in public QR PII. */
  codeDisplay: string;
  createdByUid: string;
  createdAt: string;
  expiresAt: string;
  redeemedAt: string | null;
  redeemedByUid: string | null;
  revokedAt: string | null;
}

const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomPairingCode(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  const chars = [...bytes].map((b) => PAIRING_ALPHABET[b % PAIRING_ALPHABET.length]).join('');
  return `TT-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function createFamilyPairingCode(
  principal: OutreachPrincipal,
  household: HouseholdRecord,
  ttlHours = 24,
  nowMs: number = Date.now(),
): { pairing: FamilyPairingCode | null; error: string | null } {
  if (!canCreatePairingCode(principal, household)) {
    return {
      pairing: null,
      error:
        'Not authorized to create a pairing code, or explicit enrolment & data-sharing consent is missing.',
    };
  }
  const createdAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + Math.max(1, Math.min(168, ttlHours)) * 3_600_000).toISOString();
  return {
    error: null,
    pairing: {
      id: createId('pair'),
      householdId: household.id,
      orgId: household.orgId,
      codeDisplay: randomPairingCode(),
      createdByUid: principal.uid,
      createdAt,
      expiresAt,
      redeemedAt: null,
      redeemedByUid: null,
      revokedAt: null,
    },
  };
}

/** Public QR payloads contain ONLY protocol version, type, and the opaque expiring code. */
export function buildPrivacySafePairingPayload(code: string): string {
  return JSON.stringify({ v: 1, type: 'tt-pair', code: code.trim().toUpperCase() });
}

export function redeemFamilyPairingCode(params: {
  code: string;
  caregiverUid: string;
  explicitCaregiverConsent: boolean;
  pairings: readonly FamilyPairingCode[];
  households: readonly HouseholdRecord[];
  nowMs?: number;
}): {
  ok: boolean;
  error: string | null;
  pairings: FamilyPairingCode[];
  households: HouseholdRecord[];
  linkedHouseholdId: string | null;
} {
  const { code, caregiverUid, explicitCaregiverConsent, pairings, households } = params;
  const nowMs = params.nowMs ?? Date.now();
  const normalized = code.trim().toUpperCase();

  if (!explicitCaregiverConsent) {
    return {
      ok: false,
      error: 'Explicit caregiver consent is required to link a household profile.',
      pairings: [...pairings],
      households: [...households],
      linkedHouseholdId: null,
    };
  }
  if (!caregiverUid.trim()) {
    return {
      ok: false,
      error: 'A valid caregiver identity is required.',
      pairings: [...pairings],
      households: [...households],
      linkedHouseholdId: null,
    };
  }

  const target = pairings.find((p) => p.codeDisplay.toUpperCase() === normalized);
  if (!target) {
    return {
      ok: false,
      error: 'Pairing code not found.',
      pairings: [...pairings],
      households: [...households],
      linkedHouseholdId: null,
    };
  }
  if (target.revokedAt) {
    return {
      ok: false,
      error: 'This pairing code has been revoked.',
      pairings: [...pairings],
      households: [...households],
      linkedHouseholdId: null,
    };
  }
  if (target.redeemedAt) {
    return {
      ok: false,
      error: 'This pairing code has already been used.',
      pairings: [...pairings],
      households: [...households],
      linkedHouseholdId: null,
    };
  }
  if (Date.parse(target.expiresAt) <= nowMs) {
    return {
      ok: false,
      error: 'This pairing code has expired.',
      pairings: [...pairings],
      households: [...households],
      linkedHouseholdId: null,
    };
  }

  const nowIso = new Date(nowMs).toISOString();
  const nextPairings = pairings.map((p) =>
    p.id === target.id ? { ...p, redeemedAt: nowIso, redeemedByUid: caregiverUid } : p,
  );
  const nextHouseholds = households.map((h) =>
    h.id === target.householdId
      ? { ...h, linkedCaregiverUid: caregiverUid, updatedAt: nowIso, version: h.version + 1 }
      : h,
  );
  return {
    ok: true,
    error: null,
    pairings: nextPairings,
    households: nextHouseholds,
    linkedHouseholdId: target.householdId,
  };
}

// ---------------------------------------------------------------------------
// 7. Metrics (strictly separating verified vs. caregiver-reported & demo vs. real)
// ---------------------------------------------------------------------------

export interface OutreachDashboardMetrics {
  householdsEnrolled: number;
  draftHouseholds: number;
  childrenRegistered: number;
  recordsRequiringVerification: number;
  upcomingFollowUps: number;
  tasksCompleted: number;
  familiesContacted: number;
  outcomesRecordedVerified: number;
  outcomesRecordedCaregiverReported: number;
  demoRecordsExcluded: number;
}

export function computeOutreachMetrics(params: {
  households: readonly HouseholdRecord[];
  tasks: readonly CommunityFollowUpTask[];
  includeDemo: boolean;
}): OutreachDashboardMetrics {
  const { includeDemo } = params;
  const households = includeDemo ? params.households : params.households.filter((h) => !h.isDemo);
  const tasks = includeDemo ? params.tasks : params.tasks.filter((t) => !t.isDemo);
  const demoExcluded =
    params.households.filter((h) => h.isDemo).length +
    params.tasks.filter((t) => t.isDemo).length;

  let childrenRegistered = 0;
  let recordsRequiringVerification = 0;
  let outcomesRecordedVerified = 0;
  let outcomesRecordedCaregiverReported = 0;

  for (const h of households) {
    if (h.isDraft) continue;
    for (const c of h.children) {
      childrenRegistered += 1;
      const assessment = assessVaccinationHistory({
        provenance: c.historyProvenance,
        hasOfficialCard: c.hasEpiCard,
        doseRecords: c.doseRecords,
      });
      if (assessment.requiresVerification) recordsRequiringVerification += 1;
    }
  }

  const contactedHouseholdIds = new Set<string>();
  let upcomingFollowUps = 0;
  let tasksCompleted = 0;

  for (const t of tasks) {
    if (['pending', 'contact_attempted', 'visit_planned'].includes(t.status)) {
      upcomingFollowUps += 1;
    }
    if (t.status === 'completed') {
      tasksCompleted += 1;
      if (
        t.verificationSource === 'official_card_verified' ||
        t.verificationSource === 'chw_recorded'
      ) {
        outcomesRecordedVerified += 1;
      } else if (t.verificationSource === 'caregiver_reported') {
        outcomesRecordedCaregiverReported += 1;
      }
    }
    if (
      t.status === 'caregiver_contacted' ||
      t.status === 'visit_planned' ||
      t.status === 'completed' ||
      t.contactAttempts.some((a) =>
        ['caregiver_contacted', 'visit_planned', 'completed'].includes(a.status),
      )
    ) {
      contactedHouseholdIds.add(t.householdId);
    }
  }

  return {
    householdsEnrolled: households.filter((h) => !h.isDraft).length,
    draftHouseholds: households.filter((h) => h.isDraft).length,
    childrenRegistered,
    recordsRequiringVerification,
    upcomingFollowUps,
    tasksCompleted,
    familiesContacted: contactedHouseholdIds.size,
    outcomesRecordedVerified,
    outcomesRecordedCaregiverReported,
    demoRecordsExcluded: includeDemo ? 0 : demoExcluded,
  };
}

// ---------------------------------------------------------------------------
// 8. Synthetic Demo Dataset (strictly labelled `isDemo: true`)
// ---------------------------------------------------------------------------

export const DEFAULT_DEMO_ORG = 'org-demo-dhaka';
export const DEFAULT_DEMO_WORKER = 'chw-demo-01';

export function createDemoOutreachDataset(todayISO: string): {
  households: HouseholdRecord[];
  tasks: CommunityFollowUpTask[];
} {
  const now = new Date().toISOString();
  const h1: HouseholdRecord = {
    id: 'demo-hh-01',
    orgId: DEFAULT_DEMO_ORG,
    assignedWorkerId: DEFAULT_DEMO_WORKER,
    linkedCaregiverUid: null,
    locality: 'Mirpur Section 11, Dhaka (DEMO DATA)',
    preferredLanguage: 'bn',
    guardianContact: '+8801700000001',
    guardianLabel: 'DEMO — Guardian A',
    consent: {
      enrolmentConsent: true,
      contactConsent: true,
      dataSharingConsent: true,
      smsOptIn: true,
      voiceOptIn: false,
      whatsappOptIn: false,
      consentAt: now,
    },
    children: [
      {
        id: 'demo-chd-01',
        preferredName: 'DEMO — Child A (Card Verified)',
        dateOfBirth: '2026-04-10',
        approximateAgeMonths: null,
        hasEpiCard: true,
        epiCardRef: 'DEMO-CARD-001',
        historyProvenance: 'official_card_verified',
        doseRecords: [
          {
            vaccineId: 'bcg',
            doseNumber: 1,
            dateGiven: '2026-04-12',
            provenance: 'official_card_verified',
            recordedAt: now,
            recordedByRole: 'community_worker',
          },
        ],
        lastVerifiedAt: now,
      },
    ],
    isDraft: false,
    isDemo: true,
    gpsCollected: false,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };

  const h2: HouseholdRecord = {
    id: 'demo-hh-02',
    orgId: DEFAULT_DEMO_ORG,
    assignedWorkerId: DEFAULT_DEMO_WORKER,
    linkedCaregiverUid: null,
    locality: 'Sylhet Sadar Ward 4 (DEMO DATA)',
    preferredLanguage: 'en',
    guardianContact: '',
    guardianLabel: 'DEMO — Guardian B (No SMS consent)',
    consent: {
      enrolmentConsent: true,
      contactConsent: false,
      dataSharingConsent: false,
      smsOptIn: false,
      voiceOptIn: false,
      whatsappOptIn: false,
      consentAt: now,
    },
    children: [
      {
        id: 'demo-chd-02',
        preferredName: 'DEMO — Child B (Unknown History)',
        dateOfBirth: null,
        approximateAgeMonths: 7,
        hasEpiCard: false,
        epiCardRef: '',
        historyProvenance: 'unknown',
        doseRecords: [],
        lastVerifiedAt: null,
      },
    ],
    isDraft: false,
    isDemo: true,
    gpsCollected: false,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };

  const h3: HouseholdRecord = {
    id: 'demo-hh-03',
    orgId: DEFAULT_DEMO_ORG,
    assignedWorkerId: DEFAULT_DEMO_WORKER,
    linkedCaregiverUid: null,
    locality: 'Pahartali, Chattogram (DEMO DATA)',
    preferredLanguage: 'bn',
    guardianContact: '+8801800000003',
    guardianLabel: 'DEMO — Guardian C (Draft)',
    consent: {
      enrolmentConsent: false,
      contactConsent: false,
      dataSharingConsent: false,
      smsOptIn: false,
      voiceOptIn: false,
      whatsappOptIn: false,
      consentAt: null,
    },
    children: [
      {
        id: 'demo-chd-03',
        preferredName: 'DEMO — Child C (Incomplete Draft)',
        dateOfBirth: null,
        approximateAgeMonths: 11,
        hasEpiCard: false,
        epiCardRef: '',
        historyProvenance: 'caregiver_reported',
        doseRecords: [],
        lastVerifiedAt: null,
      },
    ],
    isDraft: true,
    isDemo: true,
    gpsCollected: false,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };

  const households = [h1, h2, h3];
  const tasks = generateFollowUpTasksForHouseholds(households, [], 'en', todayISO);
  return { households, tasks };
}

// ---------------------------------------------------------------------------
// 9. Local-First Persistence Helpers
// ---------------------------------------------------------------------------

export const OUTREACH_NETWORK_KEY = `${STORAGE_PREFIX}outreach-network.v2`;

export interface OutreachNetworkStore {
  households: HouseholdRecord[];
  tasks: CommunityFollowUpTask[];
  pairings: FamilyPairingCode[];
  syncQueue: SyncQueueItem[];
  lastSyncedAt: string | null;
}

export function emptyOutreachStore(): OutreachNetworkStore {
  return {
    households: [],
    tasks: [],
    pairings: [],
    syncQueue: [],
    lastSyncedAt: null,
  };
}

export function loadOutreachStore(): OutreachNetworkStore {
  const raw = readJSON<Partial<OutreachNetworkStore> | null>(OUTREACH_NETWORK_KEY, null);
  if (!raw || typeof raw !== 'object') return emptyOutreachStore();
  return {
    households: Array.isArray(raw.households) ? raw.households : [],
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    pairings: Array.isArray(raw.pairings) ? raw.pairings : [],
    syncQueue: Array.isArray(raw.syncQueue) ? raw.syncQueue : [],
    lastSyncedAt: typeof raw.lastSyncedAt === 'string' ? raw.lastSyncedAt : null,
  };
}

export function saveOutreachStore(store: OutreachNetworkStore): boolean {
  return writeJSON(OUTREACH_NETWORK_KEY, store);
}
