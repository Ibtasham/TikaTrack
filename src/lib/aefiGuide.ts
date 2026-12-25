import type { Language } from '../i18n/types';
import { formatDate, todayISO } from './format';

export type AefiVaccineKey =
  | 'general'
  | 'bcg'
  | 'pentavalent'
  | 'pcv'
  | 'opv_ipv'
  | 'mr'
  | 'tcv'
  | 'hpv'
  | 'tetanus';

export type AefiTimingKey =
  | 'immediate'
  | 'within_48h'
  | 'days_3_14'
  | 'weeks_3_plus';

export type AefiSymptomId =
  | 'site_soreness'
  | 'mild_fever'
  | 'fussiness'
  | 'bcg_papule'
  | 'delayed_rash'
  | 'high_fever'
  | 'prolonged_cry'
  | 'expanding_abscess'
  | 'breathing_swelling'
  | 'seizure'
  | 'widespread_hives';

export type AefiUrgency = 'expected' | 'consult' | 'urgent';

export interface AefiSymptomOption {
  id: AefiSymptomId;
  severity: 'mild' | 'caution' | 'red_flag';
  label: { en: string; bn: string };
}

export interface AefiVaccineOption {
  id: AefiVaccineKey;
  label: { en: string; bn: string };
}

export interface AefiTimingOption {
  id: AefiTimingKey;
  label: { en: string; bn: string };
}

export interface AefiAssessmentInput {
  vaccine: AefiVaccineKey;
  timing: AefiTimingKey;
  symptoms: readonly AefiSymptomId[];
}

export interface AefiAssessmentResult {
  urgency: AefiUrgency;
  headline: { en: string; bn: string };
  summary: { en: string; bn: string };
  careSteps: ReadonlyArray<{ en: string; bn: string }>;
  vaccineNote: { en: string; bn: string };
  call16263: boolean;
}

export const AEFI_VACCINE_OPTIONS: readonly AefiVaccineOption[] = [
  { id: 'pentavalent', label: { en: 'Pentavalent (DTP-HepB-Hib)', bn: 'পেন্টাভ্যালেন্ট' } },
  { id: 'bcg', label: { en: 'BCG (Tuberculosis)', bn: 'বিসিজি (যক্ষ্মা)' } },
  { id: 'pcv', label: { en: 'PCV-10 (Pneumococcal)', bn: 'পিসিভি-১০' } },
  { id: 'opv_ipv', label: { en: 'OPV / fIPV (Polio)', bn: 'ওপিভি / এফআইপিভি (পোলিও)' } },
  { id: 'mr', label: { en: 'MR (Measles–Rubella)', bn: 'এমআর (হাম-রুবেলা)' } },
  { id: 'tcv', label: { en: 'TCV (Typhoid)', bn: 'টিসিভি (টাইফয়েড)' } },
  { id: 'hpv', label: { en: 'HPV', bn: 'এইচপিভি' } },
  { id: 'tetanus', label: { en: 'TT / Td / Tdap', bn: 'টিটি / টিডি / টিড্যাপ' } },
  { id: 'general', label: { en: 'Other / General vaccine', bn: 'অন্যান্য / সাধারণ টিকা' } },
];

export const AEFI_TIMING_OPTIONS: readonly AefiTimingOption[] = [
  { id: 'immediate', label: { en: '0–30 min (at clinic)', bn: '০–৩০ মিনিট (কেন্দ্রে)' } },
  { id: 'within_48h', label: { en: 'Within 48 hours', bn: '৪৮ ঘণ্টার মধ্যে' } },
  { id: 'days_3_14', label: { en: '3–14 days later', bn: '৩–১৪ দিন পর' } },
  { id: 'weeks_3_plus', label: { en: '3+ weeks later', bn: '৩+ সপ্তাহ পর' } },
];

