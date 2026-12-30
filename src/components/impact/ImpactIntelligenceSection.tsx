import { useMemo, useState } from 'react';
import {
  Download,
  FileJson,
  Printer,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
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
import { loadOutreachStore } from '../../lib/communityOutreach';
import { downloadCSV, printElement } from '../../lib/exporters';
import { localiseNumber, todayISO } from '../../lib/format';
import {
  addPilotEvaluation,
  buildPublicImpactReport,
  computeEvidenceBreakdown,
  computeGeographicEquity,
  computeImpactKpis,
  createDemoImpactEvents,
  deriveImpactEventsFromOutreach,
  filterEventsByEnvironment,
  loadPilotEvaluations,
  savePilotEvaluations,
  type DatasetEnvironment,
  type PilotEvaluationRecord,
} from '../../lib/impactIntelligence';
import { MIN_K_ANONYMITY_COHORT } from '../../lib/impactMetrics';

type ImpactTab = 'kpis' | 'ledger' | 'equity' | 'evaluation' | 'report';

export function ImpactIntelligenceSection() {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const today = todayISO();

  const [env, setEnv] = useState<DatasetEnvironment>('real_pilot');
  const [tab, setTab] = useState<ImpactTab>('kpis');
  const [periodLabel, setPeriodLabel] = useState(`${today.slice(0, 7)} Pilot Window`);
  const [evaluations, setEvaluations] = useState<PilotEvaluationRecord[]>(() =>
    loadPilotEvaluations(),
  );
  const [printRef, setPrintRef] = useState<HTMLDivElement | null>(null);

  // Evaluation form state
  const [evalCohort, setEvalCohort] = useState('');
  const [evalWeeks, setEvalWeeks] = useState(8);
  const [evalSample, setEvalSample] = useState(0);
  const [evalBaseline, setEvalBaseline] = useState('');
  const [evalFollowUp, setEvalFollowUp] = useState('');
  const [evalContext, setEvalContext] = useState('');
  const [evalError, setEvalError] = useState<string | null>(null);

  const outreachStore = useMemo(() => loadOutreachStore(), []);
  const allEvents = useMemo(() => {
    const derived = deriveImpactEventsFromOutreach(outreachStore.households, outreachStore.tasks);
    const demoEvents = createDemoImpactEvents();
    return [...derived, ...demoEvents];
  }, [outreachStore.households, outreachStore.tasks]);

  const scopedEvents = useMemo(() => filterEventsByEnvironment(allEvents, env), [allEvents, env]);
  const evidence = useMemo(() => computeEvidenceBreakdown(allEvents, env), [allEvents, env]);
  const kpis = useMemo(
    () =>
      computeImpactKpis({
        events: allEvents,
        tasks: outreachStore.tasks,
        households: outreachStore.households,
        env,
        periodLabel,
      }),
    [allEvents, outreachStore.tasks, outreachStore.households, env, periodLabel],
  );
  const equityRows = useMemo(() => computeGeographicEquity(allEvents, env), [allEvents, env]);
  const publicReport = useMemo(
    () =>
      buildPublicImpactReport({
        events: allEvents,
        tasks: outreachStore.tasks,
        households: outreachStore.households,
        env,
        reportingPeriod: periodLabel,
      }),
    [allEvents, outreachStore.tasks, outreachStore.households, env, periodLabel],
  );

  const evidenceChartData = useMemo(
    () => [
      {
        name: isBangla ? 'অভিভাবক-প্রদত্ত' : 'Caregiver-reported',
        count: evidence.caregiverReported,
      },
      {
        name: isBangla ? 'কর্মী-নথিভুক্ত' : 'Worker-recorded',
        count: evidence.workerRecorded,
      },
      {
        name: isBangla ? 'কার্ড যাচাইকৃত' : 'Card-reviewed',
        count: evidence.cardReviewed,
      },
      {
        name: isBangla ? 'পার্টনার নিশ্চিত' : 'Partner-confirmed',
        count: evidence.partnerConfirmed,
      },
    ],
    [evidence, isBangla],
  );

  const handleExportCsv = () => {
    const rows = [
      ['KPI', 'Numerator', 'Denominator', 'Value', 'Unit', 'Period', 'Source', 'Verification Rule', 'Limitation'],
      ...kpis.map((k) => [
        k.labelEn,
        String(k.numerator),
        String(k.denominator),
        k.value === null ? '' : String(k.value),
        k.unit,
        k.period,
        k.dataSource,
        k.verificationRule,
        k.limitation,
      ]),
    ];
    downloadCSV(`tikatrack-impact-kpis-${env}-${today}.csv`, rows);
  };

  const handleExportPublicJson = () => {
    const blob = new Blob([JSON.stringify(publicReport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tikatrack-public-impact-report-${env}-${today}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAddEvaluation = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPilotEvaluation(evaluations, {
      cohortPeriod: evalCohort,
      interventionDurationWeeks: evalWeeks,
      sampleSize: evalSample,
      baselineObservation: evalBaseline,
      followUpObservation: evalFollowUp,
      operationalContext: evalContext,
    });
    if (res.error) {
      setEvalError(res.error);
      return;
    }
    setEvaluations(res.records);
    savePilotEvaluations(res.records);
    setEvalCohort('');
    setEvalBaseline('');
    setEvalFollowUp('');
    setEvalContext('');
    setEvalSample(0);
    setEvalError(null);
  };

  const num = (v: number) => localiseNumber(v, language);

  return (
    <section
      id="impact-intelligence"
      className="card-padded space-y-6"
      aria-label={isBangla ? 'প্রভাব পরিমাপ ও প্রমাণ ব্যবস্থা' : 'Impact Intelligence & Measurement'}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--tt-border)] pb-5">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <span>{isBangla ? 'UN SDG 3 · প্রভাব পরিমাপ ব্যবস্থা' : 'UN SDG 3 · Measurement Framework'}</span>
          </p>
          <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla ? 'ইভেন্ট-ভিত্তিক প্রভাব ও কেপিআই ড্যাশবোর্ড' : 'Impact Intelligence & Verified KPIs'}
          </h2>
          <p className={`mt-1 max-w-2xl text-sm text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'চারটি যাচাই স্তর সবসময় আলাদা রাখা হয়। ডেমো ডেটা কখনোই প্রকৃত পাইলট হিসাবে মেশানো হয় না।'
              : 'Four verification levels are kept strictly separate. Synthetic demo records never enter real pilot calculations.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="segmented-group" role="group" aria-label={isBangla ? 'ডেটাসেট পরিবেশ' : 'Dataset environment'}>
            <button
              type="button"
              aria-pressed={env === 'real_pilot'}
              onClick={() => setEnv('real_pilot')}
              className={`segmented-tab whitespace-nowrap ${env === 'real_pilot' ? 'segmented-tab-active' : ''}`}
            >
              {isBangla ? 'প্রকৃত পাইলট' : 'Real pilot data'}
            </button>
            <button
              type="button"
              aria-pressed={env === 'demo_synthetic'}
              onClick={() => setEnv('demo_synthetic')}
              className={`segmented-tab whitespace-nowrap ${env === 'demo_synthetic' ? 'segmented-tab-active' : ''}`}
            >
              {isBangla ? 'ডেমো উদাহরণ' : 'Synthetic demo'}
            </button>
          </div>
          <button type="button" onClick={handleExportCsv} className="btn-secondary btn-sm whitespace-nowrap">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'CSV' : 'Export CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => printRef && printElement(printRef, publicReport.reportTitle)}
            className="btn-ghost btn-sm whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'প্রিন্ট' : 'Print'}</span>
          </button>
        </div>
      </div>

      {env === 'demo_synthetic' && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/75 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>
            {isBangla
              ? 'সতর্কতা: এখানে কেবল কৃত্রিম ডেমো ডেটা দেখানো হচ্ছে—এটি কোনো প্রকৃত পাইলট ফলাফল বা স্বাস্থ্য প্রভাব নয়।'
              : 'Synthetic demonstration environment active. These figures illustrate KPI math only — not real users, pilot traction, or health outcomes.'}
          </span>
        </div>
      )}

      {/* Workspace tabs */}
      <div className="segmented-group flex-wrap no-print" role="tablist">
        {(
          [
            { id: 'kpis', en: 'KPIs & Evidence', bn: 'কেপিআই ও প্রমাণ' },
            { id: 'ledger', en: 'Activity Ledger', bn: 'অ্যাক্টিভিটি লেজার' },
            { id: 'equity', en: 'Geographic Equity', bn: 'ভৌগোলিক সমতা' },
            { id: 'evaluation', en: 'Baseline & Follow-up', bn: 'বেসলাইন ও ফলো-আপ' },
            { id: 'report', en: 'Public Report', bn: 'পাবলিক রিপোর্ট' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`segmented-tab whitespace-nowrap ${tab === item.id ? 'segmented-tab-active' : ''}`}
          >
            <span className={isBangla ? 'font-bangla' : undefined}>
              {isBangla ? item.bn : item.en}
            </span>
          </button>
        ))}
      </div>

      <div ref={setPrintRef} className="print-area space-y-6">
        {/* TAB 1: KPIs & 4-level Evidence Breakdown */}
        {tab === 'kpis' && (
          <div className="space-y-6">
            <div>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <h3 className={`text-sm font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                  {isBangla
                    ? 'চারটি আলাদা প্রমাণ স্তর (একত্রে মেশানো নয়)'
                    : 'Separated Evidence Levels (Never Collapsed)'}
                </h3>
                <label className="inline-flex items-center gap-2 text-xs text-[var(--tt-ink-muted)] no-print">
                  <span>{isBangla ? 'সময়কাল' : 'Reporting period'}</span>
                  <input
                    className="input-field py-1 text-xs"
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                  />
                </label>
              </div>
              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-border)] sm:grid-cols-4">
                {evidenceChartData.map((row) => (
                  <div key={row.name} className="bg-[var(--tt-card)] p-4">
                    <dt className={`text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                      {row.name}
                    </dt>
                    <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--tt-ink)]">
                      {num(row.count)}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-5 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={evidenceChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tt-border)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: 'var(--tt-ink-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: 'var(--tt-ink-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={36}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--tt-card)',
                        borderColor: 'var(--tt-border)',
                        borderRadius: '0.5rem',
                        color: 'var(--tt-ink)',
                        fontSize: '0.75rem',
                      }}
                    />
                    <Bar dataKey="count" fill="var(--tt-accent)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {kpis.map((kpi) => (
                <article key={kpi.id} className="rounded-xl border border-[var(--tt-border)] p-4 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className={`text-sm font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                      {isBangla ? kpi.labelBn : kpi.labelEn}
                    </h4>
                    <span className="text-xl font-bold tabular-nums text-[var(--tt-accent)]">
                      {kpi.value !== null
                        ? kpi.unit === 'percent'
                          ? `${num(kpi.value)}%`
                          : num(kpi.value)
                        : '—'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--tt-ink-muted)] tabular-nums">
                    {kpi.formula} · {num(kpi.numerator)} / {num(kpi.denominator)}
                  </p>
                  <p className="text-[11px] text-[var(--tt-ink-muted)]">
                    <span className="font-semibold text-[var(--tt-ink)]">Rule:</span> {kpi.verificationRule}
                  </p>
                  <p className="text-[11px] text-[var(--tt-ink-muted)]">
                    <span className="font-semibold text-[var(--tt-ink)]">Limitation:</span> {kpi.limitation}
                  </p>
                  {kpi.suppressedForPrivacy && (
                    <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      {isBangla
                        ? `গোপনীয়তা রক্ষায় ${num(MIN_K_ANONYMITY_COHORT)} এর নিচের সংখ্যা গোপন রাখা হয়েছে।`
                        : `Suppressed below ${MIN_K_ANONYMITY_COHORT} records to protect household privacy.`}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: Activity Ledger */}
        {tab === 'ledger' && (
          <div className="overflow-x-auto">
            {scopedEvents.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--tt-ink-muted)]">
                {isBangla
                  ? 'এই পরিবেশে এখনো কোনো অ্যাক্টিভিটি ইভেন্ট নেই। /outreach থেকে কার্যক্রম যুক্ত করুন অথবা উপরের ডেমো উদাহরণ দেখুন।'
                  : 'No activity events recorded in this environment yet. Log outreach work in /outreach or switch to Synthetic demo to inspect ledger structure.'}
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--tt-border)] text-[var(--tt-ink-muted)]">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Event</th>
                    <th className="py-2 pr-3 font-semibold">Record ID</th>
                    <th className="py-2 pr-3 font-semibold">Role</th>
                    <th className="py-2 pr-3 font-semibold">Verification</th>
                    <th className="py-2 pr-3 font-semibold">Location</th>
                    <th className="py-2 font-semibold text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tt-border)] tabular-nums">
                  {scopedEvents.slice(0, 40).map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-2 pr-3 font-medium text-[var(--tt-ink)]">{ev.eventType}</td>
                      <td className="py-2 pr-3 font-mono text-[var(--tt-ink-muted)]">{ev.relatedRecordId}</td>
                      <td className="py-2 pr-3 text-[var(--tt-ink-muted)]">{ev.actorRole}</td>
                      <td className="py-2 pr-3 text-[var(--tt-ink-muted)]">{ev.verificationLevel}</td>
                      <td className="py-2 pr-3 text-[var(--tt-ink-muted)]">{ev.location.district}</td>
                      <td className="py-2 text-right text-[var(--tt-ink-muted)]">{ev.timestamp.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 3: Geographic Equity */}
        {tab === 'equity' && (
          <div className="space-y-3">
            <p className="flex items-start gap-2 text-xs text-[var(--tt-ink-muted)]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--tt-accent)]" aria-hidden="true" />
              <span>
                {isBangla
                  ? `${num(MIN_K_ANONYMITY_COHORT)}টি শিশুর কম যেকোনো এলাকার সংখ্যা গোপনীয়তার জন্য গোপন রাখা হয়।`
                  : `Cells with fewer than ${MIN_K_ANONYMITY_COHORT} children are suppressed so individual households cannot be identified.`}
              </span>
            </p>
            {equityRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--tt-ink-muted)]">
                {isBangla ? 'এখনো কোনো ভৌগোলিক তথ্য নেই।' : 'No geographic data available in this environment yet.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--tt-border)] text-[var(--tt-ink-muted)]">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">District</th>
                      <th className="py-2 pr-3 font-semibold">Setting</th>
                      <th className="py-2 pr-3 font-semibold">Catchment</th>
                      <th className="py-2 pr-3 font-semibold text-right">Enrolled</th>
                      <th className="py-2 pr-3 font-semibold text-right">Verified</th>
                      <th className="py-2 font-semibold text-right">Reported</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--tt-border)] tabular-nums">
                    {equityRows.map((row) => (
                      <tr key={`${row.district}-${row.setting}-${row.partnerCatchment}`}>
                        <td className="py-2 pr-3 font-medium text-[var(--tt-ink)]">{row.district}</td>
                        <td className="py-2 pr-3 text-[var(--tt-ink-muted)]">{row.setting}</td>
                        <td className="py-2 pr-3 text-[var(--tt-ink-muted)]">{row.partnerCatchment}</td>
                        <td className="py-2 pr-3 text-right">{row.suppressed ? '<5 (suppressed)' : num(row.enrolledChildren)}</td>
                        <td className="py-2 pr-3 text-right">{row.suppressed ? '—' : num(row.verifiedEvents)}</td>
                        <td className="py-2 text-right">{row.suppressed ? '—' : num(row.reportedEvents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Baseline & Follow-Up Evaluation */}
        {tab === 'evaluation' && (
          <div className="space-y-5">
            <p className="text-xs text-[var(--tt-ink-muted)]">
              {isBangla
                ? 'সাধারণ আগে-ও-পরের তুলনা কার্যকারণ প্রমাণ করে না। পাইলট পর্যবেক্ষণের সাথে নমুনার আকার ও সীমাবদ্ধতা নথিভুক্ত করুন।'
                : 'Simple before-and-after comparisons do not prove causation. Record cohort period, context, and sampling limitations alongside observations.'}
            </p>
            <form onSubmit={handleAddEvaluation} className="grid gap-3 border-b border-[var(--tt-border)] pb-5 sm:grid-cols-3 text-xs no-print">
              <label>
                Cohort period
                <input className="input-field mt-1 w-full" value={evalCohort} onChange={(e) => setEvalCohort(e.target.value)} placeholder="e.g. Jan–Mar 2027" />
              </label>
              <label>
                Duration (weeks)
                <input type="number" min={1} max={260} className="input-field mt-1 w-full" value={evalWeeks} onChange={(e) => setEvalWeeks(Number(e.target.value))} />
              </label>
              <label>
                Sample size
                <input type="number" min={0} className="input-field mt-1 w-full" value={evalSample} onChange={(e) => setEvalSample(Number(e.target.value))} />
              </label>
              <label className="sm:col-span-3">
                Baseline observation
                <input className="input-field mt-1 w-full" value={evalBaseline} onChange={(e) => setEvalBaseline(e.target.value)} />
              </label>
              <label className="sm:col-span-3">
                Follow-up observation
                <input className="input-field mt-1 w-full" value={evalFollowUp} onChange={(e) => setEvalFollowUp(e.target.value)} />
              </label>
              <label className="sm:col-span-2">
                Operational context (stockouts, campaigns, weather)
                <input className="input-field mt-1 w-full" value={evalContext} onChange={(e) => setEvalContext(e.target.value)} />
              </label>
              <div className="flex items-end justify-end">
                <button type="submit" className="btn-primary btn-sm">Record observation</button>
              </div>
              {evalError && <p className="sm:col-span-3 text-rose-700 dark:text-rose-400" role="alert">{evalError}</p>}
            </form>

            {evaluations.length === 0 ? (
              <p className="text-sm text-[var(--tt-ink-muted)]">
                No pilot evaluation entries recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--tt-border)] text-xs">
                {evaluations.map((rec) => (
                  <li key={rec.id} className="py-3 space-y-1">
                    <p className="font-bold text-[var(--tt-ink)] tabular-nums">
                      {rec.cohortPeriod} · {rec.interventionDurationWeeks}w · n={rec.sampleSize}
                    </p>
                    <p><span className="font-semibold">Baseline:</span> {rec.baselineObservation}</p>
                    <p><span className="font-semibold">Follow-up:</span> {rec.followUpObservation}</p>
                    {rec.operationalContext && (
                      <p className="text-[var(--tt-ink-muted)]"><span className="font-semibold">Context:</span> {rec.operationalContext}</p>
                    )}
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">{rec.limitationsNote}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* TAB 5: Public Aggregated Report */}
        {tab === 'report' && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--tt-ink)]">{publicReport.reportTitle}</h3>
                <p className="text-[var(--tt-ink-muted)] tabular-nums">
                  {publicReport.sdgAlignment} · {publicReport.reportingPeriod} · n={num(publicReport.sampleSizeChildren)} · Zero PII
                </p>
              </div>
              <button type="button" onClick={handleExportPublicJson} className="btn-primary btn-sm no-print">
                <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                Export Public JSON
              </button>
            </div>
            <p className="leading-relaxed text-[var(--tt-ink-muted)]">{publicReport.methodology}</p>
            <ul className="list-disc space-y-1 pl-5 text-[var(--tt-ink-muted)]">
              {publicReport.limitations.map((lim) => (
                <li key={lim}>{lim}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
