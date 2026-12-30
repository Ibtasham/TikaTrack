import type { Profile } from '../types';
import { createId } from './id';
import { generatePersonalizedSchedule, milestoneDoseName } from './smartScheduler';
import { readJSON, STORAGE_PREFIX, writeJSON } from './storage';

export type OutreachStatus =
  | 'pending'
  | 'attempted'
  | 'rescheduled'
  | 'completed'
  | 'refused'
  | 'relocated';

export type OutreachBarrierCode =
  | 'none'
  | 'unreachable'
  | 'travel_cost'
  | 'vaccine_stockout'
  | 'fear_side_effects'
  | 'busy_work'
  | 'child_unwell'
  | 'relocated';

export type OutreachChannel = 'call' | 'sms' | 'whatsapp' | 'home_visit' | 'clinic_desk';

export interface OutreachLogEntry {
  id: string;
  taskId: string;
  channel: OutreachChannel;
  outcome: OutreachStatus;
  barrierCode: OutreachBarrierCode;
  note: string;
  recordedAt: string;
  actorLabel: string;
}

export interface OutreachTask {
  id: string;
  orgId: string;
  childRef: string;
  childDisplayName: string;
  antigenId: string;
  doseLabel: string;
  dueDate: string;
  daysOverdue: number;
  status: OutreachStatus;
  assignedChwUid: string;
  consentRecorded: boolean;
  consentAt: string | null;
  contactPhone: string;
  attemptCount: number;
  barrierCode: OutreachBarrierCode;
  rescheduledDate: string | null;
  updatedAt: string;
  logs: OutreachLogEntry[];
}

export interface NewOutreachTaskInput {
  orgId?: string;
  childRef?: string;
  childDisplayName: string;
  antigenId: string;
  doseLabel: string;
  dueDate: string;
  consentRecorded: boolean;
  contactPhone?: string;
  assignedChwUid?: string;
}

export const OUTREACH_STORAGE_KEY = `${STORAGE_PREFIX}outreach-queue.v1`;

export function computeDaysOverdue(dueDateISO: string, todayISO: string): number {
  const due = Date.parse(`${dueDateISO}T00:00:00Z`);
  const today = Date.parse(`${todayISO}T00:00:00Z`);
  if (!Number.isFinite(due) || !Number.isFinite(today)) return 0;
  return Math.max(0, Math.floor((today - due) / 86_400_000));
}

export function createOutreachTask(
  input: NewOutreachTaskInput,
  todayISO: string,
): { task: OutreachTask | null; error: string | null } {
  const name = input.childDisplayName.trim();
  const doseLabel = input.doseLabel.trim();
  if (!name) return { task: null, error: 'Child or household name is required.' };
  if (!doseLabel) return { task: null, error: 'Vaccine dose label is required.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) {
    return { task: null, error: 'Due date must be YYYY-MM-DD.' };
  }
  if (!input.consentRecorded) {
    return { task: null, error: 'Caregiver consent is required before adding an outreach task.' };
  }

  const now = new Date().toISOString();
  return {
    task: {
      id: createId('out'),
      orgId: (input.orgId || 'local-device').trim(),
      childRef: (input.childRef || createId('child')).trim(),
      childDisplayName: name.slice(0, 120),
      antigenId: input.antigenId.trim().slice(0, 64) || 'custom',
      doseLabel: doseLabel.slice(0, 120),
      dueDate: input.dueDate,
      daysOverdue: computeDaysOverdue(input.dueDate, todayISO),
      status: 'pending',
      assignedChwUid: (input.assignedChwUid || 'local-chw').trim(),
      consentRecorded: true,
      consentAt: now,
      contactPhone: (input.contactPhone || '').trim().slice(0, 32),
      attemptCount: 0,
      barrierCode: 'none',
      rescheduledDate: null,
      updatedAt: now,
      logs: [],
    },
    error: null,
  };
}

/**
 * Derives overdue outreach tasks from locally saved family profiles.
 * Skips doses that are already completed or not yet due, and deduplicates
 * against existing tasks sharing the same `childRef + antigenId + dueDate`.
 */
