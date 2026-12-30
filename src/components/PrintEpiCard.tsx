import { useMemo, useRef } from 'react';
import { Printer } from 'lucide-react';
import { useI18n } from '../i18n';
import { printElement } from '../lib/exporters';
import { formatDate } from '../lib/format';
import { generateQR } from '../lib/qr';
import { generatePersonalizedSchedule, milestoneDoseName } from '../lib/smartScheduler';
import type { Profile } from '../types';

interface PrintEpiCardProps {
  profile: Profile;
}

export function PrintEpiCard({ profile }: PrintEpiCardProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const cardRef = useRef<HTMLDivElement>(null);

  const doses = useMemo(
    () => generatePersonalizedSchedule(profile.dateOfBirth, profile),
    [profile],
  );

  const qr = useMemo(() => {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ibtasham.github.io';
      const base = `${import.meta.env.BASE_URL || '/'}tracker`.replace(/\/{2,}/g, '/');
      return generateQR(`${origin}${base}`);
    } catch {
      return null;
    }
  }, []);

  return (
    <section className="card-padded space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={`text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla ? 'প্রিন্টযোগ্য বাংলা/ইংরেজি টিকার কার্ড' : 'Printable Pocket EPI Card'}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--tt-ink-muted)]">
            {isBangla
              ? 'ফ্রিজ বা মানিব্যাগে রাখার জন্য সহজ দ্বিভাষিক সময়সূচি।'
              : 'Low-tech bilingual backup card for caregivers without continuous internet.'}
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary btn-sm whitespace-nowrap"
          onClick={() => {
            if (cardRef.current) printElement(cardRef.current, `${profile.name} — EPI Card`);
          }}
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isBangla ? 'কার্ড প্রিন্ট করুন' : 'Print card'}</span>
        </button>
      </div>

      <div
        ref={cardRef}
        className="rounded-xl border border-[var(--tt-border)] bg-white p-5 text-neutral-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
              TikaTrack · {isBangla ? 'ব্যক্তিগত টিকার সহায়ক কার্ড' : 'Family Immunization Card'}
            </p>
            <p className="mt-1 text-lg font-bold">{profile.name}</p>
            <p className="text-xs text-neutral-600 tabular-nums">
              {isBangla ? 'জন্মতারিখ:' : 'DOB:'} {formatDate(profile.dateOfBirth, language)}
            </p>
          </div>
          {qr && (
            <svg
              width={72}
              height={72}
              viewBox={`0 0 ${qr.size} ${qr.size}`}
              role="img"
              aria-label="TikaTrack companion QR"
              className="border border-neutral-200 bg-white"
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

        <table className="mt-3 w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-500">
              <th className="py-1.5 pr-2 font-semibold">{isBangla ? 'টিকা' : 'Vaccine'}</th>
              <th className="py-1.5 pr-2 font-semibold">{isBangla ? 'তারিখ' : 'Date'}</th>
              <th className="py-1.5 font-semibold text-right">{isBangla ? 'অবস্থা' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {doses.slice(0, 16).map((dose) => (
              <tr key={dose.scheduledDoseId ?? `${dose.vaccineId}-${dose.doseNumber}`}>
                <td className="py-1.5 pr-2 font-medium">{milestoneDoseName(dose, language)}</td>
                <td className="py-1.5 pr-2 tabular-nums text-neutral-600">{dose.scheduledDate}</td>
                <td className="py-1.5 text-right font-semibold">
                  {dose.status === 'completed'
                    ? isBangla
                      ? 'সম্পন্ন'
                      : 'Done'
                    : dose.status === 'overdue'
                      ? isBangla
                        ? 'বিলম্বিত'
                        : 'Overdue'
                      : isBangla
                        ? 'আসন্ন'
                        : 'Upcoming'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-3 border-t border-neutral-200 pt-2 text-[11px] text-neutral-500">
          {isBangla
            ? 'এটি সরকারি ইপিআই কার্ডের বিকল্প নয়। জরুরি প্রয়োজনে কল করুন ১৬২৬৩।'
            : 'Informational companion only — not an official DGHS card. Health hotline: 16263.'}
        </p>
      </div>
    </section>
  );
}
