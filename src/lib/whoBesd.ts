/**
 * WHO BeSD (Behavioural and Social Drivers of Vaccination) 4-Domain Diagnostic
 *
 * Implements a lightweight, non-PII caregiver check mapped directly to the
 * 4 official WHO BeSD domains:
 *  1. Thinking & Feeling (perceived safety, importance, confidence)
 *  2. Social Processes (community norms, gender autonomy, trusted influencers)
 *  3. Motivation (readiness / intention to vaccinate)
 *  4. Practical Issues (clinic hours, stockouts, transport cost, missing card)
 *
 * Strictly distinguishes hesitancy from access barriers so CHWs never send
 * generic reminders to a mother facing a stockout or rigid shift schedule.
 */

export type BesdDomain = 'thinking_feeling' | 'social_processes' | 'motivation' | 'practical_issues';

export type BesdSignalLevel = 'positive' | 'mixed' | 'barrier';

export interface BesdAssessmentInput {
  thinkingFeeling: BesdSignalLevel;
  socialProcesses: BesdSignalLevel;
  motivation: BesdSignalLevel;
  practicalIssues: BesdSignalLevel;
}

export interface BesdStoredRecord extends BesdAssessmentInput {
  id: string;
  recordedAtIso: string;
  primaryBottleneck: BesdDomain | 'none';
}

export interface BesdDomainMeta {
  id: BesdDomain;
  title: { en: string; bn: string };
  question: { en: string; bn: string };
  interventionTitle: { en: string; bn: string };
  actionSteps: { en: string[]; bn: string[] };
}

export const BESD_DOMAINS: readonly BesdDomainMeta[] = [
  {
    id: 'thinking_feeling',
    title: { en: 'Thinking & Feeling', bn: 'চিন্তা ও অনুভূতি (আস্থা)' },
    question: {
      en: 'Does the caregiver trust vaccine safety and understand why routine doses matter?',
      bn: 'অভিভাবক কি টিকার নিরাপত্তা ও প্রয়োজনীয়তার ওপর আস্থা রাখেন?',
    },
    interventionTitle: {
      en: 'Empathetic IPC & Myth-vs-Fact Dialogue',
      bn: 'সহানুভূতিশীল আলোচনা ও তথ্য-ভিত্তিক পরামর্শ',
    },
    actionSteps: {
      en: [
        'Listen first without judgment; share bilingual Myth-vs-Guidance FAQ cards.',
        'Clarify mild cold / low-fever screening rules with a qualified vaccinator.',
        'Offer Shastho Batayon 16263 helpline for independent reassurance.',
      ],
      bn: [
        'বিচার না করে প্রথমে শুনুন; বাংলা তথ্য-বনাম-ভুল-ধারণা কার্ড দেখান।',
        'সর্দি বা হালকা জ্বরের ক্ষেত্রে স্বাস্থ্যকর্মীর সাথে যাচাইয়ের পরামর্শ দিন।',
        'স্বাধীন পরামর্শের জন্য স্বাস্থ্য বাতায়ন ১৬২৬৩ নম্বর শেয়ার করুন।',
      ],
    },
  },
  {
    id: 'social_processes',
    title: { en: 'Social Processes', bn: 'সামাজিক পরিবেশ ও পারিবারিক সহায়তা' },
    question: {
      en: 'Does the caregiver have family/spouse support and safe mobility to visit a centre?',
      bn: 'কেন্দ্রে যাওয়ার জন্য পরিবার/স্বামীর সহায়তা ও নিরাপদ যাতায়াতের সুযোগ আছে কি?',
    },
    interventionTitle: {
      en: 'Household & Trusted-Voice Engagement',
      bn: 'পরিবার ও বিশ্বস্ত সামাজিক নেতৃত্বের সম্পৃক্ততা',
    },
    actionSteps: {
      en: [
        'Invite spouse or elder relative into a respectful 2-minute phone call if consented.',
        'Enable surrogate-caregiver referral slip so grandparents can safely accompany the child.',
        'Engage local community leaders, female teachers, or Imam networks where appropriate.',
      ],
      bn: [
        'সম্মতি থাকলে পরিবার বা জ্যেষ্ঠ আত্মীয়ের সাথে ২ মিনিটের সৌজন্য আলোচনা করুন।',
        'দাদা-দাদি বা অন্য আত্মীয় যেন নিয়ে যেতে পারেন সেজন্য রেফারেল স্লিপ দিন।',
        'প্রয়োজনে স্থানীয় সামাজিক নেতৃত্ব, শিক্ষক বা ইমাম নেটওয়ার্কের সহায়তা নিন।',
      ],
    },
  },
  {
    id: 'motivation',
    title: { en: 'Motivation', bn: 'প্রস্তুতি ও সময়ানুবর্তিতা' },
    question: {
      en: 'Is the caregiver ready to complete the next due dose on time?',
      bn: 'অভিভাবক কি নির্ধারিত সময়ে পরবর্তী ডোজ দিতে প্রস্তুত?',
    },
    interventionTitle: {
      en: 'Low-Friction Reminders & Implementation Intention',
      bn: 'সহজ রিমাইন্ডার ও নির্দিষ্ট দিনের পরিকল্পনা',
    },
    actionSteps: {
      en: [
        'Send a concise Bangla SMS / WhatsApp reminder or low-literacy audio preview.',
        'Agree on a specific clinic day, time window, and accompanying person (plan ahead).',
        'Provide a foldable QR wallet card for kitchen/bag visibility.',
      ],
      bn: [
        'সংক্ষিপ্ত বাংলা SMS / WhatsApp রিমাইন্ডার বা ভয়েস প্রিভিউ পাঠান।',
        'নির্দিষ্ট দিন, সময় ও কে নিয়ে যাবে তা আগে থেকে ঠিক করুন।',
        'সহজে মনে রাখার জন্য ভাঁজযোগ্য QR ওয়ালেট কার্ড দিন।',
      ],
    },
  },
  {
    id: 'practical_issues',
    title: { en: 'Practical Issues', bn: 'বাস্তব বাধা (সময়, দূরত্ব, মজুদ)' },
    question: {
      en: 'Are clinic hours, stock, transport, and card access workable for this family?',
      bn: 'ক্লিনিকের সময়, টিকার মজুদ, যাতায়াত ও কার্ডের ব্যবস্থা কি পরিবারের জন্য সহজ?',
    },
    interventionTitle: {
      en: 'Access Routing, Shift Hours & Continuity Card',
      bn: 'সন্ধ্যার ক্লিনিক নির্বাচন, মজুদ যাচাই ও ব্যাকআপ কার্ড',
    },
    actionSteps: {
      en: [
        'Filter Centres for Evening ≥6 PM or Friday/Daily availability for working parents.',
        'Check local stock alert log before travel so families never face wasted trips.',
        'Issue zero-BRN transfer slip if paper card is damaged or family moved wards.',
      ],
      bn: [
        'কর্মজীবী অভিভাবকদের জন্য সন্ধ্যা ৬টার পর বা শুক্রবার খোলা কেন্দ্র খুঁজুন।',
        'যাত্রার আগে স্থানীয় স্টক লগ দেখে নিশ্চিত হোন যেন অযথা কষ্ট না হয়।',
        'কার্ড হারালে বা বাসা বদলালে জন্ম নিবন্ধনহীন রেফারেল স্লিপ দিন।',
      ],
    },
  },
];