export function deriveOverdueTasksFromProfiles(
  profiles: readonly Profile[],
  existingTasks: readonly OutreachTask[],
  language: 'en' | 'bn',
  todayISO: string,
): OutreachTask[] {
  const existingKeys = new Set(
    existingTasks.map((t) => `${t.childRef}|${t.antigenId}|${t.dueDate}`),
  );
  const created: OutreachTask[] = [];
  const now = new Date().toISOString();

  for (const profile of profiles) {
    const schedule = generatePersonalizedSchedule(profile.dateOfBirth, profile);
    for (const dose of schedule) {
      if (dose.status !== 'overdue') continue;
      const key = `${profile.id}|${dose.vaccineId}|${dose.scheduledDate}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);

      created.push({
        id: createId('out'),
        orgId: 'local-family',
        childRef: profile.id,
        childDisplayName: profile.name,
        antigenId: dose.vaccineId,
        doseLabel: milestoneDoseName(dose, language),
        dueDate: dose.scheduledDate,
        daysOverdue: computeDaysOverdue(dose.scheduledDate, todayISO),
        status: 'pending',
        assignedChwUid: 'local-chw',
        consentRecorded: true,
        consentAt: now,
        contactPhone: '',
        attemptCount: 0,
        barrierCode: 'none',
        rescheduledDate: null,
        updatedAt: now,
        logs: [],
      });
    }
  }

  return created;
}

export function sortOutreachTasks(
  tasks: readonly OutreachTask[],
  todayISO: string,
): OutreachTask[] {
  const terminal = new Set<OutreachStatus>(['completed', 'refused', 'relocated']);
  return [...tasks]
    .map((t) => ({ ...t, daysOverdue: computeDaysOverdue(t.dueDate, todayISO) }))
    .sort((a, b) => {
      const aClosed = terminal.has(a.status);
      const bClosed = terminal.has(b.status);
      if (aClosed !== bClosed) return aClosed ? 1 : -1;
      if (a.daysOverdue !== b.daysOverdue) return b.daysOverdue - a.daysOverdue;
      if (a.attemptCount !== b.attemptCount) return a.attemptCount - b.attemptCount;
      return a.dueDate.localeCompare(b.dueDate);
    });
}

export function logOutreachAttempt(
  tasks: readonly OutreachTask[],
  taskId: string,
  entry: {
    channel: OutreachChannel;
    outcome: OutreachStatus;
    barrierCode: OutreachBarrierCode;
    note?: string;
    rescheduledDate?: string | null;
    actorLabel?: string;
  },
): OutreachTask[] {
  const now = new Date().toISOString();
  return tasks.map((task) => {
    if (task.id !== taskId) return task;
    const log: OutreachLogEntry = {
      id: createId('olog'),
      taskId,
      channel: entry.channel,
      outcome: entry.outcome,
      barrierCode: entry.barrierCode,
      note: (entry.note || '').trim().slice(0, 500),
      recordedAt: now,
      actorLabel: (entry.actorLabel || 'CHW').trim().slice(0, 64),
    };
    return {
      ...task,
      status: entry.outcome,
      barrierCode: entry.barrierCode,
      attemptCount: task.attemptCount + 1,
      rescheduledDate:
        entry.outcome === 'rescheduled' && entry.rescheduledDate
          ? entry.rescheduledDate
          : task.rescheduledDate,
      updatedAt: now,
      logs: [...task.logs, log],
    };
  });
}

/**
 * Idempotent offline-first merge keeping the newest update timestamp and
 * unioning append-only outreach logs by entry ID.
 */
export function mergeOutreachTasks(
  localTasks: readonly OutreachTask[],
  remoteTasks: readonly OutreachTask[],
): OutreachTask[] {
  const byId = new Map<string, OutreachTask>();

  const upsert = (task: OutreachTask) => {
    const existing = byId.get(task.id);
    if (!existing) {
      byId.set(task.id, task);
      return;
    }
    const logMap = new Map<string, OutreachLogEntry>();
    for (const log of [...existing.logs, ...task.logs]) {
      logMap.set(log.id, log);
    }
    const mergedLogs = [...logMap.values()].sort((a, b) =>
      a.recordedAt.localeCompare(b.recordedAt),
    );
    const newer = task.updatedAt >= existing.updatedAt ? task : existing;
    byId.set(task.id, {
      ...newer,
      attemptCount: Math.max(existing.attemptCount, task.attemptCount, mergedLogs.length),
      logs: mergedLogs,
    });
  };

  for (const t of localTasks) upsert(t);
  for (const t of remoteTasks) upsert(t);
  return [...byId.values()];
}

export function loadOutreachTasks(): OutreachTask[] {
  const raw = readJSON<unknown>(OUTREACH_STORAGE_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is OutreachTask =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as OutreachTask).id === 'string' &&
      typeof (item as OutreachTask).childDisplayName === 'string' &&
      typeof (item as OutreachTask).dueDate === 'string' &&
      (item as OutreachTask).consentRecorded === true,
  );
}

export function saveOutreachTasks(tasks: readonly OutreachTask[]): boolean {
  return writeJSON(OUTREACH_STORAGE_KEY, tasks);
}
