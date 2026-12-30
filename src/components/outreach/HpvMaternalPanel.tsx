import { useMemo, useState } from 'react';
import { GraduationCap, Plus, Trash2, AlertTriangle } from 'lucide-react';

import { useI18n } from '../../i18n';
import { localiseNumber } from '../../lib/format';
import {
  addEquityOutreachLine,
  COHORT_SEGMENT_META,
  loadEquityOutreachLines,
  removeEquityOutreachLine,
  summarizeEquityLines,
  type CohortSegment,
  type EquityOutreachLine,
} from '../../lib/hpvMaternalCompanion';

const CHANNELS: Record<EquityOutreachLine['trustedChannel'], { en: string; bn: string }> = {
  imam_madrasa: { en: 'Imam / Madrasa teacher', bn: 'ইমাম / মাদ্রাসা শিক্ষক' },
  female_chw_doorstep: { en: 'Female CHW doorstep visit', bn: 'মহিলা স্বাস্থ্যকর্মী ভিজিট' },
  factory_desk: { en: 'RMG / workplace desk', bn: 'গার্মেন্টস হেলথ ডেস্ক' },
  mobile_miking: { en: 'Community miking / hub', bn: 'কমিউনিটি মাইকিং / ক্যাম্প' },
};

export function HpvMaternalPanel() {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [lines, setLines] = useState<EquityOutreachLine[]>(() => loadEquityOutreachLines());
  const [segment, setSegment] = useState<CohortSegment>('oos_girl_10_14');
  const [locality, setLocality] = useState('');
  const [estimatedCount, setEstimatedCount] = useState(25);
  const [brnBarrierFlag, setBrnBarrierFlag] = useState(true);
  const [rumorConcernFlag, setRumorConcernFlag] = useState(false);
  const [trustedChannel, setTrustedChannel] =
    useState<EquityOutreachLine['trustedChannel']>('female_chw_doorstep');

  const summary = useMemo(() => summarizeEquityLines(lines), [lines]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setLines(
      addEquityOutreachLine({
        segment,
        locality,
        estimatedCount,
        brnBarrierFlag,
        rumorConcernFlag,
        trustedChannel,
      })
    );
    setLocality('');
  };

  return (
    <section
      aria-labelledby="hpv-maternal-heading"
      className="card-padded space-y-4 border border-[var(--tt-border)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'HPV ও মাতৃত্বকালীন TT/Td ক্যাম্পেইন সহায়ক' : 'Adolescent HPV & Maternal TT/Td Companion'}
          </p>
          <h2
            id="hpv-maternal-heading"
            className={`mt-1 text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
          >
            {isBangla
              ? 'স্কুল-বহির্ভূত কিশোরী, মাদ্রাসা ও মাতৃ-টিকাদান পরিকল্পনা'
              : 'Out-of-School Girls, Madrasa & Maternal Line-List (Zero PII)'}
          </h2>
          <p className={`mt-1 max-w-3xl text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'জন্ম নিবন্ধন বা স্মার্টফোন না থাকায় যারা অনলাইন পোর্টাল (VaxEPI) থেকে বাদ পড়েন তাদের জন্য সমষ্টিগত (নামহীন) পরিকল্পনা তালিকা।'
              : 'Addresses Bangladesh’s 2024–2025 HPV campaign gap for out-of-school girls lacking BRN/smartphones and tracks maternal TT/Td mobilization cohorts—zero personal identifiers stored.'}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
        <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3">
          <dt className="text-[var(--tt-ink-muted)] uppercase">{isBangla ? 'মোট লক্ষ্য সংখ্যা' : 'Total Planned'}</dt>
          <dd className="mt-1 text-xl font-extrabold tabular-nums text-[var(--tt-ink)]">
            {localiseNumber(summary.totalEstimatedReached, language)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3">
          <dt className="text-[var(--tt-ink-muted)] uppercase">{isBangla ? 'স্কুল-বহির্ভূত/মাদ্রাসা' : 'OOS / Madrasa / Char'}</dt>
          <dd className="mt-1 text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
            {localiseNumber(summary.oosAndMadrasaTotal, language)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3">
          <dt className="text-[var(--tt-ink-muted)] uppercase">{isBangla ? 'BRN বাধা দল' : 'BRN-Barrier Cohorts'}</dt>
          <dd className="mt-1 text-xl font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
            {localiseNumber(summary.brnBarrierCohorts, language)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3">
          <dt className="text-[var(--tt-ink-muted)] uppercase">{isBangla ? 'গুজব / সংশয় দল' : 'Rumor-Flag Cohorts'}</dt>
          <dd className="mt-1 text-xl font-extrabold tabular-nums text-rose-700 dark:text-rose-400">
            {localiseNumber(summary.rumorFlagCohorts, language)}
          </dd>
        </div>
      </dl>

      <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-4 text-xs">
        <select
          value={segment}
          onChange={(e) => setSegment(e.target.value as CohortSegment)}
          className="input-field"
          aria-label="Cohort segment"
        >
          {(Object.keys(COHORT_SEGMENT_META) as CohortSegment[]).map((k) => (
            <option key={k} value={k}>
              {COHORT_SEGMENT_META[k][language]}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={locality}
          onChange={(e) => setLocality(e.target.value)}
          placeholder={isBangla ? 'ওয়ার্ড / মাদ্রাসা / এলাকা' : 'Ward / Settlement label'}
          className="input-field"
          aria-label="Locality label"
        />

        <input
          type="number"
          min={1}
          max={5000}
          value={estimatedCount}
          onChange={(e) => setEstimatedCount(Number(e.target.value))}
          className="input-field tabular-nums"
          aria-label="Estimated cohort count"
        />

        <select
          value={trustedChannel}
          onChange={(e) => setTrustedChannel(e.target.value as EquityOutreachLine['trustedChannel'])}
          className="input-field"
          aria-label="Trusted mobilization channel"
        >
          {(Object.keys(CHANNELS) as EquityOutreachLine['trustedChannel'][]).map((c) => (
            <option key={c} value={c}>
              {CHANNELS[c][language]}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
          <label className="flex cursor-pointer items-center gap-2 text-[var(--tt-ink)]">
            <input
              type="checkbox"
              checked={brnBarrierFlag}
              onChange={(e) => setBrnBarrierFlag(e.target.checked)}
              className="accent-emerald-600"
            />
            <span>{isBangla ? 'জন্ম নিবন্ধন (BRN) ছাড়া নিবন্ধনের সহায়তা প্রয়োজন' : 'BRN-free assisted registration needed'}</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[var(--tt-ink)]">
            <input
              type="checkbox"
              checked={rumorConcernFlag}
              onChange={(e) => setRumorConcernFlag(e.target.checked)}
              className="accent-rose-600"
            />
            <span>{isBangla ? 'গুজব / ভ্রান্ত ধারণা মোকাবিলা প্রয়োজন' : 'Needs rumor / fertility-myth counseling'}</span>
          </label>
        </div>

        <button type="submit" className="btn-primary btn-sm whitespace-nowrap justify-center">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {isBangla ? 'দল যোগ করুন' : 'Add Cohort Line'}
        </button>
      </form>

      {lines.length > 0 && (
        <ul className="divide-y divide-[var(--tt-border)] overflow-hidden rounded-xl border border-[var(--tt-border)]">
          {lines.slice(0, 8).map((line) => (
            <li
              key={line.id}
              className="flex flex-wrap items-center justify-between gap-2 bg-[var(--tt-card)] px-4 py-2.5 text-xs"
            >
              <div>
                <p className="font-semibold text-[var(--tt-ink)]">
                  {COHORT_SEGMENT_META[line.segment][language]} · {line.locality}
                </p>
                <p className="text-[var(--tt-ink-muted)]">
                  {CHANNELS[line.trustedChannel][language]}
                  {line.brnBarrierFlag && (
                    <span className="ml-2 font-semibold text-amber-700 dark:text-amber-400">
                      · {isBangla ? 'BRN সহায়তা' : 'BRN-assist'}
                    </span>
                  )}
                  {line.rumorConcernFlag && (
                    <span className="ml-2 font-semibold text-rose-700 dark:text-rose-400">
                      <AlertTriangle className="mr-0.5 inline h-3 w-3" aria-hidden="true" />
                      {isBangla ? 'সচেতনতা প্রয়োজন' : 'Rumor-flag'}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-bold tabular-nums text-[var(--tt-ink)]">
                  {localiseNumber(line.estimatedCount, language)}
                </span>
                <button
                  type="button"
                  onClick={() => setLines(removeEquityOutreachLine(line.id))}
                  aria-label="Remove cohort line"
                  className="text-[var(--tt-ink-muted)] hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
