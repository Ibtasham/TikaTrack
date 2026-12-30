import { describe, expect, it } from 'vitest';
import {
  canRolePerformAction,
  generateIssuerKeyPair,
  signDoseAttestation,
  verifyDoseAttestation,
  type DoseAttestationPayload,
} from '../lib/issuerSigning';

const samplePayload: DoseAttestationPayload = {
  id: 'att-1',
  issuerId: 'clinic-demo-01',
  organizationName: 'Community Pilot Clinic',
  childRef: 'ref-hash-001',
  vaccineId: 'bcg',
  doseNumber: 1,
  administeredDate: '2026-02-10',
  batchNumber: 'B-9941',
  facilityCode: 'DGHS-1001',
  signerLabel: 'Nurse Karim',
  signedAt: '2026-02-10T11:30:00.000Z',
};

describe('issuerSigning (ECDSA P-256 attestations & RBAC)', () => {
  it('signs and verifies an intact dose attestation and rejects tampering or revocation', async () => {
    const pair = await generateIssuerKeyPair('clinic-demo-01', 'Community Pilot Clinic');
    const signed = await signDoseAttestation(pair, samplePayload);

    const validResult = await verifyDoseAttestation(signed);
    expect(validResult.valid).toBe(true);

    const tampered = {
      ...signed,
      payload: { ...signed.payload, administeredDate: '2026-02-11' },
    };
    const tamperedResult = await verifyDoseAttestation(tampered);
    expect(tamperedResult.valid).toBe(false);

    const revokedResult = await verifyDoseAttestation(signed, new Set([samplePayload.id]));
    expect(revokedResult.valid).toBe(false);
    expect(revokedResult.reason).toMatch(/revoked/i);
  });

  it('enforces least-privilege role capabilities for partner workflows', () => {
    expect(canRolePerformAction('viewer', 'view_cohort')).toBe(true);
    expect(canRolePerformAction('viewer', 'verify_dose')).toBe(false);
    expect(canRolePerformAction('viewer', 'log_outreach')).toBe(false);
    expect(canRolePerformAction('chw', 'log_outreach')).toBe(true);
    expect(canRolePerformAction('chw', 'verify_dose')).toBe(false);
    expect(canRolePerformAction('clinician', 'verify_dose')).toBe(true);
    expect(canRolePerformAction('clinician', 'manage_members')).toBe(false);
    expect(canRolePerformAction('org_admin', 'manage_members')).toBe(true);
  });
});
