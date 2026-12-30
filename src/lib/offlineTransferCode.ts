/**
 * Zero-Internet Device-to-Device Transfer Code (Checksummed)
 *
 * Allows a mother, father, or grandmother to transfer a child's vaccination timeline
 * between two phones via copy/paste (SMS/WhatsApp/Bluetooth) with zero cloud account,
 * zero server storage, and built-in SHA-256 integrity verification.
 */

import type { Profile } from '../types';
import { sha256Hex } from './sha256';

const PREFIX = 'TTX1:';

interface CompactTransferPayload {
  v: 1;
  name: string;
  dob: string;
  gender: Profile['gender'];
  events: Array<{
    vid: string;
    dn: number | null;
    dt: string;
    c: string;
  }>;
}

export interface DecodedTransferResult {
  ok: true;
  profile: Profile;
}

export interface DecodedTransferError {
  ok: false;
  reason: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const rem = padded.length % 4;
  const full = rem === 0 ? padded : padded + '='.repeat(4 - rem);
  const binary = atob(full);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeOfflineTransferCode(profile: Profile): string {
  const payload: CompactTransferPayload = {
    v: 1,
    name: (profile.name || 'Child').slice(0, 60),
    dob: profile.dateOfBirth,
    gender: profile.gender ?? 'other',
    events: (profile.events ?? []).slice(-40).map((e) => ({
      vid: e.vaccineId,
      dn: e.doseNumber,
      dt: e.date,
      c: (e.centre || '').slice(0, 40),
    })),
  };
  const json = JSON.stringify(payload);
  const body = toBase64Url(json);
  const checksum = sha256Hex(json).slice(0, 8);
  return `${PREFIX}${checksum}:${body}`;
}

export function decodeOfflineTransferCode(raw: string): DecodedTransferResult | DecodedTransferError {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(PREFIX)) {
    return { ok: false, reason: 'Invalid code prefix (expected TTX1:).' };
  }
  const rest = trimmed.slice(PREFIX.length);
  const sep = rest.indexOf(':');
  if (sep !== 8) {
    return { ok: false, reason: 'Malformed checksum header.' };
  }
  const expectedChecksum = rest.slice(0, 8).toLowerCase();
  const body = rest.slice(9);

  let json: string;
  try {
    json = fromBase64Url(body);
  } catch {
    return { ok: false, reason: 'Transfer code could not be decoded.' };
  }

  const actualChecksum = sha256Hex(json).slice(0, 8).toLowerCase();
  if (actualChecksum !== expectedChecksum) {
    return { ok: false, reason: 'Checksum mismatch — transfer code appears altered or truncated.' };
  }

  let parsed: CompactTransferPayload;
  try {
    parsed = JSON.parse(json) as CompactTransferPayload;
  } catch {
    return { ok: false, reason: 'Corrupted JSON payload.' };
  }

  if (parsed.v !== 1 || typeof parsed.name !== 'string' || typeof parsed.dob !== 'string' || !Array.isArray(parsed.events)) {
    return { ok: false, reason: 'Unsupported transfer format.' };
  }

  const newId = `xfer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();

  const profile: Profile = {
    id: newId,
    name: parsed.name.slice(0, 60),
    dateOfBirth: parsed.dob,
    gender: parsed.gender,
    records: {},
    events: parsed.events
      .filter((e) => e && typeof e.vid === 'string' && typeof e.dt === 'string')
      .map((e, idx) => ({
        id: `${newId}-ev-${idx}`,
        profileId: newId,
        vaccineId: e.vid,
        scheduleVersion: 'bd-epi-2025',
        seriesId: `${e.vid}-routine`,
        doseNumber: typeof e.dn === 'number' ? e.dn : null,
        scheduledDoseId: `${e.vid}#${e.dn ?? 1}`,
        date: e.dt,
        createdAt: nowIso,
        centre: typeof e.c === 'string' ? e.c : '',
        provenance: 'import',
      })),
  };

  return { ok: true, profile };
}
