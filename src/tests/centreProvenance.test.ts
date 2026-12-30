import { describe, expect, it } from 'vitest';
import { vaccinationCentres, type VaccinationCentre } from '../data/vaccinationCentres';
import { getCentreProvenance, isCentreIndependentlyVerified } from '../lib/centreProvenance';

function makeCentre(overrides: Partial<VaccinationCentre>): VaccinationCentre {
  return {
    id: 'test-c',
    name: { en: 'Test Centre', bn: 'টেস্ট কেন্দ্র' },
    division: 'Dhaka',
    district: 'Dhaka',
    type: 'government',
    address: { en: '123 Road', bn: '১২৩ রোড' },
    services: ['BCG'],
    workingHours: { en: '9–2', bn: '৯–২' },
    phone: [],
    coordinates: { lat: 23.81, lng: 90.41 },
    verified: true,
    source: 'Public directory',
    lastUpdated: '2026-01-01',
    ...overrides,
  };
}

describe('centreProvenance (honest verification audit labels)', () => {
  it('classifies legacy verified:true entries without audit metadata as directory listed', () => {
    const legacy = makeCentre({ verified: true, source: 'DGHS list' });
    const info = getCentreProvenance(legacy);
    expect(info.status).toBe('source_checked');
    expect(info.independentlyVerified).toBe(false);
    expect(info.labelKey).toBe('centres.provenance.directoryListed');
  });

  it('recognizes partner_verified only when both verificationSource and lastVerifiedAt are present', () => {
    const incomplete = makeCentre({ verificationStatus: 'partner_verified', lastVerifiedAt: '2026-05-01' });
    expect(isCentreIndependentlyVerified(incomplete)).toBe(false);

    const complete = makeCentre({
      verificationStatus: 'partner_verified',
      verificationSource: 'Signed partner onboarding agreement',
      lastVerifiedAt: '2026-05-01',
    });
    expect(isCentreIndependentlyVerified(complete)).toBe(true);
    expect(getCentreProvenance(complete).status).toBe('partner_verified');
  });

  it('recognizes dghs_listed only when facilityCode and lastVerifiedAt are present', () => {
    const complete = makeCentre({
      verificationStatus: 'dghs_listed',
      facilityCode: 'DGHS-00123',
      lastVerifiedAt: '2026-05-01',
    });
    expect(isCentreIndependentlyVerified(complete)).toBe(true);
    expect(getCentreProvenance(complete).status).toBe('dghs_listed');
  });

  it('ensures no bundled directory centre claims independent verification without audit metadata', () => {
    for (const centre of vaccinationCentres) {
      const info = getCentreProvenance(centre);
      if (info.independentlyVerified) {
        expect(Boolean(centre.lastVerifiedAt?.trim())).toBe(true);
        expect(Boolean(centre.verificationSource?.trim() || centre.facilityCode?.trim())).toBe(true);
      }
    }
  });
});
