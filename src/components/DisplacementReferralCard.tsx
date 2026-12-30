import { useMemo, useState } from 'react';
import { CloudRain, Copy, Printer, Check, ShieldCheck } from 'lucide-react';

import { useI18n } from '../i18n';
import {
  buildDisplacementReferralSlip,
  DISPLACEMENT_REASON_LABELS,
  type DisplacementReason,
} from '../lib/displacementReferral';
import { printElement } from '../lib/exporters';
import { copyToClipboard } from '../lib/exporters';
import { appendPrivacyAuditEvent } from '../lib/privacyAuditLog';
import type { Profile } from '../types';

interface DisplacementReferralCardProps {
  profile: Profile;
}

const REASONS: DisplacementReason[] = [
  'monsoon_flood',
  'work_migration',
  'housing_relocation',
  'surrogate_caregiver',
  'lost_card_backup',
];

export function DisplacementReferralCard({ profile }: DisplacementReferralCardProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [reason, setReason] = useState<DisplacementReason>('monsoon_flood');
  const [destination, setDestination] = useState('');
  const [surrogateAuthorized, setSurrogateAuthorized] = useState(false);
  const [includeChildFirstName, setIncludeChildFirstName] = useState(false);
  const [copied, setCopied] = useState(false);
  const [slipEl, setSlipEl] = useState<HTMLDivElement | null>(null);

  const slip = useMemo(
    () =>
      buildDisplacementReferralSlip(profile, {
        reason,
        destinationArea: destination,
        surrogateAuthorized,
        includeChildFirstName,
        preferredLanguage: language,
      }),
    [profile, reason, destination, surrogateAuthorized, includeChildFirstName, language]
  );

  const handleCopy = async () => {
    const ok = await copyToClipboard(isBangla ? slip.shareTextBn : slip.shareTextEn);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handlePrint = () => {
    if (slipEl) {
      printElement(slipEl, `TikaTrack Referral ${slip.referenceCode}`);
      appendPrivacyAuditEvent(
        'wallet_card_printed',
        `Displacement referral slip printed (${slip.referenceCode})`,
      );
    }
  };

  return (
    <section
      aria-labelledby="displacement-referral-heading"
      className="card-padded mt-5 space-y-4 border border-[var(--tt-border)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'বন্যা ও স্থানান্তর ধারাবাহিকতা' : 'Climate & Mobility Continuity'}
          </p>
          <h2
            id="displacement-referral-heading"
            className={`mt-1 text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
          >
            {isBangla
              ? 'ক্রস-ওয়ার্ড রেফারেল ও জরুরি স্থানান্তর স্লিপ'
              : 'Cross-Ward Transfer & Flood-Continuity Slip'}
          </h2>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'বন্যা, বাসা পরিবর্তন বা কর্মজীবী মায়ের শিফটের কারণে অন্য আত্মীয়কে দিয়ে টিকা দিতে পাঠানোর সময় ব্যক্তিগত তথ্য সুরক্ষিত রেখে এই স্লিপটি ব্যবহার করুন।'
              : 'Generate a privacy-safe handoff slip for monsoon displacement, relocation, or surrogate caregivers (grandparents/relatives) without sharing NID/BRN.'}
          </p>
        </div>
        <span className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
          {slip.referenceCode}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="referral-reason"
            className="block text-xs font-semibold text-[var(--tt-ink)]"
          >
            {isBangla ? 'স্থানান্তরের কারণ' : 'Reason for transfer'}
          </label>
          <select
            id="referral-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value as DisplacementReason)}
            className="input-field mt-1"
          >
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {DISPLACEMENT_REASON_LABELS[r][language]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="referral-dest"
            className="block text-xs font-semibold text-[var(--tt-ink)]"
          >
            {isBangla ? 'নতুন এলাকা / ওয়ার্ড (ঐচ্ছিক)' : 'New area / ward / shelter (optional)'}
          </label>
          <input
            id="referral-dest"
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder={isBangla ? 'যেমন: গাজীপুর, মিরপুর ওয়ার্ড ৭' : 'e.g. Gazipur, Mirpur Ward 7'}
            className="input-field mt-1"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs">
        <label className="flex cursor-pointer items-center gap-2 text-[var(--tt-ink)]">
          <input
            type="checkbox"
            checked={surrogateAuthorized}
            onChange={(e) => setSurrogateAuthorized(e.target.checked)}
            className="accent-emerald-600"
          />
          <span>
            {isBangla
              ? 'আত্মীয় বা অন্য অভিভাবককে নিয়ে যাওয়ার অনুমতি চিহ্নিত করুন'
              : 'Mark surrogate caregiver authorized to accompany child'}
          </span>
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-[var(--tt-ink)]">
          <input
            type="checkbox"
            checked={includeChildFirstName}
            onChange={(e) => setIncludeChildFirstName(e.target.checked)}
            className="accent-emerald-600"
          />
          <span>
            {isBangla
              ? 'স্লিপে শিশুর ডাকনাম যোগ করুন (বন্ধ রাখলে শুধু রেফ কোড থাকবে)'
              : 'Include first name (off = opaque code only)'}
          </span>
        </label>
      </div>

      {/* Printable slip preview */}
      <div
        ref={setSlipEl}
        className="space-y-2 rounded-xl border border-dashed border-emerald-400 bg-[var(--tt-surface)] p-4 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tt-border)] pb-2">
          <div>
            <p className="font-bold text-[var(--tt-ink)]">
              {isBangla ? 'টিকাট্র্যাক ধারাবাহিকতা রেফারেল স্লিপ' : 'TikaTrack Continuity Referral Slip'}
            </p>
            <p className="text-[11px] text-[var(--tt-ink-muted)]">
              {slip.referenceCode} · {slip.generatedDate} · {DISPLACEMENT_REASON_LABELS[reason][language]}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'কোনো NID/BRN নেই' : 'Zero NID/BRN'}
          </span>
        </div>

        <pre className="overflow-x-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--tt-ink)]">
          {isBangla ? slip.shareTextBn : slip.shareTextEn}
        </pre>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void handleCopy()} className="btn-secondary btn-sm">
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {copied
            ? isBangla
              ? 'কপি হয়েছে'
              : 'Copied'
            : isBangla
              ? 'টেক্সট কপি করুন'
              : 'Copy Referral Text'}
        </button>
        <button type="button" onClick={handlePrint} className="btn-primary btn-sm">
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          {isBangla ? 'স্লিপ প্রিন্ট করুন' : 'Print Transfer Slip'}
        </button>
      </div>
    </section>
  );
}
