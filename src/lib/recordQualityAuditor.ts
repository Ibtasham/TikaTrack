/* ---------------------------------------------------------------------------
 * Automated Family Record Quality & Consistency Auditor.
 *
 * Audits recorded VaccinationEvent ledgers for chronological or completeness
 * anomalies without fabricating missing dates or clinical catch-up intervals.
 * The readiness score measures RECORD QUALITY only — never clinical immunity.
 * ------------------------------------------------------------------------- */
import { allVaccines } from '../data/vaccines';
import type { Profile, VaccinationEvent } from '../types';
import { isValidISODate, todayISO } from './format';

export type AuditSeverity = 'critical' | 'warning' | 'info';

export type AuditIssueCode =
  | 'date_before_dob'
  | 'future_date'
  | 'invalid_date'
  | 'duplicate_dose_slot'
  | 'chronology_inversion'
  | 'unknown_dose_number'
  | 'needs_review_flag'
  | 'missing_centre'
  | 'missing_batch';

export interface RecordAuditIssue {
  id: string;
  profileId: string;
  profileName: string;
  eventId: string;
  vaccineId: string;
  vaccineName: { en: string; bn: string };
  severity: AuditSeverity;
  code: AuditIssueCode;
  message: { en: string; bn: string };
}

export interface ProfileAuditSummary {
  profileId: string;
  profileName: string;
  totalEvents: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  score: number;
  issues: RecordAuditIssue[];
}

export interface FamilyAuditReport {
  auditedAt: string;
  totalProfiles: number;
  totalEvents: number;
  overallScore: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  profiles: ProfileAuditSummary[];
  issues: RecordAuditIssue[];
}

const VACCINE_MAP = new Map(allVaccines.map((v) => [v.id, v]));

function getVaccineLabel(vaccineId: string): { en: string; bn: string } {
  const v = VACCINE_MAP.get(vaccineId);
  if (v) return v.name;
  return { en: vaccineId, bn: vaccineId };
}

function penaltyFor(severity: AuditSeverity): number {
  if (severity === 'critical') return 22;
  if (severity === 'warning') return 8;
  return 2;
}

