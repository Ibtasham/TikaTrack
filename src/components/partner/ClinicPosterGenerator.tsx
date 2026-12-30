import { useMemo, useRef } from 'react';
import { Printer } from 'lucide-react';
import { useI18n } from '../../i18n';
import { printElement } from '../../lib/exporters';
import { generateQR } from '../../lib/qr';

interface ClinicPosterGeneratorProps {
  organizationName: string;
  cohortId: string;
  onCohortChange: (next: string) => void;
}

function DeclarativeQrSvg({ text, size = 160 }: { text: string; size?: number }) {
  const qr = useMemo(() => {
    try {
      return generateQR(text);
    } catch {
      return null;
    }
  }, [text]);

  if (!qr) return null;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      role="img"
      aria-label={`QR code for ${text}`}
      className="rounded border border-neutral-200 bg-white"
    >
      <rect x={0} y={0} width={qr.size} height={qr.size} fill="#ffffff" />
      {qr.modules.map((row, y) =>
        row.map((dark, x) =>
          dark ? <rect key={`${y}-${x}`} x={x} y={y} width={1} height={1} fill="#111827" /> : null,
        ),
      )}
    </svg>
  );
}

export function ClinicPosterGenerator({
  organizationName,
  cohortId,
  onCohortChange,
}: ClinicPosterGeneratorProps) {
  const { t, language } = useI18n();
  const isBangla = language === 'bn';
  const posterRef = useRef<HTMLDivElement>(null);

  const enrolUrl = useMemo(() => {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://ibtasham.github.io';
    const path = `${import.meta.env.BASE_URL || '/'}tracker`.replace(/\/{2,}/g, '/');
    const cleanCohort = cohortId.trim().slice(0, 48);
    return cleanCohort
      ? `${base}${path}?cohort=${encodeURIComponent(cleanCohort)}`
      : `${base}${path}`;
  }, [cohortId]);

  return (
    <section className="card-padded space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className={`text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            {t('partner.poster.heading')}
          </h2>
          <p className={`mt-1 text-sm text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {t('partner.poster.subtitle')}
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary btn-sm whitespace-nowrap"
          onClick={() => {
            if (posterRef.current) printElement(posterRef.current, t('partner.poster.heading'));
          }}
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('partner.poster.printBtn')}</span>
        </button>
      </div>

      <label className="block max-w-xs text-xs font-medium text-[var(--tt-ink-muted)]">
        {t('partner.poster.cohortLabel')}
        <input
          type="text"
          maxLength={48}
          value={cohortId}
          onChange={(e) => onCohortChange(e.target.value)}
          placeholder="e.g. dhaka-ward-12"
          className="input mt-1 w-full"
        />
      </label>

      <div
        ref={posterRef}
        className="flex flex-col items-center gap-4 rounded-xl border border-[var(--tt-border)] bg-white p-6 text-center text-neutral-900 sm:flex-row sm:text-left"
      >
        <DeclarativeQrSvg text={enrolUrl} size={148} />
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
            TikaTrack · {organizationName || 'Partner Clinic'}
          </p>
          <h3 className="text-xl font-bold text-neutral-900">
            Track your child&apos;s EPI schedule offline
          </h3>
          <p className="font-bangla text-base text-neutral-700">
            আপনার শিশুর টিকার সূচি অফলাইনে সংরক্ষণ করতে QR কোড স্ক্যান করুন
          </p>
          <p className="font-mono text-xs break-all text-neutral-500">{enrolUrl}</p>
        </div>
      </div>
    </section>
  );
}
