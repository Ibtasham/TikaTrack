import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  Bot,
  Calendar,
  Cloud,
  CloudOff,
  Compass,
  IdCard,
  MapPin,
  Search,
  ShieldCheck,
  Snowflake,
  Syringe,
  TriangleAlert,
  Users,
  Volume2,
} from 'lucide-react';

import { AnimatedCounter } from '../components/AnimatedCounter';
import { FamilyDashboard } from '../components/FamilyDashboard';
import heroClinicImg from '../assets/images/hero_bangladesh_clinic_1798222381213.jpg';
import coldChainImg from '../assets/images/cold_chain_showcase_1798222380726.jpg';
import { useAuth } from '../contexts/AuthContext';
import { useProfiles } from '../contexts/ProfilesContext';
import { allVaccinationCentres } from '../data/vaccinationCentres';
import { allVaccines, schedule } from '../data/vaccines';
import { useOnlineStatus } from '../hooks';
import { useI18n } from '../i18n';
import { openCommandPalette } from '../lib/commandPalette';
import { loadOutreachStore } from '../lib/communityOutreach';
import { publicAssetUrl } from '../lib/publicAsset';
import {
  addDays,
  formatAge,
  formatDate,
  isValidISODate,
  localiseNumber,
  startOfToday,
  todayISO,
  toISODate,
} from '../lib/format';
import {
  analyzeSchedule,
  calculateVaccinationStats,
  milestoneDoseName,
} from '../lib/smartScheduler';

interface Feature {
  to: string;
  icon: typeof Calendar;
  titleKey: string;
  bodyKey: string;
  metaKey: string;
}

const CORE_WORKFLOWS: Feature[] = [
  {
    to: '/schedule',
    icon: Calendar,
    titleKey: 'home.features.schedule.title',
    bodyKey: 'home.features.schedule.body',
    metaKey: 'home.features.schedule.meta',
  },
  {
    to: '/tracker',
    icon: Users,
    titleKey: 'home.features.tracker.title',
    bodyKey: 'home.features.tracker.body',
    metaKey: 'home.features.tracker.meta',
  },
  {
    to: '/centres',
    icon: MapPin,
    titleKey: 'home.features.centres.title',
    bodyKey: 'home.features.centres.body',
    metaKey: 'home.features.centres.meta',
  },
  {
    to: '/passport',
    icon: IdCard,
    titleKey: 'home.features.passport.title',
    bodyKey: 'home.features.passport.body',
    metaKey: 'home.features.passport.meta',
  },
];

const DIAGNOSTIC_TOOLS: Feature[] = [
  {
    to: '/readiness',
    icon: Compass,
    titleKey: 'home.features.readiness.title',
    bodyKey: 'home.features.readiness.body',
    metaKey: 'home.features.readiness.meta',
  },
  {
    to: '/tikabot',
    icon: Bot,
    titleKey: 'home.features.bot.title',
    bodyKey: 'home.features.bot.body',
    metaKey: 'home.features.bot.meta',
  },
  {
    to: '/cold-chain',
    icon: Snowflake,
    titleKey: 'home.features.coldchain.title',
    bodyKey: 'home.features.coldchain.body',
    metaKey: 'home.features.coldchain.meta',
  },
  {
    to: '/analytics',
    icon: BarChart3,
    titleKey: 'home.features.analytics.title',
    bodyKey: 'home.features.analytics.body',
    metaKey: 'home.features.analytics.meta',
  },
];

