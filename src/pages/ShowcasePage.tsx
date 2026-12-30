import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  IdCard,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Syringe,
  Users,
} from 'lucide-react';

import { JudgeDefenseCoach } from '../components/showcase/JudgeDefenseCoach';
import { JudgeOnePager } from '../components/showcase/JudgeOnePager';
import { JudgeSimulator } from '../components/showcase/JudgeSimulator';
import { MultiCountryScalePanel } from '../components/showcase/MultiCountryScalePanel';
import { PitchTimerWidget } from '../components/showcase/PitchTimerWidget';
import { useI18n } from '../i18n';

interface IndicatorRow {
  indicator: { en: string; bn: string };
  value: string;
  yearPublished: string;
  sourceOrg: string;
  sourceUrl: string;
  methodNote: { en: string; bn: string };
}

/**
 * Carefully sourced Bangladesh immunization indicators.
 * Each row preserves its exact reporting year, publication date, canonical
 * organization URL (no redirect links), and methodological note so different
 * years or denominators are never conflated.
 */
const BANGLADESH_INDICATORS: IndicatorRow[] = [
  {
    indicator: {
      en: 'DTP3 national routine coverage (surviving infants)',
      bn: 'জাতীয় DTP3 নিয়মিত কভারেজ (জীবিত শিশু)',
    },
    value: '97%',
    yearPublished: '2024 data · Jul 2025',
    sourceOrg: 'WHO / UNICEF (WUENIC)',
    sourceUrl: 'https://data.unicef.org/country/bgd/',
    methodNote: {
      en: 'WUENIC 2024 revision models national DTP3 coverage; from 2024 rules onward, missing DTP1 reporting defaults to DTP3 unless overridden.',
      bn: 'WUENIC ২০২৪ সংশোধনী জাতীয় DTP3 কভারেজ অনুমান করে; সরাসরি DTP1 তথ্য না থাকলে DTP3 সমান ধরা হয়।',
    },
  },
  {
    indicator: {
      en: 'Fully Immunized Coverage (under age 1)',
      bn: 'পূর্ণ টিকাদান কভারেজ (১ বছরের নিচে)',
    },
    value: '81.6%',
    yearPublished: 'Statement · Apr 28, 2025',
    sourceOrg: 'UNICEF / WHO / Gavi (Bangladesh)',
    sourceUrl: 'https://www.unicef.org/bangladesh/',
    methodNote: {
      en: 'Joint World Immunization Week 2025 release citing multi-antigen series completion; distinct denominator from single-antigen DTP3.',
      bn: 'বিশ্ব টিকাদান সপ্তাহ ২০২৫-এর যৌথ বিবৃতিতে একাধিক ডোজ সম্পন্ন হওয়ার হার; একক DTP3 সূচকের সঙ্গে সরাসরি তুলনীয় নয়।',
    },
  },
  {
    indicator: {
      en: 'Zero-dose children (no routine vaccine)',
      bn: 'জিরো-ডোজ শিশু (কোনো নিয়মিত টিকা পায়নি)',
    },
    value: '~70,000 (~1.5%)',
    yearPublished: 'Statement · Apr 28, 2025',
    sourceOrg: 'UNICEF / WHO / Gavi (Bangladesh)',
    sourceUrl: 'https://www.unicef.org/bangladesh/',
    methodNote: {
      en: 'Reported programmatic estimate of infants missing all routine vaccines; actual subnational pockets vary widely by ward and mobility.',
      bn: 'সমস্ত নিয়মিত টিকা থেকে বাদ পড়া শিশুর কর্মসূচিভিত্তিক অনুমান; এলাকাভেদে বাস্তব ব্যবধান ভিন্ন হতে পারে।',
    },
  },
  {
    indicator: {
      en: 'Under-immunized children nationally',
      bn: 'জাতীয়ভাবে আংশিক টিকাপ্রাপ্ত শিশু',
    },
    value: '~400,000',
    yearPublished: 'Statement · Apr 28, 2025',
    sourceOrg: 'UNICEF / WHO / Gavi (Bangladesh)',
    sourceUrl: 'https://immunizationdata.who.int/',
    methodNote: {
      en: 'Approximate count of children who started immunization but did not complete all recommended doses—core continuity gap addressed by follow-up.',
      bn: 'টিকাদান শুরু করলেও নির্ধারিত সব ডোজ শেষ না করা শিশুর আনুমানিক সংখ্যা—যার সমাধানে ফলো-আপ গুরুত্বপূর্ণ।',
    },
  },
  {
    indicator: {
      en: 'Urban vs. rural full immunization gap',
      bn: 'শহর বনাম গ্রামীণ পূর্ণ টিকাদান পার্থক্য',
    },
    value: '~79% urban / ~85% rural',
    yearPublished: 'Statement · Apr 28, 2025',
    sourceOrg: 'UNICEF / WHO / Gavi (Bangladesh)',
    sourceUrl: 'https://www.unicef.org/bangladesh/',
    methodNote: {
      en: 'Highlights equity disparities in dense urban settlements compared with rural outreach areas; rounded programmatic figures.',
      bn: 'ঘনবসতিপূর্ণ শহুরে এলাকা ও গ্রামীণ আউটরিচ এলাকার মধ্যে সমতার পার্থক্য তুলে ধরে; আনুমানিক পূর্ণসংখ্যা।',
    },
  },
];

