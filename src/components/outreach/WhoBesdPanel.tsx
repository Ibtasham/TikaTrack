import { useMemo, useState } from 'react';
import { Brain, CheckCircle2, RotateCcw } from 'lucide-react';

import { useI18n } from '../../i18n';
import { localiseNumber } from '../../lib/format';
import {
  aggregateBesdBottlenecks,
  BESD_DOMAINS,
  clearBesdRecords,
  diagnosePrimaryBottleneck,
  loadBesdRecords,
  recordBesdAssessment,
  type BesdAssessmentInput,
  type BesdSignalLevel,
  type BesdStoredRecord,
} from '../../lib/whoBesd';

const SIGNAL_LABELS: Record<BesdSignalLevel, { en: string; bn: string }> = {
  positive: { en: 'Supportive', bn: 'সহায়ক' },
  mixed: { en: 'Uncertain', bn: 'মিশ্র' },
  barrier: { en: 'Barrier', bn: 'বাধা' },
};

const DEFAULT_INPUT: BesdAssessmentInput = {
  thinkingFeeling: 'positive',
  socialProcesses: 'positive',
  motivation: 'mixed',
  practicalIssues: 'barrier',
};

export function WhoBesdPanel() {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [input, setInput] = useState<BesdAssessmentInput>(DEFAULT_INPUT);
  const [records, setRecords] = useState<BesdStoredRecord[]>(() => loadBesdRecords());

  const primary = useMemo(() => diagnosePrimaryBottleneck(input), [input]);
  const primaryMeta = useMemo(
    () => BESD_DOMAINS.find((d) => d.id === primary) ?? null,
    [primary]
  );
  const bottlenecks = useMemo(() => aggregateBesdBottlenecks(records), [records]);

  const handleSave = () => {
    setRecords(recordBesdAssessment(input));
  };

  const handleClear = () => {
    clearBesdRecords();
    setRecords([]);
  };

  const fieldKeys: Array<{ field: keyof BesdAssessmentInput; meta: (typeof BESD_DOMAINS)[number] }> = [
    { field: 'thinkingFeeling', meta: BESD_DOMAINS[0] },
    { field: 'socialProcesses', meta: BESD_DOMAINS[1] },
    { field: 'motivation', meta: BESD_DOMAINS[2] },
    { field: 'practicalIssues', meta: BESD_DOMAINS[3] },
  ];

  return (
    <section
      aria-labelledby="who-besd-heading"
      className="card-padded space-y-5 border border-[var(--tt-border)]"
    >
      <div>
        <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
          <Brain className="h-3.5 w-3.5" aria-hidden="true" />
          {isBangla ? 'WHO BeSD আচরণগত নির্ণয়' : 'WHO BeSD 4-Domain Diagnostic'}
        </p>
        <h2
          id="who-besd-heading"
          className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}
        >
          {isBangla
            ? 'কেন টিকা বাদ পড়ছে: ৪-স্তরীয় দ্রুত যাচাই ও করণীয়'
            : 'Diagnose Hesitancy vs. Access Barriers (Non-PII)'}
        </h2>
        <p className={`mt-1 max-w-3xl text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
          {isBangla
            ? 'অকারণে একই রিমাইন্ডার না পাঠিয়ে WHO BeSD ফ্রেমওয়ার্ক অনুযায়ী সঠিক পদক্ষেপ বেছে নিন। কোনো নাম বা ফোন নম্বর সংরক্ষণ করা হয় না।'
            : 'Uses the official WHO Behavioural & Social Drivers framework so workers route each family to the right action instead of spamming generic reminders.'}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* 4-Domain selector */}
        <div className="space-y-3 lg:col-span-7">
          {fieldKeys.map(({ field, meta }) => (
            <div
              key={meta.id}
              className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className={`text-sm font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {meta.title[language]}
                  </h3>
                  <p className={`text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                    {meta.question[language]}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {(['positive', 'mixed', 'barrier'] as BesdSignalLevel[]).map((level) => {
                    const active = input[field] === level;
                    const activeCls =
                      level === 'barrier'
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : level === 'mixed'
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-emerald-600 bg-emerald-600 text-white';
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setInput((prev) => ({ ...prev, [field]: level }))}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? activeCls
                            : 'border-[var(--tt-border)] bg-[var(--tt-card)] text-[var(--tt-ink-muted)]'
                        }`}
                      >
                        {SIGNAL_LABELS[level][language]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}

          <button type="button" onClick={handleSave} className="btn-primary btn-sm">
            {isBangla ? 'বেনামী মূল্যায়ন লগ করুন' : 'Log Anonymous Assessment'}
          </button>
        </div>

        {/* Recommended WHO-matched action */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-300 bg-emerald-50/50 p-4 lg:col-span-5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
          {primaryMeta ? (
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold tracking-wider text-emerald-800 uppercase dark:text-emerald-300">
                {isBangla ? 'প্রস্তাবিত অগ্রাধিকার পদক্ষেপ' : 'Primary Matched Intervention'}
              </p>
              <h3 className={`text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                {primaryMeta.interventionTitle[language]}
              </h3>
              <ul className="space-y-1.5 text-xs text-[var(--tt-ink)]">
                {primaryMeta.actionSteps[language].map((step) => (
                  <li key={step} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span className={isBangla ? 'font-bangla' : undefined}>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
              {isBangla
                ? 'কোনো বড় বাধা চিহ্নিত হয়নি — সাধারণ রিমাইন্ডারই যথেষ্ট।'
                : 'No major barrier flagged — a simple reminder is sufficient.'}
            </p>
          )}

          {/* Local ward aggregate summary */}
          <div className="space-y-2 border-t border-emerald-200 pt-3 dark:border-emerald-900/60">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[var(--tt-ink)]">
                {isBangla ? `লোকাল লগ (${localiseNumber(records.length, language)})` : `Local Log (${records.length})`}
              </span>
              {records.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--tt-ink-muted)] hover:text-rose-600"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  {isBangla ? 'রিসেট' : 'Clear'}
                </button>
              )}
            </div>
            {bottlenecks.map((b) => {
              const meta = BESD_DOMAINS.find((d) => d.id === b.domain);
              return (
                <div key={b.domain} className="space-y-0.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-[var(--tt-ink-muted)]">{meta?.title[language]}</span>
                    <span className="font-semibold tabular-nums text-[var(--tt-ink)]">
                      {b.barrierCount} ({b.sharePct}%)
                    </span>
                  </div>
                  <progress
                    value={b.sharePct}
                    max={100}
                    className="h-1.5 w-full overflow-hidden rounded-full accent-emerald-600 [&::-webkit-progress-bar]:bg-white/70 dark:[&::-webkit-progress-bar]:bg-neutral-800 [&::-webkit-progress-value]:bg-emerald-600"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
