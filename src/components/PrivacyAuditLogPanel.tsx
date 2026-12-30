import { useState } from 'react';
import { History, RefreshCw, Trash2 } from 'lucide-react';

import { useI18n } from '../i18n';
import {
  clearPrivacyAuditLog,
  loadPrivacyAuditLog,
  type PrivacyAuditAction,
  type PrivacyAuditEntry,
} from '../lib/privacyAuditLog';

const ACTION_LABELS: Record<PrivacyAuditAction, { en: string; bn: string }> = {
  backup_exported: { en: 'Backup Exported', bn: 'ব্যাকআপ ডাউনলোড' },
  backup_verified: { en: 'Integrity Verified', bn: 'অখণ্ডতা যাচাই' },
  fhir_exported: { en: 'FHIR R4 Exported', bn: 'FHIR R4 এক্সপোর্ট' },
  dhis2_exported: { en: 'DHIS2 CSV Exported', bn: 'DHIS2 CSV এক্সপোর্ট' },
  wallet_card_printed: { en: 'Wallet Card Printed', bn: 'ওয়ালেট কার্ড প্রিন্ট' },
  data_erased: { en: 'Local Data Cleared', bn: 'লোকাল ডেটা মুছে ফেলা হয়েছে' },
};

export function PrivacyAuditLogPanel() {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const [entries, setEntries] = useState<PrivacyAuditEntry[]>(() => loadPrivacyAuditLog());

  const handleRefresh = () => {
    setEntries(loadPrivacyAuditLog());
  };

  const handleClear = () => {
    clearPrivacyAuditLog();
    setEntries([]);
  };

  return (
    <section className="card-padded mt-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            className={`flex items-center gap-2 text-lg font-bold text-[var(--tt-ink)] ${
              isBangla ? 'font-bangla' : ''
            }`}
          >
            <History className="h-5 w-5 text-[var(--tt-accent)]" aria-hidden="true" />
            {isBangla ? 'লোকাল ডেটা-এক্সপোর্ট অডিট লগ' : 'Local Export & Privacy Audit Log'}
          </h2>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'শুধু এই ডিভাইসে সংরক্ষিত অ-ব্যক্তিগত সময়ভিত্তিক রেকর্ড (সর্বোচ্চ ৫০টি)। কোনো শিশুর নাম বা ফোন নম্বর সংরক্ষণ করা হয় না।'
              : 'Device-local timestamped log of non-PII export and verification actions (capped at 50 entries). Never stores child names or phone numbers.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'রিফ্রেশ' : 'Refresh'}
          </button>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="btn-secondary btn-sm whitespace-nowrap text-rose-700 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {isBangla ? 'লগ মুছুন' : 'Clear Log'}
            </button>
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--tt-border)] bg-[var(--tt-surface)] px-4 py-5 text-center text-xs text-[var(--tt-ink-muted)]">
          {isBangla
            ? 'এখনো কোনো এক্সপোর্ট বা যাচাই কার্যক্রম রেকর্ড করা হয়নি।'
            : 'No export or verification events recorded on this device yet.'}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--tt-border)] overflow-hidden rounded-xl border border-[var(--tt-border)]">
          {entries.slice(0, 12).map((entry) => {
            const label = ACTION_LABELS[entry.action]?.[language] ?? entry.action;
            const dateLabel = new Date(entry.timestampIso).toLocaleString(
              isBangla ? 'bn-BD' : 'en-GB',
              { dateStyle: 'medium', timeStyle: 'short' }
            );
            return (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-[var(--tt-card)] px-4 py-2.5 text-xs"
              >
                <div>
                  <span className={`font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {label}
                  </span>
                  <p className="text-[var(--tt-ink-muted)]">{entry.summary}</p>
                </div>
                <span className="tabular-nums text-[var(--tt-ink-muted)]">{dateLabel}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