const SOLUTION_STEPS = [
  {
    id: 'enrol',
    to: '/outreach',
    icon: Users,
    titleKey: 'showcase.solution.step1Title',
    bodyKey: 'showcase.solution.step1Body',
  },
  {
    id: 'schedule',
    to: '/schedule',
    icon: Calendar,
    titleKey: 'showcase.solution.step2Title',
    bodyKey: 'showcase.solution.step2Body',
  },
  {
    id: 'reminder',
    to: '/reminders',
    icon: Bell,
    titleKey: 'showcase.solution.step3Title',
    bodyKey: 'showcase.solution.step3Body',
  },
  {
    id: 'followup',
    to: '/outreach',
    icon: ClipboardCheck,
    titleKey: 'showcase.solution.step4Title',
    bodyKey: 'showcase.solution.step4Body',
  },
  {
    id: 'record',
    to: '/tracker',
    icon: Syringe,
    titleKey: 'showcase.solution.step5Title',
    bodyKey: 'showcase.solution.step5Body',
  },
  {
    id: 'impact',
    to: '/impact',
    icon: BarChart3,
    titleKey: 'showcase.solution.step6Title',
    bodyKey: 'showcase.solution.step6Body',
  },
] as const;

const DEMO_CARDS = [
  { to: '/', icon: Users, titleKey: 'showcase.demo.card1Title', bodyKey: 'showcase.demo.card1Body' },
  { to: '/schedule', icon: Calendar, titleKey: 'showcase.demo.card2Title', bodyKey: 'showcase.demo.card2Body' },
  { to: '/outreach', icon: ClipboardCheck, titleKey: 'showcase.demo.card3Title', bodyKey: 'showcase.demo.card3Body' },
  { to: '/centres', icon: MapPin, titleKey: 'showcase.demo.card4Title', bodyKey: 'showcase.demo.card4Body' },
  { to: '/passport', icon: IdCard, titleKey: 'showcase.demo.card5Title', bodyKey: 'showcase.demo.card5Body' },
  { to: '/impact', icon: BarChart3, titleKey: 'showcase.demo.card6Title', bodyKey: 'showcase.demo.card6Body' },
  { to: '/partner', icon: Building2, titleKey: 'showcase.demo.card7Title', bodyKey: 'showcase.demo.card7Body' },
  { to: '/evidence', icon: FileCheck2, titleKey: 'showcase.demo.card8Title', bodyKey: 'showcase.demo.card8Body' },
] as const;

