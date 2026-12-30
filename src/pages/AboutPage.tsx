import {
  BookOpen,
  CloudOff,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Film,
  HardDrive,
  HeartPulse,
  Info,
  Phone,
  ShieldCheck,
  Stethoscope,
  TriangleAlert,
} from 'lucide-react';

import { useI18n } from '../i18n';
import { APP_VERSION } from '../lib/version';
import { localiseNumber } from '../lib/format';
import { publicAssetUrl } from '../lib/publicAsset';
import { allVaccines } from '../data/vaccines';
import { allVaccinationCentres } from '../data/vaccinationCentres';
import {
  conflicts,
  KNOWLEDGE_BASE_VERSION,
  OPEN_CONFLICT_COUNT,
  RESOLVED_CONFLICT_COUNT,
  REVIEW_DATE,
  sourceRegistry,
} from '../data/evidence';

const OFFICIAL_RESOURCES = [
  {
    label: 'Directorate General of Health Services (DGHS)',
    href: 'https://www.dghs.gov.bd/',
  },
  {
    label: 'Expanded Programme on Immunization — Bangladesh',
    href: 'https://www.epi.gov.bd/',
  },
  { label: 'WHO — Immunization', href: 'https://www.who.int/health-topics/immunization' },
  { label: 'UNICEF — Bangladesh', href: 'https://www.unicef.org/bangladesh/' },
];

const PROJECT_RESOURCES = [
  {
    href: publicAssetUrl('TikaTrack-Full-Project-Analysis.pdf'),
    icon: FileText,
    titleKey: 'about.resources.pdfTitle',
    metaKey: 'about.resources.pdfMeta',
  },
  {
    href: publicAssetUrl('TikaTrack-Complete-Overview.docx'),
    icon: FileSpreadsheet,
    titleKey: 'about.resources.docxTitle',
    metaKey: 'about.resources.docxMeta',
  },
  {
    href: publicAssetUrl('tikatrack-linkedin-demo.mp4'),
    icon: Film,
    titleKey: 'about.resources.videoTitle',
    metaKey: 'about.resources.videoMeta',
  },
] as const;

interface SectionProps {
  icon: typeof Info;
  title: string;
  body: string;
  tone?: 'default' | 'warning';
}

