import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HeartPulse,
  Phone,
  RotateCcw,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';

import { useToast } from '../contexts/ToastContext';
import { useI18n } from '../i18n';
import {
  AEFI_SYMPTOM_OPTIONS,
  AEFI_TIMING_OPTIONS,
  AEFI_VACCINE_OPTIONS,
  buildAefiClinicNote,
  evaluateAefi,
  type AefiSymptomId,
  type AefiTimingKey,
  type AefiVaccineKey,
} from '../lib/aefiGuide';
import { downloadTextFile } from '../lib/exporters';
import { todayISO } from '../lib/format';

interface AefiSymptomCheckerProps {
  profileName: string;
}

export function AefiSymptomChecker({ profileName }: AefiSymptomCheckerProps) {
  const { t, language } = useI18n();
  const toast = useToast();
  const isBangla = language === 'bn';

  const [vaccine, setVaccine] = useState<AefiVaccineKey>('pentavalent');
  const [timing, setTiming] = useState<AefiTimingKey>('within_48h');
  const [symptoms, setSymptoms] = useState<AefiSymptomId[]>([]);

  const result = useMemo(
    () => evaluateAefi({ vaccine, timing, symptoms }),
    [vaccine, timing, symptoms],
  );

  const toggleSymptom = (id: AefiSymptomId) => {
    setSymptoms((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleDownloadNote = () => {
    const content = buildAefiClinicNote({ vaccine, timing, symptoms }, result, profileName, language);
    downloadTextFile(
      `tikatrack-aefi-note-${todayISO()}.txt`,
      content,
      'text/plain;charset=utf-8',
    );
    toast.success(t('tracker.aefi.noteDownloaded'));
  };

  const resultBoxTone =
    result.urgency === 'urgent'
      ? 'border-red-300 bg-red-50/70 text-red-950 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100'
      : result.urgency === 'consult'
        ? 'border-amber-300 bg-amber-50/70 text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100'
        : 'border-emerald-200 bg-emerald-50/60 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100';

  const ResultIcon =
    result.urgency === 'urgent'
      ? ShieldAlert
      : result.urgency === 'consult'
        ? AlertTriangle
        : CheckCircle2;

  return (
    <section className="card-padded no-print" aria-label={t('tracker.aefi.title')}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--tt-border)] pb-4">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('tracker.aefi.eyebrow')}</span>
          </p>
          <h3
            className={`mt-1 text-base font-bold text-[var(--tt-ink)] sm:text-lg ${
              isBangla ? 'font-bangla' : ''
            }`}
          >
            {t('tracker.aefi.title')}
          </h3>
          <p
            className={`mt-0.5 text-xs text-[var(--tt-ink-muted)] ${
              isBangla ? 'font-bangla' : ''
            }`}
          >
            {t('tracker.aefi.subtitle')}
          </p>
        </div>

        {symptoms.length > 0 && (
          <button
            type="button"
            onClick={() => setSymptoms([])}
            className="btn-ghost btn-sm whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {t('tracker.aefi.reset')}
            </span>
          </button>
        )}
      </div>

      {/* Vaccine & Onset Timing Selectors */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="aefi-vaccine-select"
            className={`label ${isBangla ? 'font-bangla' : ''}`}
          >
            {t('tracker.aefi.vaccineLabel')}
          </label>
          <select
            id="aefi-vaccine-select"
            value={vaccine}
            onChange={(e) => setVaccine(e.target.value as AefiVaccineKey)}
            className={`input-field ${isBangla ? 'font-bangla' : ''}`}
          >
            {AEFI_VACCINE_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label[language]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="aefi-timing-select"
            className={`label ${isBangla ? 'font-bangla' : ''}`}
          >
            {t('tracker.aefi.timingLabel')}
          </label>
          <select
            id="aefi-timing-select"
            value={timing}
            onChange={(e) => setTiming(e.target.value as AefiTimingKey)}
            className={`input-field ${isBangla ? 'font-bangla' : ''}`}
          >
            {AEFI_TIMING_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label[language]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Observed Symptoms Multi-Select */}
      <div className="mt-4">
        <p className={`label ${isBangla ? 'font-bangla' : ''}`}>
          {t('tracker.aefi.symptomsLabel')}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {AEFI_SYMPTOM_OPTIONS.map((option) => {
            const checked = symptoms.includes(option.id);
            const activeClass =
              option.severity === 'red_flag'
                ? 'border-red-400 bg-red-50/80 text-red-950 dark:border-red-700 dark:bg-red-950/50 dark:text-red-100'
                : option.severity === 'caution'
                  ? 'border-amber-400 bg-amber-50/80 text-amber-950 dark:border-amber-700 dark:bg-amber-950/45 dark:text-amber-100'
                  : 'border-[var(--tt-accent)] bg-[var(--tt-accent-soft)] text-[var(--tt-accent-ink)]';

            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={checked}
                onClick={() => toggleSymptom(option.id)}
                className={`flex min-h-[42px] cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                  checked
                    ? activeClass
                    : 'border-[var(--tt-border)] bg-[var(--tt-card)] text-[var(--tt-ink)] hover:bg-[var(--tt-subtle)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold ${
                    checked
                      ? 'border-current bg-current/15'
                      : 'border-[var(--tt-border-strong)]'
                  }`}
                >
                  {checked ? '✓' : ''}
                </span>
                <span className={isBangla ? 'font-bangla leading-snug' : 'leading-snug'}>
                  {option.label[language]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clinical Triage Result */}
      <div className={`mt-5 rounded-xl border p-4 sm:p-5 ${resultBoxTone}`} role="status">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ResultIcon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <h4 className={`text-sm font-bold sm:text-base ${isBangla ? 'font-bangla' : ''}`}>
                {result.headline[language]}
              </h4>
              <p className={`mt-1 text-xs leading-relaxed opacity-90 sm:text-sm ${isBangla ? 'font-bangla' : ''}`}>
                {result.summary[language]}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {result.call16263 && (
              <a
                href="tel:16263"
                className="btn-sm inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>16263</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleDownloadNote}
              className="btn-secondary btn-sm whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className={isBangla ? 'font-bangla' : undefined}>
                {t('tracker.aefi.downloadNote')}
              </span>
            </button>
          </div>
        </div>

        <p
          className={`mt-3 border-t border-current/15 pt-3 text-xs leading-relaxed opacity-90 ${
            isBangla ? 'font-bangla' : ''
          }`}
        >
          <strong className="font-semibold">
            <Stethoscope className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            {t('tracker.aefi.vaccineGuidance')}:{' '}
          </strong>
          {result.vaccineNote[language]}
        </p>

        <ul className="mt-3 space-y-1.5 border-t border-current/15 pt-3 text-xs leading-relaxed">
          {result.careSteps.map((step, index) => (
            <li key={index} className={`flex items-start gap-2 ${isBangla ? 'font-bangla' : ''}`}>
              <span className="font-mono font-bold tabular-nums opacity-75">{index + 1}.</span>
              <span>{step[language]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default AefiSymptomChecker;
