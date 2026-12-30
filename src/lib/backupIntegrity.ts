/* ---------------------------------------------------------------------------
 * Tamper-evident backup checksums & browser storage usage breakdown.
 *
 * Uses TikaTrack's portable FIPS 180-4 `sha256Hex` so verification works
 * identically over plain HTTP (clinic LAN / offline USB) and HTTPS.
 * ------------------------------------------------------------------------- */
import type { Profile } from '../types';
import { buildExport } from './profileStore';
import { sha256Hex } from './sha256';
import { STORAGE_PREFIX } from './storage';

export interface VerifiedBackupEnvelope {
  integrity: {
    algorithm: 'SHA-256';
    checksum: string;
    signedAt: string;
    profileCount: number;
    doseCount: number;
  };
  payload: ReturnType<typeof buildExport>;
}

export interface BackupVerificationResult {
  valid: boolean;
  hasChecksum: boolean;
  expectedChecksum?: string;
  actualChecksum?: string;
  profileCount: number;
  doseCount: number;
  reason?: string;
  rawPayloadJson: string;
}

export interface StorageNamespaceEntry {
  key: string;
  label: string;
  bytes: number;
}

/** Deterministic key-sorted JSON serializer for stable SHA-256 digests. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

export function createVerifiedBackupEnvelope(profiles: Profile[]): VerifiedBackupEnvelope {
  const payload = buildExport(profiles);
  const checksum = sha256Hex(canonicalJson(payload));
  const doseCount = profiles.reduce((sum, p) => sum + (p.events?.length ?? 0), 0);

  return {
    integrity: {
      algorithm: 'SHA-256',
      checksum,
      signedAt: new Date().toISOString(),
      profileCount: profiles.length,
      doseCount,
    },
    payload,
  };
}

export function verifyBackupText(rawText: string): BackupVerificationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      valid: false,
      hasChecksum: false,
      profileCount: 0,
      doseCount: 0,
      reason: 'File is not valid JSON (it may be truncated or corrupted).',
      rawPayloadJson: rawText,
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      valid: false,
      hasChecksum: false,
      profileCount: 0,
      doseCount: 0,
      reason: 'Unexpected backup structure.',
      rawPayloadJson: rawText,
    };
  }

  const record = parsed as Record<string, unknown>;

  // Signed v3+ verified envelope
  if (record.integrity && typeof record.integrity === 'object' && record.payload) {
    const integrity = record.integrity as Record<string, unknown>;
    const expected = typeof integrity.checksum === 'string' ? integrity.checksum : '';
    const actual = sha256Hex(canonicalJson(record.payload));
    const payloadObj = record.payload as { profiles?: Array<{ events?: unknown[] }> };
    const profilesArr = Array.isArray(payloadObj.profiles) ? payloadObj.profiles : [];
    const doseCount = profilesArr.reduce(
      (sum, p) => sum + (Array.isArray(p?.events) ? p.events.length : 0),
      0,
    );

    if (!expected || expected !== actual) {
      return {
        valid: false,
        hasChecksum: true,
        expectedChecksum: expected,
        actualChecksum: actual,
        profileCount: profilesArr.length,
        doseCount,
        reason: 'SHA-256 checksum mismatch — the backup file appears modified or corrupted.',
        rawPayloadJson: JSON.stringify(record.payload),
      };
    }

    return {
      valid: true,
      hasChecksum: true,
      expectedChecksum: expected,
      actualChecksum: actual,
      profileCount: profilesArr.length,
      doseCount,
      rawPayloadJson: JSON.stringify(record.payload),
    };
  }

  // Legacy unsigned backup envelope (still valid, transparently disclosed)
  const profilesArr = Array.isArray(record.profiles) ? (record.profiles as Array<{ events?: unknown[] }>) : [];
  if (profilesArr.length > 0 || Array.isArray(record.profiles)) {
    const doseCount = profilesArr.reduce(
      (sum, p) => sum + (Array.isArray(p?.events) ? p.events.length : 0),
      0,
    );
    return {
      valid: true,
      hasChecksum: false,
      profileCount: profilesArr.length,
      doseCount,
      rawPayloadJson: rawText,
    };
  }

  return {
    valid: false,
    hasChecksum: false,
    profileCount: 0,
    doseCount: 0,
    reason: 'No TikaTrack profiles array found in file.',
    rawPayloadJson: rawText,
  };
}

export function measureLocalStorageBreakdown(): {
  totalBytes: number;
  quotaEstimateBytes: number;
  entries: StorageNamespaceEntry[];
} {
  const quotaEstimateBytes = 5 * 1024 * 1024; // Typical conservative 5 MB localStorage budget
  if (typeof window === 'undefined') {
    return { totalBytes: 0, quotaEstimateBytes, entries: [] };
  }

  try {
    const entries: StorageNamespaceEntry[] = [];
    let totalBytes = 0;

    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (!key.startsWith(STORAGE_PREFIX) && !key.startsWith('tikatrack')) continue;
      const val = window.localStorage.getItem(key) ?? '';
      const bytes = (key.length + val.length) * 2; // UTF-16 estimate
      totalBytes += bytes;
      const cleanLabel = key.replace(/^tikatrack\.?/, '').slice(0, 40) || key;
      entries.push({ key, label: cleanLabel, bytes });
    }

    entries.sort((a, b) => b.bytes - a.bytes);
    return { totalBytes, quotaEstimateBytes, entries: entries.slice(0, 10) };
  } catch {
    return { totalBytes: 0, quotaEstimateBytes, entries: [] };
  }
}