export default function HomePage() {
  const { t, language } = useI18n();
  const { user, backend } = useAuth();
  const { profiles, persistent, ready } = useProfiles();
  const online = useOnlineStatus();
  const isBangla = language === 'bn';

  const [epiStageIdx, setEpiStageIdx] = useState(0);
  const [panelView, setPanelView] = useState<'household' | 'explorer'>('household');
  const [previewDob, setPreviewDob] = useState<string>(() =>
    toISODate(addDays(startOfToday(), -42)),
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [coldImgFailed, setColdImgFailed] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const syncSummary = useMemo(() => {
    const queue = loadOutreachStore().syncQueue;
    return {
      queued: queue.filter((q) => q.status === 'queued').length,
      failed: queue.filter((q) => q.status === 'failed').length,
    };
  }, []);

  const stats = useMemo(() => {
    const districts = new Set(allVaccinationCentres.map((centre) => centre.district));
    const divisions = new Set(allVaccinationCentres.map((centre) => centre.division));
    const doses = allVaccines.reduce((total, vaccine) => total + (vaccine.doses || 0), 0);
    return [
      { key: 'home.stats.vaccines', value: allVaccines.length },
      { key: 'home.stats.centres', value: allVaccinationCentres.length },
      { key: 'home.stats.districts', value: districts.size },
      { key: 'home.stats.divisions', value: divisions.size },
      { key: 'home.stats.doses', value: doses },
    ];
  }, []);

  const divisionSummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const centre of allVaccinationCentres) {
      if (!centre.division) continue;
      counts.set(centre.division, (counts.get(centre.division) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, []);

  const familyOverview = useMemo(() => {
    let overdue = 0;
    let dueToday = 0;
    let completed = 0;
    for (const member of profiles) {
      const s = calculateVaccinationStats(member.dateOfBirth, member);
      overdue += s.overdue;
      dueToday += s.dueToday;
      completed += s.completed;
    }
    return { overdue, dueToday, completed };
  }, [profiles]);

  const activeEpiStage = schedule[epiStageIdx] ?? schedule[0];
  const showingExplorer = profiles.length === 0 || panelView === 'explorer';

  const dobPreview = useMemo(() => {
    if (!previewDob || !isValidISODate(previewDob) || previewDob > todayISO()) return null;
    const analysis = analyzeSchedule(previewDob);
    if (!analysis.dobValid) return null;
    const attention = analysis.dueToday.length + analysis.potentiallyOverdue.length;
    const nextDose = analysis.dueToday[0] ?? analysis.upcoming[0] ?? null;
    return {
      ageLabel: formatAge(previewDob, language),
      attention,
      nextDose,
    };
  }, [previewDob, language]);

  const applyDobPreset = (daysAgo: number) => {
    setPreviewDob(toISODate(addDays(startOfToday(), -daysAgo)));
  };

  const handleListenSummary = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNote(t('home.familyActions.voiceUnavailable'));
      return;
    }
    const text = dobPreview?.nextDose
      ? isBangla
        ? `পরবর্তী টিকা ${milestoneDoseName(dobPreview.nextDose, 'bn')}, নির্ধারিত তারিখ ${formatDate(dobPreview.nextDose.scheduledDate, 'bn')}।`
        : `Next vaccination is ${milestoneDoseName(dobPreview.nextDose, 'en')}, due on ${formatDate(dobPreview.nextDose.scheduledDate, 'en')}.`
      : t('home.familyActions.subtitle');
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = isBangla ? 'bn-BD' : 'en-US';
      window.speechSynthesis.speak(utterance);
      setVoiceNote(null);
    } catch {
      setVoiceNote(t('home.familyActions.voiceUnavailable'));
    }
  };

  const FAMILY_QUICK_ACTIONS = [
    { to: '/tracker?add=1', label: t('home.familyActions.addChild'), icon: Users },
    { to: '/schedule', label: t('home.familyActions.nextDose'), icon: Calendar },
    { to: '/tracker', label: t('home.familyActions.recordDose'), icon: Syringe },
    { to: '/passport', label: t('home.familyActions.history'), icon: IdCard },
    { to: '/centres', label: t('home.familyActions.findCentre'), icon: MapPin },
    { to: '/outreach', label: t('home.familyActions.chw'), icon: ShieldCheck },
  ];

  return (
    <>
      {/* --- Clinical Editorial Hero ---------------------------------------- */}
      <section className="bg-clinical-grid border-b border-[var(--tt-border)] bg-[var(--tt-card)]/35">
        <div className="page-shell grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <div>
            <p className={`eyebrow flex-wrap ${isBangla ? 'font-bangla' : ''}`}>
              <span>DGHS EPI · WHO GROWTH STANDARDS</span>
              <span className="opacity-45" aria-hidden="true">
                ·
              </span>
              <span>{t('home.hero.eyebrowMeta')}</span>
            </p>

            <h1
              className={`mt-4 max-w-2xl text-3xl leading-[1.1] font-extrabold tracking-tight text-balance text-[var(--tt-ink)] sm:text-5xl ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.hero.title')}
            </h1>

            <p
              className={`mt-5 max-w-2xl text-base leading-relaxed text-[var(--tt-ink-muted)] sm:text-lg ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.hero.subtitle')}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/tracker" className="btn-primary">
                <Users className="h-4 w-4" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.hero.secondary')}
                </span>
              </Link>
              <Link to="/schedule" className="btn-secondary">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.hero.primary')}
                </span>
              </Link>
              <Link to="/tikabot" className="btn-ghost">
                <Bot className="h-4 w-4" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.hero.tertiary')}
                </span>
              </Link>
              <Link to="/showcase" className="btn-ghost">
                <Award className="h-4 w-4" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.hero.showcase')}
                </span>
              </Link>
            </div>

            {!persistent && ready && (
              <p className="mt-6 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.banner.notPersistent')}
                </span>
              </p>
            )}
          </div>

          {/* Clinical Family Command & Interactive EPI Milestone Panel */}
          <aside className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] p-5 shadow-[var(--shadow-card)] sm:p-6">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--tt-border)] pb-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase">
                  {showingExplorer ? t('home.explorer.eyebrow') : t('home.command.eyebrow')}
                </p>
                <h2
                  className={`mt-1 text-base font-bold text-[var(--tt-ink)] ${
                    isBangla ? 'font-bangla' : ''
                  }`}
                >
                  {showingExplorer ? t('home.explorer.title') : t('home.family.title')}
                </h2>
              </div>
              <Link
                to="/auth"
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[var(--tt-accent)] hover:underline"
              >
                {user && backend !== 'local' ? (
                  <>
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('home.command.synced')}</span>
                  </>
                ) : (
                  <>
                    <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('home.command.localMode')}</span>
                  </>
                )}
              </Link>
            </div>

            {profiles.length > 0 && (
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="segmented-group" role="group" aria-label={t('home.command.eyebrow')}>
                  <button
                    type="button"
                    aria-pressed={panelView === 'household'}
                    onClick={() => setPanelView('household')}
                    className={`segmented-tab ${
                      panelView === 'household'
                        ? 'segmented-tab-active text-[var(--tt-accent)]'
                        : ''
                    }`}
                  >
                    {t('home.family.title')}
                  </button>
                  <button
                    type="button"
                    aria-pressed={panelView === 'explorer'}
                    onClick={() => setPanelView('explorer')}
                    className={`segmented-tab ${
                      panelView === 'explorer'
                        ? 'segmented-tab-active text-[var(--tt-accent)]'
                        : ''
                    }`}
                  >
                    {t('home.explorer.eyebrow')}
                  </button>
                </div>
              </div>
            )}

            {!showingExplorer ? (
              <div className="mt-4 space-y-4">
                <dl className="grid grid-cols-3 divide-x divide-[var(--tt-border)] rounded-lg border border-[var(--tt-border)] bg-[var(--tt-subtle)] py-3">
                  <div className="px-3">
                    <dt className="text-[11px] font-medium text-[var(--tt-ink-muted)]">
                      {t('home.command.members')}
                    </dt>
                    <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--tt-ink)]">
                      {localiseNumber(profiles.length, language)}
                    </dd>
                  </div>
                  <div className="px-3">
                    <dt className="text-[11px] font-medium text-[var(--tt-ink-muted)]">
                      {t('home.command.completed')}
                    </dt>
                    <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--tt-accent)]">
                      {localiseNumber(familyOverview.completed, language)}
                    </dd>
                  </div>
                  <div className="px-3">
                    <dt className="text-[11px] font-medium text-[var(--tt-ink-muted)]">
                      {t('home.command.attention')}
                    </dt>
                    <dd
                      className={`mt-1 text-2xl font-bold tabular-nums ${
                        familyOverview.overdue > 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-[var(--tt-ink)]'
                      }`}
                    >
                      {localiseNumber(familyOverview.overdue + familyOverview.dueToday, language)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <Link to="/analytics" className="btn-link inline-flex items-center gap-1">
                    <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('nav.analytics')}</span>
                  </Link>
                  <Link to="/readiness" className="btn-link inline-flex items-center gap-1">
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('home.hero.readiness')}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3.5">
                {/* Interactive EPI Stage Selector */}
                <div
                  role="group"
                  aria-label={t('home.explorer.title')}
                  className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--tt-border)] bg-[var(--tt-subtle)] p-1"
                >
                  {schedule.map((stage, idx) => {
                    const active = idx === epiStageIdx;
                    return (
                      <button
                        key={stage.age.en}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setEpiStageIdx(idx)}
                        className={`rounded-md px-2 py-1.5 text-center text-xs font-semibold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[var(--tt-card)] text-[var(--tt-accent)] shadow-xs'
                            : 'text-[var(--tt-ink-muted)] hover:text-[var(--tt-ink)]'
                        } ${isBangla ? 'font-bangla' : ''}`}
                      >
                        {stage.age[language]}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Stage Vaccine Doses */}
                {activeEpiStage && (
                  <div className="border-t border-[var(--tt-border)] pt-3.5">
                    <div className="flex items-center justify-between gap-2 pb-2">
                      <span
                        className={`text-xs font-bold text-[var(--tt-ink)] ${
                          isBangla ? 'font-bangla' : ''
                        }`}
                      >
                        {activeEpiStage.age[language]}
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--tt-accent)]">
                        {t(
                          'home.explorer.vaccinesDueCount',
                          localiseNumber(activeEpiStage.vaccines.length, language),
                        )}
                      </span>
                    </div>
                    <ul className="divide-y divide-[var(--tt-border)]/70">
                      {activeEpiStage.vaccines.map((item) => (
                        <li key={`${activeEpiStage.ageDays}-${item.name.en}`} className="py-1.5 first:pt-0 last:pb-0">
                          <Link
                            to={`/vaccines/${item.id}`}
                            className="group flex items-center justify-between gap-2 text-xs font-semibold text-[var(--tt-ink)] hover:text-[var(--tt-accent)]"
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <Syringe
                                className="h-3.5 w-3.5 shrink-0 text-[var(--tt-accent)]"
                                aria-hidden="true"
                              />
                              <span className={`truncate ${isBangla ? 'font-bangla' : ''}`}>
                                {item.name[language]}
                              </span>
                            </span>
                            <ArrowRight
                              className="h-3 w-3 shrink-0 text-[var(--tt-ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--tt-accent)]"
                              aria-hidden="true"
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Quick Date-of-Birth EPI Preview */}
                <div className="border-t border-[var(--tt-border)] pt-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="home-quick-dob"
                      className={`text-[11px] font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase ${
                        isBangla ? 'font-bangla' : ''
                      }`}
                    >
                      {t('home.explorer.dobLabel')}
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        { daysAgo: 0, key: 'home.explorer.presetNewborn' },
                        { daysAgo: 42, key: 'home.explorer.presetSixWeeks' },
                        { daysAgo: 274, key: 'home.explorer.presetNineMonths' },
                      ].map((preset) => {
                        const presetDate = toISODate(addDays(startOfToday(), -preset.daysAgo));
                        const isSelected = previewDob === presetDate;
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => applyDobPreset(preset.daysAgo)}
                            className={`cursor-pointer rounded border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                              isSelected
                                ? 'border-[var(--tt-accent)] bg-[var(--tt-accent-soft)] text-[var(--tt-accent-ink)]'
                                : 'border-[var(--tt-border)] bg-[var(--tt-card)] text-[var(--tt-ink-muted)] hover:text-[var(--tt-ink)]'
                            } ${isBangla ? 'font-bangla' : ''}`}
                          >
                            {t(preset.key)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <input
                      id="home-quick-dob"
                      type="date"
                      value={previewDob}
                      max={todayISO()}
                      onChange={(e) => setPreviewDob(e.target.value)}
                      className="input-field min-w-0 flex-1 py-1.5 text-xs tabular-nums"
                    />
                    {dobPreview && (
                      <Link
                        to={`/tracker?dob=${encodeURIComponent(previewDob)}&add=1`}
                        className="btn-primary btn-sm whitespace-nowrap shrink-0"
                      >
                        <span className={isBangla ? 'font-bangla' : undefined}>
                          {t('home.explorer.saveProfile')}
                        </span>
                      </Link>
                    )}
                  </div>

                  {dobPreview && (
                    <div
                      className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--tt-border)] pt-2 text-xs ${
                        isBangla ? 'font-bangla' : ''
                      }`}
                    >
                      <span className="font-semibold text-[var(--tt-ink)]">
                        {t('home.explorer.dobAgePrefix')}: {dobPreview.ageLabel}
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--tt-accent)]">
                        {t(
                          'home.explorer.dobDueOrOverdue',
                          localiseNumber(dobPreview.attention, language),
                        )}
                      </span>
                      <span className="w-full truncate text-[11px] text-[var(--tt-ink-muted)]">
                        {dobPreview.nextDose
                          ? t(
                              'home.explorer.dobNextDue',
                              milestoneDoseName(dobPreview.nextDose, language),
                              formatDate(dobPreview.nextDose.scheduledDate, language),
                            )
                          : t('home.explorer.dobAllDone')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <Link to="/schedule" className="btn-link inline-flex items-center gap-1">
                    <span>{t('home.explorer.openSchedule')}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/tracker"
                    className="font-semibold text-[var(--tt-accent)] hover:underline"
                  >
                    {t('home.explorer.trackThisAge')}
                  </Link>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={openCommandPalette}
              className="mt-4 flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[var(--tt-border)] bg-[var(--tt-subtle)] px-3.5 py-2.5 text-left text-xs text-[var(--tt-ink-muted)] transition-colors hover:border-[var(--tt-accent)] hover:text-[var(--tt-ink)]"
            >
              <span className="inline-flex min-w-0 items-center gap-2">
                <Search
                  className="h-3.5 w-3.5 shrink-0 text-[var(--tt-accent)]"
                  aria-hidden="true"
                />
                <span className={`truncate ${isBangla ? 'font-bangla' : ''}`}>
                  {t('home.command.searchHint')}
                </span>
              </span>
              <kbd className="shrink-0 rounded border border-[var(--tt-border-strong)] bg-[var(--tt-card)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--tt-ink-muted)]">
                ⌘K
              </kbd>
            </button>
          </aside>
        </div>
      </section>

      {/* --- C5 Bangladesh-First 6-Action Family Bar & Connectivity Status --- */}
      <section className="border-b border-[var(--tt-border)] bg-[var(--tt-card)]">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className={`text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                {t('home.familyActions.title')}
              </h2>
              <p className={`text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                {t('home.familyActions.subtitle')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--tt-ink-muted)]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                {online ? (
                  <Cloud className="h-3.5 w-3.5 text-[var(--tt-accent)]" aria-hidden="true" />
                ) : (
                  <CloudOff className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                )}
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.connectivity.offlineAvailable')} · {t('home.connectivity.savedLocally')}
                  {syncSummary.failed > 0
                    ? ` · ${t('home.connectivity.syncFailed', localiseNumber(syncSummary.failed, language))}`
                    : syncSummary.queued > 0
                      ? ` · ${t('home.connectivity.pendingSync', localiseNumber(syncSummary.queued, language))}`
                      : ` · ${t('home.connectivity.upToDate')}`}
                </span>
              </span>
              <button
                type="button"
                onClick={handleListenSummary}
                className="btn-ghost btn-sm min-h-[44px] whitespace-nowrap"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.familyActions.listenGuide')}
                </span>
              </button>
            </div>
          </div>

          {voiceNote && (
            <p className="text-xs text-[var(--tt-ink-muted)]" role="status">
              {voiceNote}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {FAMILY_QUICK_ACTIONS.map(({ to, label, icon: Icon }) => (
              <Link
                key={to + label}
                to={to}
                className="flex min-h-[68px] flex-col items-center justify-center gap-2 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/55 px-3 py-3 text-center transition-colors hover:border-[var(--tt-accent)] hover:bg-[var(--tt-accent-soft)] focus-visible:outline-2 focus-visible:outline-[var(--tt-accent)]"
              >
                <Icon className="h-5 w-5 shrink-0 text-[var(--tt-accent)]" aria-hidden="true" />
                <span className={`text-xs font-semibold leading-tight text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                  {label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* --- Intelligent Family Dashboard (when profiles exist) ------------- */}
      <FamilyDashboard profiles={profiles} />

      {/* --- National Surveillance Stats Strip ------------------------------ */}
      <section className="border-b border-[var(--tt-border)] bg-[var(--tt-chrome-solid)]">
        <dl className="mx-auto grid w-full max-w-7xl grid-cols-2 divide-[var(--tt-border)] px-4 py-8 sm:grid-cols-3 sm:px-6 lg:grid-cols-5 lg:divide-x lg:px-8">
          {stats.map(({ key, value }) => (
            <div key={key} className="px-4 py-2 text-center">
              <dd className="text-2xl font-bold tabular-nums text-[var(--tt-accent)] sm:text-3xl">
                <AnimatedCounter end={value} />
              </dd>
              <dt
                className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${
                  isBangla ? 'font-bangla' : ''
                }`}
              >
                {t(key)}
              </dt>
            </div>
          ))}
        </dl>
      </section>

      {/* --- Editorial Story Showcase --------------------------------------- */}
      <section className="page-shell pb-2">
        <div className="grid items-stretch gap-8 overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] shadow-[var(--shadow-card)] lg:grid-cols-12">
          <div className="relative min-h-[240px] bg-[var(--tt-subtle)] lg:col-span-7 lg:min-h-[340px]">
            {!heroImgFailed ? (
              <img
                src={heroClinicImg}
                alt={t('home.story.imageAlt')}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 bg-gradient-to-br from-emerald-900 to-emerald-700 p-8 text-center text-white">
                <ShieldCheck className="h-10 w-10 text-emerald-200" aria-hidden="true" />
                <p className={`text-sm font-semibold ${isBangla ? 'font-bangla' : ''}`}>
                  {t('home.story.caption')}
                </p>
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-5">
              <p
                className={`text-xs font-medium text-white/95 ${
                  isBangla ? 'font-bangla' : ''
                }`}
              >
                {t('home.story.caption')}
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-5">
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
              {t('home.story.eyebrow')}
            </p>
            <h2
              className={`mt-3 text-2xl font-bold leading-snug tracking-tight text-balance text-[var(--tt-ink)] sm:text-3xl ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.story.title')}
            </h2>
            <p
              className={`mt-3 text-sm leading-relaxed text-[var(--tt-ink-muted)] sm:text-base ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.story.body')}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/centres" className="btn-primary">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.story.ctaPrimary')}
                </span>
              </Link>
              <Link to="/about" className="btn-secondary">
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.story.ctaSecondary')}
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* --- Curated Asymmetric Capability Workspace ------------------------ */}
      <section className="page-shell">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className={`section-title ${isBangla ? 'font-bangla' : ''}`}>
              {t('home.quick.title')}
            </h2>
            <p className={`section-subtitle ${isBangla ? 'font-bangla' : ''}`}>
              {t('home.quick.subtitle')}
            </p>
          </div>
          <Link to="/analytics" className="btn-link text-sm">
            {t('nav.analytics')}
          </Link>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Primary Clinical Workflows */}
          <div className="lg:col-span-7">
            <p
              className={`mb-3 text-xs font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.quick.coreGroup')}
            </p>
            <div className="divide-y divide-[var(--tt-border)] overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] shadow-[var(--shadow-card)]">
              {CORE_WORKFLOWS.map(({ to, icon: Icon, titleKey, bodyKey, metaKey }) => (
                <Link
                  key={to}
                  to={to}
                  className="group flex items-start justify-between gap-4 p-5 transition-colors hover:bg-[var(--tt-subtle)]/55"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--tt-border)] bg-[var(--tt-accent-soft)] text-[var(--tt-accent-ink)]"
                      aria-hidden="true"
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2">
                        <h3
                          className={`text-base font-bold text-[var(--tt-ink)] group-hover:text-[var(--tt-accent)] ${
                            isBangla ? 'font-bangla' : ''
                          }`}
                        >
                          {t(titleKey)}
                        </h3>
                        <span className="text-[11px] font-medium text-[var(--tt-ink-muted)]">
                          · {t(metaKey)}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-sm leading-relaxed text-[var(--tt-ink-muted)] ${
                          isBangla ? 'font-bangla' : ''
                        }`}
                      >
                        {t(bodyKey)}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="mt-1 h-4 w-4 shrink-0 text-[var(--tt-ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--tt-accent)]"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </div>

          {/* Decision Support & Diagnostics */}
          <div className="lg:col-span-5">
            <p
              className={`mb-3 text-xs font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.quick.toolsGroup')}
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {DIAGNOSTIC_TOOLS.map(({ to, icon: Icon, titleKey, bodyKey, metaKey }) => (
                <Link key={to} to={to} className="card-hover flex items-start gap-3.5 p-4">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--tt-subtle)] text-[var(--tt-ink)]"
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-sm font-bold text-[var(--tt-ink)] ${
                          isBangla ? 'font-bangla' : ''
                        }`}
                      >
                        {t(titleKey)}
                      </h3>
                      <span className="text-[11px] font-medium text-[var(--tt-ink-muted)]">
                        {t(metaKey)}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-xs leading-relaxed text-[var(--tt-ink-muted)] ${
                        isBangla ? 'font-bangla' : ''
                      }`}
                    >
                      {t(bodyKey)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* --- Interactive 8-Division Centre Explorer ------------------------- */}
      <section className="page-shell pt-0">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--tt-border)] pb-4">
          <div>
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
              {t('home.divisions.eyebrow')}
            </p>
            <h2 className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}>
              {t('home.divisions.title')}
            </h2>
            <p className={`section-subtitle ${isBangla ? 'font-bangla' : ''}`}>
              {t('home.divisions.subtitle')}
            </p>
          </div>
          <Link to="/centres" className="btn-link inline-flex items-center gap-1 text-sm">
            <span>{t('home.divisions.viewAll')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {divisionSummary.map(({ name, count }) => (
            <Link
              key={name}
              to={`/centres?division=${encodeURIComponent(name)}`}
              className="card-hover group flex items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[var(--tt-ink)] group-hover:text-[var(--tt-accent)]">
                  {name}
                </p>
                <p
                  className={`mt-0.5 text-xs tabular-nums text-[var(--tt-ink-muted)] ${
                    isBangla ? 'font-bangla' : ''
                  }`}
                >
                  {t('home.divisions.centresCount', localiseNumber(count, language))}
                </p>
              </div>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-[var(--tt-ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--tt-accent)]"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>

      {/* --- Featured 3D Cold-Chain Lab Spotlight --------------------------- */}
      <section className="page-shell pt-0">
        <div className="grid items-stretch gap-8 overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] shadow-[var(--shadow-card)] lg:grid-cols-12">
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-6">
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
              {t('home.spotlight.eyebrow')}
            </p>
            <h2
              className={`mt-3 text-2xl font-bold leading-snug tracking-tight text-balance text-[var(--tt-ink)] sm:text-3xl ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.spotlight.title')}
            </h2>
            <p
              className={`mt-3 text-sm leading-relaxed text-[var(--tt-ink-muted)] sm:text-base ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.spotlight.body')}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/cold-chain" className="btn-primary">
                <Snowflake className="h-4 w-4" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.spotlight.cta')}
                </span>
              </Link>
              <Link to="/compare" className="btn-secondary">
                <span className={isBangla ? 'font-bangla' : undefined}>
                  {t('home.spotlight.compareCta')}
                </span>
              </Link>
            </div>
          </div>

          <div className="relative min-h-[220px] bg-[var(--tt-subtle)] lg:col-span-6 lg:min-h-[300px]">
            {!coldImgFailed ? (
              <img
                src={coldChainImg}
                alt={t('home.spotlight.imageAlt')}
                referrerPolicy="no-referrer"
                onError={() => setColdImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 bg-gradient-to-br from-teal-900 to-emerald-800 p-8 text-center text-white">
                <Snowflake className="h-10 w-10 text-teal-200" aria-hidden="true" />
                <p className="font-mono text-sm font-semibold tabular-nums">+2°C – +8°C</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* --- Hult Prize / UN SDG 3 Impact Hub ------------------------------- */}
      <section className="page-shell pt-0">
        <div className="card-padded grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div>
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
              <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('home.impact.eyebrow')}</span>
            </p>
            <h2
              className={`mt-2 text-2xl font-bold tracking-tight text-balance text-[var(--tt-ink)] ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.impact.title')}
            </h2>
            <p
              className={`mt-2 max-w-2xl text-sm leading-relaxed text-[var(--tt-ink-muted)] ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.impact.body')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:flex-col sm:items-stretch">
            <Link to="/impact" className="btn-primary whitespace-nowrap">
              <span>{t('home.impact.cta')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href={publicAssetUrl('TikaTrack-Full-Project-Analysis.pdf')}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary whitespace-nowrap"
            >
              <span>{t('home.impact.pdfCta')}</span>
            </a>
          </div>
        </div>
      </section>

      {/* --- Privacy + Cloud Sync Choice ------------------------------------ */}
      <section className="page-shell pt-0">
        <div className="grid gap-6 rounded-xl border border-neutral-800 bg-neutral-900 p-6 text-white sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:p-8 dark:border-emerald-900/60 dark:bg-emerald-950/60">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className={`text-xl font-bold ${isBangla ? 'font-bangla' : ''}`}>
              {t('home.offline.title')}
            </h2>
            <p
              className={`mt-2 max-w-3xl text-sm leading-relaxed text-neutral-300 ${
                isBangla ? 'font-bangla' : ''
              }`}
            >
              {t('home.offline.body')}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                to="/auth"
                className="btn bg-emerald-600 text-white hover:bg-emerald-500"
              >
                {t('nav.auth')}
              </Link>
              <Link
                to="/privacy"
                className="btn border border-neutral-700 bg-transparent text-neutral-200 hover:bg-neutral-800"
              >
                {t('nav.privacy')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* --- Final Call to Action ------------------------------------------- */}
      <section className="page-shell pt-0 text-center">
        <h2 className={`section-title ${isBangla ? 'font-bangla' : ''}`}>{t('home.cta.title')}</h2>
        <p className={`section-subtitle mx-auto ${isBangla ? 'font-bangla' : ''}`}>
          {t('home.cta.body')}
        </p>
        <Link to="/tracker" className="btn-primary mt-6">
          <Users className="h-4 w-4" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>{t('home.cta.button')}</span>
        </Link>
        {profiles.length > 0 && (
          <p
            className={`mt-4 text-sm text-[var(--tt-ink-muted)] ${
              isBangla ? 'font-bangla' : ''
            }`}
          >
            {t('tracker.title')} · {localiseNumber(profiles.length, language)}
          </p>
        )}
      </section>
    </>
  );
}
