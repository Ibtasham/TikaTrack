import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Mail,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';

import { ConfirmDialog } from './ui/ConfirmDialog';
import { useToast } from '../contexts/ToastContext';
import { useI18n } from '../i18n';
import {
  getEmailStatus,
  getEmailSubscription,
  removeEmailSubscription,
  sendEmailViaServer,
  saveEmailSubscription,
  type EmailServiceStatus,
  type EmailSubscriptionSummary,
} from '../lib/emailClient';
import {
  buildEmlDraft,
  buildMailtoUrl,
  buildVaccinationEmail,
  isValidEmailAddress,
  type EmailDoseRow,
  type EmailKind,
  type EmailMemberSummaryData,
} from '../lib/emailTemplates';
import { downloadTextFile } from '../lib/exporters';
import { formatAge, formatDate, localiseNumber, todayISO } from '../lib/format';
import { buildUpcomingPushDoses } from '../lib/intelligentReminders';
import { appUrl, safeFilename } from '../lib/share';
import { generatePersonalizedSchedule, milestoneDoseName } from '../lib/smartScheduler';
import type { Profile } from '../types';

interface EmailReminderPanelProps {
  profiles: Profile[];
  firebaseUser: FirebaseUser | null;
  defaultEmail?: string;
  /** Optional single member focus (used from MemberActions modal). */
  focusProfile?: Profile;
  /** Render compact header with close button when used inside a modal. */
  onClose?: () => void;
}

const LEAD_DAY_OPTIONS = [1, 2, 3, 7, 14] as const;

