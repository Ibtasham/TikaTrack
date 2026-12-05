import type { Language } from '../i18n/types.ts';

export interface QuickReplyItem {
  id: string;
  label: string;
  query: string;
  kind: 'greeting' | 'followup';
}

export interface QuickReplyContextMessage {
  role: 'user' | 'bot';
  text: string;
  category?: string;
  relatedQuestions?: string[];
}

export interface BuildQuickRepliesInput {
  messages: QuickReplyContextMessage[];
  language: Language;
  profileName?: string | null;
}

interface BilingualPreset {
  id: string;
  kind: 'greeting' | 'followup';
  label: Record<Language, string>;
  query: Record<Language, string>;
}

const PRESETS = {
  sayHello: {
    id: 'qr-hello',
    kind: 'greeting',
    label: { en: 'Hello!', bn: 'হ্যালো!' },
    query: { en: 'Hello!', bn: 'হ্যালো!' },
  },
  howAreYou: {
    id: 'qr-wellbeing',
    kind: 'greeting',
    label: { en: 'How are you?', bn: 'কেমন আছেন?' },
    query: { en: 'How are you?', bn: 'কেমন আছেন?' },
  },
  whoAreYou: {
    id: 'qr-identity',
    kind: 'greeting',
    label: { en: 'What can you do?', bn: 'কী সাহায্য করতে পারেন?' },
    query: { en: 'What can you help me with?', bn: 'আপনি কীভাবে সাহায্য করতে পারেন?' },
  },
  thankYou: {
    id: 'qr-thanks',
    kind: 'greeting',
    label: { en: 'Thank you!', bn: 'ধন্যবাদ!' },
    query: { en: 'Thank you!', bn: 'ধন্যবাদ!' },
  },
  goodbye: {
    id: 'qr-bye',
    kind: 'greeting',
    label: { en: 'Goodbye', bn: 'বিদায়' },
    query: { en: 'Goodbye, take care!', bn: 'বিদায়, ভালো থাকবেন!' },
  },
  babySchedule: {
    id: 'qr-baby-schedule',
    kind: 'followup',
    label: { en: 'Baby EPI schedule', bn: 'শিশুর ইপিআই সূচি' },
    query: {
      en: 'What vaccines does my child need?',
      bn: 'আমার সন্তানের কোন টিকাগুলো প্রয়োজন?',
    },
  },
  freeVaccines: {
    id: 'qr-free-vaccines',
    kind: 'followup',
    label: { en: 'Are vaccines free?', bn: 'টিকা কি বিনামূল্যে?' },
    query: {
      en: 'Are vaccines free in Bangladesh?',
      bn: 'বাংলাদেশে টিকা কি বিনামূল্যে?',
    },
  },
  epiCentres: {
    id: 'qr-epi-centres',
    kind: 'followup',
    label: { en: 'Where to vaccinate?', bn: 'কোথায় টিকা নেব?' },
    query: {
      en: 'Where can I get vaccinated in Bangladesh?',
      bn: 'বাংলাদেশে কোথায় টিকা নেওয়া যায়?',
    },
  },
  missedDose: {
    id: 'qr-missed-dose',
    kind: 'followup',
    label: { en: 'Missed a dose?', bn: 'ডোজ বাদ পড়লে?' },
    query: {
      en: 'What if we missed a vaccination?',
      bn: 'কোনো টিকা বাদ পড়লে কী করব?',
    },
  },
  sideEffects: {
    id: 'qr-side-effects',
    kind: 'followup',
    label: { en: 'Common side effects', bn: 'সাধারণ পার্শ্বপ্রতিক্রিয়া' },
    query: {
      en: 'What are common side effects?',
      bn: 'সাধারণ পার্শ্বপ্রতিক্রিয়া কী?',
    },
  },
  urgentFever: {
    id: 'qr-urgent-fever',
    kind: 'followup',
    label: { en: 'High fever warning signs', bn: 'উচ্চ জ্বরের সতর্কতা' },
    query: {
      en: 'What if my child has high fever after vaccination?',
      bn: 'টিকার পরে উচ্চ জ্বর হলে কী করব?',
    },
  },
  soothePain: {
    id: 'qr-soothe-pain',
    kind: 'followup',
    label: { en: 'Soothe fever & soreness', bn: 'ব্যথা ও জ্বর কমানোর উপায়' },
    query: {
      en: 'How can I soothe injection pain or mild fever after vaccination?',
      bn: 'টিকার পর ব্যথা বা হালকা জ্বর কমাতে কী করব?',
    },
  },
  mildCold: {
    id: 'qr-mild-cold',
    kind: 'followup',
    label: { en: 'Mild cold or cough?', bn: 'হালকা সর্দি-কাশি থাকলে?' },
    query: {
      en: 'Can my child get vaccinated with a mild cold or cough?',
      bn: 'হালকা সর্দি বা কাশি থাকলে কি শিশুকে টিকা দেওয়া যাবে?',
    },
  },
  lostCard: {
    id: 'qr-lost-card',
    kind: 'followup',
    label: { en: 'Lost EPI card?', bn: 'টিকার কার্ড হারালে?' },
    query: {
      en: "What if I lost my child's vaccination card?",
      bn: 'টিকার কার্ড হারিয়ে গেলে কী করব?',
    },
  },
  vaccineSafe: {
    id: 'qr-vaccine-safe',
    kind: 'followup',
    label: { en: 'Are vaccines safe?', bn: 'টিকা কি নিরাপদ?' },
    query: {
      en: 'Are vaccines safe?',
      bn: 'টিকা কি নিরাপদ?',
    },
  },
  pregnancyTt: {
    id: 'qr-pregnancy-tt',
    kind: 'followup',
    label: { en: 'Pregnancy & TT doses', bn: 'গর্ভাবস্থা ও টিটি ডোজ' },
    query: {
      en: 'When is the TT vaccine given to women and during pregnancy?',
      bn: 'নারীদের ও গর্ভাবস্থায় টিটি টিকা কখন দেওয়া হয়?',
    },
  },
  travelVaccines: {
    id: 'qr-travel-vaccines',
    kind: 'followup',
    label: { en: 'Hajj & travel vaccines', bn: 'হজ ও ভ্রমণের টিকা' },
    query: {
      en: 'Which vaccines are needed for Hajj, Umrah or international travel?',
      bn: 'হজ, ওমরাহ বা বিদেশ ভ্রমণের জন্য কোন টিকা লাগে?',
    },
  },
} as const satisfies Record<string, BilingualPreset>;

