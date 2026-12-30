import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import nodemailer from 'nodemailer';
import { createPool, isDatabaseConfigured } from '../db/index.ts';
import {
  buildVaccinationEmail,
  isValidEmailAddress,
  stripHeaderCRLF,
  type EmailDoseRow,
  type EmailLanguage,
  type RenderedEmailContent,
} from './emailTemplates.ts';

export type EmailProviderKind = 'resend' | 'smtp' | 'none';

export interface EmailProviderStatus {
  configured: boolean;
  provider: EmailProviderKind;
  fromAddress: string | null;
}

export interface EmailSubscriptionDose {
  profileId: string;
  profileName: string;
  vaccineId: string;
  doseNumber: number;
  scheduledDoseId: string;
  doseLabelEn: string;
  doseLabelBn: string;
  scheduledDate: string; // YYYY-MM-DD
}

export interface EmailSubscriptionRecord {
  id: string;
  userUid: string;
  recipientEmail: string;
  language: EmailLanguage;
  leadDays: number;
  enabled: boolean;
  doses: EmailSubscriptionDose[];
  sentKeys: string[];
  lastSentAt: string | null;
  updatedAt: string;
}

export interface EmailDispatchSummary {
  checked: number;
  sent: number;
  skipped: number;
}

const FALLBACK_STORE_PATH = resolve(process.cwd(), '.tikatrack-email-store.json');
const MAX_SENT_KEYS = 500;
let pgAvailable: boolean | null = null;
let pgInitialized = false;

/** Inspect server environment variables to determine the active non-Gmail email transport. */
export function getEmailProviderStatus(): EmailProviderStatus {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();
  const configuredFrom =
    process.env.EMAIL_FROM?.trim() || process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim() || '';
  const safeFrom = isValidEmailAddress(configuredFrom) ? configuredFrom : null;

  if (resendKey) {
    return {
      configured: true,
      provider: 'resend',
      fromAddress: safeFrom || 'onboarding@resend.dev',
    };
  }
  if (smtpHost) {
    return {
      configured: true,
      provider: 'smtp',
      fromAddress: safeFrom || 'reminders@tikatrack.app',
    };
  }
  return {
    configured: false,
    provider: 'none',
    fromAddress: null,
  };
}

/** Send a prepared email using Resend HTTP API or standard SMTP (`nodemailer`). */
export async function deliverEmail(params: {
  to: string;
  email: RenderedEmailContent;
}): Promise<{ provider: EmailProviderKind; messageId: string }> {
  const recipient = params.to.trim();
  if (!isValidEmailAddress(recipient)) {
    throw Object.assign(new Error('Invalid recipient email address.'), { statusCode: 400 });
  }

  const status = getEmailProviderStatus();
  if (!status.configured) {
    throw Object.assign(
      new Error(
        'Server email provider is not configured. Set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS on the server.',
      ),
      { statusCode: 503 },
    );
  }

  const safeSubject = stripHeaderCRLF(params.email.subject, 200);
  const fromEmail = status.fromAddress || 'reminders@tikatrack.app';
  const fromDisplay = `TikaTrack <${fromEmail}>`;

  if (status.provider === 'resend') {
    const apiKey = process.env.RESEND_API_KEY!.trim();
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromDisplay,
        to: [recipient],
        subject: safeSubject,
        html: params.email.html,
        text: params.email.text,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!response.ok) {
      throw Object.assign(new Error(data.message || `Resend returned HTTP ${response.status}.`), {
        statusCode: 502,
      });
    }
    return { provider: 'resend', messageId: data.id || 'resend-sent' };
  }

  // Standard SMTP transport via nodemailer (works with Brevo, Mailgun, Postmark, AWS SES, custom SMTP, etc.)
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port: Number.isFinite(port) && port > 0 ? port : 587,
    secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
  });

  const info = await transporter.sendMail({
    from: fromDisplay,
    to: recipient,
    subject: safeSubject,
    text: params.email.text,
    html: params.email.html,
  });

  return { provider: 'smtp', messageId: info.messageId || 'smtp-sent' };
}

function subscriptionIdForUser(userUid: string): string {
  return createHash('sha256').update(`email:${userUid}`).digest('hex').slice(0, 32);
}

