/**
 * Organization issuer signing for verified-dose attestations (ECDSA P-256).
 *
 * Distinct from self-signed `TIKAPASS3` device passports: an attestation is
 * signed by a clinic or NGO organization key pair so verifiers can check BOTH
 * payload integrity AND which registered issuer countersigned the dose.
 *
 * Note: For institutional/national recognition (DGHS / ministry PKI), the
 * organization public key must be independently registered and governed outside
 * the browser. Private keys in production must remain exclusively server-side.
 */

export interface IssuerKeyPair {
  issuerId: string;
  organizationName: string;
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  createdAt: string;
}

export interface DoseAttestationPayload {
  id: string;
  issuerId: string;
  organizationName: string;
  /** Pseudonymous or hashed reference — avoid embedding unnecessary PII. */
  childRef: string;
  vaccineId: string;
  doseNumber: number | null;
  administeredDate: string;
  batchNumber?: string;
  facilityCode?: string;
  signerLabel: string;
  signedAt: string;
}

export interface SignedDoseAttestation {
  payload: DoseAttestationPayload;
  signatureBase64Url: string;
  algorithm: 'ECDSA-P256-SHA256';
  publicKeyJwk: JsonWebKey;
  revokedAt?: string | null;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(raw: string): Uint8Array<ArrayBuffer> {
  const padded = raw.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(raw.length / 4) * 4, '=');
  const binary = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function canonicalPayloadBytes(payload: DoseAttestationPayload): Uint8Array<ArrayBuffer> {
  const canonical = JSON.stringify({
    id: payload.id,
    issuerId: payload.issuerId,
    organizationName: payload.organizationName,
    childRef: payload.childRef,
    vaccineId: payload.vaccineId,
    doseNumber: payload.doseNumber,
    administeredDate: payload.administeredDate,
    batchNumber: payload.batchNumber ?? '',
    facilityCode: payload.facilityCode ?? '',
    signerLabel: payload.signerLabel,
    signedAt: payload.signedAt,
  });
  const encoded = new TextEncoder().encode(canonical);
  const out = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  out.set(encoded);
  return out;
}

export async function generateIssuerKeyPair(
  issuerId: string,
  organizationName: string,
): Promise<IssuerKeyPair> {
  const pair = await globalThis.crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const publicKeyJwk = await globalThis.crypto.subtle.exportKey('jwk', pair.publicKey);
  const privateKeyJwk = await globalThis.crypto.subtle.exportKey('jwk', pair.privateKey);
  return {
    issuerId: issuerId.trim(),
    organizationName: organizationName.trim(),
    publicKeyJwk,
    privateKeyJwk,
    createdAt: new Date().toISOString(),
  };
}

export async function signDoseAttestation(
  keyPair: IssuerKeyPair,
  payload: DoseAttestationPayload,
): Promise<SignedDoseAttestation> {
  const privateKey = await globalThis.crypto.subtle.importKey(
    'jwk',
    keyPair.privateKeyJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const sigBuf = await globalThis.crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    canonicalPayloadBytes(payload),
  );
  return {
    payload,
    signatureBase64Url: bytesToBase64Url(new Uint8Array(sigBuf)),
    algorithm: 'ECDSA-P256-SHA256',
    publicKeyJwk: keyPair.publicKeyJwk,
    revokedAt: null,
  };
}

export async function verifyDoseAttestation(
  attestation: SignedDoseAttestation,
  revokedIds: ReadonlySet<string> = new Set(),
): Promise<{ valid: boolean; reason?: string }> {
  if (attestation.revokedAt || revokedIds.has(attestation.payload.id)) {
    return { valid: false, reason: 'Attestation has been revoked.' };
  }
  try {
    const publicKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      attestation.publicKeyJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const sigBytes = base64UrlToBytes(attestation.signatureBase64Url);
    const ok = await globalThis.crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      sigBytes,
      canonicalPayloadBytes(attestation.payload),
    );
    return ok ? { valid: true } : { valid: false, reason: 'Invalid cryptographic signature.' };
  } catch (error) {
    return {
      valid: false,
      reason: error instanceof Error ? error.message : 'Signature verification failed.',
    };
  }
}

export type PartnerRole = 'org_admin' | 'clinician' | 'chw' | 'viewer';

export function canRolePerformAction(
  role: PartnerRole,
  action: 'view_cohort' | 'log_outreach' | 'verify_dose' | 'manage_members' | 'export_anonymized',
): boolean {
  switch (action) {
    case 'view_cohort':
      return true;
    case 'log_outreach':
      return role === 'org_admin' || role === 'clinician' || role === 'chw';
    case 'verify_dose':
      return role === 'org_admin' || role === 'clinician';
    case 'export_anonymized':
      return role === 'org_admin' || role === 'clinician' || role === 'viewer';
    case 'manage_members':
      return role === 'org_admin';
    default:
      return false;
  }
}