const DIFF_ROWS = [
  { area: 'showcase.diff.r1Area', paper: 'showcase.diff.r1Paper', std: 'showcase.diff.r1Standard', tika: 'showcase.diff.r1Tika' },
  { area: 'showcase.diff.r2Area', paper: 'showcase.diff.r2Paper', std: 'showcase.diff.r2Standard', tika: 'showcase.diff.r2Tika' },
  { area: 'showcase.diff.r3Area', paper: 'showcase.diff.r3Paper', std: 'showcase.diff.r3Standard', tika: 'showcase.diff.r3Tika' },
  { area: 'showcase.diff.r4Area', paper: 'showcase.diff.r4Paper', std: 'showcase.diff.r4Standard', tika: 'showcase.diff.r4Tika' },
  { area: 'showcase.diff.r5Area', paper: 'showcase.diff.r5Paper', std: 'showcase.diff.r5Standard', tika: 'showcase.diff.r5Tika' },
] as const;

const TRACTION_ROWS = [
  { cat: 'showcase.traction.r1Cat', status: 'showcase.traction.r1Status', detail: 'showcase.traction.r1Detail' },
  { cat: 'showcase.traction.r2Cat', status: 'showcase.traction.r2Status', detail: 'showcase.traction.r2Detail' },
  { cat: 'showcase.traction.r3Cat', status: 'showcase.traction.r3Status', detail: 'showcase.traction.r3Detail' },
  { cat: 'showcase.traction.r4Cat', status: 'showcase.traction.r4Status', detail: 'showcase.traction.r4Detail' },
  { cat: 'showcase.traction.r5Cat', status: 'showcase.traction.r5Status', detail: 'showcase.traction.r5Detail' },
  { cat: 'showcase.traction.r6Cat', status: 'showcase.traction.r6Status', detail: 'showcase.traction.r6Detail' },
] as const;

const ROADMAP_ITEMS = [
  { num: '01', titleKey: 'showcase.roadmap.s1', bodyKey: 'showcase.roadmap.s1Body' },
  { num: '02', titleKey: 'showcase.roadmap.s2', bodyKey: 'showcase.roadmap.s2Body' },
  { num: '03', titleKey: 'showcase.roadmap.s3', bodyKey: 'showcase.roadmap.s3Body' },
  { num: '04', titleKey: 'showcase.roadmap.s4', bodyKey: 'showcase.roadmap.s4Body' },
  { num: '05', titleKey: 'showcase.roadmap.s5', bodyKey: 'showcase.roadmap.s5Body' },
] as const;

