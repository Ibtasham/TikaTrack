/**
 * Local Privacy & Data-Export Audit Log
 *
 * Append-only, device-local record of non-PII privacy/export actions (e.g., backup
 * exported, SHA-256 verified, FHIR R4 bundle downloaded, DHIS2 CSV exported, data reset).
 * Strictly caps stored entries at 50 and never persists child names, phones, or clinical notes.
 */

export type PrivacyAuditAction =
  | 'backup_exported'
  | 'backup_verified'
  | 'fhir_exported'
  | 'dhis2_exported'
  | 'wallet_card_printed'
  | 'data_erased';

export interface PrivacyAuditEntry {
  id: string;
  action: PrivacyAuditAction;
  timestampIso: string;
  summary: string;
  recordCount?: number;
}

const STORAGE_KEY = 'tikatrack_privacy_audit_log_v1';
const MAX_ENTRIES = 50;

export function loadPrivacyAuditLog(): PrivacyAuditEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PrivacyAuditEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.action === 'string' &&
        typeof item.timestampIso === 'string' &&
        typeof item.summary === 'string'
    );
  } catch {
    return [];
  }
}

export function appendPrivacyAuditEvent(
  action: PrivacyAuditAction,
  summary: string,
  recordCount?: number
): PrivacyAuditEntry | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const entry: PrivacyAuditEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      action,
      timestampIso: new Date().toISOString(),
      summary: summary.slice(0, 140),
      ...(typeof recordCount === 'number' && Number.isFinite(recordCount)
        ? { recordCount: Math.max(0, Math.round(recordCount)) }
        : {}),
    };
    const next = [entry, ...loadPrivacyAuditLog()].slice(0, MAX_ENTRIES);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return entry;
  } catch {
    return null;
  }
}

export function clearPrivacyAuditLog(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage unavailability
  }
}
