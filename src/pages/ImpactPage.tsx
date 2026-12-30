import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Film,
  HeartPulse,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  TrendingUp,
  Users,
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

import { ImpactIntelligenceSection } from '../components/impact/ImpactIntelligenceSection';
import { MovAnalyticsPanel } from '../components/impact/MovAnalyticsPanel';
import { PilotMetricsPanel } from '../components/impact/PilotMetricsPanel';
import { sourceRegistry } from '../data/evidence';
import { allVaccinationCentres } from '../data/vaccinationCentres';
import { allVaccines } from '../data/vaccines';
import { useI18n } from '../i18n';
import { localiseNumber } from '../lib/format';
import { publicAssetUrl } from '../lib/publicAsset';

const TOUR_STORAGE_KEY = 'tikatrack.hultPrizeTour.v1';

interface TourStep {
  id: string;
  to: string;
  titleKey: string;
  bodyKey: string;
  icon: typeof Users;
}

const JUDGE_TOUR_STEPS: TourStep[] = [
  {
    id: 'dob-preview',
    to: '/',
    titleKey: 'impact.tour.step1Title',
    bodyKey: 'impact.tour.step1Body',
    icon: HeartPulse,
  },
  {
    id: 'tracker-aefi',
    to: '/tracker',
    titleKey: 'impact.tour.step2Title',
    bodyKey: 'impact.tour.step2Body',
    icon: Users,
  },
  {
    id: 'cold-chain-3d',
    to: '/cold-chain',
    titleKey: 'impact.tour.step3Title',
    bodyKey: 'impact.tour.step3Body',
    icon: Snowflake,
  },
  {
    id: 'qr-passport',
    to: '/passport',
    titleKey: 'impact.tour.step4Title',
    bodyKey: 'impact.tour.step4Body',
    icon: ShieldCheck,
  },
  {
    id: 'centres-directory',
    to: '/centres',
    titleKey: 'impact.tour.step5Title',
    bodyKey: 'impact.tour.step5Body',
    icon: MapPin,
  },
];

const SUBMISSION_FILES = [
  {
    href: publicAssetUrl('TikaTrack-Full-Project-Analysis.pdf'),
    icon: FileText,
    titleKey: 'impact.downloads.pdfTitle',
    metaKey: 'impact.downloads.pdfMeta',
  },
  {
    href: publicAssetUrl('TikaTrack-Complete-Overview.docx'),
    icon: FileSpreadsheet,
    titleKey: 'impact.downloads.docxTitle',
    metaKey: 'impact.downloads.docxMeta',
  },
  {
    href: publicAssetUrl('tikatrack-linkedin-demo.mp4'),
    icon: Film,
    titleKey: 'impact.downloads.videoTitle',
    metaKey: 'impact.downloads.videoMeta',
  },
] as const;

