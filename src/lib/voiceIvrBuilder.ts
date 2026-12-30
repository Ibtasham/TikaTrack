/* ---------------------------------------------------------------------------
 * Low-Literacy Audio & IVR Reminder Script Builder.
 *
 * Lets parents and CHWs preview calm bilingual spoken reminders directly via
 * browser `speechSynthesis` (no internet API required) and export structured
 * IVR script payloads ready for future Bangladesh telecom/voice gateways.
 * ------------------------------------------------------------------------- */

export type VoiceScriptKind =
  | 'upcoming'
  | 'due_today'
  | 'overdue'
  | 'post_vaccine'
  | 'evening_clinic';

export interface VoiceScriptInput {
  kind: VoiceScriptKind;
  language: 'en' | 'bn';
  doseLabel?: string;
  dueDate?: string;
  centreName?: string;
  privacySafe?: boolean;
  childName?: string;
}

export interface IvrScriptPayload {
  schemaVersion: '1.0-draft';
  gatewayStatus: 'not_connected_preview_only';
  language: 'en-US' | 'bn-BD';
  kind: VoiceScriptKind;
  estimatedDurationSec: number;
  spokenText: string;
  dtmfMenu: Array<{ key: string; meaning: string }>;
  privacyNotice: string;
}

export function buildVoiceReminderScript(input: VoiceScriptInput): IvrScriptPayload {
  const {
    kind,
    language,
    doseLabel = language === 'bn' ? 'পরবর্তী নির্ধারিত টিকা' : 'scheduled vaccine dose',
    dueDate = language === 'bn' ? 'নির্ধারিত তারিখে' : 'the scheduled date',
    centreName,
    privacySafe = true,
    childName,
  } = input;

  const subjectEn = !privacySafe && childName?.trim() ? `for ${childName.trim()} ` : '';
  const subjectBn = !privacySafe && childName?.trim() ? `${childName.trim()}-এর জন্য ` : '';
  const centreEn = centreName?.trim() ? ` Nearest centre: ${centreName.trim()}.` : '';
  const centreBn = centreName?.trim() ? ` নিকটস্থ কেন্দ্র: ${centreName.trim()}।` : '';

  let spokenText: string;
  if (language === 'bn') {
    switch (kind) {
      case 'due_today':
        spokenText = `আসসালামু আলাইকুম। টিকাট্র্যাক থেকে রিমাইন্ডার। আজ ${dueDate} তারিখে ${subjectBn}${doseLabel} টিকা দেওয়ার দিন। দয়া করে মূল ইপিআই কার্ড সাথে নিয়ে নিকটস্থ কেন্দ্রে যান।${centreBn} জরুরি পরামর্শের জন্য ১৬২৬৩ নম্বরে কল করুন।`;
        break;
      case 'overdue':
        spokenText = `আসসালামু আলাইকুম। টিকাট্র্যাক ফলো-আপ বার্তা। ${subjectBn}${doseLabel} টিকার তারিখ ${dueDate} পেরিয়ে গেছে। দয়া করে আপনার নিকটস্থ ইপিআই কেন্দ্র বা স্বাস্থ্যকর্মীর সাথে যোগাযোগ করুন।${centreBn} পরামর্শের জন্য ১৬২৬৩ নম্বরে কল করুন।`;
        break;
      case 'post_vaccine':
        spokenText = `টিকা দেওয়ার পর ১৫ থেকে ৩০ মিনিট কেন্দ্রে অপেক্ষা করুন। হালকা জ্বর বা ব্যথা হতে পারে। কোনো গুরুতর লক্ষণ দেখা দিলে দ্রুত চিকিৎসকের কাছে যান অথবা স্বাস্থ্য বাতায়ন ১৬২৬৩ নম্বরে কল করুন। মূল ইপিআই কার্ড যত্নে রাখুন।`;
        break;
      case 'evening_clinic':
        spokenText = `কর্মজীবী অভিভাবকদের জন্য তথ্য: আপনার এলাকার কিছু ইপিআই কেন্দ্রে বিকেল বা ছুটির দিনেও টিকা দেওয়া হতে পারে। নিকটস্থ স্বাস্থ্যকর্মীর সাথে কথা বলে সুবিধামতো সময় নিশ্চিত করুন।${centreBn} হেল্পলাইন ১৬২৬৩।`;
        break;
      default:
        spokenText = `আসসালামু আলাইকুম। টিকাট্র্যাক রিমাইন্ডার। আগামী ${dueDate} তারিখে ${subjectBn}${doseLabel} টিকা নির্ধারিত আছে। দয়া করে মূল ইপিআই কার্ড সাথে রাখুন।${centreBn} যেকোনো প্রশ্নে ১৬২৬৩ নম্বরে কল করুন।`;
        break;
    }
  } else {
    switch (kind) {
      case 'due_today':
        spokenText = `Hello from TikaTrack. Today, ${dueDate}, is the scheduled date ${subjectEn}for ${doseLabel}. Please bring your physical EPI card to the vaccination centre.${centreEn} For medical advice, call Shastho Batayon on 16263.`;
        break;
      case 'overdue':
        spokenText = `Hello from TikaTrack. Our reminder shows ${doseLabel} ${subjectEn}was scheduled for ${dueDate} and may be overdue. Please check with your nearest EPI centre or community health worker.${centreEn} For medical advice, call 16263.`;
        break;
      case 'post_vaccine':
        spokenText = `After vaccination, please wait 15 to 30 minutes at the centre for observation. Mild fever or soreness can occur. Seek prompt medical care or call 16263 for any concerning symptoms. Keep the physical EPI card safe.`;
        break;
      case 'evening_clinic':
        spokenText = `For working parents: some urban vaccination centres offer afternoon, evening, or weekend hours. Please confirm open timings with your local health worker or clinic before visiting.${centreEn} Helpline: 16263.`;
        break;
      default:
        spokenText = `Hello from TikaTrack. Upcoming vaccination reminder: ${doseLabel} ${subjectEn}is scheduled for ${dueDate}. Please bring your physical EPI card.${centreEn} For medical advice, call 16263.`;
        break;
    }
  }

  const wordCount = spokenText.split(/\s+/).filter(Boolean).length;
  const estimatedDurationSec = Math.max(8, Math.round(wordCount / 2.2));

  return {
    schemaVersion: '1.0-draft',
    gatewayStatus: 'not_connected_preview_only',
    language: language === 'bn' ? 'bn-BD' : 'en-US',
    kind,
    estimatedDurationSec,
    spokenText,
    dtmfMenu:
      language === 'bn'
        ? [
            { key: '1', meaning: 'বার্তাটি আবার শুনুন' },
            { key: '2', meaning: 'স্বাস্থ্যকর্মীর সাথে কথা বলতে চান' },
            { key: '9', meaning: 'ভবিষ্যতে ভয়েস কল বন্ধ করুন (Opt-out)' },
          ]
        : [
            { key: '1', meaning: 'Repeat this message' },
            { key: '2', meaning: 'Request a community worker callback' },
            { key: '9', meaning: 'Opt out of future voice reminders' },
          ],
    privacyNotice:
      'Draft IVR payload only. Live automated calling is NOT connected in this environment. Privacy-safe mode omits child names by default.',
  };
}
