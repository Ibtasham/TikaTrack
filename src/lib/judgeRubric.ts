/**
 * Hult Prize Global Finals Rubric Self-Audit & Q&A Defense Coach
 *
 * Maps TikaTrack honestly against the 7 official progressive Hult Prize criteria
 * (Team, Idea, Impact, Business Model, PMF/GTM, Traction, Scaling) and equips
 * presenters with crisp, evidence-bounded 30-second answers to hard judge questions.
 */

export type RubricReadiness = 'STRONG_SOFTWARE' | 'PARTIAL_READY' | 'NEEDS_FIELD_PROOF';

export interface RubricCriterion {
  id: string;
  label: { en: string; bn: string };
  stage: string;
  readiness: RubricReadiness;
  evidenceNote: { en: string; bn: string };
  gapToWin: { en: string; bn: string };
  routeLink: string;
}

export interface DefenseQuestion {
  id: string;
  category: string;
  question: { en: string; bn: string };
  answer30s: { en: string; bn: string };
  proofRoute: string;
  proofLabel: { en: string; bn: string };
}

export const HULT_RUBRIC_CRITERIA: readonly RubricCriterion[] = [
  {
    id: 'team',
    label: { en: 'Team', bn: 'টিম' },
    stage: 'All Stages',
    readiness: 'NEEDS_FIELD_PROOF',
    evidenceNote: {
      en: 'Technical architecture & documentation are built; clinical/advisor roster must be presented live.',
      bn: 'সফটওয়্যার আর্কিটেকচার প্রস্তুত; তবে ক্লিনিক্যাল ও জনস্বাস্থ্য উপদেষ্টা দলের প্রমাণ সরাসরি উপস্থাপন করতে হবে।',
    },
    gapToWin: {
      en: 'Add named pediatrician advisor, public health lead, and local NGO mentor.',
      bn: 'একজন শিশুবিশেষজ্ঞ উপদেষ্টা, জনস্বাস্থ্য নেতৃত্ব ও স্থানীয় এনজিও মেন্টর যুক্ত করুন।',
    },
    routeLink: '/showcase',
  },
  {
    id: 'idea',
    label: { en: 'Idea & Root Cause', bn: 'আইডিয়া ও মূল সমস্যা' },
    stage: 'All Stages',
    readiness: 'STRONG_SOFTWARE',
    evidenceNote: {
      en: 'Targets continuity drop-off (~400k under-immunized), BRN-gap mobility, monsoon shocks, and shift-hour barriers.',
      bn: 'আংশিক টিকাপ্রাপ্ত শিশু (~৪ লক্ষ), জন্ম নিবন্ধনহীনতা, বন্যা স্থানান্তর ও কর্মজীবী মায়ের সময়ের বাধা সমাধান করে।',
    },
    gapToWin: {
      en: 'Quote verbatim insights from 15+ local caregiver & CHW interviews.',
      bn: '১৫+ অভিভাবক ও স্বাস্থ্যকর্মীর সরাসরি সাক্ষাৎকারের উদ্ধৃতি যুক্ত করুন।',
    },
    routeLink: '/evidence',
  },
  {
    id: 'impact',
    label: { en: 'Impact Measurement (SDG 3)', bn: 'প্রভাব পরিমাপ (SDG 3)' },
    stage: 'All Stages',
    readiness: 'STRONG_SOFTWARE',
    evidenceNote: {
      en: 'Zero-PII ledger, 4 separated verification tiers, k < 5 suppression, WHO MOV funnel, no fake stats.',
      bn: 'ব্যক্তিগত তথ্যহীন লেজার, ৪ স্তরের যাচাই, k < 5 গোপনীয়তা ও WHO MOV ফানেল রয়েছে।',
    },
    gapToWin: {
      en: 'Replace synthetic demo numbers with 8–12 week ward pilot completion ratios.',
      bn: 'ডেমো তথ্যের পরিবর্তে ৮–১২ সপ্তাহের পাইলটের প্রকৃত ফলাফল যুক্ত করুন।',
    },
    routeLink: '/impact',
  },
  {
    id: 'business',
    label: { en: 'Business Model & Unit Economics', bn: 'বিজনেস মডেল' },
    stage: 'All Stages',
    readiness: 'PARTIAL_READY',
    evidenceNote: {
      en: 'Free for parents; B2B2C clinic/NGO SaaS + RMG/CSR sponsor model with stress-tested simulator.',
      bn: 'অভিভাবকদের জন্য ফ্রি; ক্লিনিক/এনজিও SaaS ও RMG/CSR স্পনসর মডেলসহ স্ট্রেস-টেস্ট সিমুলেটর।',
    },
    gapToWin: {
      en: 'Validate willingness-to-pay with 3+ private clinics or 1 RMG CSR buyer.',
      bn: '৩+ ক্লিনিক বা ১টি RMG CSR অংশীদারের পেমেন্ট সম্মতি যাচাই করুন।',
    },
    routeLink: '/partner',
  },
  {
    id: 'pmf',
    label: { en: 'Product-Market Fit & GTM', bn: 'PMF ও গো-টু-মার্কেট' },
    stage: 'Nationals',
    readiness: 'PARTIAL_READY',
    evidenceNote: {
      en: 'Direct SMS/WhatsApp deep links, Voice/IVR scripts, evening clinic filter, and foldable QR card live.',
      bn: 'সরাসরি SMS/WhatsApp, ভয়েস/IVR স্ক্রিপ্ট, সন্ধ্যার ক্লিনিক ফিল্টার ও ভাঁজযোগ্য QR কার্ড সক্রিয়।',
    },
    gapToWin: {
      en: 'Measure repeat usage and reminder-to-visit conversion in 1 Dhaka/Gazipur ward.',
      bn: 'ঢাকা বা গাজীপুরের ১টি ওয়ার্ডে পুনরায় ব্যবহার ও ভিজিট রূপান্তর হার পরিমাপ করুন।',
    },
    routeLink: '/reminders',
  },
  {
    id: 'traction',
    label: { en: 'Traction & Validation', bn: 'ট্র্যাকশন ও যাচাই' },
    stage: 'Incubator / Accelerator',
    readiness: 'NEEDS_FIELD_PROOF',
    evidenceNote: {
      en: 'Zero fake traction claimed. Full 8-document ethical pilot toolkit is ready in docs/pilot/.',
      bn: 'কোনো ভুয়া ট্র্যাকশন দাবি করা হয়নি। ৮টি পাইলট নথি docs/pilot/ ফোল্ডারে প্রস্তুত।',
    },
    gapToWin: {
      en: 'Secure 2 non-binding clinic/NGO LOIs and complete baseline interviews.',
      bn: '২টি ক্লিনিক/এনজিও-র প্রাথমিক আগ্রহপত্র ও বেসলাইন সাক্ষাৎকার সম্পন্ন করুন।',
    },
    routeLink: '/outreach',
  },
  {
    id: 'scaling',
    label: { en: 'Scaling & Global Defensibility', bn: 'বৈশ্বিক সম্প্রসারণ' },
    stage: 'Global Finals',
    readiness: 'STRONG_SOFTWARE',
    evidenceNote: {
      en: 'Multi-country schedule packs (BD/IN/KE/NG/PK), HL7 FHIR R4 & DHIS2 exports, WHO DAK audit.',
      bn: 'বহু-দেশীয় প্যাক (BD/IN/KE/NG/PK), HL7 FHIR R4 ও DHIS2 এক্সপোর্ট এবং WHO DAK অডিট।',
    },
    gapToWin: {
      en: 'Confirm DPG certification roadmap and local NITAG/MoH partnership path.',
      bn: 'DPG সার্টিফিকেশন ও স্বাস্থ্য মন্ত্রণালয়ের অংশীদারিত্বের রোডম্যাপ নিশ্চিত করুন।',
    },
    routeLink: '/showcase',
  },
];