export const AEFI_SYMPTOM_OPTIONS: readonly AefiSymptomOption[] = [
  {
    id: 'site_soreness',
    severity: 'mild',
    label: { en: 'Mild redness, warmth, or soreness at injection site', bn: 'টিকার স্থানে হালকা লালচে ভাব, উষ্ণতা বা ব্যথা' },
  },
  {
    id: 'mild_fever',
    severity: 'mild',
    label: { en: 'Mild fever (< 38.5°C / 101.3°F)', bn: 'হালকা জ্বর (৩৮.৫°সে / ১০১.৩°ফা এর নিচে)' },
  },
  {
    id: 'fussiness',
    severity: 'mild',
    label: { en: 'Mild fussiness, sleepiness, or reduced feeding', bn: 'সামান্য কান্না, ঘুম ভাব বা খাওয়ায় অরুচি' },
  },
  {
    id: 'bcg_papule',
    severity: 'mild',
    label: { en: 'Small red bump / crusting at BCG arm (2–6 wks)', bn: 'বিসিজি স্থানে ছোট ফোস্কা বা মামড়ি (২–৬ সপ্তাহ)' },
  },
  {
    id: 'delayed_rash',
    severity: 'mild',
    label: { en: 'Light blotchy rash or mild fever (day 5–12 after MR)', bn: 'হালকা ফুসকুড়ি বা মৃদু জ্বর (MR এর ৫–১২ দিনে)' },
  },
  {
    id: 'high_fever',
    severity: 'caution',
    label: { en: 'High fever (≥ 39°C / 102.2°F) or lasting > 48 hours', bn: 'উচ্চ জ্বর (≥ ৩৯°সে / ১০২.২°ফা) বা ৪৮ ঘণ্টার বেশি' },
  },
  {
    id: 'prolonged_cry',
    severity: 'caution',
    label: { en: 'Continuous inconsolable crying for 3+ hours', bn: 'টানা ৩ ঘণ্টার বেশি থামানো না যাওয়া কান্না' },
  },
  {
    id: 'expanding_abscess',
    severity: 'caution',
    label: { en: 'Large painful pus lump or swollen armpit gland', bn: 'বড় পুঁজযুক্ত ফোড়া বা বগলের গ্রন্থি ফুলে যাওয়া' },
  },
  {
    id: 'breathing_swelling',
    severity: 'red_flag',
    label: { en: 'Difficulty breathing, wheezing, or lip/face swelling', bn: 'শ্বাসকষ্ট, শোঁ শোঁ শব্দ বা ঠোঁট/মুখ ফুলে যাওয়া' },
  },
  {
    id: 'seizure',
    severity: 'red_flag',
    label: { en: 'Convulsion / seizure or sudden unresponsiveness', bn: 'খিঁচুনি বা হঠাৎ নিস্তেজ ও অসাড় হয়ে যাওয়া' },
  },
  {
    id: 'widespread_hives',
    severity: 'red_flag',
    label: { en: 'Sudden widespread hives, pale skin, or collapse', bn: 'হঠাৎ সারা শরীরে চাকা/ফুসকুড়ি বা নিস্তেজ হয়ে পড়া' },
  },
];

