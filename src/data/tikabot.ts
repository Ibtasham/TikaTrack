export type Language = 'en' | 'bn';

export interface FAQEntry {
  id: string;
  question: { en: string; bn: string };
  answer: { en: string; bn: string };
  category: 'schedule' | 'safety' | 'side-effects' | 'missed-dose' | 'urgent' | 'general';
  priority: 'high' | 'medium' | 'low';
  sources?: string[];
  relatedQuestions?: string[];
}

export const faqDatabase: FAQEntry[] = [
  {
    id: 'schedule-basic',
    question: { en: 'What vaccines does my child need?', bn: 'আমার সন্তানের কোন টিকাগুলো প্রয়োজন?' },
    answer: {
      en: 'Bangladesh follows the national EPI schedule. Key vaccines include BCG at birth, Pentavalent at 6/10/14 weeks, PCV at 6/10/14 weeks, OPV at birth and 6/10/14 weeks, fIPV at 6 and 14 weeks, and MR at 9 and 15 months. Routine TCV at 15 months is cited in secondary reports but awaits primary DGHS circular verification (confirm at your EPI centre).',
      bn: 'বাংলাদেশ জাতীয় ইপিআই সূচি অনুসরণ করে। প্রধান টিকা: জন্মের সময় বিসিজি, ৬/১০/১৪ সপ্তাহে পেন্টাভ্যালেন্ট ও পিসিভি, জন্ম ও ৬/১০/১৪ সপ্তাহে ওপিভি, ৬ ও ১৪ সপ্তাহে এফআইপিভি এবং ৯ ও ১৫ মাসে এমআর। ১৫ মাসে নিয়মিত টিসিভি অন্তর্ভুক্তির তথ্য এখনো প্রাথমিক ডিজিএইচএস সার্কুলার যাচাইয়ের অপেক্ষায় রয়েছে (ইপিআই কেন্দ্র থেকে নিশ্চিত করুন)।'
    },
    category: 'schedule',
    priority: 'high',
    sources: ['WHO Bangladesh', 'DGHS Bangladesh'],
    relatedQuestions: ['vaccine-free', 'bcg-when', 'pentavalent-what']
  },
  {
    id: 'vaccine-safe',
    question: { en: 'Are vaccines safe?', bn: 'টিকা কি নিরাপদ?' },
    answer: {
      en: 'Yes, vaccines used in Bangladesh are approved by WHO and national authorities. Like all medicines, vaccines can cause mild side effects such as soreness or low fever, but serious reactions are very rare. Benefits far outweigh risks.',
      bn: 'হ্যাঁ, বাংলাদেশে ব্যবহৃত টিকা WHO ও জাতীয় কর্তৃপক্ষ দ্বারা অনুমোদিত। সমস্ত ওষুধের মতো হালকা পার্শ্বপ্রতিক্রিয়া হতে পারে, কিন্তু গুরুতর প্রতিক্রিয়া খুবই বিরল।'
    },
    category: 'safety',
    priority: 'high',
    sources: ['WHO', 'DGHS Bangladesh']
  },
  {
    id: 'side-effects',
    question: { en: 'What are common side effects?', bn: 'সাধারণ পার্শ্বপ্রতিক্রিয়া কী?' },
    answer: {
      en: 'Common side effects include: soreness at injection site, mild fever, fatigue, reduced appetite. These are normal signs the body is building protection and usually resolve within 1-3 days.',
      bn: 'সাধারণ পার্শ্বপ্রতিক্রিয়া: ইনজেকশনের জায়গায় ব্যথা, হালকা জ্বর, ক্লান্তি, ক্ষুধামন্দা। এগুলি ১-৩ দিনের মধ্যে দূর হয়।'
    },
    category: 'side-effects',
    priority: 'medium',
    sources: ['WHO']
  },
  {
    id: 'urgent-fever',
    question: { en: 'What if my child has high fever after vaccination?', bn: 'টিকার পরে উচ্চ জ্বর হলে কী করব?' },
    answer: {
      en: 'URGENT: If fever above 40°C (104°F), difficulty breathing, rash, or persistent crying >3 hours — seek medical attention immediately. Go to nearest healthcare facility or call 999.',
      bn: 'জরুরি: ৪০°C এর উপরে জ্বর, শ্বাসকষ্ট, র‍্যাশ, বা ৩ ঘণ্টার বেশি কান্না — অবিলম্বে চিকিৎসা নিন। নিকটতম স্বাস্থ্যসেবা কেন্দ্রে যান বা ৯৯৯ নম্বরে কল করুন।'
    },
    category: 'urgent',
    priority: 'high',
    sources: ['WHO', 'DGHS Bangladesh']
  },
  {
    id: 'missed-dose',
    question: { en: 'What if we missed a vaccination?', bn: 'কোনো টিকা বাদ পড়লে কী করব?' },
    answer: {
      en: 'Do NOT start over. Go to your EPI centre and remaining doses will be given in order. Skipping vaccines is the real mistake. Consult your healthcare provider as soon as possible.',
      bn: 'আবার শুরু করবেন না। ইপিআই কেন্দ্রে যান, বাকি ডোজ ক্রমে দেওয়া হবে। পরামর্শের জন্য স্বাস্থ্যসেবা প্রদানকারীর সাথে যোগাযোগ করুন।'
    },
    category: 'missed-dose',
    priority: 'high',
    sources: ['WHO', 'DGHS Bangladesh']
  },
  {
    id: 'vaccine-free',
    question: { en: 'Are vaccines free in Bangladesh?', bn: 'বাংলাদেশে টিকা কি বিনামূল্যে?' },
    answer: {
      en: 'Yes, routine EPI vaccines are provided free of charge at government health facilities. Some private facilities may charge for administration.',
      bn: 'হ্যাঁ, সরকারি স্বাস্থ্য কেন্দ্রে নিয়মিত ইপিআই টিকা বিনামূল্যে পাওয়া যায়।'
    },
    category: 'general',
    priority: 'medium',
    sources: ['DGHS Bangladesh']
  },
  {
    id: 'epi-centres',
    question: { en: 'Where can I get vaccinated in Bangladesh?', bn: 'বাংলাদেশে কোথায় টিকা নেওয়া যায়?' },
    answer: {
      en: 'Routine EPI vaccines are available free at government EPI outreach centres, Upazila Health Complexes, Community Clinics, Sadar/District Hospitals, and City Corporation clinics. Open the Centres tab in TikaTrack to search facilities by division or district.',
      bn: 'সরকারি ইপিআই আউটরিচ কেন্দ্র, উপজেলা স্বাস্থ্য কমপ্লেক্স, কমিউনিটি ক্লিনিক, জেলা সদর হাসপাতাল এবং সিটি কর্পোরেশন ক্লিনিকে বিনামূল্যে নিয়মিত ইপিআই টিকা পাওয়া যায়। আপনার এলাকার কেন্দ্র খুঁজতে টিকাট্র্যাকের "কেন্দ্র" পেজ দেখুন।'
    },
    category: 'general',
    priority: 'medium',
    sources: ['DGHS Bangladesh'],
    relatedQuestions: ['vaccine-free', 'schedule-basic']
  },
  {
    id: 'mild-illness',
    question: {
      en: 'Can my child get vaccinated with a mild cold or cough?',
      bn: 'হালকা সর্দি বা কাশি থাকলে কি শিশুকে টিকা দেওয়া যাবে?'
    },
    answer: {
      en: 'Usually yes. According to WHO and EPI guidance, mild illness such as a low-grade fever, mild cold, or cough without severe distress is NOT a reason to delay routine vaccination. If your child has a high fever or looks acutely unwell, ask the vaccinator or doctor at the centre.',
      bn: 'সাধারণত হ্যাঁ। WHO ও ইপিআই নির্দেশিকা অনুযায়ী হালকা সর্দি, কাশি বা সামান্য জ্বর থাকলে টিকা পিছিয়ে দেওয়ার প্রয়োজন হয় না। তবে খুব বেশি জ্বর থাকলে বা শিশু বেশি অসুস্থ মনে হলে কেন্দ্রে চিকিৎসক বা টিকাদানকারীর পরামর্শ নিন।'
    },
    category: 'safety',
    priority: 'medium',
    sources: ['WHO', 'DGHS Bangladesh'],
    relatedQuestions: ['side-effects', 'missed-dose']
  },
  {
    id: 'pain-comfort',
    question: {
      en: 'How can I soothe injection pain or mild fever after vaccination?',
      bn: 'টিকার পর ব্যথা বা হালকা জ্বর কমাতে কী করব?'
    },
    answer: {
      en: 'Keep your child comfortable, offer extra breastmilk or fluids, and apply a cool, clean damp cloth over the sore injection site. Do not massage or rub the injection spot. If your child is uncomfortable from fever or pain, ask a clinician for the weight-appropriate paracetamol dose.',
      bn: 'শিশুকে আরামে রাখুন, বাড়তি বুকের দুধ বা তরল পান করান এবং ব্যথার স্থানে পরিষ্কার ঠান্ডা ভেজা কাপড় আলতো করে দিন। টিকার জায়গা ঘষবেন না। জ্বর বা ব্যথায় শিশু অস্থির হলে চিকিৎসকের পরামর্শ অনুযায়ী ওজনভিত্তিক প্যারাসিটামল দিতে পারেন।'
    },
    category: 'side-effects',
    priority: 'medium',
    sources: ['WHO'],
    relatedQuestions: ['side-effects', 'urgent-fever']
  },
  {
    id: 'lost-card',
    question: {
      en: 'What if I lost my EPI vaccination card?',
      bn: 'ইপিআই টিকা কার্ড হারিয়ে গেলে কী করব?'
    },
    answer: {
      en: 'Visit the EPI centre or clinic where the previous doses were given so staff can check their clinic register and issue a replacement card. You can also record and back up every dose in TikaTrack and generate a QR Digital Passport.',
      bn: 'আগের ডোজ যে ইপিআই কেন্দ্র বা ক্লিনিক থেকে নেওয়া হয়েছিল সেখানে গিয়ে রেজিস্টার দেখে নতুন কার্ড সংগ্রহ করুন। পাশাপাশি টিকাট্র্যাকে প্রতিটি ডোজ সংরক্ষণ করে ডিজিটাল কিউআর পাসপোর্ট তৈরি রাখতে পারেন।'
    },
    category: 'general',
    priority: 'medium',
    sources: ['DGHS Bangladesh'],
    relatedQuestions: ['missed-dose', 'epi-centres']
  },
  {
    id: 'tt-pregnancy',
    question: {
      en: 'When is the TT or Td vaccine given to women and during pregnancy?',
      bn: 'নারীদের ও গর্ভাবস্থায় টিটি বা টিডি টিকা কখন দেওয়া হয়?'
    },
    answer: {
      en: 'In Bangladesh, the 5-dose TT/Td schedule starts for adolescent girls and women of childbearing age (15–49 years) to protect both mother and newborn against tetanus. During pregnancy, an antenatal check confirms how many doses remain based on prior verified doses.',
      bn: 'বাংলাদেশে মা ও নবজাতককে ধনুষ্টংকার (টিটেনাস) থেকে সুরক্ষিত রাখতে ১৫–৪৯ বছর বয়সী কিশোরী ও নারীদের জন্য ৫ ডোজের টিটি/টিডি সূচি অনুসরণ করা হয়। গর্ভাবস্থায় পূর্বের ডোজের ইতিহাস দেখে বাকি ডোজ নির্ধারণ করা হয়।'
    },
    category: 'schedule',
    priority: 'medium',
    sources: ['DGHS Bangladesh', 'WHO'],
    relatedQuestions: ['schedule-basic', 'epi-centres']
  },
  {
    id: 'adult-travel',
    question: {
      en: 'Which vaccines are needed for Hajj, Umrah, or international travel?',
      bn: 'হজ, ওমরাহ বা বিদেশ ভ্রমণের জন্য কোন টিকা প্রয়োজন?'
    },
    answer: {
      en: 'For Hajj and Umrah, the quadrivalent meningococcal (ACYW-135) vaccine is mandatory alongside seasonal influenza and up-to-date polio/routine checks per current Saudi Ministry of Health and DGHS rules. Other destinations may require Yellow Fever, Hepatitis A/B, or Typhoid — check TikaTrack’s Readiness Planner before departure.',
      bn: 'হজ ও ওমরাহর জন্য সৌদি স্বাস্থ্য মন্ত্রণালয় ও ডিজিএইচএস-এর নির্দেশনা অনুযায়ী মেনিনজোকোকাল (ACYW-135) টিকা বাধ্যতামূলক এবং ফ্লু ও পোলিও/নিয়মিত টিকা হালনাগাদ রাখা প্রয়োজন। গন্তব্যভেদে ইয়েলো ফিভার, হেপাটাইটিস এ/বি বা টাইফয়েড টিকাও লাগতে পারে — ভ্রমণের আগে টিকাট্র্যাকের রেডিনেস প্ল্যানার দেখুন।'
    },
    category: 'general',
    priority: 'medium',
    sources: ['DGHS Bangladesh', 'WHO'],
    relatedQuestions: ['tt-pregnancy', 'epi-centres']
  }
];

export function findBestMatch(query: string, language: Language): { entry: FAQEntry | null; confidence: number } {
  const lowerQuery = query.toLowerCase();
  let bestMatch: FAQEntry | null = null;
  let highestScore = 0;

  for (const entry of faqDatabase) {
    let score = 0;
    const questionText = entry.question[language].toLowerCase();
    const answerText = entry.answer[language].toLowerCase();

    // Check if query words match question
    const queryWords = lowerQuery.split(/\s+/);
    for (const word of queryWords) {
      if (word.length > 2) {
        if (questionText.includes(word)) score += 2;
        if (answerText.includes(word)) score += 1;
      }
    }

    // Boost score for priority
    if (entry.priority === 'high') score *= 1.5;
    if (entry.priority === 'medium') score *= 1.2;

    if (score > highestScore) {
      highestScore = score;
      bestMatch = entry;
    }
  }

  const confidence = highestScore > 0 ? Math.min(highestScore / 10, 1) : 0;
  return { entry: confidence > 0.3 ? bestMatch : null, confidence };
}
