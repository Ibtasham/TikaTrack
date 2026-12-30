import { useEffect, useState } from 'react';
import { BarChart3, ShieldCheck } from 'lucide-react';
import { useProfiles } from '../../contexts/ProfilesContext';
import { useI18n } from '../../i18n';
import { localiseNumber } from '../../lib/format';
import { computeImpactSummary, MIN_K_ANONYMITY_COHORT, type ImpactCohortSummary } from '../../lib/impactMetrics';
import { loadOutreachTasks } from '../../lib/outreachQueue';

export function PilotMetricsPanel() {
  const { language } = useI18n();
  const { profiles } = useProfiles();
  const isBangla = language === 'bn';

  const [serverSummary, setServerSummary] = useState<ImpactCohortSummary | null>(null);

  useEffect(() => {
    if (import.meta.env.MODE === 'test') return;
    let cancelled = false;
    void fetch('/api/impact/summary')
      .then((res) => (res.ok ? (res.json() as Promise<ImpactCohortSummary>) : null))
      .then((data) => {
        if (!cancelled && data && data.dataSource === 'server_pilot') {
          setServerSummary(data);
        }
      })
      .catch(() => {
        /* static host or unconfigured server: stay on honest local/empty state */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const outreachTasks = loadOutreachTasks();
  const summary =
    serverSummary ??
    computeImpactSummary({
      profiles,
      outreachTasks,
      dataSource: 'local_preview',
    });

  const sourceLabel =
    summary.dataSource === 'server_pilot'
      ? isBangla
        ? 'সার্ভার পাইলট তথ্য (বেনামী সমষ্টি)'
        : 'Measured server pilot data (anonymized)'
      : summary.dataSource === 'local_preview'
        ? isBangla
          ? 'এই ডিভাইসের স্থানীয় তথ্য (পাইলট নয়)'
          : 'Local device records only (not a field pilot)'
        : isBangla
          ? 'এখনো কোনো পাইলট তথ্য সংরক্ষিত হয়নি'
          : 'No pilot records collected yet (zero-state)';

  return (
    <section className="card-padded" aria-label={isBangla ? 'পরিমাপকৃত পাইলট সূচক' : 'Measured Continuity Metrics'}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--tt-border)] pb-4">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isBangla ? 'পরিমাপকৃত ধারাবাহিকতা' : 'Measured Continuity'}</span>
          </p>
          <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla ? 'বেনামী পাইলট ও ডিভাইস সূচক' : 'Anonymized Continuity Telemetry'}
          </h2>
          <p className={`mt-1 text-sm text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'নিচের পরিকল্পনা ক্যালকুলেটর থেকে সম্পূর্ণ আলাদা। এখানে কেবল প্রকৃত রেকর্ড গণনা করা হয়—কোনো অনুমানিত সংখ্যা দেখানো হয় না।'
              : 'Separated from the illustrative planning calculator below. Displays only real recorded rows—zero invented pilot outcomes.'}
          </p>
        </div>
        <p className="text-xs font-semibold text-[var(--tt-accent)]">{sourceLabel}</p>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: isBangla ? 'নিবন্ধিত শিশু' : 'Enrolled profiles',
            value: localiseNumber(summary.enrolledChildren, language),
          },
          {
            label: isBangla ? 'বিলম্বিত ডোজ' : 'Overdue doses',
            value: localiseNumber(summary.overdueDoses, language),
          },
          {
            label: isBangla ? 'ফলো-আপ চেষ্টা' : 'Outreach attempted',
            value: localiseNumber(summary.outreachAttempted, language),
          },
          {
            label: isBangla ? 'পুনরুদ্ধার সম্পন্ন' : 'Recovered doses',
            value: localiseNumber(summary.recoveredDoses, language),
          },
          {
            label: isBangla ? 'যাচাইকৃত ডোজ' : 'Verified doses',
            value: localiseNumber(summary.verifiedDoses, language),
          },
          {
            label: isBangla ? 'পুনরুদ্ধারের হার' : 'Recovery rate',
            value:
              summary.recoveryRatePct !== null
                ? `${localiseNumber(summary.recoveryRatePct, language)}%`
                : '—',
          },
        ].map(({ label, value }) => (
          <div key={label} className="border-t border-[var(--tt-border)] pt-3">
            <dt className={`text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
              {label}
            </dt>
            <dd className="mt-1 text-xl font-bold tabular-nums text-[var(--tt-ink)]">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 flex items-start gap-2 text-xs text-[var(--tt-ink-muted)]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--tt-accent)]" aria-hidden="true" />
        <span className={isBangla ? 'font-bangla' : undefined}>
          {summary.suppressedForPrivacy
            ? isBangla
              ? `গোপনীয়তা রক্ষায় ${localiseNumber(MIN_K_ANONYMITY_COHORT, language)}টি পরিবারের কম সমষ্টির হার গোপন রাখা হয়েছে।`
              : `Aggregate rates are suppressed below ${MIN_K_ANONYMITY_COHORT} enrolled records (k-anonymity privacy floor).`
            : isBangla
              ? `ন্যূনতম ${localiseNumber(MIN_K_ANONYMITY_COHORT, language)}টি ফলো-আপ চেষ্টার আগে পুনরুদ্ধারের শতকরা হার দেখানো হয় না।`
              : `Percentage rates remain blank until at least ${MIN_K_ANONYMITY_COHORT} recorded observations exist.`}
        </span>
      </p>
    </section>
  );
}
