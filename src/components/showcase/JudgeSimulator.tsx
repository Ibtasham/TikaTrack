import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Landmark,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useProfiles } from '../../contexts/ProfilesContext';
import { useToast } from '../../contexts/ToastContext';
import { useI18n } from '../../i18n';
import {
  createDemoOutreachDataset,
  loadOutreachStore,
  saveOutreachStore,
} from '../../lib/communityOutreach';
import { formatDate, localiseNumber, todayISO } from '../../lib/format';
import {
  computeBreakEvenCurve,
  computeUnitEconomics,
  HULT_MILLION_ALLOCATION,
  SCENARIO_PRESETS,
  type ScenarioPresetId,
  type UnitEconomicsInputs,
} from '../../lib/unitEconomics';
import type { Profile } from '../../types';

const DEMO_PROFILE_ID = 'demo-judge-profile-01';

function buildJudgeDemoProfile(today: string): Profile {
  // Synthetic infant born ~7 months prior so both completed & upcoming doses appear
  const base = new Date(`${today}T00:00:00Z`);
  base.setUTCMonth(base.getUTCMonth() - 7);
  const dob = base.toISOString().slice(0, 10);

  const plusDays = (iso: string, days: number) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  return {
    id: DEMO_PROFILE_ID,
    name: 'DEMO — Maya (Synthetic)',
    dateOfBirth: dob,
    relationship: 'child',
    gender: 'female',
    records: {},
    events: [
      {
        id: 'demo-ev-bcg',
        profileId: DEMO_PROFILE_ID,
        vaccineId: 'bcg',
        scheduleVersion: '2026-01',
        seriesId: 'bcg@2026-01',
        doseNumber: 1,
        scheduledDoseId: null,
        date: plusDays(dob, 2),
        centre: 'DEMO — Dhaka Urban EPI Desk',
        batch: 'DEMO-BCG-01',
        createdAt: `${today}T00:00:00.000Z`,
        provenance: 'verified',
      },
      {
        id: 'demo-ev-penta1',
        profileId: DEMO_PROFILE_ID,
        vaccineId: 'penta',
        scheduleVersion: '2026-01',
        seriesId: 'penta@2026-01',
        doseNumber: 1,
        scheduledDoseId: null,
        date: plusDays(dob, 44),
        centre: 'DEMO — Dhaka Urban EPI Desk',
        batch: 'DEMO-PNT-01',
        createdAt: `${today}T00:00:00.000Z`,
        provenance: 'manual',
      },
    ],
    createdAt: `${today}T00:00:00.000Z`,
    updatedAt: `${today}T00:00:00.000Z`,
  };
}

const TOUR_STEPS = [
  {
    to: '/tracker',
    title: { en: '1. Family Continuity Card', bn: '১. পরিবারের টিকার কার্ড' },
    detail: {
      en: 'See live upcoming doses, record-quality auditing, and the printable fold-in-half QR wallet backup.',
      bn: 'আসন্ন ডোজ, রেকর্ড মান যাচাই এবং প্রিন্টযোগ্য QR ওয়ালেট ব্যাকআপ কার্ড দেখুন।',
    },
  },
  {
    to: '/reminders',
    title: { en: '2. Zero-Cost SMS/WhatsApp Reminders', bn: '২. বিনামূল্যে SMS/WhatsApp রিমাইন্ডার' },
    detail: {
      en: 'Build Bangla UCS-2 or English GSM-7 reminder drafts with segment counts and privacy-safe mode.',
      bn: 'বাংলা UCS-2 ও ইংরেজি GSM-7 সেগমেন্ট কাউন্টারসহ গোপনীয়তা-নিরাপদ রিমাইন্ডার তৈরি করুন।',
    },
  },
  {
    to: '/outreach',
    title: { en: '3. CHW Outreach & Dropout Playbook', bn: '৩. স্বাস্থ্যকর্মী আউটরিচ ও প্লেবুক' },
    detail: {
      en: 'Open Micro-Plan & CSV or Risk Playbook to prioritize missed doses by urban-slum barriers.',
      bn: 'মাইক্রো-প্ল্যান ও CSV এবং রিস্ক প্লেবুক ট্যাবে বাদ পড়া ডোজের অগ্রাধিকার তালিকা দেখুন।',
    },
  },
  {
    to: '/impact',
    title: { en: '4. Zero-PII Impact Intelligence', bn: '৪. ব্যক্তিগত তথ্যহীন প্রভাব পরিমাপ' },
    detail: {
      en: 'Inspect 4 separated evidence tiers and k < 5 suppressed district equity tables.',
      bn: '৪টি পৃথক প্রমাণ স্তর ও k < 5 গোপনীয়তা সুরক্ষিত জেলাভিত্তিক ফলাফল দেখুন।',
    },
  },
  {
    to: '/partner',
    title: { en: '5. Partner FHIR/DHIS2 Export & Signing', bn: '৫. পার্টনার FHIR/DHIS2 ও সাইনিং' },
    detail: {
      en: 'Download draft HL7 FHIR R4 bundles and DHIS2-ready aggregate CSVs demonstrating DPG readiness.',
      bn: 'HL7 FHIR R4 বান্ডেল ও DHIS2 উপযোগী CSV ডাউনলোড করে ইন্টারঅপারেবিলিটি দেখুন।',
    },
  },
];

