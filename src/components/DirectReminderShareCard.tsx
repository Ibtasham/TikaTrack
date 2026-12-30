import { useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, MessageSquare, Share2 } from 'lucide-react';
import { useI18n } from '../i18n';
import {
  buildReminderMessage,
  buildSmsUri,
  buildWhatsAppUri,
  estimateSmsSegments,
  normalizeBdPhone,
  type MessageTemplateKind,
} from '../lib/directMessaging';
import { todayISO } from '../lib/format';
import type { Profile } from '../types';
import { generatePersonalizedSchedule, milestoneDoseName } from '../lib/smartScheduler';

interface DirectReminderShareCardProps {
  profiles: Profile[];
}

export function DirectReminderShareCard({ profiles }: DirectReminderShareCardProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const nextSuggestion = useMemo(() => {
    for (const member of profiles) {
      const doses = generatePersonalizedSchedule(member.dateOfBirth, member);
      const due = doses.find((d) => d.status === 'overdue' || d.status === 'due-today' || d.status === 'upcoming');
      if (due) {
        return {
          memberName: member.name,
          doseLabel: milestoneDoseName(due, language),
          dueDate: due.scheduledDate,
          kind: (due.status === 'overdue'
            ? 'overdue'
            : due.status === 'due-today'
              ? 'due_today'
              : 'upcoming') as MessageTemplateKind,
        };
      }
    }
    return {
      memberName: '',
      doseLabel: isBangla ? 'পেন্টাভ্যালেন্ট / ওপিভি' : 'Pentavalent / OPV',
      dueDate: todayISO(),
      kind: 'upcoming' as MessageTemplateKind,
    };
  }, [profiles, language, isBangla]);

  const [msgLang, setMsgLang] = useState<'en' | 'bn'>(language);
  const [kind, setKind] = useState<MessageTemplateKind>(nextSuggestion.kind);
  const [phone, setPhone] = useState('');
  const [centreName, setCentreName] = useState('');
  const [privacySafeOnly, setPrivacySafeOnly] = useState(true);
  const [copied, setCopied] = useState(false);

  const message = useMemo(
    () =>
      buildReminderMessage({
        language: msgLang,
        kind,
        recipientLabel: nextSuggestion.memberName,
        doseLabel: nextSuggestion.doseLabel,
        dueDate: nextSuggestion.dueDate,
        centreName,
        includeHelpline: true,
        includePrivacySafeOnly: privacySafeOnly,
      }),
    [msgLang, kind, nextSuggestion, centreName, privacySafeOnly],
  );

  const segments = useMemo(() => estimateSmsSegments(message), [message]);
  const validPhone = phone.trim() ? normalizeBdPhone(phone) : null;
  const smsHref = buildSmsUri(message, phone);
  const waHref = buildWhatsAppUri(message, phone);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore clipboard denial */
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'TikaTrack', text: message });
      } catch {
        /* user cancelled */
      }
    }
  };

  return (
    <section className="card-padded mt-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className={`flex items-center gap-2 font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            <MessageSquare className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>
              {isBangla ? 'তাৎক্ষণিক SMS / WhatsApp রিমাইন্ডার' : 'Instant SMS / WhatsApp Reminder Builder'}
            </span>
          </h2>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'কোনো পেইড গেটওয়ে ছাড়াই সরাসরি আপনার ফোনের SMS বা WhatsApp অ্যাপে বার্তা পাঠান।'
              : 'Works immediately with zero gateway setup — opens your phone’s own SMS or WhatsApp app.'}
          </p>
        </div>
        <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--tt-ink-muted)]">
          {segments.encoding} · {segments.characters} ch · {segments.segments} seg
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
          {isBangla ? 'বার্তার ধরন' : 'Template'}
          <select
            className="input-field mt-1 w-full"
            value={kind}
            onChange={(e) => setKind(e.target.value as MessageTemplateKind)}
          >
            <option value="upcoming">{isBangla ? 'আসন্ন ডোজ' : 'Upcoming dose'}</option>
            <option value="due_today">{isBangla ? 'আজ প্রাপ্য' : 'Due today'}</option>
            <option value="overdue">{isBangla ? 'বিলম্বিত ফলো-আপ' : 'Overdue follow-up'}</option>
            <option value="checklist">{isBangla ? 'কেন্দ্রে যাওয়ার প্রস্তুতি' : 'Visit checklist'}</option>
          </select>
        </label>

        <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
          {isBangla ? 'ভাষা' : 'Message language'}
          <select
            className="input-field mt-1 w-full"
            value={msgLang}
            onChange={(e) => setMsgLang(e.target.value === 'bn' ? 'bn' : 'en')}
          >
            <option value="bn">বাংলা (UCS-2 · 70 chars/seg)</option>
            <option value="en">English (GSM-7 · 160 chars/seg)</option>
          </select>
        </label>

        <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
          {isBangla ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Mobile number (optional)'}
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="017XXXXXXXX"
            className="input-field mt-1 w-full font-mono text-xs"
          />
          {phone.trim() && !validPhone && (
            <span className="mt-1 block text-[11px] text-amber-700 dark:text-amber-300">
              {isBangla ? 'সঠিক ১১ সংখ্যার বাংলাদেশ নম্বর দিন।' : 'Enter a valid 11-digit Bangladesh number.'}
            </span>
          )}
        </label>

        <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
          {isBangla ? 'টিকাদান কেন্দ্র (ঐচ্ছিক)' : 'Centre name (optional)'}
          <input
            type="text"
            value={centreName}
            onChange={(e) => setCentreName(e.target.value)}
            placeholder={isBangla ? 'যেমন: মিরপুর ইপিআই কেন্দ্র' : 'e.g., Mirpur EPI Centre'}
            className="input-field mt-1 w-full text-xs"
          />
        </label>
      </div>

      <label className="flex items-start gap-2 text-xs text-[var(--tt-ink)]">
        <input
          type="checkbox"
          checked={privacySafeOnly}
          onChange={(e) => setPrivacySafeOnly(e.target.checked)}
          className="mt-0.5 accent-emerald-600"
        />
        <span className={isBangla ? 'font-bangla' : undefined}>
          {isBangla
            ? 'গোপনীয়তা সুরক্ষা: বার্তায় শিশুর নাম অন্তর্ভুক্ত করবেন না'
            : 'Privacy-safe mode: omit child name from the outgoing message'}
        </span>
      </label>

      <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/55 p-3.5 text-sm leading-relaxed text-[var(--tt-ink)]">
        <p className={msgLang === 'bn' ? 'font-bangla' : undefined}>{message}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <a href={smsHref} className="btn-primary btn-sm whitespace-nowrap">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isBangla ? 'SMS অ্যাপে খুলুন' : 'Open SMS'}</span>
        </a>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary btn-sm whitespace-nowrap"
        >
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isBangla ? 'WhatsApp-এ পাঠান' : 'Send via WhatsApp'}</span>
        </a>
        <button type="button" onClick={handleCopy} className="btn-ghost btn-sm whitespace-nowrap">
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{copied ? (isBangla ? 'কপি হয়েছে' : 'Copied') : (isBangla ? 'কপি করুন' : 'Copy text')}</span>
        </button>
        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
          <button type="button" onClick={handleShare} className="btn-ghost btn-sm whitespace-nowrap">
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'শেয়ার' : 'Share'}</span>
          </button>
        )}
      </div>
    </section>
  );
}