function readTourState(): string[] {
  try {
    const raw = window.localStorage.getItem(TOUR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export default function ImpactPage() {
  const { t, language } = useI18n();
  const isBangla = language === 'bn';

  const [clinics, setClinics] = useState(50);
  const [familiesPerClinic, setFamiliesPerClinic] = useState(250);
  const [lossRatePct, setLossRatePct] = useState(18);
  const [checkedSteps, setCheckedSteps] = useState<string[]>(() =>
    typeof window === 'undefined' ? [] : readTourState(),
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(checkedSteps));
    } catch {
      /* ignore private-mode storage failures */
    }
  }, [checkedSteps]);

  const liveStats = useMemo(() => {
    const districts = new Set(allVaccinationCentres.map((centre) => centre.district)).size;
    return [
      { value: allVaccines.length, label: t('impact.stats.vaccines') },
      { value: allVaccinationCentres.length, label: t('impact.stats.centres') },
      { value: districts, label: t('impact.stats.districts') },
      { value: sourceRegistry.length, label: t('impact.stats.sources') },
    ];
  }, [t]);

  const projection = useMemo(() => {
    const families = clinics * familiesPerClinic;
    const dosesPerYear = families * 4;
    const atRiskDoses = Math.round(dosesPerYear * (lossRatePct / 100));
    const hoursSaved = Math.round(families * (lossRatePct / 100) * 1.5);
    const chartData = [
      { name: t('impact.calc.year1'), families: Math.round(families * 0.25) },
      { name: t('impact.calc.year2'), families: Math.round(families * 0.65) },
      { name: t('impact.calc.year3'), families },
    ];
    return { families, dosesPerYear, atRiskDoses, hoursSaved, chartData };
  }, [clinics, familiesPerClinic, lossRatePct, t]);

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const problemPairs = [
    { p: t('impact.problem.p1'), s: t('impact.problem.s1') },
    { p: t('impact.problem.p2'), s: t('impact.problem.s2') },
    { p: t('impact.problem.p3'), s: t('impact.problem.s3') },
  ];

  const businessPillars = [
    {
      title: t('impact.model.p1Title'),
      tag: t('impact.model.p1Tag'),
      body: t('impact.model.p1Body'),
    },
    {
      title: t('impact.model.p2Title'),
      tag: t('impact.model.p2Tag'),
      body: t('impact.model.p2Body'),
    },
    {
      title: t('impact.model.p3Title'),
      tag: t('impact.model.p3Tag'),
      body: t('impact.model.p3Body'),
    },
    {
      title: t('impact.model.p4Title'),
      tag: t('impact.model.p4Tag'),
      body: t('impact.model.p4Body'),
    },
  ];

  const roadmapPhases = [
    {
      tag: t('impact.roadmap.phase1Tag'),
      title: t('impact.roadmap.phase1Title'),
      body: t('impact.roadmap.phase1Body'),
    },
    {
      tag: t('impact.roadmap.phase2Tag'),
      title: t('impact.roadmap.phase2Title'),
      body: t('impact.roadmap.phase2Body'),
    },
    {
      tag: t('impact.roadmap.phase3Tag'),
      title: t('impact.roadmap.phase3Title'),
      body: t('impact.roadmap.phase3Body'),
    },
  ];

  return (
    <div className="page-shell space-y-10 sm:space-y-12">
      {/* --- Hero ------------------------------------------------------------ */}
      <section className="border-b border-[var(--tt-border)] pb-8">
        <p className={`eyebrow flex-wrap ${isBangla ? 'font-bangla' : ''}`}>
          <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('impact.eyebrow')}</span>
        </p>

        <h1
          className={`mt-3 max-w-3xl text-3xl leading-[1.12] font-extrabold tracking-tight text-balance text-[var(--tt-ink)] sm:text-5xl ${
            isBangla ? 'font-bangla' : ''
          }`}
        >
          {t('impact.title')}
        </h1>

        <p
          className={`mt-4 max-w-2xl text-base leading-relaxed text-[var(--tt-ink-muted)] sm:text-lg ${
            isBangla ? 'font-bangla' : ''
          }`}
        >
          {t('impact.subtitle')}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a href="#judge-tour" className="btn-primary">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {t('impact.hero.primaryCta')}
            </span>
          </a>
          <a
            href={publicAssetUrl('TikaTrack-Full-Project-Analysis.pdf')}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {t('impact.hero.secondaryCta')}
            </span>
          </a>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-border)] sm:grid-cols-4">
          {liveStats.map(({ value, label }) => (
            <div key={label} className="bg-[var(--tt-card)] p-4 sm:p-5">
              <dd className="text-2xl font-bold tracking-tight tabular-nums text-[var(--tt-accent)] sm:text-3xl">
                {localiseNumber(value, language)}
              </dd>
              <dt
                className={`mt-1 text-xs font-medium text-[var(--tt-ink-muted)] ${
                  isBangla ? 'font-bangla' : ''
                }`}
              >
                {label}
              </dt>
            </div>
          ))}
        </dl>
      </section>

      {/* --- Problem -> Solution --------------------------------------------- */}
      <section>
        <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('impact.problem.eyebrow')}</p>
        <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
          {t('impact.problem.title')}
        </h2>

        <div className="mt-6 overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] shadow-[var(--shadow-card)]">
          <div className="hidden grid-cols-2 border-b border-[var(--tt-border)] bg-[var(--tt-subtle)] px-6 py-3 text-xs font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase sm:grid">
            <span>{t('impact.problem.colProblem')}</span>
            <span>{t('impact.problem.colSolution')}</span>
          </div>
          <ul className="divide-y divide-[var(--tt-border)]">
            {problemPairs.map(({ p, s }, idx) => (
              <li key={idx} className="grid gap-3 px-6 py-5 sm:grid-cols-2 sm:gap-8">
                <p
                  className={`text-sm leading-relaxed text-[var(--tt-ink-muted)] ${
                    isBangla ? 'font-bangla' : ''
                  }`}
                >
                  <span className="mr-2 font-mono text-xs font-semibold tabular-nums text-[var(--tt-ink)]">
                    0{idx + 1}.
                  </span>
                  {p}
                </p>
                <p
                  className={`text-sm leading-relaxed font-medium text-[var(--tt-ink)] ${
                    isBangla ? 'font-bangla' : ''
                  }`}
                >
                  {s}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* --- Real Anonymized Continuity Telemetry (separated from calculator) --- */}
      <PilotMetricsPanel />

      {/* --- C3 Event-Based Impact Intelligence & Measurement --- */}
      <ImpactIntelligenceSection />

      {/* --- WHO Missed Opportunities for Vaccination (MOV) & Drop-Off Funnel --- */}
      <MovAnalyticsPanel />

      {/* --- Interactive Impact Calculator ----------------------------------- */}
      <section className="card-padded">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--tt-border)] pb-5">
          <div>
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('impact.calc.eyebrow')}</span>
            </p>
            <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
              {t('impact.calc.title')}
            </h2>
            <p className={`section-subtitle ${isBangla ? 'font-bangla' : ''}`}>
              {t('impact.calc.subtitle')}
            </p>
          </div>
          <p className="max-w-xs text-xs leading-relaxed text-[var(--tt-ink-muted)]">
            {t('impact.calc.disclaimer')}
          </p>
        </div>

        <div className="mt-6 grid items-stretch gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <label
                  htmlFor="impact-clinics"
                  className={`font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
                >
                  {t('impact.calc.clinicsLabel')}
                </label>
                <span className="font-mono text-sm font-bold tabular-nums text-[var(--tt-accent)]">
                  {localiseNumber(clinics, language)}
                </span>
              </div>
              <input
                id="impact-clinics"
                type="range"
                min={10}
                max={500}
                step={10}
                value={clinics}
                onChange={(e) => setClinics(Number(e.target.value))}
                className="mt-2 w-full cursor-pointer accent-[var(--tt-accent)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <label
                  htmlFor="impact-families"
                  className={`font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
                >
                  {t('impact.calc.familiesLabel')}
                </label>
                <span className="font-mono text-sm font-bold tabular-nums text-[var(--tt-accent)]">
                  {localiseNumber(familiesPerClinic, language)}
                </span>
              </div>
              <input
                id="impact-families"
                type="range"
                min={50}
                max={1000}
                step={25}
                value={familiesPerClinic}
                onChange={(e) => setFamiliesPerClinic(Number(e.target.value))}
                className="mt-2 w-full cursor-pointer accent-[var(--tt-accent)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <label
                  htmlFor="impact-loss"
                  className={`font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
                >
                  {t('impact.calc.lossRateLabel')}
                </label>
                <span className="font-mono text-sm font-bold tabular-nums text-[var(--tt-accent)]">
                  {localiseNumber(lossRatePct, language)}%
                </span>
              </div>
              <input
                id="impact-loss"
                type="range"
                min={5}
                max={35}
                step={1}
                value={lossRatePct}
                onChange={(e) => setLossRatePct(Number(e.target.value))}
                className="mt-2 w-full cursor-pointer accent-[var(--tt-accent)]"
              />
            </div>

            <p className="text-xs leading-relaxed text-[var(--tt-ink-muted)]">
              {t('impact.calc.formulaNote')}
            </p>
          </div>

          <div className="flex flex-col justify-between gap-6 lg:col-span-7">
            <dl className="grid grid-cols-2 gap-4 border-b border-[var(--tt-border)] pb-5 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-[var(--tt-ink-muted)]">{t('impact.calc.outFamilies')}</dt>
                <dd
                  data-testid="impact-out-families"
                  className="mt-1 text-xl font-bold tabular-nums text-[var(--tt-ink)] sm:text-2xl"
                >
                  {projection.families.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--tt-ink-muted)]">{t('impact.calc.outDoses')}</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-[var(--tt-accent)] sm:text-2xl">
                  {projection.dosesPerYear.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--tt-ink-muted)]">{t('impact.calc.outMissed')}</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-[var(--tt-ink)] sm:text-2xl">
                  {projection.atRiskDoses.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--tt-ink-muted)]">{t('impact.calc.outHours')}</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-[var(--tt-ink)] sm:text-2xl">
                  {projection.hoursSaved.toLocaleString()}
                </dd>
              </div>
            </dl>

            <div>
              <p className="mb-3 text-xs font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase">
                {t('impact.calc.chartTitle')}
              </p>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={projection.chartData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tt-border)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: 'var(--tt-ink-muted)', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: 'var(--tt-ink-muted)', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                      tickFormatter={(v: number) =>
                        v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                      }
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--tt-subtle)', opacity: 0.45 }}
                      contentStyle={{
                        backgroundColor: 'var(--tt-card)',
                        borderColor: 'var(--tt-border)',
                        borderRadius: '0.5rem',
                        color: 'var(--tt-ink)',
                        fontSize: '0.75rem',
                      }}
                    />
                    <Bar dataKey="families" fill="var(--tt-accent)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- Social Enterprise Model ----------------------------------------- */}
      <section>
        <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('impact.model.eyebrow')}</p>
        <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
          {t('impact.model.title')}
        </h2>
        <p className={`section-subtitle ${isBangla ? 'font-bangla' : ''}`}>
          {t('impact.model.subtitle')}
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {businessPillars.map(({ title, tag, body }) => (
            <div key={title} className="card-padded">
              <p className="text-xs font-medium text-[var(--tt-accent)]">{tag}</p>
              <h3
                className={`mt-1.5 text-lg font-bold text-[var(--tt-ink)] ${
                  isBangla ? 'font-bangla' : ''
                }`}
              >
                {title}
              </h3>
              <p
                className={`mt-2 text-sm leading-relaxed text-[var(--tt-ink-muted)] ${
                  isBangla ? 'font-bangla' : ''
                }`}
              >
                {body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* --- 3-Phase Roadmap ------------------------------------------------- */}
      <section>
        <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('impact.roadmap.eyebrow')}</p>
        <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
          {t('impact.roadmap.title')}
        </h2>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {roadmapPhases.map(({ tag, title, body }, idx) => (
            <div key={title} className="card-padded flex flex-col">
              <p className="text-xs font-medium text-[var(--tt-ink-muted)] tabular-nums">
                0{idx + 1} · {tag}
              </p>
              <h3
                className={`mt-2 text-base font-bold text-[var(--tt-ink)] ${
                  isBangla ? 'font-bangla' : ''
                }`}
              >
                {title}
              </h3>
              <p
                className={`mt-2 text-sm leading-relaxed text-[var(--tt-ink-muted)] ${
                  isBangla ? 'font-bangla' : ''
                }`}
              >
                {body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* --- Interactive Judge Demo Tour ------------------------------------- */}
      <section id="judge-tour" className="card-padded scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--tt-border)] pb-4">
          <div>
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('impact.tour.eyebrow')}</p>
            <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
              {t('impact.tour.title')}
            </h2>
            <p className={`section-subtitle ${isBangla ? 'font-bangla' : ''}`}>
              {t('impact.tour.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="font-semibold tabular-nums text-[var(--tt-accent)]">
              {t(
                'impact.tour.progress',
                localiseNumber(checkedSteps.length, language),
                localiseNumber(JUDGE_TOUR_STEPS.length, language),
              )}
            </span>
            {checkedSteps.length > 0 && (
              <button
                type="button"
                onClick={() => setCheckedSteps([])}
                className="btn-link inline-flex items-center gap-1"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('impact.tour.reset')}</span>
              </button>
            )}
          </div>
        </div>

        <ul className="divide-y divide-[var(--tt-border)]">
          {JUDGE_TOUR_STEPS.map(({ id, to, titleKey, bodyKey, icon: Icon }) => {
            const done = checkedSteps.includes(id);
            return (
              <li key={id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    aria-pressed={done}
                    aria-label={t(titleKey)}
                    onClick={() => toggleStep(id)}
                    className="mt-0.5 shrink-0 cursor-pointer text-[var(--tt-accent)] transition-opacity hover:opacity-80"
                  >
                    {done ? (
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Circle className="h-5 w-5 text-[var(--tt-ink-muted)]" aria-hidden="true" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <h3
                      className={`flex items-center gap-2 text-sm font-bold ${
                        done
                          ? 'text-[var(--tt-ink-muted)] line-through'
                          : 'text-[var(--tt-ink)]'
                      } ${isBangla ? 'font-bangla' : ''}`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[var(--tt-accent)]" aria-hidden="true" />
                      <span>{t(titleKey)}</span>
                    </h3>
                    <p
                      className={`mt-1 text-xs leading-relaxed text-[var(--tt-ink-muted)] ${
                        isBangla ? 'font-bangla' : ''
                      }`}
                    >
                      {t(bodyKey)}
                    </p>
                  </div>
                </div>

                <Link
                  to={to}
                  onClick={() => {
                    if (!checkedSteps.includes(id)) {
                      setCheckedSteps((prev) => [...prev, id]);
                    }
                  }}
                  className="btn-secondary btn-sm shrink-0"
                >
                  <span>{t('impact.tour.openBtn')}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* --- Submission Pack Downloads --------------------------------------- */}
      <section>
        <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>{t('impact.downloads.eyebrow')}</p>
        <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
          {t('impact.downloads.title')}
        </h2>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {SUBMISSION_FILES.map(({ href, icon: Icon, titleKey, metaKey }) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="card-hover group flex items-start justify-between gap-3 p-5"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--tt-accent-soft)] text-[var(--tt-accent-ink)]"
                  aria-hidden="true"
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold text-[var(--tt-ink)] group-hover:text-[var(--tt-accent)] ${
                      isBangla ? 'font-bangla' : ''
                    }`}
                  >
                    {t(titleKey)}
                  </p>
                  <p
                    className={`mt-1 text-xs leading-relaxed text-[var(--tt-ink-muted)] ${
                      isBangla ? 'font-bangla' : ''
                    }`}
                  >
                    {t(metaKey)}
                  </p>
                </div>
              </div>
              <ExternalLink
                className="mt-1 h-4 w-4 shrink-0 text-[var(--tt-ink-muted)] group-hover:text-[var(--tt-accent)]"
                aria-hidden="true"
              />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