function toQuickReply(preset: BilingualPreset, language: Language): QuickReplyItem {
  return {
    id: preset.id,
    kind: preset.kind,
    label: preset.label[language],
    query: preset.query[language],
  };
}

function buildProfilePrompt(profileName: string, language: Language): QuickReplyItem {
  return {
    id: 'qr-profile-next',
    kind: 'followup',
    label:
      language === 'bn' ? `${profileName}-এর পরবর্তী টিকা` : `Next doses for ${profileName}`,
    query:
      language === 'bn'
        ? `${profileName}-এর পরবর্তী কোন টিকার ডোজগুলো সময় হয়েছে?`
        : `Which vaccine doses are coming up next for ${profileName}?`,
  };
}

function normaliseQuery(value: string): string {
  return value
    .toLowerCase()
    .replace(/[!?.।,;:'"()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactRelatedLabel(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= 36) return trimmed;
  return `${trimmed.slice(0, 33).trimEnd()}…`;
}

/**
 * Generates up to 4 contextual quick-reply chips placed right above the
 * chat composer, adapting dynamically to empty chats, conversational turns
 * (greetings/wellbeing/identity/gratitude/farewell), clinical/vaccine answers,
 * and active family-member context.
 */
export function buildQuickReplies({
  messages,
  language,
  profileName,
}: BuildQuickRepliesInput): QuickReplyItem[] {
  const cleanName = profileName?.trim() || null;
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const lastBot = [...messages].reverse().find((m) => m.role === 'bot');
  const lastUserNorm = lastUser ? normaliseQuery(lastUser.text) : '';

  const candidates: QuickReplyItem[] = [];

  if (messages.length === 0 || (!lastUser && !lastBot)) {
    candidates.push(
      toQuickReply(PRESETS.sayHello, language),
      toQuickReply(PRESETS.whoAreYou, language),
      ...(cleanName ? [buildProfilePrompt(cleanName, language)] : []),
      toQuickReply(PRESETS.babySchedule, language),
      toQuickReply(PRESETS.epiCentres, language),
    );
  } else if (lastBot?.category === 'conversation') {
    const combinedConv = `${lastUser?.text ?? ''} ${lastBot.text}`.toLowerCase();
    const isWrapUp =
      /\b(thank|thanks|thx|bye|goodbye|see you|take care|allah hafiz|khoda hafez|ok|okay|got it|dhonnobad)\b/i.test(
        combinedConv,
      ) ||
      /ধন্যবাদ|শুকরিয়া|বিদায়|আল্লাহ হাফেজ|খোদা হাফেজ|ঠিক আছে|বুঝেছি|আবার ফিরে আসবেন/.test(
        combinedConv,
      );

    if (isWrapUp) {
      const isAlreadyBye =
        /\b(bye|goodbye|allah hafiz|khoda hafez)\b/i.test(lastUser?.text ?? '') ||
        /বিদায়|আল্লাহ হাফেজ|খোদা হাফেজ/.test(lastUser?.text ?? '');
      if (isAlreadyBye) {
        candidates.push(toQuickReply(PRESETS.sayHello, language));
      } else {
        candidates.push(toQuickReply(PRESETS.goodbye, language));
      }
      if (cleanName) candidates.push(buildProfilePrompt(cleanName, language));
      candidates.push(
        toQuickReply(PRESETS.soothePain, language),
        toQuickReply(PRESETS.travelVaccines, language),
        toQuickReply(PRESETS.lostCard, language),
      );
    } else {
      if (cleanName) candidates.push(buildProfilePrompt(cleanName, language));
      candidates.push(
        toQuickReply(PRESETS.babySchedule, language),
        toQuickReply(PRESETS.freeVaccines, language),
        toQuickReply(PRESETS.missedDose, language),
        toQuickReply(PRESETS.epiCentres, language),
      );
    }
  } else {
    const contextText = `${lastUser?.text ?? ''} ${lastBot?.text ?? ''}`.toLowerCase();
    const category = lastBot?.category;

    if (
      category === 'urgent' ||
      /urgent|emergency|999|40°c|104°f|seizure|breathing|anaphylaxis|জরুরি|উচ্চ জ্বর|শ্বাসকষ্ট|খিঁচুনি|৯৯৯/.test(
        contextText,
      )
    ) {
      candidates.push(
        toQuickReply(PRESETS.soothePain, language),
        toQuickReply(PRESETS.sideEffects, language),
        toQuickReply(PRESETS.mildCold, language),
        toQuickReply(PRESETS.epiCentres, language),
      );
    } else if (
      category === 'side-effects' ||
      /fever|side effect|sore|pain|paracetamol|mild cold|cough|জ্বর|পার্শ্বপ্রতিক্রিয়া|ব্যথা|প্যারাসিটামল|সর্দি|কাশি/.test(
        contextText,
      )
    ) {
      candidates.push(
        toQuickReply(PRESETS.urgentFever, language),
        toQuickReply(PRESETS.soothePain, language),
        toQuickReply(PRESETS.mildCold, language),
        toQuickReply(PRESETS.thankYou, language),
      );
    } else if (
      category === 'missed-dose' ||
      /missed|delay|late|overdue|catch[- ]?up|lost|card|passport|বাদ|দেরি|বকেয়া|হারিয়ে|কার্ড/.test(
        contextText,
      )
    ) {
      candidates.push(
        toQuickReply(PRESETS.epiCentres, language),
        toQuickReply(PRESETS.lostCard, language),
        toQuickReply(PRESETS.freeVaccines, language),
        toQuickReply(PRESETS.thankYou, language),
      );
    } else if (/\b(tt|td)\b|tetanus|pregnan|গর্ভ|টিটি|টিডি/.test(contextText)) {
      candidates.push(
        toQuickReply(PRESETS.pregnancyTt, language),
        toQuickReply(PRESETS.vaccineSafe, language),
        toQuickReply(PRESETS.epiCentres, language),
        toQuickReply(PRESETS.thankYou, language),
      );
    } else if (/travel|hajj|umrah|meningococcal|yellow fever|ভ্রমণ|হজ|ওমরাহ/.test(contextText)) {
      candidates.push(
        toQuickReply(PRESETS.travelVaccines, language),
        toQuickReply(PRESETS.lostCard, language),
        toQuickReply(PRESETS.epiCentres, language),
        toQuickReply(PRESETS.thankYou, language),
      );
    } else if (
      category === 'schedule' ||
      /\b(bcg|opv|ipv|fipv|pcv|pentavalent|penta|mr|mmr|tcv|hpv|rotavirus)\b|schedule|epi|dose|সূচি|ইপিআই|ডোজ/.test(
        contextText,
      )
    ) {
      if (cleanName) candidates.push(buildProfilePrompt(cleanName, language));
      if (lastBot?.relatedQuestions?.length) {
        for (const related of lastBot.relatedQuestions.slice(0, 2)) {
          candidates.push({
            id: `qr-related-${normaliseQuery(related).slice(0, 24)}`,
            kind: 'followup',
            label: compactRelatedLabel(related),
            query: related,
          });
        }
      }
      candidates.push(
        toQuickReply(PRESETS.sideEffects, language),
        toQuickReply(PRESETS.missedDose, language),
        toQuickReply(PRESETS.epiCentres, language),
        toQuickReply(PRESETS.thankYou, language),
      );
    } else {
      if (lastBot?.relatedQuestions?.length) {
        for (const related of lastBot.relatedQuestions.slice(0, 2)) {
          candidates.push({
            id: `qr-related-${normaliseQuery(related).slice(0, 24)}`,
            kind: 'followup',
            label: compactRelatedLabel(related),
            query: related,
          });
        }
      }
      if (cleanName) candidates.push(buildProfilePrompt(cleanName, language));
      candidates.push(
        toQuickReply(PRESETS.babySchedule, language),
        toQuickReply(PRESETS.epiCentres, language),
        toQuickReply(PRESETS.thankYou, language),
        toQuickReply(PRESETS.howAreYou, language),
      );
    }
  }

  const seenQueries = new Set<string>();
  const seenIds = new Set<string>();
  const result: QuickReplyItem[] = [];

  for (const item of candidates) {
    const qNorm = normaliseQuery(item.query);
    if (!qNorm || qNorm === lastUserNorm) continue;
    if (seenQueries.has(qNorm) || seenIds.has(item.id)) continue;
    seenQueries.add(qNorm);
    seenIds.add(item.id);
    result.push(item);
    if (result.length === 4) break;
  }

  return result;
}