export function JudgeSimulator() {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const toast = useToast();
  const { profiles, replaceAll } = useProfiles();
  const today = todayISO();
  const num = (v: number) => localiseNumber(v, language);

  const [preset, setPreset] = useState<ScenarioPresetId>('sustainable');
  const [inputs, setInputs] = useState<UnitEconomicsInputs>(
    SCENARIO_PRESETS.sustainable.inputs,
  );
  const [activeTrancheId, setActiveTrancheId] = useState<string>(HULT_MILLION_ALLOCATION[0].id);
  const [demoSeededNow, setDemoSeededNow] = useState(false);

  const hasDemoProfile = profiles.some((p) => p.id === DEMO_PROFILE_ID);

  const snapshot = useMemo(() => computeUnitEconomics(inputs), [inputs]);
  const curve = useMemo(() => computeBreakEvenCurve(inputs, 24), [inputs]);
  const activeTranche =
    HULT_MILLION_ALLOCATION.find((t) => t.id === activeTrancheId) ?? HULT_MILLION_ALLOCATION[0];

  const handleSelectPreset = (id: ScenarioPresetId) => {
    setPreset(id);
    setInputs(SCENARIO_PRESETS[id].inputs);
  };

  const handleLaunchDemo = () => {
    const demoProfile = buildJudgeDemoProfile(today);
    const nonDemoProfiles = profiles.filter((p) => p.id !== DEMO_PROFILE_ID);
    replaceAll([demoProfile, ...nonDemoProfiles]);

    const currentStore = loadOutreachStore();
    const realHouseholds = currentStore.households.filter((h) => !h.isDemo);
    const realTasks = currentStore.tasks.filter((t) => !t.isDemo);
    const demoOutreach = createDemoOutreachDataset(today);
    saveOutreachStore({
      ...currentStore,
      households: [...realHouseholds, ...demoOutreach.households],
      tasks: [...realTasks, ...demoOutreach.tasks],
    });

    setDemoSeededNow(true);
    toast.success(
      isBangla ? 'ডেমো ওয়ার্কস্পেস প্রস্তুত' : 'Synthetic demo workspace ready',
      isBangla
        ? '১টি ডেমো শিশু ও ৩টি ডেমো পরিবার যোগ হয়েছে (আসল ডেটা আলাদা আছে)।'
        : 'Added 1 demo child profile and 3 demo outreach households (strictly tagged DEMO).',
    );
  };

  const handleClearDemo = () => {
    replaceAll(profiles.filter((p) => p.id !== DEMO_PROFILE_ID));
    const currentStore = loadOutreachStore();
    saveOutreachStore({
      ...currentStore,
      households: currentStore.households.filter((h) => !h.isDemo),
      tasks: currentStore.tasks.filter((t) => !t.isDemo),
      pairings: currentStore.pairings.filter((p) => !p.householdId.startsWith('demo-')),
    });
    setDemoSeededNow(false);
    toast.info(isBangla ? 'ডেমো ডেটা মুছে ফেলা হয়েছে' : 'All synthetic demo records cleared');
  };

  const updateNum = (key: keyof UnitEconomicsInputs, value: number) => {
    setInputs((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-10">
      {/* 1. One-Click Guided 90-Second Judge Demo Mode */}
      <section className="card-padded space-y-5 border-2 border-[var(--tt-accent)]/35">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="eyebrow">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isBangla ? 'বিচারকদের দ্রুত ডেমো মোড' : '90-Second Guided Judge Demo'}</span>
            </p>
            <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
              {isBangla
                ? 'এক ক্লিকে সম্পূর্ণ প্রোডাক্ট ঘুরে দেখুন'
                : 'Seed & Walk Through the Complete Closed-Loop System'}
            </h2>
            <p className={`mt-1.5 text-sm text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
              {isBangla
                ? 'কোনো ফাঁকা স্ক্রিন ছাড়াই আসল অ্যাপের সব ফিচার দেখতে কৃত্রিম DEMO DATA লোড করুন। কাজ শেষে এক ক্লিকেই মুছে ফেলতে পারবেন।'
                : 'Avoid empty states: seed one clearly tagged synthetic child profile and three outreach households so every chart, card, and export works live. Real records are never touched.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLaunchDemo}
              className="btn-primary whitespace-nowrap"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>
                {hasDemoProfile || demoSeededNow
                  ? isBangla
                    ? 'ডেমো ডেটা রিফ্রেশ'
                    : 'Refresh Demo Data'
                  : isBangla
                    ? 'ডেমো ওয়ার্কস্পেস চালু করুন'
                    : 'Launch Demo Workspace'}
              </span>
            </button>
            {(hasDemoProfile || demoSeededNow) && (
              <button
                type="button"
                onClick={handleClearDemo}
                className="btn-secondary whitespace-nowrap"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>{isBangla ? 'ডেমো মুছুন' : 'Clear Demo'}</span>
              </button>
            )}
          </div>
        </div>

        <ol className="grid gap-3 md:grid-cols-5">
          {TOUR_STEPS.map((step) => (
            <li key={step.to}>
              <Link
                to={step.to}
                className="card-hover flex h-full flex-col justify-between gap-2 p-3.5 text-xs"
              >
                <div>
                  <p className={`font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {step.title[language]}
                  </p>
                  <p className={`mt-1 leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                    {step.detail[language]}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--tt-accent)]">
                  <span>{step.to}</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* 2. Interactive Unit Economics & Break-Even Simulator */}
      <section className="card-padded space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isBangla
                  ? 'আর্থিক টেকসইতা সিমুলেটর (UNVALIDATED)'
                  : 'Unit Economics & Break-Even Simulator (UNVALIDATED)'}
              </span>
            </p>
            <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
              {isBangla
                ? 'ক্লিনিক ও এনজিও মডেলে কীভাবে স্বনির্ভর হবে?'
                : 'Test Our Path to Unit Profitability & Self-Sustainability'}
            </h2>
            <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-300">
              {isBangla
                ? 'এগুলো কেবল সম্পাদনাযোগ্য পরিকল্পনা অনুমান — প্রকৃত রাজস্ব বা চুক্তিবদ্ধ গ্রাহক নয়। আজকের তারিখ: '
                : 'Editable planning assumptions only — NOT actual revenue or validated willingness-to-pay. Model date: '}
              {formatDate(today, language)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(SCENARIO_PRESETS) as ScenarioPresetId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectPreset(id)}
                className={`btn-sm whitespace-nowrap ${
                  preset === id ? 'btn-primary' : 'btn-secondary'
                }`}
              >
                <span>{SCENARIO_PRESETS[id].label[language]}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleSelectPreset('sustainable')}
              className="btn-ghost btn-sm"
              aria-label="Reset scenario assumptions"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Hult Prize Judge Kill-Question Stress Tests */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-xs dark:border-rose-900/60 dark:bg-rose-950/20">
          <span className="font-bold text-rose-900 dark:text-rose-200">
            {isBangla ? 'বিচারকদের স্ট্রেস টেস্ট:' : 'Judge Stress Tests:'}
          </span>
          <button
            type="button"
            onClick={() => updateNum('csrSubsidySharePct', 0)}
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            {isBangla ? '০% অনুদান / গ্রান্ট বন্ধ' : '0% Grant Subsidy'}
          </button>
          <button
            type="button"
            onClick={() =>
              setInputs((prev) => ({
                ...prev,
                smsCostPerDoseUsd: Math.min(0.04, Math.round(prev.smsCostPerDoseUsd * 2000) / 1000),
              }))
            }
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            {isBangla ? 'SMS খরচ ২× বৃদ্ধি' : '2× SMS Cost Spike'}
          </button>
          <button
            type="button"
            onClick={() =>
              setInputs((prev) => ({
                ...prev,
                partnerClinics: Math.max(0, Math.round(prev.partnerClinics * 0.7)),
              }))
            }
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            {isBangla ? '−৩০% ক্লিনিক রিটেনশন' : '−30% Clinic Retention'}
          </button>
        </div>

        {/* Sliders */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              key: 'partnerClinics' as const,
              label: isBangla ? 'পেইং ক্লিনিক সংখ্যা' : 'Paying pediatric clinics',
              min: 0,
              max: 400,
              step: 5,
              display: num(inputs.partnerClinics),
            },
            {
              key: 'clinicMonthlyFeeUsd' as const,
              label: isBangla ? 'মাসিক ক্লিনিক ফি (USD)' : 'Clinic SaaS fee ($/month)',
              min: 10,
              max: 150,
              step: 5,
              display: `$${inputs.clinicMonthlyFeeUsd}`,
            },
            {
              key: 'ngoChws' as const,
              label: isBangla ? 'এনজিও স্বাস্থ্যকর্মী (CHW)' : 'Active NGO CHWs',
              min: 0,
              max: 1200,
              step: 25,
              display: num(inputs.ngoChws),
            },
            {
              key: 'chwMonthlyFeeUsd' as const,
              label: isBangla ? 'প্রতি CHW মাসিক ফি (USD)' : 'CHW licence fee ($/month)',
              min: 2,
              max: 25,
              step: 1,
              display: `$${inputs.chwMonthlyFeeUsd}`,
            },
            {
              key: 'smsCostPerDoseUsd' as const,
              label: isBangla ? 'SMS খরচ প্রতি বার্তা (USD)' : 'SMS cost ($/message)',
              min: 0.005,
              max: 0.04,
              step: 0.001,
              display: `$${inputs.smsCostPerDoseUsd.toFixed(3)}`,
            },
            {
              key: 'csrSubsidySharePct' as const,
              label: isBangla ? 'CSR/গ্রান্ট ভর্তুকি (%)' : 'CSR / grant SMS subsidy (%)',
              min: 0,
              max: 100,
              step: 5,
              display: `${inputs.csrSubsidySharePct}%`,
            },
          ].map((ctrl) => (
            <label key={ctrl.key} className="space-y-1.5 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/35 p-3 text-xs">
              <div className="flex items-center justify-between font-medium">
                <span className="text-[var(--tt-ink)]">{ctrl.label}</span>
                <span className="font-mono font-bold tabular-nums text-[var(--tt-accent)]">
                  {ctrl.display}
                </span>
              </div>
              <input
                type="range"
                min={ctrl.min}
                max={ctrl.max}
                step={ctrl.step}
                value={inputs[ctrl.key]}
                onChange={(e) => updateNum(ctrl.key, Number(e.target.value))}
                className="w-full accent-[var(--tt-accent)]"
              />
            </label>
          ))}
        </div>

        {/* KPI Readouts */}
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-border)] lg:grid-cols-5">
          {[
            {
              label: isBangla ? 'মাসিক রাজস্ব' : 'Monthly revenue',
              value: `$${snapshot.monthlyGrossRevenueUsd.toLocaleString()}`,
              sub: `ARR ~$${snapshot.annualizedRevenueUsd.toLocaleString()}`,
            },
            {
              label: isBangla ? 'গ্রস মার্জিন' : 'Contribution margin',
              value: `${snapshot.grossMarginPct}%`,
              sub: `$${snapshot.monthlyContributionMarginUsd.toLocaleString()} / mo`,
            },
            {
              label: isBangla ? 'মাসিক নিট ফলাফল' : 'Monthly net operating',
              value: `${snapshot.monthlyNetOperatingUsd >= 0 ? '+' : ''}$${snapshot.monthlyNetOperatingUsd.toLocaleString()}`,
              sub: snapshot.isProfitable
                ? isBangla
                  ? 'স্বনির্ভর (মডেল)'
                  : 'Break-even+ (model)'
                : isBangla
                  ? 'ঘাটতি (মডেল)'
                  : 'Needs subsidy/scale',
            },
            {
              label: isBangla ? 'পরিবার পৌঁছেছে' : 'Active families',
              value: snapshot.activeFamilies.toLocaleString(),
              sub: `$${snapshot.costPerActiveFamilyPerYearUsd.toFixed(2)} / family / yr`,
            },
            {
              label: isBangla ? 'ব্রেক-ইভেন ক্লিনিক সমতুল্য' : 'Break-even clinics eq.',
              value: `${snapshot.breakEvenClinicsEquivalent}`,
              sub: `Est. $${snapshot.estimatedAnnualCostPerCompletedFollowUpUsd.toFixed(2)} / follow-up`,
            },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-[var(--tt-card)] p-4">
              <dt className="text-[11px] font-medium text-[var(--tt-ink-muted)]">{kpi.label}</dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--tt-ink)]">
                {kpi.value}
              </dd>
              <p className="mt-0.5 text-[11px] tabular-nums text-[var(--tt-ink-muted)]">{kpi.sub}</p>
            </div>
          ))}
        </dl>

        {/* 24-Month Ramp Chart */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--tt-ink)]">
            {isBangla
              ? '২৪-মাসের অনুমিত আয় বনাম ব্যয় গ্রাফ (USD)'
              : 'Illustrative 24-Month Revenue vs. Total Cost Ramp (USD)'}
          </p>
          <div className="h-64 w-full rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curve} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`} />
                <Tooltip
                  formatter={(value: unknown) => [`$${Number(value).toLocaleString()}`, '']}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="revenueUsd"
                  name={isBangla ? 'মাসিক রাজস্ব' : 'Monthly Revenue'}
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="totalCostUsd"
                  name={isBangla ? 'মোট মাসিক ব্যয়' : 'Total Monthly Cost'}
                  stroke="#e11d48"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 3. Interactive $1M Hult Prize Seed Capital Allocation Explorer */}
      <section className="card-padded space-y-5">
        <div>
          <p className="eyebrow">
            <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isBangla
                ? '$১ মিলিয়ন সিড ফান্ড ব্যবহারের পরিকল্পনা'
                : '$1M Seed Capital Allocation & Milestone Gates'}
            </span>
          </p>
          <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'প্রতিটি ধাপে প্রমাণিত KPI শর্তসহ তহবিল বণ্টন'
              : 'Proposed 36-Month Deployment Tied to Verifiable Gates'}
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-5">
          {HULT_MILLION_ALLOCATION.map((tranche) => {
            const selected = tranche.id === activeTranche.id;
            return (
              <button
                key={tranche.id}
                type="button"
                onClick={() => setActiveTrancheId(tranche.id)}
                className={`cursor-pointer rounded-xl border p-3.5 text-left transition-colors ${
                  selected
                    ? 'border-[var(--tt-accent)] bg-[var(--tt-accent-soft)]'
                    : 'border-[var(--tt-border)] bg-[var(--tt-subtle)]/40 hover:border-[var(--tt-border-strong)]'
                }`}
              >
                <p className="font-mono text-xs font-bold tabular-nums text-[var(--tt-accent)]">
                  {tranche.sharePct}% · ${(tranche.amountUsd / 1000).toFixed(0)}k
                </p>
                <p className={`mt-1 text-xs font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                  {tranche.title[language]}
                </p>
                <p className="mt-1 font-mono text-[10px] text-[var(--tt-ink-muted)]">
                  {tranche.windowLabel}
                </p>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/35 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className={`text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
              {activeTranche.title[language]}
            </h3>
            <span className="font-mono text-sm font-bold tabular-nums text-[var(--tt-accent)]">
              ${activeTranche.amountUsd.toLocaleString()} ({activeTranche.sharePct}%) ·{' '}
              {activeTranche.windowLabel}
            </span>
          </div>
          <p className={`mt-2 text-sm leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {activeTranche.summary[language]}
          </p>
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs font-semibold text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {activeTranche.milestoneGate[language]}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