function readFallbackStore(): EmailSubscriptionRecord[] {
  try {
    if (!existsSync(FALLBACK_STORE_PATH)) return [];
    const parsed = JSON.parse(readFileSync(FALLBACK_STORE_PATH, 'utf-8')) as EmailSubscriptionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallbackStore(records: EmailSubscriptionRecord[]): void {
  const dir = dirname(FALLBACK_STORE_PATH);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(FALLBACK_STORE_PATH, JSON.stringify(records, null, 2), 'utf-8');
}

async function ensurePgTable(): Promise<boolean> {
  if (pgAvailable === false || !isDatabaseConfigured()) {
    pgAvailable = false;
    return false;
  }
  if (pgInitialized && pgAvailable) return true;

  try {
    const pool = createPool();
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_reminder_subscriptions (
        id TEXT PRIMARY KEY,
        user_uid TEXT UNIQUE NOT NULL,
        recipient_email TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'en',
        lead_days INTEGER NOT NULL DEFAULT 2,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        doses JSONB NOT NULL DEFAULT '[]'::jsonb,
        sent_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
        last_sent_at TIMESTAMPTZ,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    pgAvailable = true;
    pgInitialized = true;
    return true;
  } catch {
    pgAvailable = false;
    return false;
  }
}

function mapPgRow(row: Record<string, unknown>): EmailSubscriptionRecord {
  return {
    id: String(row.id),
    userUid: String(row.user_uid),
    recipientEmail: String(row.recipient_email),
    language: row.language === 'bn' ? 'bn' : 'en',
    leadDays: Math.min(14, Math.max(1, Number(row.lead_days) || 2)),
    enabled: row.enabled !== false,
    doses: Array.isArray(row.doses) ? (row.doses as EmailSubscriptionDose[]) : [],
    sentKeys: Array.isArray(row.sent_keys) ? (row.sent_keys as string[]) : [],
    lastSentAt: row.last_sent_at ? new Date(String(row.last_sent_at)).toISOString() : null,
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : new Date().toISOString(),
  };
}

export async function getEmailSubscriptionByUser(
  userUid: string,
): Promise<EmailSubscriptionRecord | null> {
  if (await ensurePgTable()) {
    const pool = createPool();
    const res = await pool.query(
      'SELECT * FROM email_reminder_subscriptions WHERE user_uid = $1 LIMIT 1',
      [userUid],
    );
    return res.rows[0] ? mapPgRow(res.rows[0] as Record<string, unknown>) : null;
  }
  return readFallbackStore().find((r) => r.userUid === userUid) ?? null;
}

export async function upsertEmailSubscription(input: {
  userUid: string;
  recipientEmail: string;
  language: EmailLanguage;
  leadDays: number;
  enabled: boolean;
  doses: EmailSubscriptionDose[];
}): Promise<EmailSubscriptionRecord> {
  const email = input.recipientEmail.trim();
  if (!isValidEmailAddress(email)) {
    throw Object.assign(new Error('Invalid recipient email address.'), { statusCode: 400 });
  }
  const id = subscriptionIdForUser(input.userUid);
  const existing = await getEmailSubscriptionByUser(input.userUid);
  const sanitizedLeadDays = Math.min(14, Math.max(1, Math.round(input.leadDays) || 2));
  const sanitizedDoses = input.doses
    .slice(0, 200)
    .filter((d) => d && typeof d.scheduledDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.scheduledDate))
    .map((d) => ({
      profileId: stripHeaderCRLF(String(d.profileId || ''), 80),
      profileName: stripHeaderCRLF(String(d.profileName || ''), 80),
      vaccineId: stripHeaderCRLF(String(d.vaccineId || ''), 80),
      doseNumber: Number(d.doseNumber) || 1,
      scheduledDoseId: stripHeaderCRLF(String(d.scheduledDoseId || ''), 100),
      doseLabelEn: stripHeaderCRLF(String(d.doseLabelEn || ''), 120),
      doseLabelBn: stripHeaderCRLF(String(d.doseLabelBn || ''), 120),
      scheduledDate: d.scheduledDate,
    }));

  const record: EmailSubscriptionRecord = {
    id,
    userUid: input.userUid,
    recipientEmail: email,
    language: input.language === 'bn' ? 'bn' : 'en',
    leadDays: sanitizedLeadDays,
    enabled: input.enabled,
    doses: sanitizedDoses,
    sentKeys: (existing?.sentKeys ?? []).slice(-MAX_SENT_KEYS),
    lastSentAt: existing?.lastSentAt ?? null,
    updatedAt: new Date().toISOString(),
  };

  if (await ensurePgTable()) {
    const pool = createPool();
    await pool.query(
      `INSERT INTO email_reminder_subscriptions
        (id, user_uid, recipient_email, language, lead_days, enabled, doses, sent_keys, last_sent_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10)
       ON CONFLICT (user_uid) DO UPDATE SET
         recipient_email = EXCLUDED.recipient_email,
         language = EXCLUDED.language,
         lead_days = EXCLUDED.lead_days,
         enabled = EXCLUDED.enabled,
         doses = EXCLUDED.doses,
         updated_at = EXCLUDED.updated_at`,
      [
        record.id,
        record.userUid,
        record.recipientEmail,
        record.language,
        record.leadDays,
        record.enabled,
        JSON.stringify(record.doses),
        JSON.stringify(record.sentKeys),
        record.lastSentAt,
        record.updatedAt,
      ],
    );
    return record;
  }

  const list = readFallbackStore().filter((r) => r.userUid !== input.userUid);
  list.push(record);
  writeFallbackStore(list);
  return record;
}

export async function removeEmailSubscriptionByUser(userUid: string): Promise<boolean> {
  if (await ensurePgTable()) {
    const pool = createPool();
    const res = await pool.query('DELETE FROM email_reminder_subscriptions WHERE user_uid = $1', [
      userUid,
    ]);
    return (res.rowCount ?? 0) > 0;
  }
  const existing = readFallbackStore();
  const next = existing.filter((r) => r.userUid !== userUid);
  if (next.length === existing.length) return false;
  writeFallbackStore(next);
  return true;
}

async function listAllSubscriptions(): Promise<EmailSubscriptionRecord[]> {
  if (await ensurePgTable()) {
    const pool = createPool();
    const res = await pool.query('SELECT * FROM email_reminder_subscriptions WHERE enabled = TRUE');
    return res.rows.map((row) => mapPgRow(row as Record<string, unknown>));
  }
  return readFallbackStore().filter((r) => r.enabled);
}

async function markSentKeys(record: EmailSubscriptionRecord, keys: string[]): Promise<void> {
  const merged = Array.from(new Set([...record.sentKeys, ...keys])).slice(-MAX_SENT_KEYS);
  const lastSentAt = new Date().toISOString();
  if (await ensurePgTable()) {
    const pool = createPool();
    await pool.query(
      'UPDATE email_reminder_subscriptions SET sent_keys = $2::jsonb, last_sent_at = $3, updated_at = $3 WHERE id = $1',
      [record.id, JSON.stringify(merged), lastSentAt],
    );
    return;
  }
  const list = readFallbackStore().map((item) =>
    item.id === record.id ? { ...item, sentKeys: merged, lastSentAt, updatedAt: lastSentAt } : item,
  );
  writeFallbackStore(list);
}

function dhakaTodayISO(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function daysBetweenISO(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const [ty, tm, td] = toISO.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

/** Dispatch scheduled vaccination reminder digests for all enabled subscriptions. */
export async function dispatchDueEmailReminders(now = new Date()): Promise<EmailDispatchSummary> {
  const status = getEmailProviderStatus();
  if (!status.configured) {
    return { checked: 0, sent: 0, skipped: 0 };
  }

  const today = dhakaTodayISO(now);
  const subs = await listAllSubscriptions();
  let sent = 0;
  let skipped = 0;

  for (const sub of subs) {
    const sentSet = new Set(sub.sentKeys);
    const dueDoses: Array<{ key: string; row: EmailDoseRow }> = [];

    for (const dose of sub.doses) {
      const delta = daysBetweenISO(today, dose.scheduledDate);
      if (delta <= sub.leadDays && delta >= -7) {
        const key = `${dose.scheduledDoseId || dose.vaccineId}:${dose.scheduledDate}:${sub.leadDays}d`;
        if (!sentSet.has(key)) {
          dueDoses.push({
            key,
            row: {
              profileName: dose.profileName,
              vaccineName: sub.language === 'bn' ? dose.doseLabelBn : dose.doseLabelEn,
              doseLabel: sub.language === 'bn' ? dose.doseLabelBn : dose.doseLabelEn,
              scheduledDate: dose.scheduledDate,
              status: delta < 0 ? 'overdue' : delta === 0 ? 'due-today' : 'upcoming',
            },
          });
        }
      }
    }

    if (dueDoses.length === 0) {
      skipped += 1;
      continue;
    }

    const email = buildVaccinationEmail({
      kind: 'digest',
      language: sub.language,
      doses: dueDoses.map((d) => d.row),
      appUrl: process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/reminders` : undefined,
      generatedDate: today,
    });

    try {
      await deliverEmail({ to: sub.recipientEmail, email });
      await markSentKeys(
        sub,
        dueDoses.map((d) => d.key),
      );
      sent += 1;
    } catch (error) {
      console.warn('[email] dispatch error for subscription', sub.id, error);
      skipped += 1;
    }
  }

  return { checked: subs.length, sent, skipped };
}
