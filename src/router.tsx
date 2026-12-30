import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

import { PageSkeleton } from './components/Skeleton';
import { Layout } from './layout/Layout';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import TrackerPage from './pages/TrackerPage';

/**
 * Heavy routes and secondary utilities are code-split so first load on 3G
 * stays lean. Service Worker caches visited chunks for full offline reuse.
 */
const AboutPage = lazy(() => import('./pages/AboutPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const CentresPage = lazy(() => import('./pages/CentresPage'));
const ColdChainLabPage = lazy(() => import('./pages/ColdChainLabPage'));
const ComparePage = lazy(() => import('./pages/ComparePage'));
const ImpactPage = lazy(() => import('./pages/ImpactPage'));
const OutreachPage = lazy(() => import('./pages/OutreachPage'));
const PartnerDashboardPage = lazy(() => import('./pages/PartnerDashboardPage'));
const PassportPage = lazy(() => import('./pages/PassportPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const ReadinessPage = lazy(() => import('./pages/ReadinessPage'));
const EvidencePage = lazy(() => import('./pages/EvidencePage'));
const RemindersPage = lazy(() => import('./pages/RemindersPage'));
const SchedulePage = lazy(() => import('./pages/SchedulePage'));
const ShowcasePage = lazy(() => import('./pages/ShowcasePage'));
const TikabotPage = lazy(() => import('./pages/TikabotPage'));
const VaccineDetailPage = lazy(() => import('./pages/VaccineDetailPage'));
const VaccinesPage = lazy(() => import('./pages/VaccinesPage'));

/**
 * The route table.
 *
 * `Layout` renders the skip link, header, `<main>` and footer; the nested
 * routes render into its `<Outlet />`. Keeping the shell out of every page is
 * what lets a page stay a pure function of its data.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />

        <Route
          path="vaccines"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <VaccinesPage />
            </Suspense>
          }
        />
        <Route
          path="vaccines/:vaccineId"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <VaccineDetailPage />
            </Suspense>
          }
        />

        <Route
          path="schedule"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <SchedulePage />
            </Suspense>
          }
        />
        <Route path="tracker" element={<TrackerPage />} />
        <Route
          path="centres"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <CentresPage />
            </Suspense>
          }
        />
        <Route
          path="tikabot"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <TikabotPage />
            </Suspense>
          }
        />

        <Route
          path="analytics"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <AnalyticsPage />
            </Suspense>
          }
        />
        <Route
          path="reminders"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <RemindersPage />
            </Suspense>
          }
        />
        <Route
          path="compare"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <ComparePage />
            </Suspense>
          }
        />
        <Route
          path="passport"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <PassportPage />
            </Suspense>
          }
        />
        <Route
          path="cold-chain"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <ColdChainLabPage />
            </Suspense>
          }
        />
        <Route
          path="readiness"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <ReadinessPage />
            </Suspense>
          }
        />
        <Route
          path="impact"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <ImpactPage />
            </Suspense>
          }
        />
        <Route
          path="outreach"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <OutreachPage />
            </Suspense>
          }
        />
        <Route
          path="partner"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <PartnerDashboardPage />
            </Suspense>
          }
        />

        <Route
          path="evidence"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <EvidencePage />
            </Suspense>
          }
        />
        <Route
          path="showcase"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <ShowcasePage />
            </Suspense>
          }
        />

        <Route
          path="auth"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <AuthPage />
            </Suspense>
          }
        />
        <Route
          path="privacy"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <PrivacyPage />
            </Suspense>
          }
        />
        <Route
          path="about"
          element={
            <Suspense fallback={<PageSkeleton />}>
              <AboutPage />
            </Suspense>
          }
        />

        {/* Catch-all — must stay last so it cannot shadow a real route. */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
