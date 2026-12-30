import { useMemo, useState } from 'react';
import { Check, Copy, Smartphone, Upload, AlertTriangle } from 'lucide-react';

import { useI18n } from '../i18n';
import { copyToClipboard } from '../lib/exporters';
import {
  decodeOfflineTransferCode,
  encodeOfflineTransferCode,
} from '../lib/offlineTransferCode';
import type { Profile } from '../types';

interface OfflineTransferCardProps {
  profile: Profile;
  onImportProfile: (profile: Profile) => void;
}

export function OfflineTransferCard({ profile, onImportProfile }: OfflineTransferCardProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [copied, setCopied] = useState(false);
  const [inputCode, setInputCode] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const transferCode = useMemo(() => encodeOfflineTransferCode(profile), [profile]);

  const handleCopy = async () => {
    const ok = await copyToClipboard(transferCode);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleImport = () => {
    const res = decodeOfflineTransferCode(inputCode);
    if (!res.ok) {
      setFeedback({ tone: 'err', text: res.reason });
      return;
    }
    onImportProfile(res.profile);
    setInputCode('');
    setFeedback({
      tone: 'ok',
      text: isBangla
        ? `সফলভাবে আমদানি হয়েছে: ${res.profile.name} (${res.profile.events?.length ?? 0}টি ডোজ)।`
        : `Imported cleanly: ${res.profile.name} (${res.profile.events?.length ?? 0} recorded dose(s)).`,
    });
  };

  return (
    <section
      aria-labelledby="offline-transfer-heading"
      className="card-padded space-y-4 border border-[var(--tt-border)]"
    >
      <div>
        <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          {isBangla ? 'ইন্টারনেটহীন ফোন-টু-ফোন স্থানান্তর' : 'Zero-Internet Family Phone Sync'}
        </p>
        <h2
          id="offline-transfer-heading"
          className={`mt-1 text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
        >
          {isBangla
            ? 'SHA-256 চেকসামযুক্ত অফলাইন ট্রান্সফার কোড'
            : 'Checksummed Copy/Paste Family Transfer Code'}
        </h2>
        <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
          {isBangla
            ? 'ক্লাউড অ্যাকাউন্ট বা ফাইল ছাড়াই মা-বাবা বা দাদা-দাদির ফোনে SMS/WhatsApp-এর মাধ্যমে সম্পূর্ণ ডোজ ইতিহাস পাঠান।'
            : 'Share a child’s record between caregiver phones via SMS, WhatsApp, or Bluetooth—no cloud account or server storage needed.'}
        </p>
      </div>

      <div className="space-y-2 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--tt-ink)]">
            {isBangla ? `${profile.name}-এর ট্রান্সফার কোড` : `Transfer code for ${profile.name}`}
          </span>
          <button type="button" onClick={() => void handleCopy()} className="btn-secondary btn-sm">
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? (isBangla ? 'কপি হয়েছে' : 'Copied') : isBangla ? 'কোড কপি' : 'Copy Code'}
          </button>
        </div>
        <textarea
          readOnly
          rows={2}
          value={transferCode}
          aria-label="Offline transfer code"
          className="input-field w-full font-mono text-[11px]"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="offline-transfer-input" className="block text-xs font-semibold text-[var(--tt-ink)]">
          {isBangla ? 'অন্য ফোন থেকে পাওয়া কোড পেস্ট করুন' : 'Import a transfer code from another phone'}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="offline-transfer-input"
            type="text"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            placeholder="TTX1:..."
            className="input-field flex-1 font-mono text-xs"
          />
          <button
            type="button"
            disabled={!inputCode.trim()}
            onClick={handleImport}
            className="btn-primary btn-sm whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'যাচাই ও আমদানি' : 'Verify & Import'}
          </button>
        </div>

        {feedback && (
          <p
            role="status"
            className={`flex items-center gap-1.5 text-xs font-medium ${
              feedback.tone === 'ok'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {feedback.tone === 'err' && <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            <span>{feedback.text}</span>
          </p>
        )}
      </div>
    </section>
  );
}
