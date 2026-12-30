/**
 * Adolescent HPV (Out-of-School Girls & Madrasas) & Maternal TT/Td Companion
 *
 * Addresses Bangladesh's 2024–2025 HPV campaign gap (reaching out-of-school girls
 * aged 10–14 lacking birth certificates or smartphones for VaxEPI) and routine
 * maternal TT/Td awareness without storing NID/BRN or issuing clinical prescriptions.
 */

export type CohortSegment =
  | 'oos_girl_10_14'
  | 'madrasa_student'
  | 'nomadic_char_settlement'
  | 'maternal_tt_td';

export interface EquityOutreachLine {
  id: string;
  segment: CohortSegment;
  locality: string;
  estimatedCount: number;
  brnBarrierFlag: boolean;
  rumorConcernFlag: boolean;
  trustedChannel: 'imam_madrasa' | 'female_chw_doorstep' | 'factory_desk' | 'mobile_miking';
  recordedAtIso: string;
}

const STORAGE_KEY = 'tikatrack_hpv_maternal_lines_v1';

export const COHORT_SEGMENT_META: Record<CohortSegment, { en: string; bn: string }> = {
  oos_girl_10_14: {
    en: 'Out-of-school girls (10–14 yrs)',
    bn: 'স্কুল-বহির্ভূত কিশোরী (১০–১৪ বছর)',
  },
  madrasa_student: {
    en: 'Qawmi / community madrasa cohort',
    bn: 'কওমি / স্থানীয় মাদ্রাসা শিক্ষার্থী',
  },
  nomadic_char_settlement: {
    en: 'Floating / char / Bede settlement',
    bn: 'ভাসমান / চর / বেদে জনগোষ্ঠী',
  },
  maternal_tt_td: {
    en: 'Maternal TT / Td follow-up cohort',
    bn: 'মা ও গর্ভবতীদের TT / Td ফলো-আপ',
  },
};

export function loadEquityOutreachLines(): EquityOutreachLine[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addEquityOutreachLine(
  entry: Omit<EquityOutreachLine, 'id' | 'recordedAtIso'>
): EquityOutreachLine[] {
  const safeCount = Math.max(1, Math.min(5000, Math.round(entry.estimatedCount)));
  const item: EquityOutreachLine = {
    id: `eq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    segment: entry.segment,
    locality: entry.locality.trim().slice(0, 80) || 'Unnamed Ward',
    estimatedCount: safeCount,
    brnBarrierFlag: entry.brnBarrierFlag,
    rumorConcernFlag: entry.rumorConcernFlag,
    trustedChannel: entry.trustedChannel,
    recordedAtIso: new Date().toISOString(),
  };
  const next = [item, ...loadEquityOutreachLines()].slice(0, 40);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function removeEquityOutreachLine(id: string): EquityOutreachLine[] {
  const next = loadEquityOutreachLines().filter((l) => l.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function summarizeEquityLines(lines: readonly EquityOutreachLine[]): {
  totalEstimatedReached: number;
  brnBarrierCohorts: number;
  rumorFlagCohorts: number;
  oosAndMadrasaTotal: number;
} {
  return {
    totalEstimatedReached: lines.reduce((sum, l) => sum + l.estimatedCount, 0),
    brnBarrierCohorts: lines.filter((l) => l.brnBarrierFlag).length,
    rumorFlagCohorts: lines.filter((l) => l.rumorConcernFlag).length,
    oosAndMadrasaTotal: lines
      .filter((l) => l.segment === 'oos_girl_10_14' || l.segment === 'madrasa_student' || l.segment === 'nomadic_char_settlement')
      .reduce((sum, l) => sum + l.estimatedCount, 0),
  };
}
