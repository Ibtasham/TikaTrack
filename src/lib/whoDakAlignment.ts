/* ---------------------------------------------------------------------------
 * WHO SMART Guidelines — Immunization Digital Adaptation Kit (DAK) 8-Component
 * Self-Audit & Bangladesh VaxEPI Complementary Positioning Matrix.
 *
 * Honestly distinguishes implemented prototype capabilities from partial
 * coverage and items awaiting clinical/government/field verification.
 * ------------------------------------------------------------------------- */

export type DakAlignmentStatus = 'implemented' | 'partial' | 'pending_external';

export interface DakComponentRow {
  id: number;
  component: { en: string; bn: string };
  status: DakAlignmentStatus;
  tikaTrackEvidence: { en: string; bn: string };
  remainingGap: { en: string; bn: string };
}

export interface VaxEpiGapRow {
  dimension: { en: string; bn: string };
  vaxEpiRole: { en: string; bn: string };
  tikaTrackWedge: { en: string; bn: string };
}

export const WHO_DAK_COMPONENTS: DakComponentRow[] = [
  {
    id: 1,
    component: { en: '1. Health Interventions & Recommendations', bn: '১. স্বাস্থ্যসেবা ও টিকাদান সুপারিশ' },
    status: 'partial',
    tikaTrackEvidence: {
      en: 'Claim-level catalog in /evidence separating Bangladesh routine EPI from optional/travel vaccines.',
      bn: '/evidence পাতায় বাংলাদেশের নিয়মিত ইপিআই ও ঐচ্ছিক/ভ্রমণ টিকা পৃথক করে প্রতিটি তথ্যের উৎস রাখা হয়েছে।',
    },
    remainingGap: {
      en: 'Formal clinician sign-off pending; conflicts C-005 (catch-up caps) and C-006 (TCV circular) remain open.',
      bn: 'চিকিৎসক অনুমোদন বাকি; C-005 ও C-006 উৎস-বিরোধ এখনো অমীমাংসিত।',
    },
  },
  {
    id: 2,
    component: { en: '2. Generic Personas', bn: '২. ব্যবহারকারী ব্যক্তিত্ব (Personas)' },
    status: 'implemented',
    tikaTrackEvidence: {
      en: 'Explicit experiences for caregivers (/), CHWs (/outreach), and clinic/NGO staff (/partner) with RBAC.',
      bn: 'অভিভাবক (/), স্বাস্থ্যকর্মী (/outreach) এবং ক্লিনিক/এনজিও (/partner) — তিনটি ভূমিকার জন্য পৃথক ওয়ার্কস্পেস।',
    },
    remainingGap: {
      en: 'Needs real field usability validation with urban-slum caregivers and municipal CHWs.',
      bn: 'বাস্তব শহুরে অভিভাবক ও স্বাস্থ্যকর্মীদের সাথে ব্যবহারযোগ্যতা পরীক্ষা বাকি।',
    },
  },
  {
    id: 3,
    component: { en: '3. User Scenarios', bn: '৩. ব্যবহারকারীর বাস্তব পরিস্থিতি' },
    status: 'implemented',
    tikaTrackEvidence: {
      en: 'Covers card loss recovery, urban migration, overdue follow-up, BRN-gap referral, and travel/Hajj readiness.',
      bn: 'কার্ড হারানো, ওয়ার্ড পরিবর্তন, বিলম্বিত ডোজ ফলো-আপ, BRN-বিহীন রেফারেল এবং হজ/ভ্রমণ প্রস্তুতি সমর্থিত।',
    },
    remainingGap: {
      en: 'Multi-clinic real-world handoff scenario awaits live pilot deployment.',
      bn: 'একাধিক ক্লিনিকের মধ্যে লাইভ ডেটা হস্তান্তর এখনো পাইলট-পরবর্তী ধাপ।',
    },
  },
  {
    id: 4,
    component: { en: '4. Business Processes & Workflows', bn: '৪. কর্মপ্রক্রিয়া ও ওয়ার্কফ্লো' },
    status: 'implemented',
    tikaTrackEvidence: {
      en: 'Consent-first enrolment → schedule → reminder → barrier-aware outreach → verified outcome recording.',
      bn: 'সম্মতিসহ নিবন্ধন → সময়সূচি → রিমাইন্ডার → বাধাকেন্দ্রিক ফলো-আপ → যাচাইকৃত ফলাফল নথিভুক্তি।',
    },
    remainingGap: {
      en: 'Live telco SMS/IVR webhook callback workflows are unconfigured.',
      bn: 'লাইভ টেলিকম SMS/IVR ওয়েবহুক এখনো যুক্ত নয়।',
    },
  },
  {
    id: 5,
    component: { en: '5. Core Data Elements & Standards', bn: '৫. মূল ডেটা উপাদান ও স্ট্যান্ডার্ড' },
    status: 'partial',
    tikaTrackEvidence: {
      en: 'Dose-level ledger (VaccinationEvent) plus draft pseudonymized HL7 FHIR R4 Bundle & CVX references.',
      bn: 'ডোজভিত্তিক লেজার (VaccinationEvent) এবং খসড়া HL7 FHIR R4 বান্ডেল ও CVX ম্যাপিং প্রস্তুত।',
    },
    remainingGap: {
      en: 'Not yet certified against official Bangladesh DGHS SHR / WHO DDCC profiles.',
      bn: 'সরকারি DGHS SHR বা WHO DDCC প্রোফাইলের সাথে আনুষ্ঠানিক সনদ এখনো নেই।',
    },
  },
  {
    id: 6,
    component: { en: '6. Decision-Support Logic', bn: '৬. সিদ্ধান্ত-সহায়তা লজিক' },
    status: 'partial',
    tikaTrackEvidence: {
      en: 'Calendar-month schedule derivation, record-quality auditing, operational risk scoring, and strict clinical safety gate.',
      bn: 'ক্যালেন্ডার-মাস সূচি, রেকর্ড মান যাচাই, পরিচালন ঝুঁকি স্কোর ও ক্লিনিকাল সেফটি গেট চালু আছে।',
    },
    remainingGap: {
      en: 'Automated catch-up interval generation intentionally paused until clinicians approve C-005.',
      bn: 'C-005 অনুমোদন না হওয়া পর্যন্ত স্বয়ংক্রিয় ক্যাচ-আপ ব্যবধান নিরাপদভাবে বন্ধ রাখা হয়েছে।',
    },
  },
  {
    id: 7,
    component: { en: '7. Program Indicators & Equity', bn: '৭. কর্মসূচি সূচক ও সমতা পরিমাপ' },
    status: 'implemented',
    tikaTrackEvidence: {
      en: 'Zero-PII activity ledger, 4 separated verification tiers, k < 5 suppression, and DHIS2-ready aggregate CSV.',
      bn: 'ব্যক্তিগত তথ্যহীন লেজার, ৪টি পৃথক প্রমাণ স্তর, k < 5 গোপনীয়তা ও DHIS2 উপযোগী CSV প্রস্তুত।',
    },
    remainingGap: {
      en: 'Population denominators depend on external municipal census figures during live pilots.',
      bn: 'পাইলটের সময় প্রকৃত জনসংখ্যা ডিনমিনেটর সরকারি আদমশুমারি থেকে নিতে হবে।',
    },
  },
  {
    id: 8,
    component: { en: '8. Functional & Non-Functional Requirements', bn: '৮. কার্যকরী ও অ-কার্যকরী প্রয়োজনীয়তা' },
    status: 'partial',
    tikaTrackEvidence: {
      en: 'Offline-first PWA, EN/BN localization, SHA-256 backup verification, Firestore rules, and PostgreSQL RLS migration SQL.',
      bn: 'অফলাইন PWA, EN/BN ভাষা, SHA-256 ব্যাকআপ যাচাই, Firestore রুলস এবং PostgreSQL RLS মাইগ্রেশন প্রস্তুত।',
    },
    remainingGap: {
      en: 'Requires live Postgres RLS deployment, emulator security tests, and independent penetration testing.',
      bn: 'লাইভ Postgres RLS পরীক্ষা ও স্বাধীন পেনিট্রেশন টেস্টিং বাকি।',
    },
  },
];

