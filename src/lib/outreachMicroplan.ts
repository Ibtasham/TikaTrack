/* ---------------------------------------------------------------------------
 * Community Health Worker (CHW) Micro-Planning, Fuzzy Duplicate Detection &
 * Safe CSV Household Importer.
 *
 * Pure operational planning utilities — never fabricates consent, patient
 * histories, or clinical catch-up recommendations.
 * ------------------------------------------------------------------------- */
import type { CommunityFollowUpTask, HouseholdRecord } from './communityOutreach';
import { normalizeBdPhone } from './directMessaging';

export interface DuplicateMatch {
  candidateName: string;
  existingHouseholdId: string;
  existingChildName: string;
  existingLocality: string;
  score: number;
  reason: 'exact_card_ref' | 'exact_name_and_dob' | 'fuzzy_name_and_locality';
}

export interface CsvParsedHouseholdRow {
  rowNumber: number;
  childPreferredName: string;
  childDateOfBirth: string | null;
  childApproxAgeMonths: number | null;
  locality: string;
  guardianLabel: string;
  guardianContact: string;
  epiCardRef: string;
  preferredLanguage: 'en' | 'bn';
  error: string | null;
  duplicate: DuplicateMatch | null;
}

export interface LocalityMicroplanRow {
  locality: string;
  households: number;
  withoutEpiCard: number;
  openTasks: number;
  overdueTasks: number;
  plannedVisits: number;
  completedTasks: number;
  priorityScore: number;
  estimatedDoseUnits: number;
}

export function normalizeNameForMatching(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

export function nameSimilarity(a: string, b: string): number {
  const na = normalizeNameForMatching(a);
  const nb = normalizeNameForMatching(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const maxLen = Math.max(na.length, nb.length);
  return Math.max(0, 1 - levenshteinDistance(na, nb) / maxLen);
}

export function findPotentialDuplicateHouseholds(
  candidate: {
    childPreferredName: string;
    childDateOfBirth?: string | null;
    locality?: string;
    epiCardRef?: string;
  },
  existing: HouseholdRecord[],
): DuplicateMatch | null {
  const cardRef = candidate.epiCardRef?.trim().toLowerCase() ?? '';
  const loc = normalizeNameForMatching(candidate.locality ?? '');

  let best: DuplicateMatch | null = null;

  for (const h of existing) {
    const sameLoc = loc && normalizeNameForMatching(h.locality) === loc;
    for (const child of h.children) {
      if (cardRef && child.epiCardRef && child.epiCardRef.trim().toLowerCase() === cardRef) {
        return {
          candidateName: candidate.childPreferredName,
          existingHouseholdId: h.id,
          existingChildName: child.preferredName,
          existingLocality: h.locality,
          score: 1,
          reason: 'exact_card_ref',
        };
      }

      const sim = nameSimilarity(candidate.childPreferredName, child.preferredName);
      if (
        candidate.childDateOfBirth &&
        child.dateOfBirth &&
        candidate.childDateOfBirth === child.dateOfBirth &&
        sim >= 0.85
      ) {
        const match: DuplicateMatch = {
          candidateName: candidate.childPreferredName,
          existingHouseholdId: h.id,
          existingChildName: child.preferredName,
          existingLocality: h.locality,
          score: Math.round(sim * 100) / 100,
          reason: 'exact_name_and_dob',
        };
        if (!best || match.score > best.score) best = match;
        continue;
      }

      if (sameLoc && sim >= 0.8) {
        const match: DuplicateMatch = {
          candidateName: candidate.childPreferredName,
          existingHouseholdId: h.id,
          existingChildName: child.preferredName,
          existingLocality: h.locality,
          score: Math.round(sim * 100) / 100,
          reason: 'fuzzy_name_and_locality',
        };
        if (!best || match.score > best.score) best = match;
      }
    }
  }

  return best;
}

/** Minimal RFC-4180 CSV line tokenizer handling quoted fields & escaped quotes. */
export function splitCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) rows.push(row);
  return rows;
}

function findHeaderIndex(headers: string[], aliases: string[]): number {
  const normalized = headers.map((h) => h.trim().toLowerCase().replace(/[\s_-]+/g, ''));
  for (const alias of aliases) {
    const idx = normalized.indexOf(alias.toLowerCase().replace(/[\s_-]+/g, ''));
    if (idx !== -1) return idx;
  }
  return -1;
}

