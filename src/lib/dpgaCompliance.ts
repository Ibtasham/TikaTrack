/**
 * Digital Public Goods Alliance (DPGA) 9-Indicator Standard Self-Audit
 * & OpenHIE Architecture Mapping
 *
 * Honest self-assessment showing exactly which DPGA indicators are already
 * engineered in TikaTrack vs. which governance/licensing steps remain open
 * before submitting to the formal Digital Public Goods Registry.
 */

export type DpgaStatus = 'ENGINEERED' | 'PARTIAL' | 'GOVERNANCE_PENDING';

export interface DpgaIndicatorItem {
  code: string;
  indicator: { en: string; bn: string };
  status: DpgaStatus;
  evidence: { en: string; bn: string };
  nextAction: { en: string; bn: string };
}

export const DPGA_INDICATORS: readonly DpgaIndicatorItem[] = [
  {
    code: '1',
    indicator: { en: 'Relevance to SDGs', bn: 'SDG প্রাসঙ্গিকতা (SDG 3)' },
    status: 'ENGINEERED',
    evidence: {
      en: 'Directly targets SDG 3 immunization continuity with separated software output vs. pilot outcome tiers.',
      bn: 'SDG 3 টিকাদান ধারাবাহিকতাকে লক্ষ্য করে বাস্তব আউটপুট ও পাইলট ফলাফল আলাদা রাখে।',
    },
    nextAction: {
      en: 'Attach 8–12 week ward pilot completion dataset when finished.',
      bn: 'পাইলট শেষ হলে ৮–১২ সপ্তাহের প্রকৃত ডেটা সংযুক্ত করুন।',
    },
  },
  {
    code: '2',
    indicator: { en: 'Use of Approved Open Licenses', bn: 'অনুমোদিত ওপেন সোর্স লাইসেন্স' },
    status: 'GOVERNANCE_PENDING',
    evidence: {
      en: 'Codebase structure supports open licensing; formal entity-level OSI license & asset rights audit pending.',
      bn: 'কোডবেস ওপেন লাইসেন্স উপযোগী; তবে চূড়ান্ত OSI লাইসেন্স ও মিডিয়া অধিকার যাচাই বাকি।',
    },
    nextAction: {
      en: 'Confirm MIT/Apache-2.0 LICENSE and verify third-party media/font attributions.',
      bn: 'MIT/Apache-2.0 লাইসেন্স ও মিডিয়া অধিকার চূড়ান্ত করুন।',
    },
  },
  {
    code: '3',
    indicator: { en: 'Clear Ownership', bn: 'স্বচ্ছ মালিকানা ও গভর্ন্যান্স' },
    status: 'GOVERNANCE_PENDING',
    evidence: {
      en: 'Core repo exists; legal nonprofit/social-enterprise entity & contributor agreement (CLA) not yet published.',
      bn: 'রিপোজিটরি প্রস্তুত; কিন্তু আইনি সংস্থা ও কন্ট্রিবিউটর নীতিমালা এখনো প্রকাশ করা হয়নি।',
    },
    nextAction: {
      en: 'Publish clear maintainer/ownership statement and governance charter.',
      bn: 'রক্ষণাবেক্ষণকারী ও মালিকানা সনদ প্রকাশ করুন।',
    },
  },
  {
    code: '4',
    indicator: { en: 'Platform Independence', bn: 'প্ল্যাটফর্ম স্বাধীনতা' },
    status: 'ENGINEERED',
    evidence: {
      en: 'Runs offline-first on standard web browsers/PWA with localStorage vault; cloud DB & SMS gateways are strictly optional.',
      bn: 'সাধারণ ব্রাউজার ও PWA-তে অফলাইন-ফার্স্ট চলে; ক্লাউড ও SMS গেটওয়ে সম্পূর্ণ ঐচ্ছিক।',
    },
    nextAction: {
      en: 'Validate containerized self-hosting recipe with an independent NGO partner.',
      bn: 'স্বতন্ত্র এনজিও অংশীদারের মাধ্যমে সেলফ-হোস্টিং পরীক্ষা করুন।',
    },
  },
  {
    code: '5',
    indicator: { en: 'Documentation', bn: 'ব্যবহার ও কারিগরি ডকুমেন্টেশন' },
    status: 'ENGINEERED',
    evidence: {
      en: 'Includes CHANGELOG, readiness audit, 8-doc field pilot toolkit (docs/pilot/), and bilingual in-app guides.',
      bn: 'CHANGELOG, প্রস্তুতি প্রতিবেদন, ৮টি পাইলট নথি ও দ্বিভাষিক নির্দেশিকা যুক্ত আছে।',
    },
    nextAction: {
      en: 'Publish public OpenAPI spec for optional server sync endpoints.',
      bn: 'ঐচ্ছিক সার্ভার সিঙ্ক API-এর জন্য পাবলিক OpenAPI স্পেক প্রকাশ করুন।',
    },
  },
  {
    code: '6',
    indicator: { en: 'Mechanism for Extracting Data', bn: 'ডেটা এক্সপোর্ট ও পোর্টেবিলিটি' },
    status: 'ENGINEERED',
    evidence: {
      en: '1-click JSON backup, SHA-256 tamper-evident envelopes, CSV schedules, HL7 FHIR R4 Bundle, and DHIS2 CSV exports.',
      bn: 'JSON ব্যাকআপ, SHA-256 যাচাই, CSV, HL7 FHIR R4 ও DHIS2 CSV এক্সপোর্ট সক্রিয়।',
    },
    nextAction: {
      en: 'Run external FHIR R4 validator suite against sample pseudonymized export.',
      bn: 'বহিঃস্থ FHIR R4 ভ্যালিডেটরে নমুনা এক্সপোর্ট যাচাই করুন।',
    },
  },
  {
    code: '7',
    indicator: { en: 'Adherence to Privacy & Laws', bn: 'গোপনীয়তা ও আইন পরিপালন' },
    status: 'PARTIAL',
    evidence: {
      en: 'Zero NID/BRN required, consent-first outreach, k < 5 suppression, device-local audit log, and Postgres RLS migration.',
      bn: 'NID/BRN বাধ্যতামূলক নয়, সম্মতি-প্রথম আউটরিচ, k < 5 গোপনীয়তা ও অডিট লগ রয়েছে।',
    },
    nextAction: {
      en: 'Complete formal Bangladesh Digital Security / Health Data legal review prior to live cloud sync.',
      bn: 'ক্লাউড সিঙ্কের আগে স্থানীয় স্বাস্থ্য-ডেটা আইনি পর্যালোচনা সম্পন্ন করুন।',
    },
  },
  {
    code: '8',
    indicator: { en: 'Adherence to Standards & Best Practices', bn: 'আন্তর্জাতিক মানদণ্ড অনুসরণ' },
    status: 'ENGINEERED',
    evidence: {
      en: 'Aligned with WHO DAK 8 components, WHO BeSD 4 domains, WHO MOV categories, CVX references, TypeScript strict, and automated tests.',
      bn: 'WHO DAK, WHO BeSD, WHO MOV ও CVX মানদণ্ড এবং স্বয়ংক্রিয় টেস্ট অনুসরণ করে।',
    },
    nextAction: {
      en: 'Complete qualified clinician verification of pending evidence conflicts C-005 & C-006.',
      bn: 'চিকিৎসকের মাধ্যমে C-005 ও C-006 দ্বন্দ্বগুলো চূড়ান্ত যাচাই করুন।',
    },
  },
  {
    code: '9',
    indicator: { en: 'Do No Harm by Design (9A/9B/9C)', bn: 'Do No Harm (নিরাপত্তা ও সুরক্ষা)' },
    status: 'ENGINEERED',
    evidence: {
      en: '9A: Encrypted-ready local/RLS design + pseudonymized exports. 9B: C1 RAG safety gate blocks unreviewed dosing facts. 9C: Privacy-safe SMS/referral slips omit child names by default & include opt-out.',
      bn: '9A: ছদ্মনামের এক্সপোর্ট ও RLS। 9B: অপর্যালোচিত ডোজিং তথ্য বন্ধ। 9C: শিশুর নাম গোপন ও অপ্ট-আউট সুবিধা।',
    },
    nextAction: {
      en: 'Conduct independent penetration test & youth safeguarding review before field scale.',
      bn: 'মাঠপর্যায়ে বড় পরিসরের আগে স্বাধীন নিরাপত্তা পরীক্ষা সম্পন্ন করুন।',
    },
  },
];

export function summarizeDpgaAudit(items: readonly DpgaIndicatorItem[] = DPGA_INDICATORS): {
  total: number;
  engineered: number;
  partial: number;
  pendingGovernance: number;
} {
  return {
    total: items.length,
    engineered: items.filter((i) => i.status === 'ENGINEERED').length,
    partial: items.filter((i) => i.status === 'PARTIAL').length,
    pendingGovernance: items.filter((i) => i.status === 'GOVERNANCE_PENDING').length,
  };
}