function Section({ icon: Icon, title, body, tone = 'default' }: SectionProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const iconTone =
    tone === 'warning'
      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300';

  return (
    <section className="card-padded">
      <div className="flex items-start gap-4">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconTone}`}
          aria-hidden="true"
        >
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h2
            className={`text-lg font-bold text-neutral-900 dark:text-white ${isBangla ? 'font-bangla' : ''}`}
          >
            {title}
          </h2>
          <p
            className={`mt-2 leading-relaxed text-neutral-600 dark:text-neutral-300 ${isBangla ? 'font-bangla' : ''}`}
          >
            {body}
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * `/about` — what TikaTrack is, what it is not, and where the data came from.
 *
 * This page carries the medical disclaimer. It is linked from the footer on
 * every screen, because a health-information app that hides its limitations is
 * not trustworthy.
 */
export default function AboutPage() {
  const { t, language } = useI18n();
  const isBangla = language === 'bn';

  return (
    <div className="page-shell max-w-4xl">
      <header className="border-b border-neutral-200 pb-6 dark:border-neutral-800">
        <p className="eyebrow">
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          {t('nav.about')}
        </p>
        <h1 className={`section-title mt-2 ${isBangla ? 'font-bangla' : ''}`}>
          {t('about.title')}
        </h1>
        <p className={`section-subtitle ${isBangla ? 'font-bangla' : ''}`}>{t('about.subtitle')}</p>
      </header>

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-neutral-200/80 bg-neutral-200/80 sm:grid-cols-4 dark:border-neutral-800 dark:bg-neutral-800">
        {[
          { value: allVaccines.length, label: t('home.stats.vaccines') },
          { value: allVaccinationCentres.length, label: t('home.stats.centres') },
          { value: 2, label: t('home.stats.languages') },
          { value: `v${APP_VERSION}`, label: t('about.version') },
        ].map(({ value, label }) => (
          <div key={label} className="bg-white p-4 sm:p-5 dark:bg-neutral-900">
            <dt
              className={`order-last mt-1 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase dark:text-neutral-400 ${isBangla ? 'font-bangla' : ''}`}
            >
              {label}
            </dt>
            <dd className="text-2xl font-bold tracking-tight tabular-nums text-emerald-700 dark:text-emerald-400">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-5">
        <Section
          icon={HeartPulse}
          title={t('about.mission.title')}
          body={t('about.mission.body')}
        />
        <Section
          icon={ShieldCheck}
          title={t('about.whatItIs.title')}
          body={t('about.whatItIs.body')}
        />
        <Section
          icon={TriangleAlert}
          title={t('about.whatItIsNot.title')}
          body={t('about.whatItIsNot.body')}
          tone="warning"
        />
        <Section icon={BookOpen} title={t('about.sources.title')} body={t('about.sources.body')} />
      </div>

      {/* Live Evidence Governance & Open Conflicts */}
      <section className="card-padded mt-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2
              className={`flex items-center gap-2 text-lg font-bold text-[var(--tt-ink)] ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              <ShieldCheck
                className="h-5 w-5 text-[var(--tt-accent)]"
                aria-hidden="true"
              />
              {t('about.evidence.title')}
            </h2>
            <p
              className={`mt-2 max-w-2xl text-sm leading-relaxed text-[var(--tt-ink-muted)] ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('about.evidence.body')}
            </p>
          </div>
          <p className="text-xs font-medium tabular-nums text-[var(--tt-ink-muted)]">
            {t('about.evidence.reviewedOn', REVIEW_DATE)}
          </p>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[var(--tt-border)] bg-[var(--tt-border)] sm:grid-cols-4">
          {[
            { value: `v${KNOWLEDGE_BASE_VERSION}`, label: t('about.evidence.versionLabel') },
            {
              value: localiseNumber(sourceRegistry.length, language),
              label: t('about.evidence.sourcesLabel'),
            },
            {
              value: localiseNumber(RESOLVED_CONFLICT_COUNT, language),
              label: t('about.evidence.resolvedLabel'),
            },
            {
              value: localiseNumber(OPEN_CONFLICT_COUNT, language),
              label: t('about.evidence.openLabel'),
            },
          ].map(({ value, label }) => (
            <div key={label} className="bg-[var(--tt-card)] p-3.5">
              <dt
                className={`text-[11px] font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase ${
                  isBangla ? 'font-bangla' : ''
                }`}
              >
                {label}
              </dt>
              <dd className="mt-1 text-xl font-bold tabular-nums text-[var(--tt-accent)]">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {OPEN_CONFLICT_COUNT > 0 && (
          <div className="mt-5 border-t border-[var(--tt-border)] pt-4">
            <h3
              className={`text-xs font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('about.evidence.openHeading')}
            </h3>
            <ul className="mt-2.5 divide-y divide-[var(--tt-border)]">
              {conflicts
                .filter((entry) => entry.status === 'unresolved')
                .map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start gap-3 py-2.5 text-sm first:pt-1 last:pb-0"
                  >
                    <span className="mt-0.5 shrink-0 font-mono text-xs font-bold tabular-nums text-amber-700 dark:text-amber-300">
                      {entry.id}
                    </span>
                    <span
                      className={`leading-relaxed text-[var(--tt-ink)] ${
                        isBangla ? 'font-bangla' : ''
                      }`}
                    >
                      {entry.title[language]}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </section>

      {/* Downloadable Project Documentation & Demo */}
      <section className="card-padded mt-5">
        <h2
          className={`flex items-center gap-2 text-lg font-bold text-[var(--tt-ink)] ${
            isBangla ? 'font-bangla' : ''
          }`}
        >
          <FileText className="h-5 w-5 text-[var(--tt-accent)]" aria-hidden="true" />
          {t('about.resources.title')}
        </h2>
        <p
          className={`mt-2 text-sm leading-relaxed text-[var(--tt-ink-muted)] ${
            isBangla ? 'font-bangla' : ''
          }`}
        >
          {t('about.resources.subtitle')}
        </p>
        <ul className="mt-4 divide-y divide-[var(--tt-border)] rounded-lg border border-[var(--tt-border)]">
          {PROJECT_RESOURCES.map(({ href, icon: Icon, titleKey, metaKey }) => (
            <li key={href}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-[var(--tt-subtle)]/60"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--tt-accent-soft)] text-[var(--tt-accent-ink)]"
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`truncate text-sm font-semibold text-[var(--tt-ink)] group-hover:text-[var(--tt-accent)] ${
                        isBangla ? 'font-bangla' : ''
                      }`}
                    >
                      {t(titleKey)}
                    </p>
                    <p
                      className={`truncate text-xs text-[var(--tt-ink-muted)] ${
                        isBangla ? 'font-bangla' : ''
                      }`}
                    >
                      {t(metaKey)}
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--tt-accent)] ${
                    isBangla ? 'font-bangla' : ''
                  }`}
                >
                  {t('about.resources.openAction')}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="card-padded mt-5">
        <h2
          className={`flex items-center gap-2 text-lg font-bold text-neutral-900 dark:text-white ${isBangla ? 'font-bangla' : ''}`}
        >
          <Database className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          {t('about.tech.title')}
        </h2>
        <p
          className={`mt-2 leading-relaxed text-neutral-600 dark:text-neutral-300 ${isBangla ? 'font-bangla' : ''}`}
        >
          {t('about.tech.body')}
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          <li className="surface-subtle flex items-start gap-3 p-3.5 text-sm">
            <CloudOff
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span className={isBangla ? 'font-bangla' : undefined}>{t('home.offline.title')}</span>
          </li>
          <li className="surface-subtle flex items-start gap-3 p-3.5 text-sm">
            <HardDrive
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span className={isBangla ? 'font-bangla' : undefined}>{t('home.offline.body')}</span>
          </li>
        </ul>
      </section>

      <section className="card-padded mt-5 border-amber-200/80 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20">
        <h2
          className={`flex items-center gap-2 text-lg font-bold text-amber-900 dark:text-amber-200 ${isBangla ? 'font-bangla' : ''}`}
        >
          <Stethoscope className="h-5 w-5" aria-hidden="true" />
          {t('about.disclaimer.title')}
        </h2>
        <p
          className={`mt-2 leading-relaxed text-amber-900/90 dark:text-amber-100/90 ${isBangla ? 'font-bangla' : ''}`}
        >
          {t('about.disclaimer.body')}
        </p>
        <a
          href="tel:16263"
          className="btn-secondary btn-sm mt-4 border-amber-300 text-amber-900 hover:bg-amber-100/70 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-950/60"
        >
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          {t('about.hotline')}: 16263
        </a>
      </section>

      <section className="card-padded mt-5">
        <h2
          className={`flex items-center gap-2 text-lg font-bold text-neutral-900 dark:text-white ${isBangla ? 'font-bangla' : ''}`}
        >
          <ExternalLink
            className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          {t('about.links.title')}
        </h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {OFFICIAL_RESOURCES.map(({ label, href }) => (
            <li key={href}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                {label}
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-neutral-500 dark:text-neutral-400">
          {t('about.license')} · v{APP_VERSION}
        </p>
      </section>
    </div>
  );
}
