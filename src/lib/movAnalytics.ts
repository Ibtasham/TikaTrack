/**
 * WHO Missed Opportunities for Vaccination (MOV) & Dose-Series Drop-Off Analytics
 *
 * Pure, privacy-preserving calculation engine separating synthetic demo observations
 * from real local operational records. Zero personal identifiers are stored.
 */

export type MovCauseCode =
  | 'unscreened_sick_visit'
  | 'card_not_brought'
  | 'stockout'
  | 'rigid_hours'
  | 'provider_hesitancy'
  | 'caregiver_postponed';

export type ObservationOrigin = 'demo_synthetic' | 'real_local';

export interface MovObservation {
  id: string;
  origin: ObservationOrigin;
  month: string;
  totalEligibleVisits: number;
  missedOpportunityVisits: number;
  recoveredWithin14Days: number;
  causes: Record<MovCauseCode, number>;
}

export interface SeriesFunnelStage {
  stageId: string;
  labelEn: string;
  labelBn: string;
  targetCount: number;
  completedCount: number;
  retentionPct: number;
  dropoffFromPrevPct: number;
}

export interface MovSummary {
  origin: ObservationOrigin;
  totalEligibleVisits: number;
  totalMissedOpportunities: number;
  totalRecoveredWithin14Days: number;
  movRatePct: number | null;
  recoveryRatePct: number | null;
  smallSampleWarning: boolean;
  causeBreakdown: Array<{
    code: MovCauseCode;
    labelEn: string;
    labelBn: string;
    count: number;
    sharePct: number;
  }>;
  topActionEn: string;
  topActionBn: string;
}

export const MOV_CAUSE_META: Record<
  MovCauseCode,
  { labelEn: string; labelBn: string; actionEn: string; actionBn: string }
> = {
  unscreened_sick_visit: {
    labelEn: 'Unscreened clinic visit',
    labelBn: 'যাচাইবিহীন ক্লিনিক ভিজিট',
    actionEn: 'Add 10-second immunization status prompt at sick-child & growth-check triage.',
    actionBn: 'অসুস্থ শিশু ও গ্রোথ-চেক ট্রায়াজে ১০ সেকেন্ডের টিকা যাচাই প্রম্পট যুক্ত করুন।',
  },
  card_not_brought: {
    labelEn: 'EPI card left at home',
    labelBn: 'ইপিআই কার্ড বাসায় থাকা',
    actionEn: 'Issue QR fold-in-half wallet backup card and direct Bangla reminder card.',
    actionBn: 'ভাঁজ করা QR ওয়ালেট ব্যাকআপ কার্ড ও সরাসরি বাংলা রিমাইন্ডার কার্ড দিন।',
  },
  stockout: {
    labelEn: 'Vaccine / diluent stockout',
    labelBn: 'টিকা বা ডাইলিউয়েন্ট ঘাটতি',
    actionEn: 'Log facility stock flag and auto-offer nearest open alternative centre before travel.',
    actionBn: 'কেন্দ্রের মজুদ ফ্ল্যাগ করে যাত্রার আগেই নিকটস্থ খোলা বিকল্প কেন্দ্র দেখান।',
  },
  rigid_hours: {
    labelEn: 'Rigid daytime clinic hours',
    labelBn: 'সীমিত দিনের ক্লিনিক সময়',
    actionEn: 'Route working parents to evening / Friday-open centres and weekend shifts.',
    actionBn: 'কর্মজীবী অভিভাবকদের সন্ধ্যা ও শুক্রবার খোলা কেন্দ্রে yönনির্দেশনা দিন।',
  },
  provider_hesitancy: {
    labelEn: 'False contraindication deferral',
    labelBn: 'অকারণ স্থগিতকরণ (মৃদু অসুস্থতা)',
    actionEn: 'Share concise WHO/EPI screening checklist for mild cold or low fever triage.',
    actionBn: 'সর্দি বা মৃদু জ্বরের ক্ষেত্রে সংক্ষিপ্ত WHO/EPI যাচাই তালিকা ব্যবহার করুন।',
  },
  caregiver_postponed: {
    labelEn: 'Caregiver requested deferral',
    labelBn: 'অভিভাবকের অনুরোধে বিলম্ব',
    actionEn: 'Trigger calm myth-vs-guidance card and 7-day courteous follow-up task.',
    actionBn: 'সংক্ষিপ্ত তথ্য-বনাম-ভুল-ধারণা কার্ড ও ৭ দিনের সৌজন্য ফলো-আপ তৈরি করুন।',
  },
};

export const MOV_CAUSE_CODES: readonly MovCauseCode[] = [
  'unscreened_sick_visit',
  'card_not_brought',
  'stockout',
  'rigid_hours',
  'provider_hesitancy',
  'caregiver_postponed',
];

