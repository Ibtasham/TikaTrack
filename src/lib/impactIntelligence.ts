/**
 * TikaTrack Impact Intelligence & Measurement Engine (C3).
 *
 * Primary SDG: SDG 3 — Good Health and Well-being.
 * Primary intervention: Identifying, coordinating, and completing missed
 * immunization follow-ups across caregivers, community health workers, and
 * participating vaccination centres.
 *
 * Integrity invariants:
 *  - Every analytical event is auditable and excludes unnecessary personal data
 *    (no child names, guardian phone numbers, NIDs, or exact birth dates).
 *  - Four verification levels are tracked and reported separately — NEVER
 *    collapsed into one misleading "verified vaccinations" figure.
 *  - Demo records (`isDemo: true`) are strictly separated from real pilot data
 *    and can NEVER enter real pilot calculations.
 *  - Geographic equity cells below `MIN_K_ANONYMITY_COHORT` are suppressed to
 *    protect household identities.
 *  - Before/after pilot observations explicitly avoid claiming causation.
 */

import type { CommunityFollowUpTask, HouseholdRecord } from './communityOutreach';
import { SCHEDULE_VERSION } from './doseLedger';
import { createId } from './id';
import { MIN_K_ANONYMITY_COHORT } from './impactMetrics';
import { readJSON, STORAGE_PREFIX, writeJSON } from './storage';

// ---------------------------------------------------------------------------
// 1. Event-Based Auditable Activity Ledger
// ---------------------------------------------------------------------------

export type ImpactEventType =
  | 'child_enrolled'
  | 'vaccination_due'
  | 'reminder_scheduled'
  | 'reminder_dispatched'
  | 'worker_contact_attempted'
  | 'caregiver_reached'
  | 'visit_scheduled'
  | 'vaccination_reported'
  | 'vaccination_verified'
  | 'follow_up_completed';

export type VerificationLevel =
  | 'caregiver_reported'
  | 'worker_recorded'
  | 'card_reviewed'
  | 'partner_confirmed';

export type ImpactActorRole = 'caregiver' | 'community_worker' | 'clinician' | 'partner_admin' | 'system';

export interface CoarseLocation {
  district: string;
  upazila?: string;
  union?: string;
  setting: 'urban' | 'rural' | 'peri_urban' | 'unknown';
  partnerCatchment?: string;
}

export interface ImpactActivityEvent {
  id: string;
  eventType: ImpactEventType;
  timestamp: string;
  /** Opaque record ID only — never a child name, phone, or DOB. */
  relatedRecordId: string;
  actorRole: ImpactActorRole;
  source: 'local_device' | 'community_outreach' | 'partner_portal' | 'server_sync' | 'demo_seed';
  verificationLevel: VerificationLevel | 'not_applicable';
  scheduleVersion: string;
  location: CoarseLocation;
  workerId?: string;
  /** True only when dose occurred within the defined on-time due window. */
  onTime?: boolean;
  /** True when the event follows a prior missed-dose follow-up flag. */
  isRecovery?: boolean;
  isDemo: boolean;
}

export type DatasetEnvironment = 'real_pilot' | 'demo_synthetic';

export function filterEventsByEnvironment(
  events: readonly ImpactActivityEvent[],
  env: DatasetEnvironment,
): ImpactActivityEvent[] {
  return env === 'demo_synthetic'
    ? events.filter((e) => e.isDemo)
    : events.filter((e) => !e.isDemo);
}