export default function ShowcasePage() {
  const { t, language } = useI18n();
  const isBangla = language === 'bn';
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  const activeStep = SOLUTION_STEPS[activeStepIdx] ?? SOLUTION_STEPS[0];
  const ActiveStepIcon = activeStep.icon;

  return (
    <div className="page-shell space-y-12 sm:space-y-14">
      {/* --- Hero ------------------------------------------------------------ */}
      <section className="border-b border-[var(--tt-border)] pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={`eyebrow flex-wrap ${isBangla ? 'font-bangla' : ''}`}>
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('showcase.eyebrow')}</span>
          </p>
          <Link to="/" className="btn-secondary btn-sm whitespace-nowrap">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>{t('showcase.backToApp')}</span>
          </Link>
        </div>

        <h1
          className={`mt-4 max-w-3xl text-3xl leading-[1.12] font-extrabold tracking-tight text-balance text-[var(--tt-ink)] sm:text-5xl ${
            isBangla ? 'font-bangla' : ''
          }`}
        >
          {t('showcase.title')}
        </h1>

        <p
          className={`mt-4 max-w-3xl text-base leading-relaxed text-[var(--tt-ink-muted)] sm:text-lg ${
            isBangla ? 'font-bangla' : ''
          }`}
        >
          {t('showcase.subtitle')}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a href="#product-demo" className="btn-primary">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>{t('showcase.openDemo')}</span>
          </a>
          <Link to="/" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>{t('showcase.backToApp')}</span>
          </Link>
        </div>

        <div
          role="note"
          className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className={isBangla ? 'font-bangla' : undefined}>{t('showcase.syntheticBanner')}</p>
        </div>
      </section>

      {/* --- 01 Problem ------------------------------------------------------ */}
      <section className="space-y-5">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('showcase.problem.eyebrow')}</p>
          <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
            {t('showcase.problem.title')}
          </h2>
          <p className={`section-subtitle max-w-3xl ${isBangla ? 'font-bangla' : ''}`}>
            {t('showcase.problem.subtitle')}
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] shadow-[var(--shadow-card)]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--tt-border)] bg-[var(--tt-subtle)] text-xs font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase">
                <th className="px-4 py-3">{t('showcase.problem.colIndicator')}</th>
                <th className="px-4 py-3">{t('showcase.problem.colValue')}</th>
                <th className="px-4 py-3">{t('showcase.problem.colYear')}</th>
                <th className="px-4 py-3">{t('showcase.problem.colSource')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tt-border)]">
              {BANGLADESH_INDICATORS.map((row) => (
                <tr key={row.indicator.en} className="align-top">
                  <td className={`px-4 py-3.5 font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {row.indicator[language]}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-sm font-bold whitespace-nowrap tabular-nums text-[var(--tt-accent)]">
                    {row.value}
                  </td>
                  <td className="px-4 py-3.5 text-xs whitespace-nowrap tabular-nums text-[var(--tt-ink-muted)]">
                    {row.yearPublished}
                  </td>
                  <td className="px-4 py-3.5 text-xs leading-relaxed text-[var(--tt-ink-muted)]">
                    <a
                      href={row.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--tt-accent)] hover:underline"
                    >
                      <span>{row.sourceOrg}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                    <p className={`mt-1 ${isBangla ? 'font-bangla' : ''}`}>{row.methodNote[language]}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className={`text-xs leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
          {t('showcase.problem.methodWarning')}
        </p>
      </section>

      {/* --- 02 Interactive Solution Flow ------------------------------------ */}
      <section className="card-padded space-y-6">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('showcase.solution.eyebrow')}</p>
          <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
            {t('showcase.solution.title')}
          </h2>
          <p className={`section-subtitle max-w-3xl ${isBangla ? 'font-bangla' : ''}`}>
            {t('showcase.solution.subtitle')}
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6" role="tablist" aria-label={t('showcase.solution.title')}>
          {SOLUTION_STEPS.map((step, idx) => {
            const Icon = step.icon;
            const active = idx === activeStepIdx;
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveStepIdx(idx)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-xs font-semibold transition-colors lg:flex-col lg:items-start ${
                  active
                    ? 'border-[var(--tt-accent)] bg-[var(--tt-accent-soft)] text-[var(--tt-accent-ink)]'
                    : 'border-[var(--tt-border)] bg-[var(--tt-subtle)]/50 text-[var(--tt-ink-muted)] hover:border-[var(--tt-border-strong)] hover:text-[var(--tt-ink)]'
                } ${isBangla ? 'font-bangla' : ''}`}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="font-mono text-[11px] tabular-nums opacity-75">0{idx + 1}</span>
                </span>
                <span className="leading-snug">{t(step.titleKey)}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/40 p-5">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--tt-accent-soft)] text-[var(--tt-accent-ink)]"
              aria-hidden="true"
            >
              <ActiveStepIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold tabular-nums text-[var(--tt-ink-muted)]">
                0{activeStepIdx + 1} / 06
              </p>
              <h3 className={`mt-0.5 text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                {t(activeStep.titleKey)}
              </h3>
              <p className={`mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                {t(activeStep.bodyKey)}
              </p>
            </div>
          </div>
          <Link to={activeStep.to} className="btn-primary btn-sm shrink-0">
            <span className={isBangla ? 'font-bangla' : undefined}>{t('showcase.solution.openStep')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* --- 02B Interactive Judge Demo, Unit Economics & $1M Plan ---------- */}
      <JudgeOnePager />
      <JudgeSimulator />

      {/* --- 03 Product Demonstration ---------------------------------------- */}
      <section id="product-demo" className="scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('showcase.demo.eyebrow')}</p>
            <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
              {t('showcase.demo.title')}
            </h2>
            <p className={`section-subtitle max-w-2xl ${isBangla ? 'font-bangla' : ''}`}>
              {t('showcase.demo.subtitle')}
            </p>
          </div>
          <p className="font-mono text-[11px] font-semibold tracking-wider text-amber-700 uppercase dark:text-amber-300">
            {t('showcase.demo.badge')}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DEMO_CARDS.map(({ to, icon: Icon, titleKey, bodyKey }) => (
            <Link key={to + titleKey} to={to} className="card-hover group flex flex-col justify-between gap-4 p-5">
              <div>
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--tt-accent-soft)] text-[var(--tt-accent-ink)]"
                  aria-hidden="true"
                >
                  <Icon className="h-5 w-5" />
                </span>
                <h3
                  className={`mt-3 text-base font-bold text-[var(--tt-ink)] group-hover:text-[var(--tt-accent)] ${
                    isBangla ? 'font-bangla' : ''
                  }`}
                >
                  {t(titleKey)}
                </h3>
                <p className={`mt-1.5 text-xs leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                  {t(bodyKey)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--tt-accent)]">
                <span>{to}</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* --- 04 Differentiation ---------------------------------------------- */}
      <section className="space-y-5">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('showcase.diff.eyebrow')}</p>
          <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
            {t('showcase.diff.title')}
          </h2>
          <p className={`mt-2 flex items-start gap-2 text-xs leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>{t('showcase.diff.note')}</span>
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] shadow-[var(--shadow-card)]">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--tt-border)] bg-[var(--tt-subtle)] text-xs font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase">
                <th className="px-4 py-3">{t('showcase.diff.colArea')}</th>
                <th className="px-4 py-3">{t('showcase.diff.colPaper')}</th>
                <th className="px-4 py-3">{t('showcase.diff.colStandard')}</th>
                <th className="px-4 py-3 text-[var(--tt-accent)]">{t('showcase.diff.colTika')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tt-border)]">
              {DIFF_ROWS.map((row) => (
                <tr key={row.area}>
                  <td className={`px-4 py-3 font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {t(row.area)}
                  </td>
                  <td className={`px-4 py-3 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                    {t(row.paper)}
                  </td>
                  <td className={`px-4 py-3 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                    {t(row.std)}
                  </td>
                  <td className={`px-4 py-3 text-xs font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {t(row.tika)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* --- 05 SDG 3 Alignment ---------------------------------------------- */}
      <section className="space-y-5">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('showcase.sdg.eyebrow')}</p>
          <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
            {t('showcase.sdg.title')}
          </h2>
          <p className={`section-subtitle max-w-3xl ${isBangla ? 'font-bangla' : ''}`}>
            {t('showcase.sdg.subtitle')}
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            { num: '01', title: t('showcase.sdg.outputsTitle'), body: t('showcase.sdg.outputsBody') },
            { num: '02', title: t('showcase.sdg.outcomesTitle'), body: t('showcase.sdg.outcomesBody') },
            { num: '03', title: t('showcase.sdg.impactTitle'), body: t('showcase.sdg.impactBody') },
          ].map((item) => (
            <div key={item.num} className="card-padded flex flex-col">
              <p className="font-mono text-xs font-semibold tabular-nums text-[var(--tt-accent)]">{item.num}</p>
              <h3 className={`mt-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                {item.title}
              </h3>
              <p className={`mt-2 text-sm leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* --- 06 Business Model ----------------------------------------------- */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('showcase.biz.eyebrow')}</p>
            <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
              {t('showcase.biz.title')}
            </h2>
            <p className={`mt-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 ${isBangla ? 'font-bangla' : ''}`}>
              {t('showcase.biz.disclaimer')}
            </p>
          </div>
          <Link to="/partner" className="btn-secondary btn-sm shrink-0">
            <span className={isBangla ? 'font-bangla' : undefined}>{t('showcase.biz.calcCta')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { title: t('showcase.biz.t1Title'), status: t('showcase.biz.t1Status'), body: t('showcase.biz.t1Body') },
            { title: t('showcase.biz.t2Title'), status: t('showcase.biz.t2Status'), body: t('showcase.biz.t2Body') },
            { title: t('showcase.biz.t3Title'), status: t('showcase.biz.t3Status'), body: t('showcase.biz.t3Body') },
            { title: t('showcase.biz.t4Title'), status: t('showcase.biz.t4Status'), body: t('showcase.biz.t4Body') },
          ].map((pillar) => (
            <div key={pillar.title} className="card-padded">
              <p className="font-mono text-[11px] font-semibold tracking-wider text-[var(--tt-accent)] uppercase">
                {pillar.status}
              </p>
              <h3 className={`mt-1.5 text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                {pillar.title}
              </h3>
              <p className={`mt-2 text-sm leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                {pillar.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* --- 07 Honest Traction ---------------------------------------------- */}
      <section className="space-y-5">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('showcase.traction.eyebrow')}</p>
          <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
            {t('showcase.traction.title')}
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] shadow-[var(--shadow-card)]">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--tt-border)] bg-[var(--tt-subtle)] text-xs font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase">
                <th className="px-4 py-3">{t('showcase.traction.colCategory')}</th>
                <th className="px-4 py-3">{t('showcase.traction.colStatus')}</th>
                <th className="px-4 py-3">{t('showcase.traction.colDetail')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tt-border)]">
              {TRACTION_ROWS.map((row) => (
                <tr key={row.cat}>
                  <td className={`px-4 py-3 font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {t(row.cat)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-bold whitespace-nowrap text-[var(--tt-accent)]">
                    {t(row.status)}
                  </td>
                  <td className={`px-4 py-3 text-xs leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                    {t(row.detail)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* --- Global Replication Blueprint ------------------------------------ */}
      <MultiCountryScalePanel />

      {/* --- 4-Minute Stage Pitch Rehearsal Timer ---------------------------- */}
      <PitchTimerWidget />

      {/* --- Official Hult Prize Rubric & Q&A Defense Coach ------------------ */}
      <JudgeDefenseCoach />

      {/* --- 08 Roadmap ------------------------------------------------------ */}
      <section className="space-y-5">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('showcase.roadmap.eyebrow')}</p>
          <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
            {t('showcase.roadmap.title')}
          </h2>
        </div>

        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {ROADMAP_ITEMS.map((item) => (
            <li key={item.num} className="card-padded flex flex-col">
              <p className="font-mono text-xs font-bold tabular-nums text-[var(--tt-accent)]">{item.num}</p>
              <h3 className={`mt-2 text-sm font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                {t(item.titleKey)}
              </h3>
              <p className={`mt-1.5 text-xs leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                {t(item.bodyKey)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* --- Footer Return CTA ----------------------------------------------- */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--tt-border)] pt-6">
        <p className={`flex items-center gap-2 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--tt-accent)]" aria-hidden="true" />
          <span>{t('showcase.footer.readinessNote')}</span>
        </p>
        <Link to="/" className="btn-primary whitespace-nowrap">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>{t('showcase.backToApp')}</span>
        </Link>
      </section>
    </div>
  );
}
