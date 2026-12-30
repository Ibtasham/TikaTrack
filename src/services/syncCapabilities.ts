/**
 * Independent cloud adapter status tracking.
 *
 * Ensures that an unconfigured backend (for example, Cloud SQL disabled on a
 * static host or Firebase-only deployment) never drags a healthy Firestore sync
 * session into an error state.
 */

export type AdapterState = 'idle' | 'syncing' | 'synced' | 'unavailable' | 'error';

export type AggregateSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface SyncAdapterStatus {
  firestore: AdapterState;
  cloudSql: AdapterState;
}

export const INITIAL_ADAPTER_STATUS: SyncAdapterStatus = {
  firestore: 'idle',
  cloudSql: 'idle',
};

/**
 * Classifies errors from optional `/api/family/*` calls so static hosts (404,
 * 405), unconfigured servers (501, 503), and missing endpoints gracefully mark
 * Cloud SQL as `unavailable` instead of failing the whole sync cycle.
 */
export function isUnavailableCloudSqlError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/\b(404|405|501|503)\b/.test(message)) return true;
  if (/not configured|ECONNREFUSED|Cloud SQL sync session failed \(500\)/i.test(message)) {
    return true;
  }
  return false;
}

/**
 * Reduces independent adapter states into one concise status badge for the UI.
 *
 * - If any adapter is actively syncing -> `syncing`.
 * - If at least one adapter succeeded (`synced`) -> `synced`.
 * - If at least one adapter truly errored and none succeeded -> `error`.
 * - Otherwise (all idle or unavailable) -> `idle`.
 */
export function aggregateSyncStatus(status: SyncAdapterStatus): AggregateSyncStatus {
  const values: AdapterState[] = [status.firestore, status.cloudSql];
  if (values.includes('syncing')) return 'syncing';
  if (values.includes('synced')) return 'synced';
  if (values.includes('error')) return 'error';
  return 'idle';
}
