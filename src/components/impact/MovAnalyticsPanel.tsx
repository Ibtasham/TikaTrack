import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, TrendingDown } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { useI18n } from '../../i18n';
import { localiseNumber } from '../../lib/format';
import {
  computeMovSummary,
  createDemoMovObservations,
  createDemoSeriesFunnel,
  type ObservationOrigin,
} from '../../lib/movAnalytics';

/**
 * WHO Missed Opportunities for Vaccination (MOV) & Dose-Series Drop-Off Funnel Panel.
 * Strictly separates synthetic demo cohorts from real local records so judges never
 * confuse illustrative simulations with pilot outcomes.
 */
export function MovAnalyticsPanel() {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [origin, setOrigin] = useState<ObservationOrigin>('demo_synthetic');

  const demoObs = useMemo(() => createDemoMovObservations(), []);
  const summary = useMemo(
    () => computeMovSummary(demoObs, origin),
    [demoObs, origin]
  );
  const funnel = useMemo(
    () => (origin === 'demo_synthetic' ? createDemoSeriesFunnel() : []),
    [origin]
  );

  const chartData = useMemo(
    () =>
      summary.causeBreakdown.map((item) => ({
        name: isBangla ? item.labelBn : item.labelEn,
        count: item.count,
      })),
    [summary.causeBreakdown, isBangla]
  );

  return (
    <section
      aria-labelledby="mov-analytics-heading"
      className="card-padded space-y-5 border border-[var(--tt-border)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'WHO MOV ফ্রেমওয়ার্ক' : 'WHO MOV Framework'}
          </p>
          <h2
            id="mov-analytics-heading"
            className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}
          >
            {isBangla
              ? 'হারানো টিকাদান সুযোগ (MOV) ও ডোজ ড্রপ-অফ ফানেল'
              : 'Missed Opportunities (MOV) & Series Drop-Off Funnel'}
          </h2>
          <p className={`mt-1 max-w-3xl text-sm text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'কোনো শিশু ক্লিনিকে এসেও টিকা না নিয়ে ফিরে যাওয়ার কারণগুলো চিহ্নিত করুন এবং ১৪ দিনের মধ্যে পুনরুদ্ধারের হার পরিমাপ করুন।'
              : 'Tracks why eligible children leave clinic visits unvaccinated and measures 14-day recovery without conflating demo simulations with real pilot data.'}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setOrigin('demo_synthetic')}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              origin === 'demo_synthetic'
                ? 'bg-amber-600 text-white'
                : 'text-[var(--tt-ink-muted)] hover:text-[var(--tt-ink)]'
            }`}
          >
            {isBangla ? 'ডেমো ডেটা (কাল্পনিক)' : 'DEMO DATA (Synthetic)'}
          </button>
          <button
            type="button"
            onClick={() => setOrigin('real_local')}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              origin === 'real_local'
                ? 'bg-emerald-600 text-white'
                : 'text-[var(--tt-ink-muted)] hover:text-[var(--tt-ink)]'
            }`}
          >
            {isBangla ? 'প্রকৃত লোকাল রেকর্ড' : 'Real Local Records'}
          </button>
        </div>
      </div>

      {origin === 'demo_synthetic' && (
        <div
          role="note"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className={isBangla ? 'font-bangla' : undefined}>
            {isBangla
              ? 'সতর্কতা: নিচের সংখ্যাগুলো ৩ মাসের একটি কাল্পনিক ডেমো কোহর্ট প্রদর্শন করছে। এটি কোনো সম্পন্ন হওয়া পাইলট বা DGHS পরিসংখ্যান নয়।'
              : 'Synthetic Demonstration: Numbers below represent an illustrative 3-month hypothetical clinic cohort—NOT actual pilot results or DGHS statistics.'}
          </p>
        </div>
      )}

      {summary.totalEligibleVisits === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--tt-border)] bg-[var(--tt-surface)] p-6 text-center text-sm text-[var(--tt-ink-muted)]">
          <p className={isBangla ? 'font-bangla' : undefined}>
            {isBangla
              ? 'এখনো কোনো প্রকৃত MOV পর্যবেক্ষণ যুক্ত করা হয়নি। পাইলট চলাকালীন ক্লিনিক স্ক্রিনিং লগ যুক্ত হলে এখানে বাস্তব মেট্রিক্স দেখা যাবে।'
              : 'No real facility MOV observations logged yet. Once pilot clinics submit de-identified triage counts, verified denominators and recovery rates will appear here.'}
          </p>
        </div>
      ) : (
        <>
          {/* Headline metrics */}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3.5">
              <dt className="text-[11px] font-semibold text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'যোগ্য ভিজিট' : 'Eligible Visits'}
              </dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--tt-ink)]">
                {localiseNumber(summary.totalEligibleVisits, language)}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3.5">
              <dt className="text-[11px] font-semibold text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'হারানো সুযোগ (MOV)' : 'MOV Count'}
              </dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                {localiseNumber(summary.totalMissedOpportunities, language)}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3.5">
              <dt className="text-[11px] font-semibold text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'MOV হার' : 'MOV Rate'}
              </dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--tt-ink)]">
                {summary.movRatePct !== null
                  ? `${localiseNumber(summary.movRatePct, language)}%`
                  : '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-3.5">
              <dt className="text-[11px] font-semibold text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? '১৪ দিনে পুনরুদ্ধার' : '14-Day Recovery'}
              </dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                {summary.recoveryRatePct !== null
                  ? `${localiseNumber(summary.recoveryRatePct, language)}%`
                  : '—'}
              </dd>
            </div>
          </dl>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Cause breakdown chart */}
            <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] p-4 lg:col-span-7">
              <h3 className={`text-sm font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                {isBangla ? 'MOV-এর প্রধান কারণসমূহ' : 'Root Causes of Missed Opportunities'}
              </h3>
              <div className="mt-3 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 4, right: 18, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tt-border)" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={145}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip />
                    <Bar dataKey="count" fill="#d97706" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className={`mt-2 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                <strong className="text-[var(--tt-ink)]">
                  {isBangla ? 'প্রস্তাবিত পদক্ষেপ: ' : 'Recommended Action: '}
                </strong>
                {isBangla ? summary.topActionBn : summary.topActionEn}
              </p>
            </div>

            {/* Dose-Series Drop-off Funnel */}
            <div className="space-y-3 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] p-4 lg:col-span-5">
              <h3
                className={`flex items-center gap-1.5 text-sm font-bold text-[var(--tt-ink)] ${
                  isBangla ? 'font-bangla' : ''
                }`}
              >
                <TrendingDown className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                {isBangla ? 'ডোজ-সিরিজ ধারাবাহিকতা ফানেল' : 'Routine Series Drop-Off Funnel'}
              </h3>

              <div className="space-y-3">
                {funnel.map((stage) => (
                  <div key={stage.stageId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                        {isBangla ? stage.labelBn : stage.labelEn}
                      </span>
                      <span className="tabular-nums text-[var(--tt-ink-muted)]">
                        {localiseNumber(stage.completedCount, language)} ({localiseNumber(stage.retentionPct, language)}%)
                        {stage.dropoffFromPrevPct > 0 && (
                          <span className="ml-1.5 text-amber-700 dark:text-amber-400">
                            −{localiseNumber(stage.dropoffFromPrevPct, language)}%
                          </span>
                        )}
                      </span>
                    </div>
                    <progress
                      value={stage.retentionPct}
                      max={100}
                      aria-label={isBangla ? stage.labelBn : stage.labelEn}
                      className="h-2.5 w-full overflow-hidden rounded-full accent-emerald-600 [&::-webkit-progress-bar]:bg-neutral-200 dark:[&::-webkit-progress-bar]:bg-neutral-800 [&::-webkit-progress-value]:bg-emerald-600"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
