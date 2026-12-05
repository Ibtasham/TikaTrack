import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BatteryWarning, Bot, CloudOff, IdCard, RefreshCw, X } from 'lucide-react';

import { useToast } from '../contexts/ToastContext';
import { useI18n } from '../i18n';
import { useBatteryStatus, useOnlineStatus, useServiceWorkerUpdate } from '../hooks';
import { localiseNumber } from '../lib/format';

/**
 * Connection + build status, rendered at the top of `<main>`.
 *
 * Three states matter to a user in the field:
 *
 *  1. **Offline** — say so explicitly, warn if battery is critically low, and
 *     provide instant 1-tap access to TikaBot and the offline QR Passport.
 *  2. **Offline ready** — a one-off confirmation that the shell has been cached,
 *     so the promise "works without internet" is visibly true.
 *  3. **Update available** — a new build is waiting; reload on the user's terms
 *     rather than yanking the page mid-entry.
 *
 * It also owns service-worker registration, which is why it is mounted once
 * from `Layout`.
 */
export function AppStatus() {
  const { t, language } = useI18n();
  const isBangla = language === 'bn';
  const toast = useToast();
  const online = useOnlineStatus();
  const battery = useBatteryStatus({ enabled: !online });
  const { offlineReady, updateAvailable, applyUpdate } = useServiceWorkerUpdate();

  const [updateDismissed, setUpdateDismissed] = useState(false);
  const announcedOfflineReady = useRef(false);

  useEffect(() => {
    if (!offlineReady || announcedOfflineReady.current) return;
    announcedOfflineReady.current = true;
    toast.success(t('common.offline.ready'), t('common.offline.readyBody'));
  }, [offlineReady, toast, t]);

  const showBatteryAlert = !online && battery.isCriticallyLow && battery.percent !== null;
  const percentText =
    battery.percent !== null ? localiseNumber(battery.percent, language) : '';

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
      {!online && (
        <div
          role="status"
          className={`animate-slide-up mt-3 flex flex-col gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between ${
            showBatteryAlert
              ? 'border-red-300/80 bg-red-50 text-red-950 dark:border-red-700/70 dark:bg-red-950/50 dark:text-red-100'
              : 'border-amber-300/70 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {showBatteryAlert ? (
              <BatteryWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <div className={`space-y-1 ${isBangla ? 'font-bangla' : ''}`}>
              <p>
                <strong className="font-semibold">{t('common.offline.title')}.</strong>{' '}
                {t('common.offline.body')}
              </p>
              {showBatteryAlert && (
                <p className="text-xs font-semibold">
                  {t('common.offline.batteryWarningBody', percentText)}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 pl-6 sm:pl-0">
            <Link
              to="/tikabot"
              className="btn-secondary btn-sm whitespace-nowrap shrink-0"
            >
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              <span className={isBangla ? 'font-bangla' : undefined}>
                {t('common.offline.openAssistant')}
              </span>
            </Link>
            <Link
              to="/passport"
              className="btn-ghost btn-sm whitespace-nowrap shrink-0"
            >
              <IdCard className="h-3.5 w-3.5" aria-hidden="true" />
              <span className={isBangla ? 'font-bangla' : undefined}>
                {t('common.offline.openPassport')}
              </span>
            </Link>
          </div>
        </div>
      )}

      {updateAvailable && !updateDismissed && (
        <div
          role="status"
          className="animate-slide-up mt-3 flex items-center gap-3 rounded-xl border border-emerald-300/70 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-100"
        >
          <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className={`flex-1 ${isBangla ? 'font-bangla' : ''}`}>
            <strong className="font-semibold">{t('common.update.title')}.</strong>{' '}
            {t('common.update.body')}
          </span>
          <button
            type="button"
            className="btn-primary btn-sm shrink-0"
            onClick={() => void applyUpdate()}
          >
            {t('common.update.action')}
          </button>
          <button
            type="button"
            className="btn-ghost btn-sm shrink-0"
            onClick={() => setUpdateDismissed(true)}
            aria-label={t('common.update.later')}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export default AppStatus;
