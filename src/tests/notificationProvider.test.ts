import { describe, expect, it, vi } from 'vitest';
import {
  buildPrivacySafeReminderBody,
  dispatchViaProvider,
  type NotificationProviderAdapter,
} from '../lib/notificationProvider';
import {
  isValidBangladeshiOrE164Phone,
  isWithinQuietHours,
  normaliseToE164Bangladesh,
  type ChannelPreference,
} from '../lib/reminderPreferences';

const basePref: ChannelPreference = {
  channel: 'sms',
  enabled: true,
  destination: '+8801712345678',
  consentAt: '2026-03-01T10:00:00.000Z',
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  language: 'en',
};

describe('notificationProvider & reminderPreferences', () => {
  it('validates and normalizes Bangladesh phone numbers', () => {
    expect(isValidBangladeshiOrE164Phone('01712345678')).toBe(true);
    expect(normaliseToE164Bangladesh('01712345678')).toBe('+8801712345678');
    expect(normaliseToE164Bangladesh('+8801812345678')).toBe('+8801812345678');
    expect(isValidBangladeshiOrE164Phone('12345')).toBe(false);
    expect(normaliseToE164Bangladesh('12345')).toBeNull();
  });

  it('respects overnight quiet hours boundaries', () => {
    expect(isWithinQuietHours('23:30', '22:00', '07:00')).toBe(true);
    expect(isWithinQuietHours('06:59', '22:00', '07:00')).toBe(true);
    expect(isWithinQuietHours('07:00', '22:00', '07:00')).toBe(false);
    expect(isWithinQuietHours('14:00', '22:00', '07:00')).toBe(false);
  });

  it('blocks dispatch when recipient has not opted in with consent', async () => {
    const send = vi.fn();
    const adapter: NotificationProviderAdapter = {
      channel: 'sms',
      isConfigured: () => true,
      send,
    };
    const result = await dispatchViaProvider(
      adapter,
      { recipientId: 'r1', channel: 'sms', language: 'en', template: 'dose_due_soon', dueDate: '2026-05-01' },
      { ...basePref, consentAt: null },
    );
    expect(result.status).toBe('skipped_opt_out');
    expect(send).not.toHaveBeenCalled();
  });

  it('defers dispatch during quiet hours and reports unconfigured honestly', async () => {
    const unconfiguredAdapter: NotificationProviderAdapter = {
      channel: 'sms',
      isConfigured: () => false,
      send: vi.fn(),
    };
    const quietResult = await dispatchViaProvider(
      unconfiguredAdapter,
      {
        recipientId: 'r1',
        channel: 'sms',
        language: 'en',
        template: 'dose_overdue',
        dueDate: '2026-05-01',
        localTimeHHMM: '23:15',
      },
      basePref,
    );
    expect(quietResult.status).toBe('deferred_quiet_hours');

    const unconfResult = await dispatchViaProvider(
      unconfiguredAdapter,
      {
        recipientId: 'r1',
        channel: 'sms',
        language: 'en',
        template: 'dose_overdue',
        dueDate: '2026-05-01',
        localTimeHHMM: '10:30',
      },
      basePref,
    );
    expect(unconfResult.status).toBe('unconfigured');
  });

  it('builds privacy-safe EN and BN messages without child names or clinical diagnoses', () => {
    const en = buildPrivacySafeReminderBody('dose_overdue', 'en', '2026-05-01');
    const bn = buildPrivacySafeReminderBody('dose_due_soon', 'bn', '2026-05-01');
    expect(en).toContain('2026-05-01');
    expect(bn).toContain('2026-05-01');
    expect(en).not.toMatch(/hiv|tb|hepatitis/i);
  });
});