const STORAGE_KEY = 'tikatrack_who_besd_log_v1';

export function diagnosePrimaryBottleneck(input: BesdAssessmentInput): BesdDomain | 'none' {
  // Practical access barriers take operational priority before messaging nudges
  if (input.practicalIssues === 'barrier') return 'practical_issues';
  if (input.thinkingFeeling === 'barrier') return 'thinking_feeling';
  if (input.socialProcesses === 'barrier') return 'social_processes';
  if (input.motivation === 'barrier') return 'motivation';

  if (input.practicalIssues === 'mixed') return 'practical_issues';
  if (input.thinkingFeeling === 'mixed') return 'thinking_feeling';
  if (input.socialProcesses === 'mixed') return 'social_processes';
  if (input.motivation === 'mixed') return 'motivation';

  return 'none';
}

export function loadBesdRecords(): BesdStoredRecord[] {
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

export function recordBesdAssessment(input: BesdAssessmentInput): BesdStoredRecord[] {
  const entry: BesdStoredRecord = {
    id: `besd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    recordedAtIso: new Date().toISOString(),
    ...input,
    primaryBottleneck: diagnosePrimaryBottleneck(input),
  };
  const next = [entry, ...loadBesdRecords()].slice(0, 100);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
  return next;
}

export function clearBesdRecords(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function aggregateBesdBottlenecks(
  records: readonly BesdStoredRecord[]
): Array<{ domain: BesdDomain; barrierCount: number; sharePct: number }> {
  const counts: Record<BesdDomain, number> = {
    practical_issues: 0,
    thinking_feeling: 0,
    social_processes: 0,
    motivation: 0,
  };
  for (const r of records) {
    if (r.primaryBottleneck !== 'none') {
      counts[r.primaryBottleneck] += 1;
    }
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (Object.keys(counts) as BesdDomain[]).map((domain) => ({
    domain,
    barrierCount: counts[domain],
    sharePct: total > 0 ? Number(((counts[domain] / total) * 100).toFixed(1)) : 0,
  }));
}