export function parseHouseholdCsv(
  csvText: string,
  existingHouseholds: HouseholdRecord[],
): { rows: CsvParsedHouseholdRow[]; headerError: string | null } {
  const matrix = splitCsvRows(csvText.replace(/^\uFEFF/, ''));
  if (matrix.length < 2) {
    return { rows: [], headerError: 'CSV must include a header row and at least one household row.' };
  }

  const headers = matrix[0];
  const nameIdx = findHeaderIndex(headers, ['child_name', 'childName', 'name', 'child', 'শিশুরনাম']);
  const dobIdx = findHeaderIndex(headers, ['dob', 'date_of_birth', 'dateOfBirth', 'birthDate', 'জন্মতারিখ']);
  const ageIdx = findHeaderIndex(headers, ['age_months', 'approx_age_months', 'ageMonths']);
  const locIdx = findHeaderIndex(headers, ['locality', 'ward', 'area', 'union', 'এলাকা', 'ওয়ার্ড']);
  const guardianIdx = findHeaderIndex(headers, ['guardian', 'guardian_label', 'parent', 'caregiver']);
  const phoneIdx = findHeaderIndex(headers, ['phone', 'mobile', 'contact', 'guardian_contact', 'মোবাইল']);
  const cardIdx = findHeaderIndex(headers, ['epi_card', 'card_ref', 'epiCardRef', 'card']);
  const langIdx = findHeaderIndex(headers, ['lang', 'language', 'preferred_language']);

  if (nameIdx === -1) {
    return {
      rows: [],
      headerError: 'Missing required column: child_name (or name).',
    };
  }

  const rows: CsvParsedHouseholdRow[] = [];
  for (let i = 1; i < Math.min(matrix.length, 501); i += 1) {
    const cols = matrix[i];
    const childPreferredName = (cols[nameIdx] ?? '').trim().slice(0, 120);
    const rawDob = dobIdx >= 0 ? (cols[dobIdx] ?? '').trim() : '';
    const rawAge = ageIdx >= 0 ? (cols[ageIdx] ?? '').trim() : '';
    const locality = (locIdx >= 0 ? cols[locIdx] ?? '' : '').trim().slice(0, 120) || 'Unspecified Ward';
    const guardianLabel = (guardianIdx >= 0 ? cols[guardianIdx] ?? '' : '').trim().slice(0, 120);
    const rawPhone = phoneIdx >= 0 ? (cols[phoneIdx] ?? '').trim() : '';
    const normalizedPhone = normalizeBdPhone(rawPhone);
    const epiCardRef = (cardIdx >= 0 ? cols[cardIdx] ?? '' : '').trim().slice(0, 64);
    const rawLang = (langIdx >= 0 ? cols[langIdx] ?? '' : '').trim().toLowerCase();

    let error: string | null = null;
    if (!childPreferredName) {
      error = 'Child name is required.';
    } else if (rawDob && !/^\d{4}-\d{2}-\d{2}$/.test(rawDob)) {
      error = 'Date of birth must be YYYY-MM-DD.';
    } else if (rawPhone && !normalizedPhone) {
      error = 'Phone number is not a valid Bangladesh mobile number.';
    }

    const parsedAge = rawAge && Number.isFinite(Number(rawAge)) ? Math.max(0, Math.round(Number(rawAge))) : null;
    const duplicate = error
      ? null
      : findPotentialDuplicateHouseholds(
          {
            childPreferredName,
            childDateOfBirth: rawDob || null,
            locality,
            epiCardRef,
          },
          existingHouseholds,
        );

    rows.push({
      rowNumber: i + 1,
      childPreferredName,
      childDateOfBirth: rawDob || null,
      childApproxAgeMonths: parsedAge,
      locality,
      guardianLabel,
      guardianContact: normalizedPhone ? `0${normalizedPhone.slice(3)}` : '',
      epiCardRef,
      preferredLanguage: rawLang === 'en' ? 'en' : 'bn',
      error,
      duplicate,
    });
  }

  return { rows, headerError: null };
}

export function buildLocalityMicroplan(
  households: HouseholdRecord[],
  tasks: CommunityFollowUpTask[],
  todayISO: string,
): LocalityMicroplanRow[] {
  const byLocality = new Map<string, LocalityMicroplanRow>();
  const hhLocality = new Map<string, string>();

  const ensure = (loc: string): LocalityMicroplanRow => {
    const key = loc.trim() || 'Unspecified Ward';
    let row = byLocality.get(key);
    if (!row) {
      row = {
        locality: key,
        households: 0,
        withoutEpiCard: 0,
        openTasks: 0,
        overdueTasks: 0,
        plannedVisits: 0,
        completedTasks: 0,
        priorityScore: 0,
        estimatedDoseUnits: 0,
      };
      byLocality.set(key, row);
    }
    return row;
  };

  for (const h of households) {
    const loc = h.locality?.trim() || 'Unspecified Ward';
    hhLocality.set(h.id, loc);
    const row = ensure(loc);
    row.households += 1;
    const hasAnyCard = h.children.length > 0 && h.children.every((child) => child.hasEpiCard);
    if (!hasAnyCard) row.withoutEpiCard += 1;
  }

  for (const task of tasks) {
    const loc = hhLocality.get(task.householdId) || 'Unspecified Ward';
    const row = ensure(loc);
    if (task.status === 'completed') {
      row.completedTasks += 1;
      continue;
    }
    if (task.status === 'cancelled') continue;

    row.openTasks += 1;
    if (task.status === 'visit_planned') row.plannedVisits += 1;
    if (task.dueDate < todayISO) row.overdueTasks += 1;
  }

  return [...byLocality.values()]
    .map((r) => ({
      ...r,
      // Transparent operational prioritization (overdue weighted highest, then open & missing cards)
      priorityScore: r.overdueTasks * 3 + r.openTasks + r.withoutEpiCard * 2,
      // Operational planning buffer: open follow-up doses + 10% wastage buffer (rounded up)
      estimatedDoseUnits: r.openTasks === 0 ? 0 : Math.ceil(r.openTasks * 1.1),
    }))
    .sort((a, b) => b.priorityScore - a.priorityScore || b.overdueTasks - a.overdueTasks);
}

export const SAMPLE_HOUSEHOLD_CSV = [
  'child_name,dob,locality,guardian,phone,epi_card,lang',
  'Amina Khatun,2026-08-15,Mirpur Ward 11,Salma Begum,01711000111,EPI-MP-001,bn',
  'Rafiul Islam,2026-05-10,Mirpur Ward 11,Karim Uddin,01812000222,EPI-MP-002,bn',
  'Nusrat Jahan,2025-11-20,Korail Block B,Rina Akter,01913000333,,bn',
].join('\n');
