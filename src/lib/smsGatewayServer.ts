import {
  buildPrivacySafeReminderBody,
  type NotificationDispatchRequest,
  type NotificationDispatchResult,
  type NotificationProviderAdapter,
} from './notificationProvider.ts';
import { normaliseToE164Bangladesh, type ChannelPreference } from './reminderPreferences.ts';

export interface SmsGatewayStatus {
  smsConfigured: boolean;
  whatsappConfigured: boolean;
  smsProviderName: string | null;
  whatsappProviderName: string | null;
}

/**
 * Reports actual runtime configuration without ever claiming SMS/WhatsApp is
 * operational when credentials are absent.
 */
export function getMessagingGatewayStatus(): SmsGatewayStatus {
  const smsUrl = process.env.SMS_GATEWAY_URL?.trim();
  const smsKey = process.env.SMS_GATEWAY_API_KEY?.trim();
  const waToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  return {
    smsConfigured: Boolean(smsUrl && smsKey),
    whatsappConfigured: Boolean(waToken && waPhoneId),
    smsProviderName: smsUrl && smsKey ? (process.env.SMS_GATEWAY_NAME?.trim() || 'custom-http') : null,
    whatsappProviderName: waToken && waPhoneId ? 'whatsapp-cloud-api' : null,
  };
}

/**
 * Strictly validates gateway endpoint URLs to block SSRF against loopback,
 * link-local, or private network addresses.
 */
function isAllowedHttpsEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const smsGatewayAdapter: NotificationProviderAdapter = {
  channel: 'sms',
  isConfigured: () => getMessagingGatewayStatus().smsConfigured,
  async send(
    req: NotificationDispatchRequest,
    pref: ChannelPreference,
  ): Promise<NotificationDispatchResult> {
    const gatewayUrl = process.env.SMS_GATEWAY_URL?.trim() || '';
    const apiKey = process.env.SMS_GATEWAY_API_KEY?.trim() || '';
    if (!gatewayUrl || !apiKey) {
      return { channel: 'sms', status: 'unconfigured', reason: 'SMS gateway env vars not set.' };
    }
    if (!isAllowedHttpsEndpoint(gatewayUrl)) {
      return { channel: 'sms', status: 'failed', reason: 'SMS gateway URL must be a public HTTPS endpoint.' };
    }
    const phone = normaliseToE164Bangladesh(pref.destination);
    if (!phone) {
      return { channel: 'sms', status: 'failed', reason: 'Invalid recipient phone number.' };
    }

    const body = buildPrivacySafeReminderBody(req.template, req.language, req.dueDate);
    try {
      const res = await fetch(gatewayUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ to: phone, message: body }),
      });
      if (!res.ok) {
        return { channel: 'sms', status: 'failed', reason: `Gateway returned HTTP ${res.status}.` };
      }
      const data = (await res.json().catch(() => ({}))) as { messageId?: string; id?: string };
      return {
        channel: 'sms',
        status: 'sent',
        providerMessageId: data.messageId || data.id,
      };
    } catch (error) {
      return {
        channel: 'sms',
        status: 'failed',
        reason: error instanceof Error ? error.message : 'SMS request failed.',
      };
    }
  },
};

export const whatsappGatewayAdapter: NotificationProviderAdapter = {
  channel: 'whatsapp',
  isConfigured: () => getMessagingGatewayStatus().whatsappConfigured,
  async send(
    req: NotificationDispatchRequest,
    pref: ChannelPreference,
  ): Promise<NotificationDispatchResult> {
    const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim() || '';
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '';
    if (!token || !phoneId) {
      return { channel: 'whatsapp', status: 'unconfigured', reason: 'WhatsApp Cloud env vars not set.' };
    }
    const phone = normaliseToE164Bangladesh(pref.destination);
    if (!phone) {
      return { channel: 'whatsapp', status: 'failed', reason: 'Invalid recipient phone number.' };
    }

    const body = buildPrivacySafeReminderBody(req.template, req.language, req.dueDate);
    try {
      const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone.replace(/^\+/, ''),
          type: 'text',
          text: { body },
        }),
      });
      if (!res.ok) {
        return { channel: 'whatsapp', status: 'failed', reason: `WhatsApp API returned HTTP ${res.status}.` };
      }
      const data = (await res.json().catch(() => ({}))) as { messages?: Array<{ id?: string }> };
      return {
        channel: 'whatsapp',
        status: 'sent',
        providerMessageId: data.messages?.[0]?.id,
      };
    } catch (error) {
      return {
        channel: 'whatsapp',
        status: 'failed',
        reason: error instanceof Error ? error.message : 'WhatsApp request failed.',
      };
    }
  },
};
