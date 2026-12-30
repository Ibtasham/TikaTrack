import { useMemo, useRef } from 'react';
import { Printer, Scissors } from 'lucide-react';
import { useI18n } from '../i18n';
import { printElement } from '../lib/exporters';
import { formatDate } from '../lib/format';
import { generateQR } from '../lib/qr';
import { sha256Hex } from '../lib/sha256';
import { generatePersonalizedSchedule, milestoneDoseName } from '../lib/smartScheduler';
import type { Profile } from '../types';

interface PrintableWalletCardProps {
  profile: Profile;
}

/**
 * Compact, fold-in-half Emergency Continuity Wallet Card inspired by portable
 * immunization records (no specialized NFC hardware required). Includes a
 * privacy-safe opaque reference QR, dose checklist, ward-transfer guidance,
 * and Bangladesh helpline (16263).
 */
export function PrintableWalletCard({ profile }: PrintableWalletCardProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const printRef = useRef<HTMLDivElement>(null);

  const doses = useMemo(
    () => generatePersonalizedSchedule(profile.dateOfBirth, profile),
    [profile],
  );

  const opaqueRef = useMemo(
    () => `TT-${sha256Hex(profile.id).slice(0, 8).toUpperCase()}`,
    [profile.id],
  );

  const qr = useMemo(() => {
    try {
      return generateQR(`tikatrack-ref:${opaqueRef}`);
    } catch {
      return null;
    }
  }, [opaqueRef]);

  return (
    <section className="card-padded space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={`flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            <Scissors className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>
              {isBangla
                ? 'ভাঁজ করা যায় এমন জরুরি ওয়ালেট কার্ড (QR সহ)'
                : 'Foldable Emergency Continuity Wallet Card'}
            </span>
          </h2>
          <p className={`mt-0.5 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'বাসা বদল বা মূল কার্ড হারালেও তথ্য সুরক্ষিত রাখতে প্রিন্ট করে মানিব্যাগে রাখুন (সরকারি ইপিআই কার্ডের বিকল্প নয়)।'
              : 'Low-cost paper backup for mobile families — privacy-safe QR reference code, ward-transfer instructions, and 16263 helpline. Companion to (not replacement for) the official EPI card.'}
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary btn-sm whitespace-nowrap"
          onClick={() => {
            if (printRef.current) {
              printElement(printRef.current, `${profile.name} — Continuity Wallet Card`);
            }
          }}
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isBangla ? 'ওয়ালেট কার্ড প্রিন্ট' : 'Print Wallet Card'}</span>
        </button>
      </div>

      <div
        ref={printRef}
        className="grid gap-0 overflow-hidden rounded-xl border-2 border-dashed border-neutral-400 bg-white text-neutral-900 md:grid-cols-2"
      >
        {/* Front Half */}
        <div className="space-y-3 border-b-2 border-dashed border-neutral-300 p-4 md:border-r-2 md:border-b-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-wider text-emerald-700 uppercase">
                TikaTrack · Continuity Companion
              </p>
              <p className="mt-1 text-base font-bold">{profile.name}</p>
              <p className="text-[11px] text-neutral-600 tabular-nums">
                DOB: {formatDate(profile.dateOfBirth, language)}
              </p>
              <p className="mt-0.5 font-mono text-[10px] font-semibold text-neutral-700">
                Ref: {opaqueRef}
              </p>
            </div>
            {qr && (
              <svg
                width={64}
                height={64}
                viewBox={`0 0 ${qr.size} ${qr.size}`}
                role="img"
                aria-label="Privacy-safe opaque reference QR"
                className="shrink-0 border border-neutral-200 bg-white"
              >
                <rect x={0} y={0} width={qr.size} height={qr.size} fill="#ffffff" />
                {qr.modules.map((row, y) =>
                  row.map((dark, x) =>
                    dark ? (
                      <rect key={`${y}-${x}`} x={x} y={y} width={1} height={1} fill="#111827" />
                    ) : null,
                  ),
                )}
              </svg>
            )}
          </div>

          <div className="rounded-lg bg-emerald-50 p-2.5 text-[10px] leading-relaxed text-emerald-950">
            <p className="font-bold">If you move wards or lose your paper card:</p>
            <p>
              Bring this backup card to the nearest EPI centre or clinic desk to help review prior
              dates. Always confirm doses with an authorized health worker.
            </p>
          </div>
          <p className="text-[10px] font-bold text-neutral-700">
            Bangladesh Health Helpline: 16263 (Shastho Batayon) · Observe 15–30 min after vaccination.
          </p>
        </div>

        {/* Back Half — Compact Dose Checklist */}
        <div className="space-y-2 p-4">
          <p className="text-[10px] font-bold tracking-wider text-neutral-700 uppercase">
            Fold Here · Quick Dose Status ({doses.filter((d) => d.status === 'completed').length}/{doses.length})
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
            {doses.slice(0, 14).map((dose) => (
              <div
                key={`${dose.vaccineId}-${dose.doseNumber}-${dose.scheduledDate}`}
                className="flex items-center justify-between border-b border-neutral-100 py-0.5"
              >
                <span className="truncate font-medium">
                  {dose.status === 'completed' ? '☑' : '☐'} {milestoneDoseName(dose, language)}
                </span>
                <span className="ml-1 shrink-0 font-mono text-[9px] text-neutral-600 tabular-nums">
                  {dose.scheduledDate.slice(2)}
                </span>
              </div>
            ))}
          </div>
          <p className="pt-1 text-[9px] text-neutral-500">
            Companion record only — QR holds opaque code only (no phone or address stored in QR).
          </p>
        </div>
      </div>
    </section>
  );
}