const VACCINE_NOTES: Record<AefiVaccineKey, { en: string; bn: string }> = {
  pentavalent: {
    en: 'Pentavalent commonly causes mild fever and thigh soreness within 24–48 hours. Apply a clean cool damp cloth; never massage the leg or apply herbal/turmeric pastes.',
    bn: 'পেন্টাভ্যালেন্টের পর ২৪–৪৮ ঘণ্টা উরুতে ব্যথা ও হালকা জ্বর স্বাভাবিক। পরিষ্কার ঠান্ডা ভিজা কাপড় আলতোভাবে দিন; কখনো ম্যাসাজ বা হলুদ/গাছড়া প্রলেপ দেবেন না।',
  },
  bcg: {
    en: 'A small papule appearing 2–6 weeks after BCG that forms a tiny crust and heals into a flat scar is the normal immune take. Keep clean and dry without squeezing or ointments.',
    bn: 'বিসিজি দেওয়ার ২–৬ সপ্তাহ পর ছোট গুটি হয়ে হালকা ঘা ও দাগ তৈরি হওয়া স্বাভাবিক প্রক্রিয়া। স্থানটি পরিষ্কার ও শুকনো রাখুন; চাপবেন না বা মলম লাগাবেন না।',
  },
  pcv: {
    en: 'PCV-10 may cause mild tenderness at the thigh and low-grade fever during the first 48 hours; encourage fluids/breastfeeding and light clothing.',
    bn: 'পিসিভি-১০ এর পর প্রথম ৪৮ ঘণ্টায় হালকা জ্বর ও উরুতে ব্যথা হতে পারে। মায়ের দুধ বা তরল বেশি দিন এবং হালকা সুতি কাপড় পরান।',
  },
  opv_ipv: {
    en: 'Oral OPV drops rarely cause soreness; fIPV intradermal/IM injection may leave minor redness for 24–48 hours.',
    bn: 'মুখে খাওয়ার ওপিভি ফোঁটায় সাধারণত ব্যথা হয় না; এফআইপিভি ইনজেকশনের স্থানে ১–২ দিন সামান্য লালচে ভাব থাকতে পারে।',
  },
  mr: {
    en: 'MR (Measles–Rubella) reactions typically appear later (days 5–12) as brief mild fever or light rash and resolve on their own in 2–3 days.',
    bn: 'এমআর (হাম-রুবেলা) টিকার পর সাধারণত ৫–১২ দিন পর হালকা জ্বর বা মৃদু ফুসকুড়ি দেখা দিতে পারে, যা ২–৩ দিনে নিজেই সেরে যায়।',
  },
  tcv: {
    en: 'Typhoid Conjugate Vaccine (TCV) may cause brief arm/thigh tenderness or mild fever within 24–48 hours.',
    bn: 'টাইফয়েড কনজুগেট ভ্যাকসিন (TCV) নেওয়ার ২৪–৪৮ ঘণ্টার মধ্যে হাতে/পায়ে হালকা ব্যথা বা মৃদু জ্বর হতে পারে।',
  },
  hpv: {
    en: 'Adolescents receiving HPV should sit or rest for 15–30 minutes at the clinic to prevent fainting (vasovagal response). Mild arm ache for 1–2 days is expected.',
    bn: 'এইচপিভি টিকার পর ১৫–৩০ মিনিট বসে বিশ্রাম নিন যাতে মাথা ঘোরা বা অজ্ঞান ভাব না হয়। ১–২ দিন বাহুতে হালকা ব্যথা স্বাভাবিক।',
  },
  tetanus: {
    en: 'TT/Td/Tdap often causes localized deltoid soreness or firmness for 1–3 days; gentle arm movement and a cool compress help.',
    bn: 'টিটি/টিডি/টিড্যাপ টিকায় ১–৩ দিন বাহুতে সামান্য ব্যথা বা শক্ত ভাব থাকতে পারে; হালকা নাড়াচাড়া ও ঠান্ডা সেঁক উপকারী।',
  },
  general: {
    en: 'Most routine vaccine side effects are mild, self-limiting within 24–48 hours, and signal the immune system building protection.',
    bn: 'বেশিরভাগ টিকার পার্শ্বপ্রতিক্রিয়া হালকা হয় এবং ২৪–৪৮ ঘণ্টার মধ্যে সেরে যায়—এটি শরীরে রোগ প্রতিরোধ ক্ষমতা তৈরির লক্ষণ।',
  },
};

