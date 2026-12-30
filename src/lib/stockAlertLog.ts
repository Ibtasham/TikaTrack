/**
 * Device-Local Facility Stock & Cold-Chain Readiness Alert Log
 *
 * Allows clinic partners and outreach coordinators to log local antigen availability
 * and cold-chain holds so families aren't sent on wasted trips (a top WHO MOV driver).
 *
 * HONESTY NOTICE: Local-only operational prototype. Does NOT connect to live DGHS
 * e-MIS or national vaccine inventory systems.
 */

export type StockAlertStatus = 'in_stock' | 'low_stock' | 'stocked_out' | 'cold_chain_hold';

export interface StockAlertEntry {
  id: string;
  facilityLabel: string;
  antigenCode: string;
  status: StockAlertStatus;
  alternateCentreNote: string;
  updatedAtIso: string;
}

const STORAGE_KEY = 'tikatrack_local_stock_alerts_v1';

export const ANTIGEN_OPTIONS = [
  'BCG',
  'Pentavalent',
  'PCV',
  'OPV / fIPV',
  'MR',
  'TT / Td',
  'Rotavirus (optional)',
  'Typhoid / TCV',
] as const;

export function loadStockAlerts(): StockAlertEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addStockAlert(
  entry: Omit<StockAlertEntry, 'id' | 'updatedAtIso'>
): StockAlertEntry[] {
  const nextItem: StockAlertEntry = {
    id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    facilityLabel: entry.facilityLabel.trim().slice(0, 80) || 'Local Clinic',
    antigenCode: entry.antigenCode,
    status: entry.status,
    alternateCentreNote: entry.alternateCentreNote.trim().slice(0, 120),
    updatedAtIso: new Date().toISOString(),
  };
  const next = [nextItem, ...loadStockAlerts()].slice(0, 30);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
  return next;
}

export function removeStockAlert(id: string): StockAlertEntry[] {
  const next = loadStockAlerts().filter((a) => a.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
  return next;
}

export function summarizeStockReadiness(alerts: readonly StockAlertEntry[]): {
  total: number;
  criticalCount: number;
  lowStockCount: number;
  inStockCount: number;
} {
  return {
    total: alerts.length,
    criticalCount: alerts.filter((a) => a.status === 'stocked_out' || a.status === 'cold_chain_hold').length,
    lowStockCount: alerts.filter((a) => a.status === 'low_stock').length,
    inStockCount: alerts.filter((a) => a.status === 'in_stock').length,
  };
}
