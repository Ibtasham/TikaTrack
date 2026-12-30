/**
 * Client-side reminder channel preferences model.
 * Explicitly excludes Gmail OAuth; supports Web Push, vendor-neutral email,
 * and future SMS / WhatsApp gateways once configured server-side.
 */

export type ReminderChannel = 'web_push' | 'email' | 'sms' | 'whatsapp' | 'voice_call';

export interface ChannelPreference {
  channel: ReminderChannel;
  enabled: boolean;
  /** E.164 phone (for SMS/WhatsApp) or email address when applicable. */
  destination: string;
  consentAt: string | null;
  quietHoursStart: string;
  quietHoursEnd: string;
  language: 'en' | 'bn';
}

export function isValidBangladeshiOrE164Phone(raw: string): boolean {
  const cleaned = raw.replace(/[\s()-]/g, '');
  if (/^\+8801[3-9]\d{8}$/.test(cleaned)) return true;
  if (/^01[3-9]\d{8}$/.test(cleaned)) return true;
  return /^\+[1-9]\d{7,14}$/.test(cleaned);
}

export function normaliseToE164Bangladesh(raw: string): string | null {
  const cleaned = raw.replace(/[\s()-]/g, '');
  if (/^01[3-9]\d{8}$/.test(cleaned)) return `+88${cleaned}`;
  if (/^\+8801[3-9]\d{8}$/.test(cleaned)) return cleaned;
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  return null;
}

export function isWithinQuietHours(
  localTimeHHMM: string,
  quietStartHHMM: string,
  quietEndHHMM: string,
): boolean {
  const parse = (v: string): number | null => {
    const match = /^(\d{2}):(\d{2})$/.exec(v);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h > 23 || m > 59) return null;
    return h * 60 + m;
  };
  const now = parse(localTimeHHMM);
  const start = parse(quietStartHHMM);
  const end = parse(quietEndHHMM);
  if (now === null || start === null || end === null || start === end) return false;
  if (start < end) {
    return now >= start && now < end;
  }
  return now >= start || now < end;
}
