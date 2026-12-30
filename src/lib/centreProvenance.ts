import type { VaccinationCentre } from '../data/vaccinationCentres';

export type CentreVerificationStatus =
  | 'unverified'
  | 'source_checked'
  | 'partner_verified'
  | 'dghs_listed';

export interface CentreProvenanceInfo {
  status: CentreVerificationStatus;
  independentlyVerified: boolean;
  labelKey:
    | 'centres.provenance.partnerVerified'
    | 'centres.provenance.dghsListed'
    | 'centres.provenance.directoryListed'
    | 'centres.unverified';
  source: string | null;
  lastVerifiedAt: string | null;
  facilityCode: string | null;
}

/**
 * Classifies a centre entry conservatively.
 *
 * Legacy directory entries marked `verified: true` without an explicit
 * verification audit trail (`facilityCode` or `verificationStatus` +
 * `lastVerifiedAt` + `verificationSource`) are reported honestly as
 * **Directory listed** rather than independently verified.
 */
export function getCentreProvenance(centre: VaccinationCentre): CentreProvenanceInfo {
  const explicitSource = centre.verificationSource?.trim() || null;
  const lastVerifiedAt = centre.lastVerifiedAt?.trim() || null;
  const facilityCode = centre.facilityCode?.trim() || null;

  if (
    centre.verificationStatus === 'partner_verified' &&
    lastVerifiedAt !== null &&
    explicitSource !== null
  ) {
    return {
      status: 'partner_verified',
      independentlyVerified: true,
      labelKey: 'centres.provenance.partnerVerified',
      source: explicitSource,
      lastVerifiedAt,
      facilityCode,
    };
  }

  if (
    centre.verificationStatus === 'dghs_listed' &&
    facilityCode !== null &&
    lastVerifiedAt !== null
  ) {
    return {
      status: 'dghs_listed',
      independentlyVerified: true,
      labelKey: 'centres.provenance.dghsListed',
      source: explicitSource ?? (centre.source || 'DGHS'),
      lastVerifiedAt,
      facilityCode,
    };
  }

  if (centre.verificationStatus === 'unverified') {
    return {
      status: 'unverified',
      independentlyVerified: false,
      labelKey: 'centres.unverified',
      source: centre.source?.trim() || null,
      lastVerifiedAt,
      facilityCode,
    };
  }

  if (centre.source?.trim()) {
    return {
      status: 'source_checked',
      independentlyVerified: false,
      labelKey: 'centres.provenance.directoryListed',
      source: centre.source.trim(),
      lastVerifiedAt: centre.lastUpdated?.trim() || null,
      facilityCode,
    };
  }

  return {
    status: 'unverified',
    independentlyVerified: false,
    labelKey: 'centres.unverified',
    source: null,
    lastVerifiedAt: null,
    facilityCode,
  };
}

export function isCentreIndependentlyVerified(centre: VaccinationCentre): boolean {
  return getCentreProvenance(centre).independentlyVerified;
}
