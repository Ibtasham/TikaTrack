import { describe, expect, it } from 'vitest';
import {
  aggregateSyncStatus,
  INITIAL_ADAPTER_STATUS,
  isUnavailableCloudSqlError,
} from '../services/syncCapabilities';

describe('syncCapabilities (decoupled Firestore & Cloud SQL sync)', () => {
  it('classifies unconfigured or static-host Cloud SQL errors as unavailable', () => {
    expect(isUnavailableCloudSqlError(new Error('HTTP 404 Not Found'))).toBe(true);
    expect(isUnavailableCloudSqlError(new Error('405 Method Not Allowed'))).toBe(true);
    expect(isUnavailableCloudSqlError(new Error('503 Service Unavailable'))).toBe(true);
    expect(isUnavailableCloudSqlError(new Error('Cloud SQL is not configured on this server'))).toBe(true);
    expect(isUnavailableCloudSqlError(new Error('connect ECONNREFUSED 127.0.0.1:5432'))).toBe(true);
    expect(isUnavailableCloudSqlError(new Error('Cloud SQL sync session failed (500)'))).toBe(true);
  });

  it('does not swallow genuine auth or permission errors as unavailable', () => {
    expect(isUnavailableCloudSqlError(new Error('401 Unauthorized'))).toBe(false);
    expect(isUnavailableCloudSqlError(new Error('Firebase permission-denied'))).toBe(false);
  });

  it('keeps aggregate sync status healthy when Firestore succeeds and Cloud SQL is unavailable', () => {
    expect(aggregateSyncStatus(INITIAL_ADAPTER_STATUS)).toBe('idle');
    expect(aggregateSyncStatus({ firestore: 'synced', cloudSql: 'unavailable' })).toBe('synced');
    expect(aggregateSyncStatus({ firestore: 'syncing', cloudSql: 'unavailable' })).toBe('syncing');
    expect(aggregateSyncStatus({ firestore: 'unavailable', cloudSql: 'unavailable' })).toBe('idle');
    expect(aggregateSyncStatus({ firestore: 'error', cloudSql: 'unavailable' })).toBe('error');
    expect(aggregateSyncStatus({ firestore: 'error', cloudSql: 'synced' })).toBe('synced');
  });
});
