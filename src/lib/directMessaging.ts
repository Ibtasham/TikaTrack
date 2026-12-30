/* ---------------------------------------------------------------------------
 * Zero-cost direct messaging helper (SMS / WhatsApp / Web Share / Copy).
 *
 * Works immediately without a paid SMS gateway by generating standard
 * `sms:` and `https://wa.me/` deep links plus GSM-7 / Unicode segment counts
 * (Bangla script uses UCS-2: 70 chars first segment, 67 chars concatenated).
 * ------------------------------------------------------------------------- */

export type MessageTemplateKind = 'upcoming' | 'due_today' | 'overdue' | 'checklist';

export interface ReminderMessageInput {
  language: 'en' | 'bn';
  kind: MessageTemplateKind;
  recipientLabel?: string;
  doseLabel: string;
  dueDate: string;
  centreName?: string;
  includeHelpline?: boolean;
  includePrivacySafeOnly?: boolean;
}

export interface SmsSegmentEstimate {
  encoding: 'GSM-7' | 'UCS-2';
  characters: number;
  segments: number;
  charsPerSegment: number;
  remainingInSegment: number;
}

const GSM7_REGEX = /^[\x20-\x7E\r\n£¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà]*$/;

/**
 * Estimates SMS billing segments accurately for English (GSM-7) vs Bangla (UCS-2).
 */
export function estimateSmsSegments(text: string): SmsSegmentEstimate {
  const characters = text.length;
  const isGsm = GSM7_REGEX.test(text);
  if (characters === 0) {
    return {
      encoding: 'GSM-7',
      characters: 0,
      segments: 0,
      charsPerSegment: 160,
      remainingInSegment: 160,
    };
  }

  if (isGsm) {
    if (characters <= 160) {
      return {
        encoding: 'GSM-7',
        characters,
        segments: 1,
        charsPerSegment: 160,
        remainingInSegment: 160 - characters,
      };
    }
    const segments = Math.ceil(characters / 153);
    return {
      encoding: 'GSM-7',
      characters,
      segments,
      charsPerSegment: 153,
      remainingInSegment: segments * 153 - characters,
    };
  }

  // UCS-2 (Bengali / emoji / non-Latin scripts)
  if (characters <= 70) {
    return {
      encoding: 'UCS-2',
      characters,
      segments: 1,
      charsPerSegment: 70,
      remainingInSegment: 70 - characters,
    };
  }
  const segments = Math.ceil(characters / 67);
  return {
    encoding: 'UCS-2',
    characters,
    segments,
    charsPerSegment: 67,
    remainingInSegment: segments * 67 - characters,
  };
}

/**
 * Normalizes Bangladesh mobile numbers (`01XXXXXXXXX` or `+8801XXXXXXXXX`)
 * to E.164 digits (`8801XXXXXXXXX`) suitable for `wa.me` and `sms:` links.
 * Returns null if the number is empty or invalid.
 */
export function normalizeBdPhone(raw: string | undefined | null): string | null {
  if (!raw) return null;
  // Convert Bengali digits (০-৯) to ASCII digits first.
  const ascii = raw.replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
  const digits = ascii.replace(/\D/g, '');
  if (!digits) return null;

  if (/^8801[3-9]\d{8}$/.test(digits)) return digits;
  if (/^01[3-9]\d{8}$/.test(digits)) return `88${digits}`;
  if (/^1[3-9]\d{8}$/.test(digits)) return `880${digits}`;
  return null;
}

/**
 * Builds a concise, bilingual, privacy-conscious vaccination reminder message.
 */
export function buildReminderMessage(input: ReminderMessageInput): string {
  const {
    language,
    kind,
    recipientLabel,
    doseLabel,
    dueDate,
    centreName,
    includeHelpline = true,
    includePrivacySafeOnly = true,
  } = input;

  const namePartEn = !includePrivacySafeOnly && recipientLabel?.trim()
    ? ` for ${recipientLabel.trim()}`
    : '';
  const namePartBn = !includePrivacySafeOnly && recipientLabel?.trim()
    ? ` (${recipientLabel.trim()})`
    : '';

  const centrePartEn = centreName?.trim() ? ` Centre: ${centreName.trim()}.` : '';
  const centrePartBn = centreName?.trim() ? ` কেন্দ্র: ${centreName.trim()}।` : '';

  const helplineEn = includeHelpline ? ' Health helpline: 16263.' : '';
  const helplineBn = includeHelpline ? ' স্বাস্থ্য বাতায়ন: ১৬২৬৩।' : '';

  if (language === 'bn') {
    if (kind === 'due_today') {
      return `টিকাট্র্যাক রিমাইন্ডার: আজ (${dueDate}) নির্ধারিত টিকা ${doseLabel}${namePartBn}। দয়া করে মূল ইপিআই কার্ড সাথে নিন।${centrePartBn}${helplineBn}`;
    }
    if (kind === 'overdue') {
      return `টিকাট্র্যাক ফলো-আপ: ${doseLabel}${namePartBn} ডোজটির নির্ধারিত তারিখ (${dueDate}) পেরিয়ে গেছে। দয়া করে নিকটস্থ ইপিআই কেন্দ্রে বা স্বাস্থ্যকর্মীর সাথে যোগাযোগ করুন।${centrePartBn}${helplineBn}`;
    }
    if (kind === 'checklist') {
      return `টিকাট্র্যাক প্রস্তুতি: (১) মূল ইপিআই কার্ড সাথে নিন (২) টিকার VVM চিহ্ন যাচাই করুন (৩) টিকার পর ১৫–৩০ মিনিট কেন্দ্রে অপেক্ষা করুন।${helplineBn}`;
    }
    return `টিকাট্র্যাক রিমাইন্ডার: আসন্ন টিকা ${doseLabel}${namePartBn}, তারিখ ${dueDate}। মূল ইপিআই কার্ড সাথে রাখুন।${centrePartBn}${helplineBn}`;
  }

  if (kind === 'due_today') {
    return `TikaTrack Reminder: ${doseLabel}${namePartEn} is due today (${dueDate}). Please bring the physical EPI card.${centrePartEn}${helplineEn}`;
  }
  if (kind === 'overdue') {
    return `TikaTrack Follow-up: ${doseLabel}${namePartEn} (due ${dueDate}) appears overdue. Please check with your nearest EPI centre or health worker.${centrePartEn}${helplineEn}`;
  }
  if (kind === 'checklist') {
    return `TikaTrack Visit Checklist: (1) Bring physical EPI card (2) Check VVM sticker (3) Observe 15-30 min after vaccination.${helplineEn}`;
  }
  return `TikaTrack Reminder: Upcoming dose ${doseLabel}${namePartEn} on ${dueDate}. Please bring your EPI card.${centrePartEn}${helplineEn}`;
}

export function buildSmsUri(message: string, rawPhone?: string): string {
  const normalized = normalizeBdPhone(rawPhone);
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `sms:+${normalized}?body=${encoded}`;
  }
  return `sms:?body=${encoded}`;
}

export function buildWhatsAppUri(message: string, rawPhone?: string): string {
  const normalized = normalizeBdPhone(rawPhone);
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}
