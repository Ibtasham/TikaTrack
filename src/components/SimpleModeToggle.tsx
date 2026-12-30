import { Eye } from 'lucide-react';
import { useI18n } from '../i18n';
import { formatDate } from '../lib/format';
import { generatePersonalizedSchedule, milestoneDoseName } from '../lib/smartScheduler';
import type { Profile } from '../types';

export const SIMPLE_MODE_STORAGE_KEY = 'tikatrack.ui.simpleMode.v1';

interface SimpleModeToggleProps {
  enabled: boolean;
  onToggle: () => void;
}

export function SimpleModeToggle({ enabled, onToggle }: SimpleModeToggleProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      className={enabled ? 'btn-primary btn-sm whitespace-nowrap' : 'btn-secondary btn-sm whitespace-nowrap'}
    >
      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
      <span className={isBangla ? 'font-bangla' : undefined}>
        {enabled
          ? isBangla
            ? 'সহজ মোড চালু'
            : 'Simple mode on'
          : isBangla
            ? 'সহজ মোড'
            : 'Simple mode'}
      </span>
    </button>
  );
}

export function SimpleNextDoseCard({ profile }: { profile: Profile }) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const schedule = generatePersonalizedSchedule(profile.dateOfBirth, profile);
  const nextDose =
    schedule.find((d) => d.status === 'overdue') ??
    schedule.find((d) => d.status === 'due-today') ??
    schedule.find((d) => d.status === 'upcoming') ??
    null;

  return (
    <section
      className="card-padded border-2 border-[var(--tt-accent)] bg-[var(--tt-card)]"
      aria-label={isBangla ? 'পরবর্তী সহজ টিকা কার্ড' : 'Simple Next-Dose Summary'}
    >
      <p className={`text-sm font-semibold text-[var(--tt-accent)] ${isBangla ? 'font-bangla' : ''}`}>
        {profile.name}
      </p>
      {nextDose ? (
        <>
          <h2
            className={`mt-2 text-2xl font-extrabold text-[var(--tt-ink)] sm:text-3xl ${
              isBangla ? 'font-bangla' : ''
            }`}
          >
            {milestoneDoseName(nextDose, language)}
          </h2>
          <p className="mt-2 text-lg font-semibold tabular-nums text-[var(--tt-ink-muted)]">
            {nextDose.status === 'overdue'
              ? isBangla
                ? 'বিলম্বিত তারিখ: '
                : 'Overdue since: '
              : isBangla
                ? 'পরবর্তী তারিখ: '
                : 'Next date: '}
            {formatDate(nextDose.scheduledDate, language)}
          </p>
          <p className="mt-3 text-sm text-[var(--tt-ink-muted)]">
            {isBangla
              ? 'টিকাদান কেন্দ্রে যাওয়ার সময় আপনার সরকারি ইপিআই কার্ড সাথে নিন। জরুরি সহায়তায় কল করুন ১৬২৬৩।'
              : 'Bring your official EPI card to the centre. National health hotline: 16263.'}
          </p>
        </>
      ) : (
        <h2
          className={`mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400 ${
            isBangla ? 'font-bangla' : ''
          }`}
        >
          {isBangla ? 'সব নির্ধারিত ডোজ সম্পন্ন হয়েছে' : 'All scheduled doses completed'}
        </h2>
      )}
    </section>
  );
}