export function evaluateAefi(input: AefiAssessmentInput): AefiAssessmentResult {
  const selectedSet = new Set(input.symptoms);
  const byId = new Map(AEFI_SYMPTOM_OPTIONS.map((item) => [item.id, item]));

  const hasRedFlag = [...selectedSet].some((id) => byId.get(id)?.severity === 'red_flag');
  const hasCaution = [...selectedSet].some((id) => byId.get(id)?.severity === 'caution');

  const unusualLateFever =
    (input.timing === 'days_3_14' || input.timing === 'weeks_3_plus') &&
    selectedSet.has('mild_fever') &&
    input.vaccine !== 'mr';

  const vaccineNote = VACCINE_NOTES[input.vaccine] ?? VACCINE_NOTES.general;

  if (hasRedFlag) {
    return {
      urgency: 'urgent',
      call16263: true,
      headline: {
        en: 'Urgent Medical Attention Required',
        bn: 'জরুরি চিকিৎসা সহায়তা প্রয়োজন',
      },
      summary: {
        en: 'One or more selected signs (breathing difficulty, swelling, seizures, or sudden collapse/hives) require immediate clinical assessment. Do not wait at home.',
        bn: 'নির্বাচিত উপসর্গগুলোর মধ্যে জরুরি সতর্কতা চিহ্ন (শ্বাসকষ্ট, মুখ ফোলা, খিঁচুনি বা হঠাৎ নিস্তেজ হওয়া) রয়েছে। দেরি না করে দ্রুত চিকিৎসা নিন।',
      },
      careSteps: [
        {
          en: 'Go immediately to the nearest Upazila Health Complex, Sadar Hospital, or emergency department (or alert the clinic team if still at the centre).',
          bn: 'অবিলম্বে নিকটস্থ উপজেলা স্বাস্থ্য কমপ্লেক্স, সদর হাসপাতাল বা জরুরি বিভাগে যান (কেন্দ্রে থাকলে স্বাস্থ্যকর্মীকে জানান)।',
        },
        {
          en: 'Call Bangladesh Health Hotline 16263 for immediate physician triage.',
          bn: 'তাৎক্ষণিক চিকিৎসক পরামর্শের জন্য স্বাস্থ্য বাতায়ন ১৬২৬৩ নম্বরে কল করুন।',
        },
        {
          en: 'Bring your EPI vaccination card and note the vaccine name, time given, and batch number.',
          bn: 'ইপিআই টিকা কার্ড সাথে নিন এবং টিকার নাম, সময় ও ব্যাচ নম্বর চিকিৎসককে দেখান।',
        },
      ],
      vaccineNote,
    };
  }

  if (hasCaution || unusualLateFever) {
    return {
      urgency: 'consult',
      call16263: true,
      headline: {
        en: 'Monitor Closely & Consult a Doctor / EPI Worker',
        bn: 'নিবিড় পর্যবেক্ষণ ও চিকিৎসকের পরামর্শ নিন',
      },
      summary: {
        en: unusualLateFever && !hasCaution
          ? 'Fever starting 3+ days after this vaccine is usually from another intercurrent infection rather than the vaccine itself—have a clinician examine the child.'
          : 'High fever (≥39°C), prolonged inconsolable crying, or pus-filled swelling should be evaluated by a physician or EPI health worker today.',
        bn: unusualLateFever && !hasCaution
          ? 'এই টিকার ৩+ দিন পর জ্বর হলে তা সাধারণত অন্য কোনো সংক্রমণের কারণে হতে পারে—চিকিৎসককে দেখিয়ে নিশ্চিত হোন।'
          : 'উচ্চ জ্বর (≥৩৯°সে), ৩+ ঘণ্টা টানা কান্না বা পুঁজযুক্ত ফোলাভাব হলে আজই চিকিৎসক বা ইপিআই স্বাস্থ্যকর্মীর পরামর্শ নিন।',
      },
      careSteps: [
        {
          en: 'Call DGHS hotline 16263 or visit your nearest EPI / Upazila clinic for an evaluation and AEFI recording.',
          bn: 'মূল্যায়ন ও AEFI নিবন্ধনের জন্য স্বাস্থ্য বাতায়ন ১৬২৬৩ নম্বরে কল করুন বা নিকটস্থ কেন্দ্রে যান।',
        },
        {
          en: 'Keep the child hydrated (frequent breastfeeding or safe water/ORS if older) and dressed in breathable cotton.',
          bn: 'পর্যাপ্ত তরল/মায়ের দুধ খাওয়ান এবং হালকা সুতি কাপড় পরিয়ে আরামদায়ক পরিবেশে রাখুন।',
        },
        {
          en: 'Ask a qualified doctor before giving any antipyretic dose—never give aspirin to children.',
          bn: 'জ্বরের ওষুধ দেওয়ার আগে চিকিৎসকের কাছ থেকে সঠিক মাত্রা জেনে নিন—শিশুকে কখনো অ্যাসপিরিন দেবেন না।',
        },
      ],
      vaccineNote,
    };
  }

  return {
    urgency: 'expected',
    call16263: false,
    headline: {
      en: 'Consistent with Expected Mild Post-Vaccine Response',
      bn: 'স্বাভাবিক মৃদু টিকা-পরবর্তী প্রতিক্রিয়ার সাথে সামঞ্জস্যপূর্ণ',
    },
    summary: {
      en:
        selectedSet.size === 0
          ? 'Select any symptoms observed above to get tailored guidance. When no red-flag symptoms are present, routine observation and comfort care are appropriate.'
          : 'Your selected symptoms match common, temporary immune responses that typically settle within 24–48 hours without medical intervention.',
      bn:
        selectedSet.size === 0
          ? 'সঠিক নির্দেশনা পেতে উপরের যেকোনো উপসর্গ নির্বাচন করুন। কোনো বিপদচিহ্ন না থাকলে সাধারণ পর্যবেক্ষণ ও যত্ন যথেষ্ট।'
          : 'নির্বাচিত উপসর্গগুলো স্বাভাবিক ও সাময়িক প্রতিক্রিয়ার অংশ, যা সাধারণত ২৪–৪৮ ঘণ্টার মধ্যে নিজে থেকেই কমে যায়।',
    },
    careSteps: [
      {
        en: 'Encourage frequent breastfeeding or fluids and let the child rest comfortably.',
        bn: 'ঘন ঘন মায়ের দুধ বা তরল খাবার দিন এবং পর্যাপ্ত বিশ্রামের সুযোগ দিন।',
      },
      {
        en: 'For injection-site warmth or swelling, gently apply a clean cool damp cloth—never rub, squeeze, or apply oil/turmeric/ointments.',
        bn: 'টিকার স্থানে ব্যথা বা ফোলা থাকলে পরিষ্কার ঠান্ডা ভিজা কাপড় আলতোভাবে ধরুন—কখনো ঘষাঘষি বা তেল/হলুদ/মলম দেবেন না।',
      },
      {
        en: 'If fever reaches ≥39°C, lasts past 48 hours, or breathing/alertness changes, seek urgent medical care or call 16263.',
        bn: 'জ্বর ৩৯°সে বা ৪৮ ঘণ্টার বেশি স্থায়ী হলে অথবা শ্বাসকষ্ট/অসাড়তা দেখা দিলে দ্রুত চিকিৎসা নিন বা ১৬২৬৩ নম্বরে কল করুন।',
      },
    ],
    vaccineNote,
  };
}