export function EmailReminderPanel({
  profiles,
  firebaseUser,
  defaultEmail = '',
  focusProfile,
  onClose,
}: EmailReminderPanelProps) {
  const { t, language } = useI18n();
  const toast = useToast();
  const isBangla = language === 'bn';

  const [status, setStatus] = useState<EmailServiceStatus>({
    configured: false,
    provider: 'none',
    fromAddress: null,
  });
  const [subscription, setSubscription] = useState<EmailSubscriptionSummary | null>(null);
  const [recipientEmail, setRecipientEmail] = useState<string>(defaultEmail);
  const [kind, setKind] = useState<EmailKind>(focusProfile ? 'member_summary' : 'digest');
  const [customNote, setCustomNote] = useState('');
  const [leadDays, setLeadDays] = useState<number>(2);
  const [showPreview, setShowPreview] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingSub, setSavingSub] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getEmailStatus().then((next) => {
      if (!cancelled) setStatus(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!firebaseUser) {
      setSubscription(null);
      return;
    }
    let cancelled = false;
    void getEmailSubscription(firebaseUser).then((sub) => {
      if (cancelled) return;
      setSubscription(sub);
      if (sub?.recipientEmail) {
        setRecipientEmail((prev) => prev || sub.recipientEmail);
        setLeadDays(sub.leadDays);
      } else if (firebaseUser.email) {
        setRecipientEmail((prev) => prev || firebaseUser.email || '');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [firebaseUser]);

  const doseRows = useMemo<EmailDoseRow[]>(() => {
    const rows: EmailDoseRow[] = [];
    const targetProfiles = focusProfile ? [focusProfile] : profiles;
    for (const profile of targetProfiles) {
      const scheduled = generatePersonalizedSchedule(profile.dateOfBirth, profile);
      for (const dose of scheduled) {
        if (dose.status === 'completed') continue;
        rows.push({
          profileName: profile.name,
          vaccineName: dose.vaccineName[language],
          doseLabel: milestoneDoseName(dose, language),
          scheduledDate: dose.scheduledDate,
          status: dose.status,
          ...(dose.centre ? { centre: dose.centre } : {}),
        });
      }
    }
    return rows.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate)).slice(0, 40);
  }, [profiles, focusProfile, language]);

  const memberSummary = useMemo<EmailMemberSummaryData | undefined>(() => {
    const target = focusProfile ?? profiles[0];
    if (!target) return undefined;
    const scheduled = generatePersonalizedSchedule(target.dateOfBirth, target);
    const completed = scheduled.filter((d) => d.status === 'completed');
    const overdue = scheduled
      .filter((d) => d.status === 'overdue')
      .sort((a, b) => a.daysUntilDue - b.daysUntilDue);
    const upcoming = scheduled
      .filter((d) => d.status === 'due-today' || d.status === 'upcoming')
      .sort((a, b) => a.daysUntilDue - b.daysUntilDue);
    const next = upcoming[0] ?? overdue[0];
    return {
      name: target.name,
      ageText: formatAge(target.dateOfBirth, language),
      completedCount: completed.length,
      overdueCount: overdue.length,
      upcomingCount: upcoming.length,
      completedLabels: completed.map((d) => milestoneDoseName(d, language)),
      overdueLabels: overdue.map((d) => milestoneDoseName(d, language)),
      ...(next
        ? {
            nextDue: {
              label: milestoneDoseName(next, language),
              dateText: formatDate(next.scheduledDate, language),
            },
          }
        : {}),
    };
  }, [focusProfile, profiles, language]);

  const composed = useMemo(
    () =>
      buildVaccinationEmail({
        kind,
        language,
        appUrl: appUrl(focusProfile ? '/tracker' : '/reminders'),
        customNote,
        doses: doseRows,
        memberSummary,
        generatedDate: todayISO(),
      }),
    [kind, language, focusProfile, customNote, doseRows, memberSummary],
  );

  const upcomingSubscriptionDoses = useMemo(
    () =>
      buildUpcomingPushDoses(profiles).map((item) => ({
        profileId: item.profileId,
        profileName: item.profileName,
        vaccineId: item.vaccineId,
        doseNumber: item.doseNumber,
        scheduledDoseId: item.scheduledDoseId,
        doseLabelEn: item.doseLabelEn,
        doseLabelBn: item.doseLabelBn,
        scheduledDate: item.scheduledDate,
      })),
    [profiles],
  );

  const validateRecipient = (): boolean => {
    if (!isValidEmailAddress(recipientEmail)) {
      setEmailError(t('reminders.email.invalidEmail'));
      return false;
    }
    setEmailError(null);
    return true;
  };

  const handleRequestServerSend = () => {
    if (!validateRecipient()) return;
    setConfirmOpen(true);
  };

  const handleConfirmedServerSend = async () => {
    setConfirmOpen(false);
    setSending(true);
    try {
      const result = await sendEmailViaServer({
        firebaseUser,
        to: recipientEmail,
        payload: {
          kind,
          language,
          customNote,
          doses: doseRows,
          memberSummary,
          generatedDate: todayISO(),
        },
      });
      if (!result.ok) {
        toast.error(t('reminders.email.sentError'), result.error);
        return;
      }
      toast.success(t('reminders.email.sentSuccess', recipientEmail.trim()));
    } finally {
      setSending(false);
    }
  };

  const handleDownloadEml = () => {
    const eml = buildEmlDraft({
      to: isValidEmailAddress(recipientEmail) ? recipientEmail : undefined,
      from: status.fromAddress || undefined,
      email: composed,
    });
    const baseName = focusProfile ? safeFilename(focusProfile.name, 'member') : 'family-reminders';
    downloadTextFile(`tikatrack-${baseName}-${todayISO()}.eml`, eml, 'message/rfc822;charset=utf-8');
    toast.success(t('reminders.email.emlDownloaded'));
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(`${composed.subject}\n\n${composed.text}`);
      toast.success(t('reminders.email.copied'));
    } catch {
      toast.error(t('common.status.error'));
    }
  };

  const handleSaveSubscription = async () => {
    if (!firebaseUser) return;
    if (!validateRecipient()) return;
    setSavingSub(true);
    try {
      const res = await saveEmailSubscription({
        firebaseUser,
        recipientEmail,
        language,
        leadDays,
        enabled: true,
        doses: upcomingSubscriptionDoses,
      });
      if (!res.ok) {
        toast.error(t('reminders.email.sentError'), res.error);
        return;
      }
      setSubscription(res.subscription);
      toast.success(t('reminders.email.subSaved'));
    } finally {
      setSavingSub(false);
    }
  };

  const handleRemoveSubscription = async () => {
    if (!firebaseUser) return;
    setSavingSub(true);
    try {
      const res = await removeEmailSubscription(firebaseUser);
      if (res.ok) {
        setSubscription(null);
        toast.info(t('reminders.email.subRemoved'));
      } else {
        toast.error(t('reminders.email.sentError'), res.error);
      }
    } finally {
      setSavingSub(false);
    }
  };

  const mailtoHref = useMemo(
    () =>
      buildMailtoUrl({
        to: recipientEmail,
        subject: composed.subject,
        body: composed.text,
      }),
    [recipientEmail, composed.subject, composed.text],
  );

  const canSendViaServer = status.configured && Boolean(firebaseUser);

  const statusTone = status.configured
    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200'
    : 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900 dark:bg-amber-950/35 dark:text-amber-200';

  return (
    <section className="card-padded" aria-label={t('reminders.email.title')}>
      <div className="flex items-start justify-between gap-3 border-b border-[var(--tt-border)] pb-3">
        <div className="min-w-0">
          <h2
            className={`flex items-center gap-2 font-bold text-[var(--tt-ink)] ${
              isBangla ? 'font-bangla' : ''
            }`}
          >
            <Mail className="h-4 w-4 shrink-0 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>{t('reminders.email.title')}</span>
          </h2>
          <p className={`mt-1 text-xs leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {t('reminders.email.subtitle')}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost btn-sm shrink-0"
            aria-label={t('reminders.email.close')}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Delivery mode notice */}
      <div className={`mt-4 rounded-lg border p-3 text-xs ${statusTone}`}>
        <p className={`font-semibold ${isBangla ? 'font-bangla' : ''}`}>
          {status.provider === 'resend'
            ? t('reminders.email.modeResend')
            : status.provider === 'smtp'
              ? t('reminders.email.modeSmtp')
              : t('reminders.email.modeDraft')}
        </p>
        {!status.configured && (
          <p className={`mt-1 leading-relaxed opacity-90 ${isBangla ? 'font-bangla' : ''}`}>
            {t('reminders.email.modeDraftHint')}
          </p>
        )}
        {status.configured && !firebaseUser && (
          <p className={`mt-1 leading-relaxed opacity-90 ${isBangla ? 'font-bangla' : ''}`}>
            {t('reminders.email.signInHint')}
          </p>
        )}
      </div>

      {/* Composer fields */}
      <div className="mt-4 space-y-3">
        <div>
          <label
            htmlFor={focusProfile ? `email-to-${focusProfile.id}` : 'email-recipient'}
            className={`label ${isBangla ? 'font-bangla' : ''}`}
          >
            {t('reminders.email.recipientLabel')}
          </label>
          <input
            id={focusProfile ? `email-to-${focusProfile.id}` : 'email-recipient'}
            type="email"
            className="input-field"
            value={recipientEmail}
            placeholder={t('reminders.email.recipientPlaceholder')}
            onChange={(e) => {
              setRecipientEmail(e.target.value);
              if (emailError) setEmailError(null);
            }}
          />
          {emailError && (
            <p className={`mt-1 text-xs font-medium text-red-600 dark:text-red-400 ${isBangla ? 'font-bangla' : ''}`}>
              {emailError}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={focusProfile ? `email-kind-${focusProfile.id}` : 'email-kind'}
            className={`label ${isBangla ? 'font-bangla' : ''}`}
          >
            {t('reminders.email.kindLabel')}
          </label>
          <select
            id={focusProfile ? `email-kind-${focusProfile.id}` : 'email-kind'}
            className={`input-field ${isBangla ? 'font-bangla' : ''}`}
            value={kind}
            onChange={(e) => setKind(e.target.value as EmailKind)}
          >
            <option value="digest">{t('reminders.email.kindDigest')}</option>
            {(focusProfile || profiles.length > 0) && (
              <option value="member_summary">{t('reminders.email.kindMember')}</option>
            )}
            <option value="test">{t('reminders.email.kindTest')}</option>
          </select>
        </div>

        <div>
          <label
            htmlFor={focusProfile ? `email-note-${focusProfile.id}` : 'email-note'}
            className={`label ${isBangla ? 'font-bangla' : ''}`}
          >
            {t('reminders.email.noteLabel')}
          </label>
          <textarea
            id={focusProfile ? `email-note-${focusProfile.id}` : 'email-note'}
            rows={2}
            maxLength={1000}
            className={`input-field resize-y ${isBangla ? 'font-bangla' : ''}`}
            value={customNote}
            placeholder={t('reminders.email.notePlaceholder')}
            onChange={(e) => setCustomNote(e.target.value)}
          />
        </div>
      </div>

      {/* Preview toggle & safe plain-text preview (no raw HTML injection) */}
      <div className="mt-3">
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          className="btn-ghost btn-sm whitespace-nowrap"
          aria-expanded={showPreview}
        >
          {showPreview ? (
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className={isBangla ? 'font-bangla' : undefined}>
            {showPreview ? t('reminders.email.hidePreview') : t('reminders.email.previewToggle')}
          </span>
        </button>

        {showPreview && (
          <div className="mt-2 rounded-lg border border-[var(--tt-border)] bg-[var(--tt-subtle)] p-3 text-xs">
            <p className={`font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
              {composed.subject}
            </p>
            <pre
              className={`mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-sans leading-relaxed text-[var(--tt-ink-muted)] ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {composed.text}
            </pre>
          </div>
        )}
      </div>

      {/* Send & export action row */}
      <div className="mt-4 flex flex-wrap gap-2">
        {canSendViaServer && (
          <button
            type="button"
            className="btn-primary btn-sm whitespace-nowrap shrink-0"
            disabled={sending}
            onClick={handleRequestServerSend}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {sending ? t('reminders.email.sending') : t('reminders.email.sendNow')}
            </span>
          </button>
        )}

        <a
          href={mailtoHref}
          className={`${canSendViaServer ? 'btn-secondary' : 'btn-primary'} btn-sm whitespace-nowrap shrink-0`}
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>
            {t('reminders.email.openMailApp')}
          </span>
        </a>

        <button
          type="button"
          className="btn-secondary btn-sm whitespace-nowrap shrink-0"
          onClick={handleDownloadEml}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>
            {t('reminders.email.downloadEml')}
          </span>
        </button>

        <button
          type="button"
          className="btn-ghost btn-sm whitespace-nowrap shrink-0"
          onClick={() => void handleCopyText()}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>
            {t('reminders.email.copyText')}
          </span>
        </button>
      </div>

      {/* Automated Digest Subscription (when not inside single-member modal) */}
      {!focusProfile && status.configured && firebaseUser && (
        <div className="mt-5 border-t border-[var(--tt-border)] pt-4">
          <h3 className={`text-sm font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            {t('reminders.email.autoTitle')}
          </h3>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {t('reminders.email.autoBody')}
          </p>

          {subscription && subscription.enabled && (
            <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200">
              <p className={`flex items-center gap-1.5 font-medium ${isBangla ? 'font-bangla' : ''}`}>
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t(
                  'reminders.email.subActive',
                  subscription.recipientEmail,
                  localiseNumber(subscription.queuedDoses, language),
                )}
              </p>
              {subscription.lastSentAt && (
                <p className={`mt-0.5 opacity-80 ${isBangla ? 'font-bangla' : ''}`}>
                  {t('reminders.email.lastSent', formatDate(subscription.lastSentAt.slice(0, 10), language))}
                </p>
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="email-lead-days" className={`label ${isBangla ? 'font-bangla' : ''}`}>
                {t('reminders.email.leadDays')}
              </label>
              <select
                id="email-lead-days"
                className="input-field max-w-[11rem]"
                value={leadDays}
                onChange={(e) => setLeadDays(Number(e.target.value))}
              >
                {LEAD_DAY_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {t('reminders.email.leadOption', localiseNumber(d, language))}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn-secondary btn-sm whitespace-nowrap shrink-0"
              disabled={savingSub}
              onClick={() => void handleSaveSubscription()}
            >
              <span className={isBangla ? 'font-bangla' : undefined}>
                {savingSub ? t('reminders.email.savingSub') : t('reminders.email.saveSub')}
              </span>
            </button>

            {subscription && (
              <button
                type="button"
                className="btn-ghost btn-sm whitespace-nowrap shrink-0 text-red-600 dark:text-red-400"
                disabled={savingSub}
                onClick={() => void handleRemoveSubscription()}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('reminders.email.subRemove')}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={t('reminders.email.confirmTitle')}
        description={t('reminders.email.confirmBody', composed.subject, recipientEmail.trim())}
        confirmLabel={t('reminders.email.confirmSend')}
        cancelLabel={t('common.actions.cancel')}
        tone="primary"
        onConfirm={() => void handleConfirmedServerSend()}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  );
}

export default EmailReminderPanel;
