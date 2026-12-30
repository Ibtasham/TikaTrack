/**
 * Working-Parent Clinic Shift & Hours Parser
 *
 * Parses bilingual (English & Bangla) `VaccinationCentre.workingHours` strings to help
 * working caregivers quickly identify centres open in the evening (≥6:00 PM) or on
 * Friday / weekend days without fabricating new facility schedules.
 */

import type { VaccinationCentre } from '../data/vaccinationCentres';

export type CentreShiftFilter = 'all' | 'evening' | 'weekend';

function extractHoursText(centre: VaccinationCentre): string {
  const en = centre.workingHours?.en ?? '';
  const bn = centre.workingHours?.bn ?? '';
  return `${en} ${bn}`;
}

/**
 * Returns true when a facility's documented working hours include 24-hour service
 * or an evening closing time at or after 6:00 PM (18:00).
 */
export function hasEveningHours(centre: VaccinationCentre): boolean {
  const text = extractHoursText(centre);
  if (!text.trim()) return false;

  const lower = text.toLowerCase();
  if (lower.includes('24 hour') || lower.includes('24/7') || text.includes('২৪ ঘণ্টা')) {
    return true;
  }

  // Match English PM closing times like "8:00 PM", "9:30 PM", "10 PM"
  const pmRegex = /\b(\d{1,2})(?::\d{2})?\s*pm\b/gi;
  let match: RegExpExecArray | null = pmRegex.exec(lower);
  while (match !== null) {
    const hour = Number(match[1]);
    if (hour >= 6 && hour <= 11) return true;
    match = pmRegex.exec(lower);
  }

  // Match Bangla evening/night descriptors
  if (text.includes('রাত') || text.includes('সন্ধ্যা')) {
    return true;
  }

  return false;
}

/**
 * Returns true when a facility explicitly indicates Friday or weekend/daily/24h availability
 * (excluding strings that say "Friday Closed" or "শুক্রবার বন্ধ").
 */
export function hasFridayOrWeekendHours(centre: VaccinationCentre): boolean {
  const text = extractHoursText(centre);
  if (!text.trim()) return false;

  const lower = text.toLowerCase();
  if (lower.includes('24 hour') || lower.includes('24/7') || text.includes('২৪ ঘণ্টা')) {
    return true;
  }

  if (lower.includes('every day') || lower.includes('daily') || text.includes('প্রতিদিন')) {
    return true;
  }

  // Strip explicit Friday-closed clauses before testing Friday availability
  const sanitizedEn = lower
    .replace(/except\s+friday/g, '')
    .replace(/friday\s*:?\s*closed/g, '')
    .replace(/closed\s+on\s+friday/g, '')
    .replace(/fri(?:day)?\s+off/g, '');
  const sanitizedBn = text
    .replace(/শুক্রবার\s*বন্ধ/g, '')
    .replace(/শুক্রবার\s*ব্যতীত/g, '');

  const fridayOpen =
    /\bfriday\s*:?\s*\d/i.test(sanitizedEn) ||
    /\bsaturday\s*-\s*friday\b/i.test(sanitizedEn) ||
    /\bfriday\b/i.test(sanitizedEn) && !/\bclosed\b/i.test(sanitizedEn.slice(sanitizedEn.indexOf('friday'), sanitizedEn.indexOf('friday') + 25)) ||
    (sanitizedBn.includes('শুক্রবার') && !text.includes('শুক্রবার বন্ধ'));

  return fridayOpen;
}

export function filterCentresByShift(
  centres: readonly VaccinationCentre[],
  mode: CentreShiftFilter
): VaccinationCentre[] {
  if (mode === 'all') return [...centres];
  if (mode === 'evening') return centres.filter(hasEveningHours);
  return centres.filter(hasFridayOrWeekendHours);
}

export function getShiftCounts(centres: readonly VaccinationCentre[]): {
  all: number;
  evening: number;
  weekend: number;
} {
  return {
    all: centres.length,
    evening: centres.filter(hasEveningHours).length,
    weekend: centres.filter(hasFridayOrWeekendHours).length,
  };
}
