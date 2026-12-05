import { useEffect, useState } from 'react';

export const CRITICAL_BATTERY_THRESHOLD = 0.15;

export interface BatteryManagerLike extends EventTarget {
  charging: boolean;
  chargingTime?: number;
  dischargingTime?: number;
  level: number;
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
}

export interface BatteryStatusState {
  supported: boolean;
  level: number | null;
  percent: number | null;
  charging: boolean;
  isCriticallyLow: boolean;
}

export interface UseBatteryStatusOptions {
  /** Only monitor battery when `enabled` is true (defaults to `true`). */
  enabled?: boolean;
  /** Fraction `0..1` at or below which battery is considered critically low (default `0.15`). */
  criticalThreshold?: number;
}

const DEFAULT_BATTERY_STATE: BatteryStatusState = {
  supported: false,
  level: null,
  percent: null,
  charging: false,
  isCriticallyLow: false,
};

function readBatterySnapshot(
  battery: BatteryManagerLike,
  criticalThreshold: number,
): BatteryStatusState {
  const rawLevel = Number(battery.level);
  const hasValidLevel = Number.isFinite(rawLevel);
  const level = hasValidLevel ? Math.max(0, Math.min(1, rawLevel)) : null;
  const percent = level !== null ? Math.round(level * 100) : null;
  const charging = Boolean(battery.charging);
  const isCriticallyLow = level !== null && !charging && level <= criticalThreshold;

  return {
    supported: true,
    level,
    percent,
    charging,
    isCriticallyLow,
  };
}

/**
 * Monitors the browser Battery Status API (`navigator.getBattery()`) when
 * supported, gracefully returning `supported: false` otherwise.
 */
export function useBatteryStatus(
  options: UseBatteryStatusOptions = {},
): BatteryStatusState {
  const { enabled = true, criticalThreshold = CRITICAL_BATTERY_THRESHOLD } = options;
  const [state, setState] = useState<BatteryStatusState>(DEFAULT_BATTERY_STATE);

  useEffect(() => {
    if (!enabled) {
      setState(DEFAULT_BATTERY_STATE);
      return;
    }

    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithBattery) : undefined;
    if (!nav || typeof nav.getBattery !== 'function') {
      setState(DEFAULT_BATTERY_STATE);
      return;
    }

    let cancelled = false;
    let manager: BatteryManagerLike | null = null;

    const sync = () => {
      if (cancelled || !manager) return;
      setState(readBatterySnapshot(manager, criticalThreshold));
    };

    void Promise.resolve(nav.getBattery())
      .then((battery) => {
        if (cancelled || !battery) return;
        manager = battery;
        sync();
        battery.addEventListener?.('levelchange', sync);
        battery.addEventListener?.('chargingchange', sync);
      })
      .catch(() => {
        if (!cancelled) {
          setState(DEFAULT_BATTERY_STATE);
        }
      });

    return () => {
      cancelled = true;
      if (manager) {
        manager.removeEventListener?.('levelchange', sync);
        manager.removeEventListener?.('chargingchange', sync);
      }
    };
  }, [enabled, criticalThreshold]);

  return state;
}
