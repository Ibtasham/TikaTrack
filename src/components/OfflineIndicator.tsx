import { Link, useInRouterContext } from 'react-router-dom';
import { BatteryWarning, WifiOff } from 'lucide-react';

import { useBatteryStatus, useOnlineStatus } from '../hooks';
import { useI18n } from '../i18n';
import { localiseNumber } from '../lib/format';

interface OfflineIndicatorProps {
  className?: string;
}

/**
 * Non-intrusive header indicator that monitors `navigator.onLine` (and
 * browser `online` / `offline` events) plus the Battery Status API while
 * offline. Renders nothing while connected, and surfaces a compact link to
 * TikaBot (with a low-battery warning icon when critically low) when offline.
 */
export function OfflineIndicator({ className = '' }: OfflineIndicatorProps) {
  const online = useOnlineStatus();
  const battery = useBatteryStatus({ enabled: !online });
  const inRouter = useInRouterContext();
  const { t, language } = useI18n();
  const isBangla = language === 'bn';

  if (online) return null;

  const showBatteryWarning = battery.isCriticallyLow && battery.percent !== null;
  const percentText =
    battery.percent !== null ? localiseNumber(battery.percent, language) : '';

  const fullLabel = showBatteryWarning
    ? t('common.offline.assistantBatteryLow', percentText)
    : t('common.offline.assistantActive');
  const compactLabel = t('common.offline.assistantBadge');
  const batteryLabel = showBatteryWarning
    ? t('common.offline.batteryLowLabel', percentText)
    : undefined;

  const toneClasses = showBatteryWarning
    ? 'border-red-300/90 bg-red-50 text-red-900 hover:bg-red-100 dark:border-red-700/80 dark:bg-red-950/70 dark:text-red-100 dark:hover:bg-red-950/90'
    : 'border-amber-300/80 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-950/90';

  const classes = [
    'animate-fade-in inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors',
    toneClasses,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span
        className={`hidden sm:inline lg:hidden xl:inline ${isBangla ? 'font-bangla' : ''}`}
      >
        {compactLabel}
      </span>
      {showBatteryWarning && (
        <span
          data-testid="offline-battery-warning"
          aria-label={batteryLabel}
          title={batteryLabel}
          className="inline-flex items-center gap-1 border-l border-current/25 pl-1.5 font-mono text-[11px] font-bold tabular-nums"
        >
          <BatteryWarning className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>{percentText}%</span>
        </span>
      )}
    </>
  );

  const fallbackHref = `${(import.meta.env.BASE_URL ?? '/').replace(/\/$/, '')}/tikabot`;

  return (
    <>
      <span role="status" aria-live="polite" className="sr-only">
        {fullLabel}
      </span>
      {inRouter ? (
        <Link
          to="/tikabot"
          data-testid="offline-indicator"
          aria-label={fullLabel}
          title={fullLabel}
          className={classes}
        >
          {content}
        </Link>
      ) : (
        <a
          href={fallbackHref}
          data-testid="offline-indicator"
          aria-label={fullLabel}
          title={fullLabel}
          className={classes}
        >
          {content}
        </a>
      )}
    </>
  );
}

export default OfflineIndicator;
