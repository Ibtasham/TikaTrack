/* ---------------------------------------------------------------------------
 * Transparent Operational Dropout-Risk Scorer & Urban-Slum Barrier Playbook
 *
 * Grounded in published Bangladesh zero-dose & urban immunization barrier
 * research (UNICEF/WHO/Gavi & icddr,b Zero-Dose Learning Hub).
 *
 * STRICT SAFETY RULE:
 *   Scores ONLY verifiable operational follow-up factors (days overdue,
 *   EPI card availability, contact reachability, reported barrier codes).
 *   Never diagnoses medical conditions, never assumes "zero-dose" from
 *   missing records, and never replaces clinician judgment.
 * ------------------------------------------------------------------------- */
import type { CommunityFollowUpTask, HouseholdRecord } from './communityOutreach';
import { daysBetween, parseISODate } from './format';
import type { OutreachBarrierCode } from './outreachQueue';

export type OperationalRiskTier = 'priority' | 'elevated' | 'routine';

export interface RiskFactorBreakdown {
  code: string;
  points: number;
  label: { en: string; bn: string };
}

export interface TaskRiskAssessment {
  taskId: string;
  childName: string;
  locality: string;
  doseLabel: string;
  dueDate: string;
  daysOverdue: number;
  score: number; // 0..100 operational priority score
  tier: OperationalRiskTier;
  factors: RiskFactorBreakdown[];
  recommendedAction: { en: string; bn: string };
}

export interface BarrierPlaybookItem {
  code: OutreachBarrierCode;
  title: { en: string; bn: string };
  researchContext: { en: string; bn: string };
  chwActionSteps: { en: string[]; bn: string[] };
}

