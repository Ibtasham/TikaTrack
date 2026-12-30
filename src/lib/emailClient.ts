import type { User as FirebaseUser } from 'firebase/auth';
import type { EmailComposeInput, EmailLanguage } from './emailTemplates';

export interface EmailServiceStatus {
  configured: boolean;
  provider: 'resend' | 'smtp' | 'none';
  fromAddress: string | null;
}

export interface EmailSubscriptionSummary {
  recipientEmail: string;
  language: EmailLanguage;
  leadDays: number;
  enabled: boolean;
  queuedDoses: number;
  lastSentAt: string | null;
  updatedAt: string;
}

export interface EmailSubscriptionDosePayload {
  profileId: string;
  profileName: string;
  vaccineId: string;
  doseNumber: number;
  scheduledDoseId: string;
  doseLabelEn: string;
  doseLabelBn: string;
  scheduledDate: string;
}

async function authHeaders(firebaseUser: FirebaseUser | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (firebaseUser) {
    try {
      const token = await firebaseUser.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      /* proceed without token */
    }
  }
  return headers;
}

export async function getEmailStatus(): Promise<EmailServiceStatus> {
  try {
    const res = await fetch('/api/email/status');
    if (!res.ok) return { configured: false, provider: 'none', fromAddress: null };
    return (await res.json()) as EmailServiceStatus;
  } catch {
    return { configured: false, provider: 'none', fromAddress: null };
  }
}

export async function sendEmailViaServer(params: {
  firebaseUser: FirebaseUser | null;
  to: string;
  payload: EmailComposeInput;
}): Promise<{ ok: true; provider: string; messageId: string } | { ok: false; error: string }> {
  try {
    const headers = await authHeaders(params.firebaseUser);
    const res = await fetch('/api/email/send', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        to: params.to.trim(),
        ...params.payload,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      provider?: string;
      messageId?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || `Request failed (${res.status})` };
    }
    return {
      ok: true,
      provider: data.provider || 'server',
      messageId: data.messageId || 'sent',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error sending email.',
    };
  }
}

export async function getEmailSubscription(
  firebaseUser: FirebaseUser | null,
): Promise<EmailSubscriptionSummary | null> {
  if (!firebaseUser) return null;
  try {
    const headers = await authHeaders(firebaseUser);
    const res = await fetch('/api/email/subscription', { headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { subscription: EmailSubscriptionSummary | null };
    return data.subscription ?? null;
  } catch {
    return null;
  }
}

export async function saveEmailSubscription(params: {
  firebaseUser: FirebaseUser;
  recipientEmail: string;
  language: EmailLanguage;
  leadDays: number;
  enabled: boolean;
  doses: EmailSubscriptionDosePayload[];
}): Promise<{ ok: true; subscription: EmailSubscriptionSummary } | { ok: false; error: string }> {
  try {
    const headers = await authHeaders(params.firebaseUser);
    const res = await fetch('/api/email/subscription', {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        recipientEmail: params.recipientEmail.trim(),
        language: params.language,
        leadDays: params.leadDays,
        enabled: params.enabled,
        doses: params.doses,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      subscription?: EmailSubscriptionSummary;
    };
    if (!res.ok || !data.subscription) {
      return { ok: false, error: data.error || `Request failed (${res.status})` };
    }
    return { ok: true, subscription: data.subscription };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error saving subscription.',
    };
  }
}

export async function removeEmailSubscription(
  firebaseUser: FirebaseUser,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers = await authHeaders(firebaseUser);
    const res = await fetch('/api/email/subscription', { method: 'DELETE', headers });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, error: data.error || `Request failed (${res.status})` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error removing subscription.',
    };
  }
}