export function createImpactEvent(params: {
  eventType: ImpactEventType;
  relatedRecordId: string;
  actorRole: ImpactActorRole;
  source: ImpactActivityEvent['source'];
  verificationLevel?: ImpactActivityEvent['verificationLevel'];
  scheduleVersion?: string;
  location?: Partial<CoarseLocation>;
  workerId?: string;
  onTime?: boolean;
  isRecovery?: boolean;
  isDemo?: boolean;
  timestamp?: string;
}): ImpactActivityEvent {
  return {
    id: createId('imp'),
    eventType: params.eventType,
    timestamp: params.timestamp ?? new Date().toISOString(),
    relatedRecordId: params.relatedRecordId.trim().slice(0, 64),
    actorRole: params.actorRole,
    source: params.source,
    verificationLevel: params.verificationLevel ?? 'not_applicable',
    scheduleVersion: params.scheduleVersion ?? SCHEDULE_VERSION,
    location: {
      district: (params.location?.district || 'Unspecified').trim().slice(0, 64),
      upazila: params.location?.upazila?.trim().slice(0, 64) || undefined,
      union: params.location?.union?.trim().slice(0, 64) || undefined,
      setting: params.location?.setting ?? 'unknown',
      partnerCatchment: params.location?.partnerCatchment?.trim().slice(0, 80) || undefined,
    },
    workerId: params.workerId?.trim().slice(0, 48) || undefined,
    onTime: params.onTime,
    isRecovery: params.isRecovery,
    isDemo: Boolean(params.isDemo),
  };
}

/**
 * Derives privacy-safe analytical events strictly from actual outreach
 * households and follow-up tasks (never copies names, phones, or DOBs).
 */
export function deriveImpactEventsFromOutreach(
  households: readonly HouseholdRecord[],
  tasks: readonly CommunityFollowUpTask[],
): ImpactActivityEvent[] {
  const hhById = new Map(households.map((h) => [h.id, h]));
  const events: ImpactActivityEvent[] = [];

  for (const h of households) {
    if (h.isDraft) continue;
    const district = h.locality.split(',')[0]?.trim() || 'Unspecified';
    for (const child of h.children) {
      const level: VerificationLevel =
        child.historyProvenance === 'official_card_verified'
          ? 'card_reviewed'
          : child.historyProvenance === 'chw_recorded'
            ? 'worker_recorded'
            : 'caregiver_reported';
      events.push(
        createImpactEvent({
          eventType: 'child_enrolled',
          relatedRecordId: child.id,
          actorRole: 'community_worker',
          source: h.isDemo ? 'demo_seed' : 'community_outreach',
          verificationLevel: child.historyProvenance === 'unknown' ? 'not_applicable' : level,
          location: {
            district,
            partnerCatchment: h.orgId,
            setting: 'unknown',
          },
          workerId: h.assignedWorkerId,
          timestamp: h.createdAt,
          isDemo: h.isDemo,
        }),
      );
    }
  }

  for (const t of tasks) {
    const hh = hhById.get(t.householdId);
    const district = hh?.locality.split(',')[0]?.trim() || 'Unspecified';
    const loc: CoarseLocation = {
      district,
      partnerCatchment: t.orgId,
      setting: 'unknown',
    };

    if (t.taskType === 'upcoming_reminder' || t.taskType === 'potentially_overdue') {
      events.push(
        createImpactEvent({
          eventType: 'vaccination_due',
          relatedRecordId: t.id,
          actorRole: 'system',
          source: t.isDemo ? 'demo_seed' : 'community_outreach',
          location: loc,
          workerId: t.assignedWorkerId,
          timestamp: t.createdAt,
          isDemo: t.isDemo,
        }),
      );
    }

    if (t.reminderDisplayedCount > 0) {
      events.push(
        createImpactEvent({
          eventType: 'reminder_scheduled',
          relatedRecordId: t.id,
          actorRole: 'system',
          source: t.isDemo ? 'demo_seed' : 'community_outreach',
          location: loc,
          workerId: t.assignedWorkerId,
          timestamp: t.updatedAt,
          isDemo: t.isDemo,
        }),
      );
    }

    for (const attempt of t.contactAttempts) {
      events.push(
        createImpactEvent({
          eventType: 'worker_contact_attempted',
          relatedRecordId: t.id,
          actorRole: 'community_worker',
          source: t.isDemo ? 'demo_seed' : 'community_outreach',
          location: loc,
          workerId: t.assignedWorkerId,
          timestamp: attempt.recordedAt,
          isDemo: t.isDemo,
        }),
      );
      if (['caregiver_contacted', 'visit_planned', 'completed'].includes(attempt.status)) {
        events.push(
          createImpactEvent({
            eventType: 'caregiver_reached',
            relatedRecordId: t.id,
            actorRole: 'community_worker',
            source: t.isDemo ? 'demo_seed' : 'community_outreach',
            location: loc,
            workerId: t.assignedWorkerId,
            timestamp: attempt.recordedAt,
            isDemo: t.isDemo,
          }),
        );
      }
      if (attempt.status === 'visit_planned') {
        events.push(
          createImpactEvent({
            eventType: 'visit_scheduled',
            relatedRecordId: t.id,
            actorRole: 'community_worker',
            source: t.isDemo ? 'demo_seed' : 'community_outreach',
            location: loc,
            workerId: t.assignedWorkerId,
            timestamp: attempt.recordedAt,
            isDemo: t.isDemo,
          }),
        );
      }
    }

    if (t.status === 'completed') {
      const level = mapVerificationSourceToLevel(t.verificationSource);
      events.push(
        createImpactEvent({
          eventType: 'follow_up_completed',
          relatedRecordId: t.id,
          actorRole: 'community_worker',
          source: t.isDemo ? 'demo_seed' : 'community_outreach',
          verificationLevel: level ?? 'not_applicable',
          location: loc,
          workerId: t.assignedWorkerId,
          timestamp: t.completedAt ?? t.updatedAt,
          isDemo: t.isDemo,
        }),
      );
      if (level === 'caregiver_reported') {
        events.push(
          createImpactEvent({
            eventType: 'vaccination_reported',
            relatedRecordId: t.childId,
            actorRole: 'caregiver',
            source: t.isDemo ? 'demo_seed' : 'community_outreach',
            verificationLevel: 'caregiver_reported',
            location: loc,
            workerId: t.assignedWorkerId,
            isRecovery: t.taskType === 'potentially_overdue',
            timestamp: t.completedAt ?? t.updatedAt,
            isDemo: t.isDemo,
          }),
        );
      } else if (level === 'worker_recorded' || level === 'card_reviewed' || level === 'partner_confirmed') {
        events.push(
          createImpactEvent({
            eventType: 'vaccination_verified',
            relatedRecordId: t.childId,
            actorRole: level === 'partner_confirmed' ? 'clinician' : 'community_worker',
            source: t.isDemo ? 'demo_seed' : 'community_outreach',
            verificationLevel: level,
            location: loc,
            workerId: t.assignedWorkerId,
            isRecovery: t.taskType === 'potentially_overdue',
            timestamp: t.completedAt ?? t.updatedAt,
            isDemo: t.isDemo,
          }),
        );
      }
    }
  }

  return events;
}

