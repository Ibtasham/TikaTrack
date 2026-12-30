/**
 * Cross-Ward Transfer & Flood-Displacement Continuity Referral Slip
 *
 * Addresses two acute Bangladesh immunization dropout drivers:
 * 1. Monsoon flooding / waterlogging / urban slum eviction displacement
 * 2. Working-mother / RMG shift handoff to surrogate caregivers (grandparents/relatives)
 *
 * Produces a privacy-safe, offline-usable, non-identifying referral summary that
 * complements (never replaces) the official paper EPI card or DGHS registry.
 */

import type { Profile } from '../types';
import { sha256Hex } from './sha256';
import { generatePersonalizedSchedule } from './smartScheduler';
import { todayISO } from './format';

export type DisplacementReason =
  | 'monsoon_flood'
  | 'work_migration'
  | 'housing_relocation'
  | 'surrogate_caregiver'
  | 'lost_card_backup';

export interface ReferralSlipOptions {
  reason: DisplacementReason;
  destinationArea: string;
  surrogateAuthorized: boolean;
  includeChildFirstName: boolean;
  preferredLanguage: 'bn' | 'en';
}

export interface ReferralSlipSummary {
  referenceCode: string;
  generatedDate: string;
  reason: DisplacementReason;
  destinationArea: string;
  preferredLanguage: 'bn' | 'en';
  surrogateAuthorized: boolean;
  displayLabel: string;
  completedCount: number;
  overdueCount: number;
  nextDueSummary: Array<{ vaccineId: string; doseNumber: number; scheduledDate: string }>;
  recentDosesSummary: Array<{ vaccineId: string; doseNumber: number | null; date: string }>;
  shareTextEn: string;
  shareTextBn: string;
}

export const DISPLACEMENT_REASON_LABELS: Record<
  DisplacementReason,
  { en: string; bn: string }
> = {
  monsoon_flood: {
    en: 'Monsoon flood / temporary shelter',
    bn: 'বর্ষা-বন্যা / অস্থায়ী আশ্রয়কেন্দ্র',
  },
  work_migration: {
    en: 'Work / garment-zone relocation',
    bn: 'কর্মক্ষেত্র / গার্মেন্টস এলাকায় স্থানান্তর',
  },
  housing_relocation: {
    en: 'Household moved to new ward',
    bn: 'নতুন ওয়ার্ড বা বাসায় স্থানান্তর',
  },
  surrogate_caregiver: {
    en: 'Relative / caregiver accompanying child',
    bn: 'আত্মীয় বা অন্য অভিভাবকের মাধ্যমে ভিজিট',
  },
  lost_card_backup: {
    en: 'Paper EPI card damaged or misplaced',
    bn: 'কাগজের ইপিআই কার্ড নষ্ট বা হারিয়ে গেছে',
  },
};

export function buildDisplacementReferralSlip(
  profile: Profile,
  options: ReferralSlipOptions
): ReferralSlipSummary {
  const generatedDate = todayISO();
  const digest = sha256Hex(`${profile.id}:${profile.dateOfBirth}:tikatrack-referral-v1`);
  const referenceCode = `TT-REF-${digest.slice(0, 8).toUpperCase()}`;

  const events = [...(profile.events ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const schedule = generatePersonalizedSchedule(profile.dateOfBirth, profile);

  const overdue = schedule.filter((d) => d.status === 'overdue');
  const upcoming = schedule
    .filter((d) => d.status === 'due-today' || d.status === 'upcoming' || d.status === 'overdue')
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
    .slice(0, 4)
    .map((d) => ({
      vaccineId: d.vaccineId,
      doseNumber: d.doseNumber,
      scheduledDate: d.scheduledDate,
    }));

  const recentDosesSummary = events.slice(-4).map((e) => ({
    vaccineId: e.vaccineId,
    doseNumber: e.doseNumber,
    date: e.date,
  }));

  const firstName = (profile.name || '').trim().split(/\s+/)[0] || 'Child';
  const displayLabel = options.includeChildFirstName ? firstName : referenceCode;
  const dest = options.destinationArea.trim() || 'Nearest EPI / static clinic';
  const reasonEn = DISPLACEMENT_REASON_LABELS[options.reason].en;
  const reasonBn = DISPLACEMENT_REASON_LABELS[options.reason].bn;

  const upcomingLinesEn =
    upcoming.length > 0
      ? upcoming.map((u) => `- ${u.vaccineId.toUpperCase()} (Dose ${u.doseNumber}): ${u.scheduledDate}`).join('\n')
      : '- No immediate pending routine doses recorded';

  const upcomingLinesBn =
    upcoming.length > 0
      ? upcoming.map((u) => `- ${u.vaccineId.toUpperCase()} (ডোজ ${u.doseNumber}): ${u.scheduledDate}`).join('\n')
      : '- এই মুহূর্তে কোনো বকেয়া নিয়মিত ডোজ নেই';

  const shareTextEn = [
    `TikaTrack Continuity Referral (${referenceCode})`,
    `Date: ${generatedDate}`,
    `Ref: ${displayLabel} | Reason: ${reasonEn}`,
    `Destination / Ward: ${dest}`,
    `Recorded doses: ${events.length} | Flagged overdue: ${overdue.length}`,
    options.surrogateAuthorized ? 'Caregiver note: Relative authorized to accompany child.' : '',
    'Pending doses to review with vaccinator:',
    upcomingLinesEn,
    'Notice: Continuity aid only—not an official DGHS/EPI card. Call 16263 for guidance.',
  ]
    .filter(Boolean)
    .join('\n');

  const shareTextBn = [
    `টিকাট্র্যাক ধারাবাহিকতা রেফারেল (${referenceCode})`,
    `তারিখ: ${generatedDate}`,
    `রেফ: ${displayLabel} | কারণ: ${reasonBn}`,
    `গন্তব্য / এলাকা: ${dest}`,
    `রেকর্ডকৃত ডোজ: ${events.length} | বিলম্বিত: ${overdue.length}`,
    options.surrogateAuthorized ? 'নোট: নির্ধারিত আত্মীয়/অভিভাবক শিশুকে নিয়ে যেতে পারবেন।' : '',
    'স্বাস্থ্যকর্মীর সাথে যাচাইযোগ্য পরবর্তী ডোজ:',
    upcomingLinesBn,
    'সতর্কতা: এটি সহায়ক রেকর্ড মাত্র—সরকারি ইপিআই কার্ডের বিকল্প নয়। পরামর্শে ১৬২৬৩।',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    referenceCode,
    generatedDate,
    reason: options.reason,
    destinationArea: dest,
    preferredLanguage: options.preferredLanguage,
    surrogateAuthorized: options.surrogateAuthorized,
    displayLabel,
    completedCount: events.length,
    overdueCount: overdue.length,
    nextDueSummary: upcoming,
    recentDosesSummary,
    shareTextEn,
    shareTextBn,
  };
}