export function buildAefiClinicNote(
  input: AefiAssessmentInput,
  result: AefiAssessmentResult,
  profileName: string,
  language: Language,
): string {
  const vaccineLabel =
    AEFI_VACCINE_OPTIONS.find((v) => v.id === input.vaccine)?.label[language] ?? input.vaccine;
  const timingLabel =
    AEFI_TIMING_OPTIONS.find((t) => t.id === input.timing)?.label[language] ?? input.timing;
  const symptomLabels = input.symptoms.map(
    (id) => AEFI_SYMPTOM_OPTIONS.find((s) => s.id === id)?.label[language] ?? id,
  );

  const lines = [
    `TikaTrack AEFI Observation Summary (${formatDate(todayISO(), language)})`,
    `Member: ${profileName || 'Family member'}`,
    `Vaccine: ${vaccineLabel}`,
    `Onset timing: ${timingLabel}`,
    `Assessment: ${result.headline[language]}`,
    `Observed signs: ${symptomLabels.length > 0 ? symptomLabels.join('; ') : 'None selected'}`,
    '',
    `Summary: ${result.summary[language]}`,
    `Vaccine note: ${result.vaccineNote[language]}`,
    '',
    'Care & Action Steps:',
    ...result.careSteps.map((step, idx) => `${idx + 1}. ${step[language]}`),
    '',
    'Bangladesh DGHS Health Hotline: 16263',
  ];

  return lines.join('\n');
}