export const BANGLADESH_BARRIER_PLAYBOOKS: BarrierPlaybookItem[] = [
  {
    code: 'busy_work',
    title: { en: 'Working-Parent Clinic Hour Conflict', bn: 'কর্মজীবী অভিভাবকের সময়সংকট' },
    researchContext: {
      en: 'Garment, domestic, and day-labor caregivers in urban settlements often cannot attend morning EPI sessions without losing daily wages.',
      bn: 'শহুরে বস্তির গার্মেন্টস, গৃহকর্মী ও দিনমজুর অভিভাবকরা মজুরি হারানোর আশঙ্কায় সকালের ইপিআই সেশনে যেতে পারেন না।',
    },
    chwActionSteps: {
      en: [
        'Offer nearest evening, late-afternoon, or weekend vaccination centre timings.',
        'Coordinate a predictable appointment slot and send a 24-hour reminder SMS/voice message.',
        'Confirm whether another trusted adult caregiver can accompany the child with the EPI card.',
      ],
      bn: [
        'নিকটস্থ বিকেল, সন্ধ্যা বা সাপ্তাহিক ছুটির দিনের টিকাদান কেন্দ্রের সময়সূচি জানান।',
        'নির্দিষ্ট সময় নির্ধারণ করে ২৪ ঘণ্টা আগে SMS বা ভয়েস রিমাইন্ডার পাঠান।',
        'অভিভাবকের সম্মতিতে পরিবারের অন্য একজন বিশ্বস্ত সদস্য কার্ডসহ যেতে পারেন কিনা দেখুন।',
      ],
    },
  },
  {
    code: 'relocated',
    title: { en: 'Urban Migration / Ward Change', bn: 'এলাকা বা ওয়ার্ড পরিবর্তন (অভিবাসন)' },
    researchContext: {
      en: 'Rapid internal migration causes paper cards and clinic registers to disconnect when families move between city corporation wards.',
      bn: 'দ্রুত অভ্যন্তরীণ অভিবাসনের ফলে পরিবার এক ওয়ার্ড থেকে অন্য ওয়ার্ডে গেলে কাগজের কার্ড ও রেজিস্টারের সংযোগ বিচ্ছিন্ন হয়ে যায়।',
    },
    chwActionSteps: {
      en: [
        'Share a printable TikaTrack wallet continuity card / QR backup before the family moves.',
        'Note the new ward/area (coarse locality only) and hand off to the destination clinic Desk if consented.',
        'Remind caregivers they can ask about immunization at any nearest EPI outreach spot regardless of past address.',
      ],
      bn: [
        'স্থানান্তরের আগে প্রিন্ট করা TikaTrack পকেট কার্ড বা QR ব্যাকআপ দিন।',
        'সম্মতি থাকলে নতুন এলাকা/ওয়ার্ড নথিভুক্ত করে নিকটস্থ কেন্দ্রে রেফার করুন।',
        'অভিভাবকদের জানান যে যেকোনো নিকটস্থ ইপিআই কেন্দ্রে গিয়ে কার্ড দেখিয়ে টিকা নেওয়া যায়।',
      ],
    },
  },
  {
    code: 'child_unwell',
    title: { en: 'Postponement After Minor Illness', bn: 'সামান্য অসুস্থতার পর টিকা পিছিয়ে যাওয়া' },
    researchContext: {
      en: 'Routine childhood illness frequently causes caregivers to postpone a dose indefinitely instead of rebooking promptly.',
      bn: 'সামান্য জ্বর বা অসুস্থতার কারণে অনেক পরিবার টিকা সাময়িকভাবে বন্ধ রেখে পরবর্তীতে আর ফিরে আসে না।',
    },
    chwActionSteps: {
      en: [
        'Do NOT advise vaccinating a sick child — refer clinical clearance questions to a doctor or Shastho Batayon (16263).',
        'Schedule a soft follow-up check-in 7 days later so the family does not silently drop out.',
        'Log the visit as rescheduled rather than refused.',
      ],
      bn: [
        'অসুস্থ শিশুকে নিজে টিকা দেওয়ার পরামর্শ দেবেন না — চিকিৎসক বা ১৬২৬৩-এ যোগাযোগ করতে বলুন।',
        '৭ দিন পর পুনরায় খোঁজ নেওয়ার জন্য ফলো-আপ তারিখ নির্ধারণ করুন।',
        'টাস্কটি "প্রত্যাখ্যাত" নয়, বরং "পুনঃনির্ধারিত" হিসেবে নথিভুক্ত করুন।',
      ],
    },
  },
  {
    code: 'travel_cost',
    title: { en: 'Transport Cost & Distance Barrier', bn: 'যাতায়াত খরচ ও দূরত্বের বাধা' },
    researchContext: {
      en: 'Out-of-pocket rickshaw/bus fare and long queues disproportionately deter low-income families for multi-dose series.',
      bn: 'রিকশা/বাস ভাড়া ও দীর্ঘ লাইনের কারণে নিম্ন-আয়ের পরিবারগুলো একাধিক ডোজের ক্ষেত্রে পিছিয়ে পড়ে।',
    },
    chwActionSteps: {
      en: [
        'Identify the closest municipal satellite EPI spot instead of a distant tertiary hospital.',
        'Flag recurring transport barriers on the outreach micro-plan to prioritize mobile satellite sessions.',
        'Share exact clinic open days so families avoid wasted trips.',
      ],
      bn: [
        'দূরবর্তী হাসপাতালের বদলে নিকটস্থ স্যাটেলাইট ইপিআই স্পটের তথ্য দিন।',
        'মোবাইল সেশন পরিকল্পনার জন্য মাইক্রো-প্ল্যানে যাতায়াত বাধার বিষয়টি চিহ্নিত করুন।',
        'অযথা যাতায়াত এড়াতে কেন্দ্র খোলা থাকার সঠিক দিন ও সময় জানিয়ে দিন।',
      ],
    },
  },
  {
    code: 'fear_side_effects',
    title: { en: 'Hesitancy or Side-Effect Concerns', bn: 'পার্শ্বপ্রতিক্রিয়া নিয়ে দ্বিধা বা উদ্বেগ' },
    researchContext: {
      en: 'Unaddressed questions about mild post-vaccine fever or soreness drive silent dropout between Penta-1 and MR doses.',
      bn: 'টিকার পর হালকা জ্বর বা ব্যথা সম্পর্কে পরিষ্কার তথ্য না থাকায় অনেকে পরবর্তী ডোজ এড়িয়ে যান।',
    },
    chwActionSteps: {
      en: [
        'Listen respectfully without pressuring; share plain-language approved AEFI guidance and 16263 helpline.',
        'Remind caregivers to wait 15–30 minutes at the centre after vaccination and keep the physical card.',
        'Escalate medical safety questions to a licensed clinician.',
      ],
      bn: [
        'চাপ না দিয়ে সহানুভূতির সাথে শুনুন এবং অনুমোদিত তথ্য ও ১৬২৬৩ হেল্পলাইন শেয়ার করুন।',
        'টিকার পর ১৫–৩০ মিনিট কেন্দ্রে অপেক্ষা করার কথা মনে করিয়ে দিন।',
        'চিকিৎসা-সংক্রান্ত নিরাপত্তা প্রশ্ন নিবন্ধিত চিকিৎসকের কাছে পাঠান।',
      ],
    },
  },
  {
    code: 'vaccine_stockout',
    title: { en: 'Centre Stockout / Session Cancelled', bn: 'কেন্দ্রে টিকা সংকট বা সেশন বাতিল' },
    researchContext: {
      en: 'Being turned away once at a clinic sharply reduces caregiver trust and return completion.',
      bn: 'কেন্দ্রে গিয়ে টিকা না পেলে অভিভাবকদের আস্থা কমে যায় এবং পুনরায় আসার সম্ভাবনা কমে।',
    },
    chwActionSteps: {
      en: [
        'Confirm availability at an alternate nearby EPI centre before asking the family to return.',
        'Record the stockout barrier in operational logs so supervisors can escalate supply planning.',
        'Keep the task open and send a follow-up confirmation once stock resumes.',
      ],
      bn: [
        'পরিবারকে পুনরায় আসতে বলার আগে নিকটস্থ বিকল্প কেন্দ্রে টিকা আছে কিনা যাচাই করুন।',
        'সরবরাহ পরিকল্পনায় সহায়তার জন্য স্টকআউট তথ্য নথিভুক্ত করুন।',
        'টিকা পুনরায় পাওয়া গেলে নিশ্চিতকরণ বার্তা পাঠান।',
      ],
    },
  },
  {
    code: 'unreachable',
    title: { en: 'Phone Unreachable / Number Changed', bn: 'ফোন বন্ধ বা নম্বর পরিবর্তন' },
    researchContext: {
      en: 'Shared family phones and prepaid SIM turnover make SMS-only follow-up miss the highest-risk households.',
      bn: 'শেয়ার্ড ফোন ও সিম পরিবর্তনের কারণে কেবল SMS ফলো-আপ অনেক ঝুঁকিপূর্ণ পরিবারে পৌঁছায় না।',
    },
    chwActionSteps: {
      en: [
        'Try one alternate time window (e.g., after 6 PM when working caregivers return home).',
        'If still unreachable after 2 attempts, shift to the printable paper field roster for a consented home visit.',
        'Do not store phone numbers without explicit contact consent.',
      ],
      bn: [
        'বিকল্প সময়ে (যেমন সন্ধ্যা ৬টার পর) আরও একবার চেষ্টা করুন।',
        '২ বার চেষ্টা করেও না পেলে প্রিন্ট করা ফিল্ড রোস্টার ব্যবহার করে বাড়ি পরিদর্শনের পরিকল্পনা করুন।',
        'সম্মতি ছাড়া কারও ফোন নম্বর সংরক্ষণ করবেন না।',
      ],
    },
  },
];