export const VAXEPI_COMPLEMENTARY_MATRIX: VaxEpiGapRow[] = [
  {
    dimension: { en: 'Official Identity & Registration', bn: 'সরকারি নিবন্ধন ও পরিচয়' },
    vaxEpiRole: {
      en: 'National digital registry (vaxepi.gov.bd) anchored to verified Birth Registration Numbers (BRN) for HPV & TCV campaigns.',
      bn: 'জন্মনিবন্ধন নম্বর (BRN) ভিত্তিক জাতীয় ডিজিটাল নিবন্ধন পোর্টাল (HPV ও TCV ক্যাম্পেইন)।',
    },
    tikaTrackWedge: {
      en: 'Stores NO BRN/NID — tracks non-identifying BRN-readiness flags so NGOs can support undocumented urban/migrant children toward spot registration.',
      bn: 'কোনো BRN/NID সংরক্ষণ করে না — বরং নথিপত্রবিহীন শিশুর জন্য স্পট-রেজিস্ট্রেশন সহায়তায় এনজিওদের তথ্য দেয়।',
    },
  },
  {
    dimension: { en: 'Connectivity & Low-End Devices', bn: 'ইন্টারনেট ও ডিভাইস সীমাবদ্ধতা' },
    vaxEpiRole: {
      en: 'Designed primarily as an online portal/app with live central server synchronization.',
      bn: 'মূলত অনলাইন পোর্টাল ও কেন্দ্রীয় সার্ভার সিঙ্কভিত্তিক ব্যবস্থা।',
    },
    tikaTrackWedge: {
      en: 'Full offline-first PWA vault, foldable paper QR wallet card, zero-tech printed field roster, and low-literacy audio/IVR scripts.',
      bn: 'সম্পূর্ণ অফলাইন PWA, ভাঁজ করা QR পকেট কার্ড, প্রিন্ট করা ফিল্ড রোস্টার এবং অডিও/IVR স্ক্রিপ্ট।',
    },
  },
  {
    dimension: { en: 'Out-of-School & Migrant Continuity', bn: 'স্কুল-বহির্ভূত ও অভিবাসী ধারাবাহিকতা' },
    vaxEpiRole: {
      en: 'School-based delivery efficiently reached 90%+ HPV and 42.47M TCV campaign targets (2024–2025).',
      bn: 'স্কুলভিত্তিক ক্যাম্পেইনে HPV ও ৪.২৪ কোটি শিশুর TCV লক্ষ্যমাত্রায় বিশাল সাফল্য (২০২৪–২০২৫)।',
    },
    tikaTrackWedge: {
      en: 'Focuses on the harder-to-reach margin: out-of-school adolescents, informal madrasas, evening working-parent schedules, and inter-ward moves.',
      bn: 'স্কুল-বহির্ভূত কিশোরী, কওমি মাদ্রাসা, কর্মজীবী অভিভাবকের সন্ধ্যাকালীন সময় ও আন্তঃওয়ার্ড স্থানান্তর ফলো-আপ।',
    },
  },
  {
    dimension: { en: 'Lifespan & Private-Clinic Readiness', bn: 'সারা জীবনের ও প্রাইভেট ক্লিনিক সেবা' },
    vaxEpiRole: {
      en: 'Focused on public EPI & national campaign antigens.',
      bn: 'মূলত সরকারি ইপিআই ও জাতীয় ক্যাম্পেইন টিকাকেন্দ্রিক।',
    },
    tikaTrackWedge: {
      en: 'Pairs free public routine tracking with adult/Hajj/travel/pregnancy checklists and paid clinic workflow SaaS (proposed revenue engine).',
      bn: 'বিনামূল্যে শিশু ট্র্যাকিংয়ের পাশাপাশি হজ/ভ্রমণ/গর্ভাবস্থা ও প্রাইভেট ক্লিনিক ওয়ার্কফ্লো SaaS (প্রস্তাবিত আয়)।',
    },
  },
];

export function summarizeDakAlignment(rows: readonly DakComponentRow[] = WHO_DAK_COMPONENTS): {
  total: number;
  implemented: number;
  partial: number;
  pendingExternal: number;
  readinessPct: number;
} {
  const total = rows.length;
  const implemented = rows.filter((r) => r.status === 'implemented').length;
  const partial = rows.filter((r) => r.status === 'partial').length;
  const pendingExternal = rows.filter((r) => r.status === 'pending_external').length;
  const readinessPct = total > 0 ? Math.round(((implemented + partial * 0.5) / total) * 100) : 0;
  return { total, implemented, partial, pendingExternal, readinessPct };
}