export function computeMovSummary(
  observations: readonly MovObservation[],
  originFilter: ObservationOrigin
): MovSummary {
  const filtered = observations.filter((o) => o.origin === originFilter);
  const totalEligibleVisits = filtered.reduce((sum, o) => sum + Math.max(0, o.totalEligibleVisits), 0);
  const totalMissedOpportunities = filtered.reduce(
    (sum, o) => sum + Math.max(0, Math.min(o.totalEligibleVisits, o.missedOpportunityVisits)),
    0
  );
  const totalRecoveredWithin14Days = filtered.reduce(
    (sum, o) => sum + Math.max(0, Math.min(o.missedOpportunityVisits, o.recoveredWithin14Days)),
    0
  );

  const causeTotals: Record<MovCauseCode, number> = {
    unscreened_sick_visit: 0,
    card_not_brought: 0,
    stockout: 0,
    rigid_hours: 0,
    provider_hesitancy: 0,
    caregiver_postponed: 0,
  };

  for (const obs of filtered) {
    for (const code of MOV_CAUSE_CODES) {
      causeTotals[code] += Math.max(0, obs.causes[code] ?? 0);
    }
  }

  const totalCauses = Object.values(causeTotals).reduce((a, b) => a + b, 0);
  const causeBreakdown = MOV_CAUSE_CODES.map((code) => ({
    code,
    labelEn: MOV_CAUSE_META[code].labelEn,
    labelBn: MOV_CAUSE_META[code].labelBn,
    count: causeTotals[code],
    sharePct: totalCauses > 0 ? Number(((causeTotals[code] / totalCauses) * 100).toFixed(1)) : 0,
  })).sort((a, b) => b.count - a.count);

  const topCauseCode = causeBreakdown[0]?.count > 0 ? causeBreakdown[0].code : 'unscreened_sick_visit';

  return {
    origin: originFilter,
    totalEligibleVisits,
    totalMissedOpportunities,
    totalRecoveredWithin14Days,
    movRatePct:
      totalEligibleVisits > 0
        ? Number(((totalMissedOpportunities / totalEligibleVisits) * 100).toFixed(1))
        : null,
    recoveryRatePct:
      totalMissedOpportunities > 0
        ? Number(((totalRecoveredWithin14Days / totalMissedOpportunities) * 100).toFixed(1))
        : null,
    smallSampleWarning: totalEligibleVisits > 0 && totalEligibleVisits < 30,
    causeBreakdown,
    topActionEn: MOV_CAUSE_META[topCauseCode].actionEn,
    topActionBn: MOV_CAUSE_META[topCauseCode].actionBn,
  };
}

export function computeSeriesDropoffFunnel(
  stages: ReadonlyArray<{ stageId: string; labelEn: string; labelBn: string; completedCount: number }>
): SeriesFunnelStage[] {
  const baseline = stages[0]?.completedCount ?? 0;
  return stages.map((stage, index) => {
    const safeCompleted = Math.max(0, stage.completedCount);
    const prev = index === 0 ? safeCompleted : Math.max(0, stages[index - 1].completedCount);
    const retentionPct = baseline > 0 ? Number(((safeCompleted / baseline) * 100).toFixed(1)) : 0;
    const dropoffFromPrevPct =
      index === 0 || prev === 0 ? 0 : Number((((prev - safeCompleted) / prev) * 100).toFixed(1));

    return {
      stageId: stage.stageId,
      labelEn: stage.labelEn,
      labelBn: stage.labelBn,
      targetCount: baseline,
      completedCount: safeCompleted,
      retentionPct,
      dropoffFromPrevPct,
    };
  });
}

/**
 * Clearly-labelled SYNTHETIC demonstration dataset illustrating a hypothetical
 * 3-month peri-urban clinic cohort (NOT real pilot or DGHS data).
 */
export function createDemoMovObservations(): MovObservation[] {
  return [
    {
      id: 'demo-mov-m1',
      origin: 'demo_synthetic',
      month: 'Month 1 (Demo)',
      totalEligibleVisits: 180,
      missedOpportunityVisits: 46,
      recoveredWithin14Days: 19,
      causes: {
        unscreened_sick_visit: 14,
        card_not_brought: 11,
        stockout: 6,
        rigid_hours: 7,
        provider_hesitancy: 4,
        caregiver_postponed: 4,
      },
    },
    {
      id: 'demo-mov-m2',
      origin: 'demo_synthetic',
      month: 'Month 2 (Demo)',
      totalEligibleVisits: 205,
      missedOpportunityVisits: 39,
      recoveredWithin14Days: 24,
      causes: {
        unscreened_sick_visit: 10,
        card_not_brought: 9,
        stockout: 5,
        rigid_hours: 8,
        provider_hesitancy: 4,
        caregiver_postponed: 3,
      },
    },
    {
      id: 'demo-mov-m3',
      origin: 'demo_synthetic',
      month: 'Month 3 (Demo)',
      totalEligibleVisits: 215,
      missedOpportunityVisits: 31,
      recoveredWithin14Days: 22,
      causes: {
        unscreened_sick_visit: 8,
        card_not_brought: 6,
        stockout: 4,
        rigid_hours: 6,
        provider_hesitancy: 3,
        caregiver_postponed: 4,
      },
    },
  ];
}

export function createDemoSeriesFunnel(): SeriesFunnelStage[] {
  return computeSeriesDropoffFunnel([
    { stageId: 'bcg', labelEn: 'Birth / BCG', labelBn: 'জন্ম / বিসিজি', completedCount: 240 },
    { stageId: 'penta1', labelEn: 'Penta-1 (6 wks)', labelBn: 'পেন্টা-১ (৬ সপ্তাহ)', completedCount: 228 },
    { stageId: 'penta2', labelEn: 'Penta-2 (10 wks)', labelBn: 'পেন্টা-২ (১০ সপ্তাহ)', completedCount: 211 },
    { stageId: 'penta3', labelEn: 'Penta-3 (14 wks)', labelBn: 'পেন্টা-৩ (১৪ সপ্তাহ)', completedCount: 194 },
    { stageId: 'mr1', labelEn: 'MR-1 (9 mos)', labelBn: 'এমআর-১ (৯ মাস)', completedCount: 176 },
    { stageId: 'mr2', labelEn: 'MR-2 (15 mos)', labelBn: 'এমআর-২ (১৫ মাস)', completedCount: 162 },
  ]);
}
