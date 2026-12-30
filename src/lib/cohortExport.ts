import type { Profile } from '../types';
import { calculateCalendarAge } from './format';
import type { SignedDoseAttestation } from './issuerSigning';
import type { OutreachTask } from './outreachQueue';

export interface AnonymizedCohortRow {
  cohortId: string;
  ageBand: '0-5m' | '6-11m' | '12-23m' | '24-59m' | '5-17y' | '18y+';
  loggedDoses: number;
  verifiedDoses: number;
  outreachAttempts: number;
  outreachStatus: string;
}

export function ageBandForDob(dateOfBirth: string, todayISO: string): AnonymizedCohortRow['ageBand'] {
  const months = calculateCalendarAge(dateOfBirth, { asOfDate: todayISO }).totalMonths;
  if (months < 6) return '0-5m';
  if (months < 12) return '6-11m';
  if (months < 24) return '12-23m';
  if (months < 60) return '24-59m';
  if (months < 216) return '5-17y';
  return '18y+';
}

/**
 * Produces strictly PII-redacted CSV rows suitable for CSR/NGO donor reporting.
 * Never exports names, phone numbers, exact dates of birth, or street addresses.
 */
export function buildAnonymizedCohortCsvRows(input: {
  cohortId: string;
  profiles: readonly Profile[];
  outreachTasks: readonly OutreachTask[];
  attestations: readonly SignedDoseAttestation[];
  todayISO: string;
}): string[][] {
  const verifiedByChild = new Map<string, number>();
  for (const att of input.attestations) {
    if (att.revokedAt) continue;
    verifiedByChild.set(att.payload.childRef, (verifiedByChild.get(att.payload.childRef) ?? 0) + 1);
  }

  const header = [
    'Cohort ID',
    'Age Band',
    'Logged Doses',
    'Issuer-Verified Doses',
    'Outreach Attempts',
    'Latest Outreach Status',
  ];

  const rows: string[][] = input.profiles.map((profile) => {
    const tasks = input.outreachTasks.filter((t) => t.childRef === profile.id);
    const totalAttempts = tasks.reduce((sum, t) => sum + t.attemptCount, 0);
    const latestStatus =
      tasks.length > 0
        ? [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0].status
        : 'none';
    const loggedVerifiedEvents = (profile.events ?? []).filter((e) => e.provenance === 'verified').length;
    const totalVerified = loggedVerifiedEvents + (verifiedByChild.get(profile.id) ?? 0);

    return [
      input.cohortId,
      ageBandForDob(profile.dateOfBirth, input.todayISO),
      String((profile.events ?? []).length),
      String(totalVerified),
      String(totalAttempts),
      latestStatus,
    ];
  });

  return [header, ...rows];
}