function mapVerificationSourceToLevel(
  source: CommunityFollowUpTask['verificationSource'],
): VerificationLevel | null {
  if (source === 'official_card_verified') return 'card_reviewed';
  if (source === 'chw_recorded') return 'worker_recorded';
  if (source === 'caregiver_reported') return 'caregiver_reported';
  return null;
}

// ---------------------------------------------------------------------------
// 2. Evidence Level Breakdown (never collapsed into one number)
// ---------------------------------------------------------------------------

export interface EvidenceBreakdown {
  caregiverReported: number;
  workerRecorded: number;
  cardReviewed: number;
  partnerConfirmed: number;
}

export function computeEvidenceBreakdown(
  events: readonly ImpactActivityEvent[],
  env: DatasetEnvironment,
): EvidenceBreakdown {
  const scoped = filterEventsByEnvironment(events, env);
  const out: EvidenceBreakdown = {
    caregiverReported: 0,
    workerRecorded: 0,
    cardReviewed: 0,
    partnerConfirmed: 0,
  };
  for (const ev of scoped) {
    if (ev.eventType !== 'vaccination_reported' && ev.eventType !== 'vaccination_verified') continue;
    if (ev.verificationLevel === 'caregiver_reported') out.caregiverReported += 1;
    else if (ev.verificationLevel === 'worker_recorded') out.workerRecorded += 1;
    else if (ev.verificationLevel === 'card_reviewed') out.cardReviewed += 1;
    else if (ev.verificationLevel === 'partner_confirmed') out.partnerConfirmed += 1;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 3. Six Rigorous Key Performance Indicators (with formulas & limitations)
// ---------------------------------------------------------------------------

export interface KpiResult {
  id:
    | 'follow_up_completion'
    | 'on_time_completion'
    | 'missed_dose_recovery'
    | 'contact_success'
    | 'record_verification'
    | 'worker_productivity';
  labelEn: string;
  labelBn: string;
  formula: string;
  numerator: number;
  denominator: number;
  unit: 'percent' | 'per_worker';
  value: number | null;
  period: string;
  dataSource: string;
  verificationRule: string;
  limitation: string;
  suppressedForPrivacy: boolean;
}

export function computeImpactKpis(params: {
  events: readonly ImpactActivityEvent[];
  tasks: readonly CommunityFollowUpTask[];
  households: readonly HouseholdRecord[];
  env: DatasetEnvironment;
  periodLabel: string;
}): KpiResult[] {
  const { env, periodLabel } = params;
  const scopedEvents = filterEventsByEnvironment(params.events, env);
  const scopedTasks =
    env === 'demo_synthetic'
      ? params.tasks.filter((t) => t.isDemo)
      : params.tasks.filter((t) => !t.isDemo);
  const scopedHouseholds =
    env === 'demo_synthetic'
      ? params.households.filter((h) => h.isDemo && !h.isDraft)
      : params.households.filter((h) => !h.isDemo && !h.isDraft);

  const sourceLabel =
    env === 'demo_synthetic'
      ? 'Synthetic demonstration dataset (NOT real pilot evidence)'
      : 'Local/pilot activity ledger & outreach tasks';

  // A. Follow-up completion rate
  const eligibleTasks = scopedTasks.filter((t) => t.status !== 'cancelled');
  const completedTasks = eligibleTasks.filter((t) => t.status === 'completed');
  const kpiFollowUpSuppressed = eligibleTasks.length > 0 && eligibleTasks.length < MIN_K_ANONYMITY_COHORT;

  // B. On-time vaccination completion (strictly verified doses)
  const dueCohortIds = new Set(
    scopedEvents.filter((e) => e.eventType === 'vaccination_due').map((e) => e.relatedRecordId),
  );
  const verifiedEvents = scopedEvents.filter((e) => e.eventType === 'vaccination_verified');
  const onTimeVerified = verifiedEvents.filter((e) => e.onTime === true).length;
  const onTimeDenom = dueCohortIds.size;
  const kpiOnTimeSuppressed = onTimeDenom > 0 && onTimeDenom < MIN_K_ANONYMITY_COHORT;

  // C. Recovery after missed-dose follow-up
  const flaggedChildIds = new Set(
    scopedTasks.filter((t) => t.taskType === 'potentially_overdue').map((t) => t.childId),
  );
  const recoveredChildIds = new Set(
    verifiedEvents.filter((e) => e.isRecovery && flaggedChildIds.has(e.relatedRecordId)).map((e) => e.relatedRecordId),
  );
  const kpiRecoverySuppressed = flaggedChildIds.size > 0 && flaggedChildIds.size < MIN_K_ANONYMITY_COHORT;

  // D. Contact success rate
  const attemptedHouseholdIds = new Set(
    scopedTasks.filter((t) => t.contactAttempts.length > 0).map((t) => t.householdId),
  );
  const contactedHouseholdIds = new Set(
    scopedTasks
      .filter(
        (t) =>
          ['caregiver_contacted', 'visit_planned', 'completed'].includes(t.status) ||
          t.contactAttempts.some((a) => ['caregiver_contacted', 'visit_planned', 'completed'].includes(a.status)),
      )
      .map((t) => t.householdId),
  );
  const kpiContactSuppressed =
    attemptedHouseholdIds.size > 0 && attemptedHouseholdIds.size < MIN_K_ANONYMITY_COHORT;

  // E. Record verification rate
  let recordsRequiringVerification = 0;
  let recordsVerified = 0;
  for (const h of scopedHouseholds) {
    for (const c of h.children) {
      recordsRequiringVerification += 1;
      if (c.historyProvenance === 'official_card_verified' || c.historyProvenance === 'chw_recorded') {
        recordsVerified += 1;
      }
    }
  }
  const kpiVerifySuppressed =
    recordsRequiringVerification > 0 && recordsRequiringVerification < MIN_K_ANONYMITY_COHORT;

  // F. Worker productivity (completed tasks per active worker — not an incentive metric)
  const activeWorkers = new Set(
    scopedTasks.filter((t) => t.contactAttempts.length > 0 || t.status === 'completed').map((t) => t.assignedWorkerId),
  );
  const workerProductivity =
    activeWorkers.size > 0 ? Math.round((completedTasks.length / activeWorkers.size) * 10) / 10 : null;

  return [
    {
      id: 'follow_up_completion',
      labelEn: 'Follow-up completion rate',
      labelBn: 'ফলো-আপ সম্পন্নতার হার',
      formula: 'Completed eligible follow-up tasks ÷ Eligible follow-up tasks',
      numerator: kpiFollowUpSuppressed ? 0 : completedTasks.length,
      denominator: kpiFollowUpSuppressed ? 0 : eligibleTasks.length,
      unit: 'percent',
      value:
        !kpiFollowUpSuppressed && eligibleTasks.length >= MIN_K_ANONYMITY_COHORT
          ? Math.round((completedTasks.length / eligibleTasks.length) * 100)
          : null,
      period: periodLabel,
      dataSource: sourceLabel,
      verificationRule: 'Excludes cancelled tasks and mere reminder displays.',
      limitation: 'Completion of a follow-up task does not alone confirm immunization unless paired with a verified dose.',
      suppressedForPrivacy: kpiFollowUpSuppressed,
    },
    {
      id: 'on_time_completion',
      labelEn: 'On-time vaccination completion',
      labelBn: 'সময়ে টিকা সম্পন্নতার হার',
      formula: 'Verified on-time doses ÷ Eligible recorded due doses in cohort',
      numerator: kpiOnTimeSuppressed ? 0 : onTimeVerified,
      denominator: kpiOnTimeSuppressed ? 0 : onTimeDenom,
      unit: 'percent',
      value:
        !kpiOnTimeSuppressed && onTimeDenom >= MIN_K_ANONYMITY_COHORT
          ? Math.round((onTimeVerified / onTimeDenom) * 100)
          : null,
      period: periodLabel,
      dataSource: sourceLabel,
      verificationRule: 'Counts only worker_recorded, card_reviewed, or partner_confirmed doses.',
      limitation: 'Self-reported doses and unrecorded clinic visits cause under-counting until card review occurs.',
      suppressedForPrivacy: kpiOnTimeSuppressed,
    },
    {
      id: 'missed_dose_recovery',
      labelEn: 'Missed-dose recovery rate',
      labelBn: 'বাদ পড়া ডোজ পুনরুদ্ধারের হার',
      formula: 'Flagged children with later verified dose ÷ Children flagged for overdue follow-up',
      numerator: kpiRecoverySuppressed ? 0 : recoveredChildIds.size,
      denominator: kpiRecoverySuppressed ? 0 : flaggedChildIds.size,
      unit: 'percent',
      value:
        !kpiRecoverySuppressed && flaggedChildIds.size >= MIN_K_ANONYMITY_COHORT
          ? Math.round((recoveredChildIds.size / flaggedChildIds.size) * 100)
          : null,
      period: periodLabel,
      dataSource: sourceLabel,
      verificationRule: 'Requires a verified dose logged after a potentially_overdue task.',
      limitation: 'Families relocating or receiving doses outside participating centres may appear unrecovered.',
      suppressedForPrivacy: kpiRecoverySuppressed,
    },
    {
      id: 'contact_success',
      labelEn: 'Contact success rate',
      labelBn: 'সফল যোগাযোগের হার',
      formula: 'Households reached ÷ Households with ≥1 contact attempt',
      numerator: kpiContactSuppressed ? 0 : contactedHouseholdIds.size,
      denominator: kpiContactSuppressed ? 0 : attemptedHouseholdIds.size,
      unit: 'percent',
      value:
        !kpiContactSuppressed && attemptedHouseholdIds.size >= MIN_K_ANONYMITY_COHORT
          ? Math.round((contactedHouseholdIds.size / attemptedHouseholdIds.size) * 100)
          : null,
      period: periodLabel,
      dataSource: sourceLabel,
      verificationRule: 'Requires a logged worker attempt; passive notifications do not count.',
      limitation: 'Depends on caregiver consent to store reachable phone numbers and network coverage.',
      suppressedForPrivacy: kpiContactSuppressed,
    },
    {
      id: 'record_verification',
      labelEn: 'Record verification rate',
      labelBn: 'রেকর্ড যাচাইয়ের হার',
      formula: 'Children with card/worker-verified history ÷ Registered children needing review',
      numerator: kpiVerifySuppressed ? 0 : recordsVerified,
      denominator: kpiVerifySuppressed ? 0 : recordsRequiringVerification,
      unit: 'percent',
      value:
        !kpiVerifySuppressed && recordsRequiringVerification >= MIN_K_ANONYMITY_COHORT
          ? Math.round((recordsVerified / recordsRequiringVerification) * 100)
          : null,
      period: periodLabel,
      dataSource: sourceLabel,
      verificationRule: 'Acceptable sources: official_card_verified or chw_recorded.',
      limitation: 'Lost paper EPI cards lower this ratio even when children were vaccinated elsewhere.',
      suppressedForPrivacy: kpiVerifySuppressed,
    },
    {
      id: 'worker_productivity',
      labelEn: 'Completed follow-ups per worker',
      labelBn: 'প্রতি কর্মীর সম্পন্ন ফলো-আপ',
      formula: 'Completed follow-up tasks ÷ Active workers with logged activity',
      numerator: completedTasks.length,
      denominator: activeWorkers.size,
      unit: 'per_worker',
      value: workerProductivity,
      period: periodLabel,
      dataSource: sourceLabel,
      verificationRule: 'Counts active workers only; never use as a quota to pressure families.',
      limitation: 'Rural catchment travel distances and vaccine stockouts strongly affect visit volume.',
      suppressedForPrivacy: false,
    },
  ];
}

// ---------------------------------------------------------------------------
// 4. Geographic Equity Reporting (with k-anonymity small-group suppression)
// ---------------------------------------------------------------------------

export interface GeographicEquityRow {
  district: string;
  setting: CoarseLocation['setting'];
  partnerCatchment: string;
  enrolledChildren: number;
  verifiedEvents: number;
  reportedEvents: number;
  suppressed: boolean;
}

export function computeGeographicEquity(
  events: readonly ImpactActivityEvent[],
  env: DatasetEnvironment,
): GeographicEquityRow[] {
  const scoped = filterEventsByEnvironment(events, env);
  const buckets = new Map<
    string,
    {
      district: string;
      setting: CoarseLocation['setting'];
      partnerCatchment: string;
      children: Set<string>;
      verifiedEvents: number;
      reportedEvents: number;
    }
  >();

  for (const ev of scoped) {
    const key = `${ev.location.district}|${ev.location.setting}|${ev.location.partnerCatchment ?? 'none'}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        district: ev.location.district,
        setting: ev.location.setting,
        partnerCatchment: ev.location.partnerCatchment ?? 'Unassigned',
        children: new Set<string>(),
        verifiedEvents: 0,
        reportedEvents: 0,
      });
    }
    const row = buckets.get(key)!;
    if (ev.eventType === 'child_enrolled') row.children.add(ev.relatedRecordId);
    if (ev.eventType === 'vaccination_verified') row.verifiedEvents += 1;
    if (ev.eventType === 'vaccination_reported') row.reportedEvents += 1;
  }

  return [...buckets.values()]
    .map((b) => {
      const enrolledChildren = b.children.size;
      const suppressed = enrolledChildren < MIN_K_ANONYMITY_COHORT;
      return {
        district: b.district,
        setting: b.setting,
        partnerCatchment: b.partnerCatchment,
        enrolledChildren: suppressed ? 0 : enrolledChildren,
        verifiedEvents: suppressed ? 0 : b.verifiedEvents,
        reportedEvents: suppressed ? 0 : b.reportedEvents,
        suppressed,
      };
    })
    .sort((a, b) => b.enrolledChildren - a.enrolledChildren || a.district.localeCompare(b.district));
}

// ---------------------------------------------------------------------------
// 5. Baseline & Follow-Up Pilot Evaluation Log (non-causal)
// ---------------------------------------------------------------------------

export interface PilotEvaluationRecord {
  id: string;
  cohortPeriod: string;
  interventionDurationWeeks: number;
  baselineObservation: string;
  followUpObservation: string;
  operationalContext: string;
  sampleSize: number;
  limitationsNote: string;
  recordedAt: string;
}

const EVAL_STORAGE_KEY = `${STORAGE_PREFIX}impact-evaluations.v1`;

export function loadPilotEvaluations(): PilotEvaluationRecord[] {
  const rows = readJSON<PilotEvaluationRecord[]>(EVAL_STORAGE_KEY, []);
  return Array.isArray(rows) ? rows : [];
}

export function savePilotEvaluations(rows: readonly PilotEvaluationRecord[]): boolean {
  return writeJSON(EVAL_STORAGE_KEY, rows);
}

export function addPilotEvaluation(
  existing: readonly PilotEvaluationRecord[],
  input: Omit<PilotEvaluationRecord, 'id' | 'recordedAt' | 'limitationsNote'>,
): { records: PilotEvaluationRecord[]; error: string | null } {
  if (!input.cohortPeriod.trim() || !input.baselineObservation.trim() || !input.followUpObservation.trim()) {
    return {
      records: [...existing],
      error: 'Cohort period, baseline observation, and follow-up observation are required.',
    };
  }
  const record: PilotEvaluationRecord = {
    id: createId('eval'),
    cohortPeriod: input.cohortPeriod.trim().slice(0, 80),
    interventionDurationWeeks: Math.max(1, Math.min(260, Math.round(input.interventionDurationWeeks) || 1)),
    baselineObservation: input.baselineObservation.trim().slice(0, 600),
    followUpObservation: input.followUpObservation.trim().slice(0, 600),
    operationalContext: input.operationalContext.trim().slice(0, 400),
    sampleSize: Math.max(0, Math.round(input.sampleSize) || 0),
    limitationsNote:
      'Observational before-and-after comparison only — does NOT establish causation. Seasonal campaigns, stockouts, migration, and selection bias may affect outcomes.',
    recordedAt: new Date().toISOString(),
  };
  return { records: [record, ...existing], error: null };
}

// ---------------------------------------------------------------------------
// 6. Synthetic Demo Events (strictly marked `isDemo: true`)
// ---------------------------------------------------------------------------

export function createDemoImpactEvents(): ImpactActivityEvent[] {
  const districts: Array<{ district: string; setting: CoarseLocation['setting']; catchment: string }> = [
    { district: 'Dhaka', setting: 'urban', catchment: 'DEMO Catchment A' },
    { district: 'Sylhet', setting: 'rural', catchment: 'DEMO Catchment B' },
  ];
  const events: ImpactActivityEvent[] = [];
  const baseDate = Date.parse('2026-11-01T09:00:00.000Z');

  districts.forEach((loc, dIdx) => {
    for (let i = 0; i < 6; i += 1) {
      const childId = `demo-child-${dIdx}-${i}`;
      const taskId = `demo-task-${dIdx}-${i}`;
      const ts = new Date(baseDate + (dIdx * 10 + i) * 86_400_000).toISOString();
      const workerId = dIdx === 0 ? 'demo-chw-1' : 'demo-chw-2';

      events.push(
        createImpactEvent({
          eventType: 'child_enrolled',
          relatedRecordId: childId,
          actorRole: 'community_worker',
          source: 'demo_seed',
          verificationLevel: i % 3 === 0 ? 'caregiver_reported' : 'card_reviewed',
          location: { district: loc.district, setting: loc.setting, partnerCatchment: loc.catchment },
          workerId,
          timestamp: ts,
          isDemo: true,
        }),
      );
      events.push(
        createImpactEvent({
          eventType: 'vaccination_due',
          relatedRecordId: taskId,
          actorRole: 'system',
          source: 'demo_seed',
          location: { district: loc.district, setting: loc.setting, partnerCatchment: loc.catchment },
          workerId,
          timestamp: ts,
          isDemo: true,
        }),
      );
      events.push(
        createImpactEvent({
          eventType: 'worker_contact_attempted',
          relatedRecordId: taskId,
          actorRole: 'community_worker',
          source: 'demo_seed',
          location: { district: loc.district, setting: loc.setting, partnerCatchment: loc.catchment },
          workerId,
          timestamp: ts,
          isDemo: true,
        }),
      );
      if (i < 4) {
        events.push(
          createImpactEvent({
            eventType: 'caregiver_reached',
            relatedRecordId: taskId,
            actorRole: 'community_worker',
            source: 'demo_seed',
            location: { district: loc.district, setting: loc.setting, partnerCatchment: loc.catchment },
            workerId,
            timestamp: ts,
            isDemo: true,
          }),
        );
      }
      if (i < 3) {
        events.push(
          createImpactEvent({
            eventType: i === 2 ? 'vaccination_verified' : 'vaccination_verified',
            relatedRecordId: childId,
            actorRole: i === 0 ? 'clinician' : 'community_worker',
            source: 'demo_seed',
            verificationLevel: i === 0 ? 'partner_confirmed' : i === 1 ? 'card_reviewed' : 'worker_recorded',
            location: { district: loc.district, setting: loc.setting, partnerCatchment: loc.catchment },
            workerId,
            onTime: i < 2,
            isRecovery: i === 2,
            timestamp: ts,
            isDemo: true,
          }),
        );
      } else if (i === 3) {
        events.push(
          createImpactEvent({
            eventType: 'vaccination_reported',
            relatedRecordId: childId,
            actorRole: 'caregiver',
            source: 'demo_seed',
            verificationLevel: 'caregiver_reported',
            location: { district: loc.district, setting: loc.setting, partnerCatchment: loc.catchment },
            workerId,
            timestamp: ts,
            isDemo: true,
          }),
        );
      }
    }
  });
  return events;
}

// ---------------------------------------------------------------------------
// 7. Public Aggregated Impact Report (zero PII)
// ---------------------------------------------------------------------------

export interface PublicImpactReport {
  reportTitle: string;
  sdgAlignment: string;
  datasetEnvironment: DatasetEnvironment;
  reportingPeriod: string;
  generatedAt: string;
  scheduleVersion: string;
  sampleSizeChildren: number;
  kAnonymityFloor: number;
  evidenceBreakdown: EvidenceBreakdown;
  kpis: KpiResult[];
  geographicEquity: GeographicEquityRow[];
  methodology: string;
  limitations: string[];
  containsPii: false;
}

export function buildPublicImpactReport(params: {
  events: readonly ImpactActivityEvent[];
  tasks: readonly CommunityFollowUpTask[];
  households: readonly HouseholdRecord[];
  env: DatasetEnvironment;
  reportingPeriod: string;
}): PublicImpactReport {
  const scoped = filterEventsByEnvironment(params.events, params.env);
  const sampleSizeChildren = new Set(
    scoped.filter((e) => e.eventType === 'child_enrolled').map((e) => e.relatedRecordId),
  ).size;
  return {
    reportTitle:
      params.env === 'demo_synthetic'
        ? 'TikaTrack Synthetic Demonstration Impact Report (NOT Real Pilot Data)'
        : 'TikaTrack Aggregated Immunization Continuity Impact Report',
    sdgAlignment: 'UN SDG 3 — Good Health and Well-being',
    datasetEnvironment: params.env,
    reportingPeriod: params.reportingPeriod,
    generatedAt: new Date().toISOString(),
    scheduleVersion: SCHEDULE_VERSION,
    sampleSizeChildren,
    kAnonymityFloor: MIN_K_ANONYMITY_COHORT,
    evidenceBreakdown: computeEvidenceBreakdown(params.events, params.env),
    kpis: computeImpactKpis({
      events: params.events,
      tasks: params.tasks,
      households: params.households,
      env: params.env,
      periodLabel: params.reportingPeriod,
    }),
    geographicEquity: computeGeographicEquity(params.events, params.env),
    methodology:
      'Event-based ledger aggregating non-identifying operational events. Four verification levels (caregiver-reported, worker-recorded, card-reviewed, partner-confirmed) are reported separately and never pooled into a single verified figure.',
    limitations: [
      `Sub-cohorts smaller than ${MIN_K_ANONYMITY_COHORT} children are suppressed to protect household privacy.`,
      'Before-and-after observations do not establish causation without an appropriate control design.',
      'No lives-saved estimates, fabricated user counts, or unverified claims are included.',
    ],
    containsPii: false,
  };
}