export function scoreOperationalTaskRisk(
  task: CommunityFollowUpTask,
  household: HouseholdRecord | undefined,
  todayISO: string,
): TaskRiskAssessment {
  const todayDate = parseISODate(todayISO);
  const dueDate = parseISODate(task.dueDate);
  const daysOverdue =
    todayDate && dueDate ? Math.max(0, daysBetween(dueDate, todayDate)) : 0;

  const factors: RiskFactorBreakdown[] = [];
  let score = 0;

  // 1. Overdue duration
  if (daysOverdue >= 30) {
    score += 35;
    factors.push({
      code: 'overdue_30d',
      points: 35,
      label: {
        en: `${daysOverdue} days past due date`,
        bn: `নির্ধারিত তারিখের ${daysOverdue} দিন পেরিয়ে গেছে`,
      },
    });
  } else if (daysOverdue >= 14) {
    score += 24;
    factors.push({
      code: 'overdue_14d',
      points: 24,
      label: {
        en: `${daysOverdue} days past due date`,
        bn: `নির্ধারিত তারিখের ${daysOverdue} দিন পেরিয়ে গেছে`,
      },
    });
  } else if (daysOverdue > 0) {
    score += 12;
    factors.push({
      code: 'overdue_recent',
      points: 12,
      label: {
        en: `${daysOverdue} days past due date`,
        bn: `নির্ধারিত তারিখের ${daysOverdue} দিন পেরিয়ে গেছে`,
      },
    });
  }

  // 2. Missing physical EPI card (continuity risk — NOT a zero-dose claim)
  const child = household?.children.find((c) => c.id === task.childId) ?? household?.children[0];
  if (!child?.hasEpiCard) {
    score += 20;
    factors.push({
      code: 'no_epi_card',
      points: 20,
      label: {
        en: 'No physical EPI card on record',
        bn: 'রেকর্ডে মূল ইপিআই কার্ড নেই',
      },
    });
  }

  // 3. Unverified or unknown history needing record confirmation
  if (child?.historyProvenance === 'unknown' || task.taskType === 'record_verification') {
    score += 15;
    factors.push({
      code: 'needs_verification',
      points: 15,
      label: {
        en: 'History needs official card verification',
        bn: 'সরকারি কার্ড দিয়ে ইতিহাস যাচাই প্রয়োজন',
      },
    });
  }

  // 4. Repeated unreachable attempts
  const failedAttempts = task.contactAttempts.filter(
    (a) => a.status === 'unable_to_contact' || a.status === 'contact_attempted',
  ).length;
  if (failedAttempts >= 2) {
    score += 20;
    factors.push({
      code: 'unreachable_repeat',
      points: 20,
      label: {
        en: `${failedAttempts} contact attempts without reaching caregiver`,
        bn: `${failedAttempts} বার চেষ্টার পরও অভিভাবকের সাথে যোগাযোগ হয়নি`,
      },
    });
  } else if (task.status === 'unable_to_contact') {
    score += 15;
    factors.push({
      code: 'unreachable_once',
      points: 15,
      label: {
        en: 'Previously unreachable',
        bn: 'আগে যোগাযোগ সম্ভব হয়নি',
      },
    });
  }

  // 5. Missing contact consent means digital SMS/call cannot reach them
  if (household && !household.consent.contactConsent) {
    score += 10;
    factors.push({
      code: 'no_phone_consent',
      points: 10,
      label: {
        en: 'No phone contact consent (in-person follow-up needed)',
        bn: 'ফোন যোগাযোগের সম্মতি নেই (সরেজমিন ফলো-আপ প্রয়োজন)',
      },
    });
  }

  const boundedScore = Math.min(100, score);
  const tier: OperationalRiskTier =
    boundedScore >= 55 ? 'priority' : boundedScore >= 30 ? 'elevated' : 'routine';

  let recommendedAction = {
    en: 'Send standard bilingual reminder ahead of due date and remind family to bring EPI card.',
    bn: 'নির্ধারিত তারিখের আগে দ্বিভাষিক রিমাইন্ডার পাঠান ও মূল ইপিআই কার্ড আনতে বলুন।',
  };

  if (tier === 'priority') {
    if (!household?.consent.contactConsent || failedAttempts >= 2) {
      recommendedAction = {
        en: 'Add to printable zero-tech field roster for a consented home visit; confirm card history in person.',
        bn: 'প্রিন্ট করা ফিল্ড রোস্টারে যুক্ত করে বাড়ি পরিদর্শন করুন এবং সরাসরি কার্ড যাচাই করুন।',
      };
    } else {
      recommendedAction = {
        en: 'Call during evening hours (working-parent check) and confirm an accessible EPI centre slot.',
        bn: 'সন্ধ্যার সময় ফোন করে কর্মজীবী অভিভাবকের সুবিধামতো ইপিআই কেন্দ্রের সময় নিশ্চিত করুন।',
      };
    }
  } else if (tier === 'elevated') {
    recommendedAction = {
      en: 'Follow up with a privacy-safe SMS/WhatsApp message and offer card verification at next clinic session.',
      bn: 'গোপনীয়তা-নিরাপদ SMS/WhatsApp পাঠান এবং পরবর্তী সেশনে কার্ড যাচাইয়ের প্রস্তাব দিন।',
    };
  }

  return {
    taskId: task.id,
    childName: task.childName,
    locality: household?.locality ?? 'Unspecified Ward',
    doseLabel: task.doseLabel,
    dueDate: task.dueDate,
    daysOverdue,
    score: boundedScore,
    tier,
    factors,
    recommendedAction,
  };
}

export function buildPriorityFollowUpQueue(
  tasks: CommunityFollowUpTask[],
  households: HouseholdRecord[],
  todayISO: string,
): TaskRiskAssessment[] {
  const hhById = new Map(households.map((h) => [h.id, h]));
  return tasks
    .filter((task) => task.status !== 'completed' && task.status !== 'cancelled')
    .map((task) => scoreOperationalTaskRisk(task, hhById.get(task.householdId), todayISO))
    .sort((a, b) => b.score - a.score || b.daysOverdue - a.daysOverdue);
}
