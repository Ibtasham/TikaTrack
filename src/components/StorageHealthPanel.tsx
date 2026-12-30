import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, HardDrive, ShieldAlert, ShieldCheck, Upload } from 'lucide-react';
import { useI18n } from '../i18n';
import {
  createVerifiedBackupEnvelope,
  measureLocalStorageBreakdown,
  verifyBackupText,
  type BackupVerificationResult,
} from '../lib/backupIntegrity';
import { downloadJSON } from '../lib/exporters';
import { todayISO } from '../lib/format';
import { appendPrivacyAuditEvent } from '../lib/privacyAuditLog';
import type { Profile } from '../types';

interface StorageHealthPanelProps {
  profiles: Profile[];
  onImportVerifiedJson: (payloadJson: string) => void;
}

export function StorageHealthPanel({ profiles, onImportVerifiedJson }: StorageHealthPanelProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const fileRef = useRef<HTMLInputElement>(null);
  const [verification, setVerification] = useState<BackupVerificationResult | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);

  const breakdown = useMemo(() => {
    void profiles.length;
    void refreshTick;
    return measureLocalStorageBreakdown();
  }, [profiles.length, refreshTick]);
  const usedPct = Math.min(
    100,
    Math.round((breakdown.totalBytes / Math.max(1, breakdown.quotaEstimateBytes)) * 100),
  );

  const handleVerifiedExport = () => {
    const env = createVerifiedBackupEnvelope(profiles);
    downloadJSON(`tikatrack-verified-backup-${todayISO()}.json`, env);
    appendPrivacyAuditEvent(
      'backup_exported',
      `SHA-256 verified backup exported (${profiles.length} profile(s))`,
      profiles.length,
    );
  };

  const handleVerifyFile = async (file: File) => {
    const text = await file.text();
    const res = verifyBackupText(text);
    setVerification(res);
    appendPrivacyAuditEvent(
      'backup_verified',
      `Backup file checked (${res.valid ? 'valid checksum' : 'check failed'})`,
    );
  };

  return (
    <section className="card-padded mt-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className={`flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            <HardDrive className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>
              {isBangla
                ? 'স্টোরেজ স্বাস্থ্য ও SHA-256 ব্যাকআপ যাচাই'
                : 'Storage Health & SHA-256 Verified Backups'}
            </span>
          </h2>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'ব্যাকআপ ফাইল WhatsApp বা Bluetooth-এ পাঠানোর সময় ক্ষতিগ্রস্ত হয়েছে কিনা SHA-256 দিয়ে যাচাই করুন।'
              : 'Generate tamper-evident SHA-256 checksums and verify backup files before restoring.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleVerifiedExport} className="btn-primary btn-sm whitespace-nowrap">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'যাচাইকৃত ব্যাকআপ' : 'Export Verified Backup'}</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'ফাইল যাচাই করুন' : 'Verify Backup File'}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleVerifyFile(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* localStorage usage meter */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs tabular-nums">
          <span className="font-medium text-[var(--tt-ink)]">
            {isBangla ? 'স্থানীয় স্টোরেজ ব্যবহার (আনুমানিক ৫ MB সীমার মধ্যে)' : 'Local storage budget (~5 MB browser estimate)'}
          </span>
          <span className="font-mono font-semibold text-[var(--tt-accent)]">
            {(breakdown.totalBytes / 1024).toFixed(1)} KB ({usedPct}%)
          </span>
        </div>
        <progress
          value={Math.max(1, usedPct)}
          max={100}
          aria-label={isBangla ? 'স্থানীয় স্টোরেজ ব্যবহার' : 'Local storage usage'}
          className={`h-2 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-[var(--tt-subtle)] [&::-moz-progress-bar]:rounded-full [&::-webkit-progress-value]:rounded-full ${
            usedPct > 80
              ? '[&::-moz-progress-bar]:bg-rose-500 [&::-webkit-progress-value]:bg-rose-500'
              : usedPct > 50
                ? '[&::-moz-progress-bar]:bg-amber-500 [&::-webkit-progress-value]:bg-amber-500'
                : '[&::-moz-progress-bar]:bg-emerald-500 [&::-webkit-progress-value]:bg-emerald-500'
          }`}
        />
        {breakdown.entries.length > 0 && (
          <div className="grid gap-1.5 pt-1 sm:grid-cols-2">
            {breakdown.entries.slice(0, 6).map((entry) => (
              <div
                key={entry.key}
                className="flex items-center justify-between rounded-md bg-[var(--tt-subtle)]/50 px-2.5 py-1 text-[11px] font-mono"
              >
                <span className="truncate text-[var(--tt-ink-muted)]">{entry.label}</span>
                <span className="shrink-0 font-semibold tabular-nums text-[var(--tt-ink)]">
                  {(entry.bytes / 1024).toFixed(1)} KB
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verification output */}
      {verification && (
        <div
          role="status"
          className={`rounded-xl border p-4 text-xs ${
            verification.valid
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-200'
              : 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/35 dark:text-rose-200'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              {verification.valid ? (
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <div className="space-y-1">
                <p className="font-bold">
                  {verification.valid
                    ? verification.hasChecksum
                      ? isBangla
                        ? 'SHA-256 চেকসাম মিলেছে — ফাইলটি নিরাপদ।'
                        : 'SHA-256 checksum verified — backup integrity intact.'
                      : isBangla
                        ? 'বৈধ পুরোনো ফরম্যাট (চেকসামবিহীন ব্যাকআপ)।'
                        : 'Valid legacy backup format (unsigned, no checksum).'
                    : verification.reason || 'Backup verification failed.'}
                </p>
                <p className="tabular-nums opacity-90">
                  {verification.profileCount} {isBangla ? 'টি প্রোফাইল' : 'profiles'} ·{' '}
                  {verification.doseCount} {isBangla ? 'টি ডোজ রেকর্ড' : 'dose events'}
                </p>
                {verification.actualChecksum && (
                  <p className="font-mono text-[10px] break-all opacity-80">
                    SHA-256: {verification.actualChecksum.slice(0, 32)}…
                  </p>
                )}
              </div>
            </div>
            {verification.valid && (
              <button
                type="button"
                onClick={() => {
                  onImportVerifiedJson(verification.rawPayloadJson);
                  setRefreshTick((t) => t + 1);
                }}
                className="btn-primary btn-sm whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isBangla ? 'রিস্টোর / মার্জ করুন' : 'Restore / Merge'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