export function auditProfileRecords(
  profile: Profile,
  asOfDate: string = todayISO(),
): ProfileAuditSummary {
  const events: VaccinationEvent[] = Array.isArray(profile.events) ? profile.events : [];
  const issues: RecordAuditIssue[] = [];
  const dobValid = isValidISODate(profile.dateOfBirth);

  const byVaccine = new Map<string, VaccinationEvent[]>();
  const slotMap = new Map<string, VaccinationEvent[]>();

  for (const ev of events) {
    const label = getVaccineLabel(ev.vaccineId);

    if (!isValidISODate(ev.date)) {
      issues.push({
        id: `${ev.id}:invalid_date`,
        profileId: profile.id,
        profileName: profile.name,
        eventId: ev.id,
        vaccineId: ev.vaccineId,
        vaccineName: label,
        severity: 'critical',
        code: 'invalid_date',
        message: {
          en: `${label.en}: recorded date "${ev.date}" is not a valid calendar date.`,
          bn: `${label.bn}: নথিভুক্ত তারিখ "${ev.date}" সঠিক নয়।`,
        },
      });
    } else {
      if (dobValid && ev.date < profile.dateOfBirth) {
        issues.push({
          id: `${ev.id}:before_dob`,
          profileId: profile.id,
          profileName: profile.name,
          eventId: ev.id,
          vaccineId: ev.vaccineId,
          vaccineName: label,
          severity: 'critical',
          code: 'date_before_dob',
          message: {
            en: `${label.en}: dose date (${ev.date}) is earlier than date of birth (${profile.dateOfBirth}).`,
            bn: `${label.bn}: ডোজের তারিখ (${ev.date}) জন্মতারিখের (${profile.dateOfBirth}) আগে।`,
          },
        });
      }
      if (ev.date > asOfDate) {
        issues.push({
          id: `${ev.id}:future`,
          profileId: profile.id,
          profileName: profile.name,
          eventId: ev.id,
          vaccineId: ev.vaccineId,
          vaccineName: label,
          severity: 'critical',
          code: 'future_date',
          message: {
            en: `${label.en}: administered date (${ev.date}) is in the future.`,
            bn: `${label.bn}: টিকা দেওয়ার তারিখ (${ev.date}) ভবিষ্যতের তারিখ হিসেবে লেখা হয়েছে।`,
          },
        });
      }
    }

    if (ev.doseNumber === null || ev.doseNumber === undefined) {
      issues.push({
        id: `${ev.id}:unknown_dose`,
        profileId: profile.id,
        profileName: profile.name,
        eventId: ev.id,
        vaccineId: ev.vaccineId,
        vaccineName: label,
        severity: 'warning',
        code: 'unknown_dose_number',
        message: {
          en: `${label.en} (${ev.date}): dose number is unknown — confirm against the EPI card.`,
          bn: `${label.bn} (${ev.date}): ডোজ নম্বর অজানা — মূল ইপিআই কার্ড দেখে নিশ্চিত করুন।`,
        },
      });
    } else {
      const slotKey = `${ev.vaccineId}#${ev.doseNumber}`;
      const existing = slotMap.get(slotKey) ?? [];
      existing.push(ev);
      slotMap.set(slotKey, existing);

      const group = byVaccine.get(ev.vaccineId) ?? [];
      group.push(ev);
      byVaccine.set(ev.vaccineId, group);
    }

    if (ev.needsReview) {
      issues.push({
        id: `${ev.id}:needs_review`,
        profileId: profile.id,
        profileName: profile.name,
        eventId: ev.id,
        vaccineId: ev.vaccineId,
        vaccineName: label,
        severity: 'warning',
        code: 'needs_review_flag',
        message: {
          en: `${label.en} (${ev.date}): flagged for review (${ev.reviewReason ?? 'unconfirmed'}).`,
          bn: `${label.bn} (${ev.date}): পর্যালোচনার জন্য চিহ্নিত (${ev.reviewReason ?? 'অনিশ্চিত'})।`,
        },
      });
    }

    if (!ev.centre || ev.centre.trim().length < 2) {
      issues.push({
        id: `${ev.id}:missing_centre`,
        profileId: profile.id,
        profileName: profile.name,
        eventId: ev.id,
        vaccineId: ev.vaccineId,
        vaccineName: label,
        severity: 'info',
        code: 'missing_centre',
        message: {
          en: `${label.en} (${ev.date}): vaccination centre name is missing.`,
          bn: `${label.bn} (${ev.date}): টিকাদান কেন্দ্রের নাম লেখা হয়নি।`,
        },
      });
    }

    if (!ev.batch || ev.batch.trim().length === 0) {
      issues.push({
        id: `${ev.id}:missing_batch`,
        profileId: profile.id,
        profileName: profile.name,
        eventId: ev.id,
        vaccineId: ev.vaccineId,
        vaccineName: label,
        severity: 'info',
        code: 'missing_batch',
        message: {
          en: `${label.en} (${ev.date}): vaccine batch/lot number not recorded.`,
          bn: `${label.bn} (${ev.date}): ভ্যাকসিন ব্যাচ/লট নম্বর লেখা হয়নি।`,
        },
      });
    }
  }

  // Duplicate dose slot checks
  for (const [slotKey, list] of slotMap.entries()) {
    if (list.length > 1) {
      const [vaccineId, doseNum] = slotKey.split('#');
      const label = getVaccineLabel(vaccineId);
      issues.push({
        id: `${profile.id}:dup:${slotKey}`,
        profileId: profile.id,
        profileName: profile.name,
        eventId: list[0].id,
        vaccineId,
        vaccineName: label,
        severity: 'warning',
        code: 'duplicate_dose_slot',
        message: {
          en: `${label.en} dose #${doseNum} has ${list.length} records. Check for accidental duplicates.`,
          bn: `${label.bn} ডোজ #${doseNum}-এর ${list.length}টি রেকর্ড রয়েছে। অসাবধানতাবশত দ্বৈত এন্ট্রি কিনা দেখুন।`,
        },
      });
    }
  }

  // Dose sequence chronology inversions
  for (const [vaccineId, list] of byVaccine.entries()) {
    const valid = list
      .filter((e) => typeof e.doseNumber === 'number' && isValidISODate(e.date))
      .sort((a, b) => (a.doseNumber ?? 0) - (b.doseNumber ?? 0));
    const label = getVaccineLabel(vaccineId);

    for (let i = 1; i < valid.length; i += 1) {
      const prev = valid[i - 1];
      const curr = valid[i];
      if ((curr.doseNumber ?? 0) > (prev.doseNumber ?? 0) && curr.date < prev.date) {
        issues.push({
          id: `${curr.id}:inversion:${prev.id}`,
          profileId: profile.id,
          profileName: profile.name,
          eventId: curr.id,
          vaccineId,
          vaccineName: label,
          severity: 'warning',
          code: 'chronology_inversion',
          message: {
            en: `${label.en}: dose #${curr.doseNumber} (${curr.date}) is dated before dose #${prev.doseNumber} (${prev.date}).`,
            bn: `${label.bn}: ডোজ #${curr.doseNumber} (${curr.date}) এর তারিখ ডোজ #${prev.doseNumber} (${prev.date})-এর আগে।`,
          },
        });
      }
    }
  }

  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  let score = 100;
  if (events.length > 0) {
    const totalPenalty = issues.reduce((sum, i) => sum + penaltyFor(i.severity), 0);
    // Scale penalty gently relative to record count so large histories aren't unfairly zeroed by info hints
    const normalizedPenalty = totalPenalty / Math.max(1, events.length / 4);
    score = Math.max(0, Math.min(100, Math.round(100 - normalizedPenalty)));
  }

  return {
    profileId: profile.id,
    profileName: profile.name,
    totalEvents: events.length,
    criticalCount,
    warningCount,
    infoCount,
    score,
    issues: issues.sort((a, b) => {
      const rank = { critical: 0, warning: 1, info: 2 };
      return rank[a.severity] - rank[b.severity];
    }),
  };
}

export function auditFamilyRecords(
  profiles: Profile[],
  asOfDate: string = todayISO(),
): FamilyAuditReport {
  const summaries = profiles.map((p) => auditProfileRecords(p, asOfDate));
  const issues = summaries.flatMap((s) => s.issues);
  const totalEvents = summaries.reduce((sum, s) => sum + s.totalEvents, 0);
  const criticalCount = summaries.reduce((sum, s) => sum + s.criticalCount, 0);
  const warningCount = summaries.reduce((sum, s) => sum + s.warningCount, 0);
  const infoCount = summaries.reduce((sum, s) => sum + s.infoCount, 0);
  const overallScore =
    summaries.length === 0
      ? 100
      : Math.round(summaries.reduce((sum, s) => sum + s.score, 0) / summaries.length);

  return {
    auditedAt: new Date().toISOString(),
    totalProfiles: summaries.length,
    totalEvents,
    overallScore,
    criticalCount,
    warningCount,
    infoCount,
    profiles: summaries,
    issues,
  };
}
