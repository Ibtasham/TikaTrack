import {
  isWithinQuietHours,
  type ChannelPreference,
  type ReminderChannel,
} from './reminderPreferences';

export interface NotificationDispatchRequest {
  recipientId: string;
  channel: ReminderChannel;
  language: 'en' | 'bn';
  /** Privacy-safe reminder message: avoid embedding sensitive diagnosis details inside SMS. */
  template:
    | 'dose_due_soon'
    | 'dose_overdue'
    | 'follow_up_rescheduled'
    | 'visit_instructions';
  dueDate: string;
  localTimeHHMM?: string;
}

export type NotificationDispatchStatus =
  | 'sent'
  | 'deferred_quiet_hours'
  | 'skipped_opt_out'
  | 'unconfigured'
  | 'failed';

export interface NotificationDispatchResult {
  channel: ReminderChannel;
  status: NotificationDispatchStatus;
  providerMessageId?: string;
  reason?: string;
}

export interface NotificationProviderAdapter {
  channel: ReminderChannel;
  isConfigured: () => boolean;
  send: (req: NotificationDispatchRequest, pref: ChannelPreference) => Promise<NotificationDispatchResult>;
}

/**
 * Privacy-safe SMS/WhatsApp/voice body builder. Deliberately excludes child
 * names, dates of birth, or specific clinical conditions to protect household
 * privacy on shared phones.
 */
export function buildPrivacySafeReminderBody(
  template: NotificationDispatchRequest['template'],
  language: 'en' | 'bn',
  dueDate: string,
): string {
  if (language === 'bn') {
    if (template === 'dose_overdue') {
      return `TikaTrack: একটি নির্ধারিত টিকার তারিখ (${dueDate}) পেরিয়ে গেছে। অনুগ্রহ করে নিকটস্থ টিকাদান কেন্দ্রে যোগাযোগ করুন।`;
    }
    if (template === 'follow_up_rescheduled') {
      return `TikaTrack: আপনার পরবর্তী টিকাদান ফলো-আপের তারিখ ${dueDate} নির্ধারিত হয়েছে।`;
    }
    if (template === 'visit_instructions') {
      return `TikaTrack: ${dueDate} তারিখের ভিজিটে সরকারি টিকাদান কার্ড সাথে আনুন। কোনো প্রশ্ন থাকলে স্বাস্থ্য বাতায়ন ১৬২৬৩ নম্বরে কল করুন।`;
    }
    return `TikaTrack: আগামী ${dueDate} তারিখে একটি নির্ধারিত টিকা নেওয়ার সময় হয়েছে। বিস্তারিত জানতে অ্যাপ দেখুন।`;
  }
  if (template === 'dose_overdue') {
    return `TikaTrack: A scheduled immunization date (${dueDate}) has passed. Please check with your vaccination centre.`;
  }
  if (template === 'follow_up_rescheduled') {
    return `TikaTrack: Your immunization follow-up visit is rescheduled for ${dueDate}.`;
  }
  if (template === 'visit_instructions') {
    return `TikaTrack: Please bring your official vaccination card for your ${dueDate} visit. Call 16263 if you have questions.`;
  }
  return `TikaTrack: An immunization dose is due on ${dueDate}. Open TikaTrack or bring your EPI card to your centre.`;
}

/**
 * Dispatches a reminder through a registered adapter while enforcing opt-in
 * consent, quiet hours, and honest `unconfigured` reporting.
 */
export async function dispatchViaProvider(
  adapter: NotificationProviderAdapter,
  req: NotificationDispatchRequest,
  pref: ChannelPreference,
): Promise<NotificationDispatchResult> {
  if (!pref.enabled || !pref.consentAt) {
    return {
      channel: req.channel,
      status: 'skipped_opt_out',
      reason: 'Recipient has not opted in with recorded consent.',
    };
  }
  if (
    req.localTimeHHMM &&
    isWithinQuietHours(req.localTimeHHMM, pref.quietHoursStart, pref.quietHoursEnd)
  ) {
    return {
      channel: req.channel,
      status: 'deferred_quiet_hours',
      reason: 'Deferred until quiet hours end.',
    };
  }
  if (!adapter.isConfigured()) {
    return {
      channel: req.channel,
      status: 'unconfigured',
      reason: `${req.channel} provider is not configured on this server.`,
    };
  }
  return adapter.send(req, pref);
}