export const JUDGE_DEFENSE_QUESTIONS: readonly DefenseQuestion[] = [
  {
    id: 'vaxepi',
    category: 'Competition / Gov Tech',
    question: {
      en: 'Why won’t Bangladesh’s official VaxEPI system make TikaTrack obsolete?',
      bn: 'সরকারি VaxEPI সিস্টেম থাকতে টিকাট্র্যাকের প্রয়োজন কেন?',
    },
    answer30s: {
      en: 'VaxEPI is a great official registration portal—we never compete with or replace it. TikaTrack is the complementary last-mile continuity layer for families who fall outside portals: children without birth registration numbers, migrant urban-slum households, working mothers needing evening/Friday centres, and offline CHW follow-ups. We export FHIR R4 and DHIS2 CSVs so data flows back seamlessly.',
      bn: 'VaxEPI সরকারি নিবন্ধন পোর্টাল—আমরা সেটির প্রতিদ্বন্দ্বী নই, বরং পরিপূরক। জন্ম নিবন্ধনহীন শিশু, স্থানান্তরিত পরিবার, সন্ধ্যার ক্লিনিক খোঁজা কর্মজীবী মা ও অফলাইন স্বাস্থ্যকর্মীদের ফলো-আপের জন্য টিকাট্র্যাক কাজ করে। FHIR R4 ও DHIS2 এক্সপোর্টের মাধ্যমে তথ্য সহজেই সমন্বয় করা যায়।',
    },
    proofRoute: '/evidence',
    proofLabel: { en: 'WHO DAK & Wedge', bn: 'WHO DAK ম্যাট্রিক্স' },
  },
  {
    id: 'wtp',
    category: 'Business Model',
    question: {
      en: 'Who actually pays when low-income parents can’t?',
      bn: 'অভিভাবকরা ফ্রি ব্যবহার করলে আয় কোথা থেকে আসবে?',
    },
    answer30s: {
      en: 'Parents stay free forever. Private pediatric clinics and diagnostic networks pay per-clinic SaaS for reduced no-shows, automated Bangla reminders, and verifiable digital receipts. In underserved hubs, RMG factories and NGO/CSR sponsors fund sponsored outreach pods at roughly a couple of dollars per family per year—and we stress-test 0% grant subsidy and 2× SMS spikes live in our simulator.',
      bn: 'অভিভাবকদের জন্য সবসময় ফ্রি। বেসরকারি শিশু ক্লিনিকগুলো নো-শো কমানো ও ডিজিটাল রসিদের জন্য SaaS ফি দেয়, আর পিছিয়ে পড়া এলাকায় গার্মেন্টস (RMG) ও এনজিও/CSR স্পনসররা স্বল্প খরচে আউটরিচ ফান্ড করে। সিমুলেটরে ০% গ্রান্ট ও ২× SMS খরচ স্ট্রেস-টেস্ট করা যায়।',
    },
    proofRoute: '/partner',
    proofLabel: { en: 'RMG & Pricing Model', bn: 'RMG ও প্রাইসিং' },
  },
  {
    id: 'no-smartphone',
    category: 'Accessibility',
    question: {
      en: 'What if the mother has a feature phone or low literacy?',
      bn: 'মায়ের স্মার্টফোন না থাকলে বা পড়তে কষ্ট হলে কীভাবে কাজ করবে?',
    },
    answer30s: {
      en: 'TikaTrack is designed for the household, not just an app store. CHWs run it offline on one shared phone and hand families a foldable bilingual QR wallet card plus a printable transfer slip. Reminders support UCS-2 Bangla SMS deep links, low-literacy audio preview, and telecom-ready IVR voice scripts with opt-out DTMF controls.',
      bn: 'শুধু স্মার্টফোন নয়—স্বাস্থ্যকর্মী অফলাইনে এক ফোনেই পরিচালনা করতে পারেন এবং পরিবারকে দেন ভাঁজ করা QR ওয়ালেট কার্ড ও রেফারেল স্লিপ। বাংলা SMS, অডিও প্রিভিউ এবং IVR ভয়েস স্ক্রিপ্ট কম সাক্ষর পরিবারের জন্য তৈরি।',
    },
    proofRoute: '/reminders',
    proofLabel: { en: 'SMS & Voice/IVR', bn: 'SMS ও ভয়েস স্টুডিও' },
  },
  {
    id: 'flood-mobility',
    category: 'Field Resilience',
    question: {
      en: 'What happens when a family loses their card or gets displaced by monsoon floods?',
      bn: 'বর্ষার বন্যায় কার্ড হারালে বা পরিবার স্থানান্তরিত হলে কী হবে?',
    },
    answer30s: {
      en: 'Instead of restarting vaccines from zero, caregivers or CHWs open a zero-BRN referral slip tied to an opaque hash ID, listing recorded doses, pending due dates, surrogate caregiver authorization, and the 16263 helpline. In the new ward, any clinic can scan or read the summary immediately—even offline.',
      bn: 'শুরু থেকে টিকা দেওয়ার বদলে বেনামী রেফারেল কোডযুক্ত স্লিপ তৈরি করা হয়—যাতে পূর্ববর্তী ডোজ, পরবর্তী তারিখ, আত্মীয়ের অনুমোদন ও ১৬২৬৩ হেল্পলাইন থাকে। নতুন ওয়ার্ডের ক্লিনিক অফলাইনেই তা দেখে ধারাবাহিকতা রাখতে পারে।',
    },
    proofRoute: '/tracker',
    proofLabel: { en: 'Referral Slip Tool', bn: 'রেফারেল স্লিপ' },
  },
  {
    id: 'honest-traction',
    category: 'Credibility',
    question: {
      en: 'Do you have paying users or pilot data right now?',
      bn: 'আপনাদের কি এখন কোনো পেইং কাস্টমার বা পাইলট ডেটা আছে?',
    },
    answer30s: {
      en: 'No—and we refuse to fabricate traction. Every demo metric is explicitly labelled DEMO DATA, unreviewed clinical dosing claims are safety-gated from our assistant, and our revenue assumptions are tagged UNVALIDATED. What is complete today is a production-tested prototype, an 8-document ethical pilot toolkit, and a concrete 8–12 week ward validation protocol ready to execute immediately.',
      bn: 'না—এবং আমরা কোনো ভুয়া ট্র্যাকশন দেখাই না। প্রতিটি ডেমো ডেটা স্পষ্টভাবে DEMO DATA চিহ্নিত, অপর্যালোচিত চিকিৎসা দাবি গেট করা, এবং আয়-ব্যয় UNVALIDATED হিসেবে দেখানো। আজ প্রস্তুত রয়েছে পূর্ণাঙ্গ প্রোটোটাইপ ও ৮টি নথির পাইলট টুলকিট।',
    },
    proofRoute: '/showcase',
    proofLabel: { en: 'Honest Traction Table', bn: 'বাস্তব অগ্রগতি' },
  },
  {
    id: 'global-scale',
    category: 'Global Finals Scaling',
    question: {
      en: 'Isn’t this just a Bangladesh-only tool?',
      bn: 'এটি কি শুধু বাংলাদেশের জন্য সীমাবদ্ধ?',
    },
    answer30s: {
      en: 'Bangladesh is our focused wedge, not our ceiling. Our scheduling, messaging, and interoperability layers are decoupled into declarative country packs—already architected as blueprints for India (U-WIN), Kenya (Chanjo), Nigeria (DHIS2), and Pakistan. Notice how switching from Bangla UCS-2 to Swahili GSM-7 cuts SMS cost roughly in half.',
      bn: 'বাংলাদেশ আমাদের শুরুর বাজার, সীমা নয়। সময়সূচি ও বার্তা স্তর আলাদা কান্ট্রি প্যাকে সাজানো—ভারত, কেনিয়া, নাইজেরিয়া ও পাকিস্তানের নকশাসহ। বাংলা UCS-2 থেকে সোয়াহিলি GSM-7-এ গেলে SMS খরচ প্রায় অর্ধেক কমে যায়।',
    },
    proofRoute: '/showcase',
    proofLabel: { en: 'Multi-Country Packs', bn: 'বহু-দেশীয় প্যাক' },
  },
];
