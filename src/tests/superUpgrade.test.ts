import { beforeEach, describe, expect, it } from 'vitest';

import { allVaccinationCentres } from '../data/vaccinationCentres';
import {
  filterCentresByShift,
  getShiftCounts,
  hasEveningHours,
  hasFridayOrWeekendHours,
} from '../lib/centreHours';
import {
  COUNTRY_SCHEDULE_PACKS,
  estimateReplicationCost,
  getCountryPack,
} from '../lib/countrySchedulePacks';
import {
  computeMovSummary,
  computeSeriesDropoffFunnel,
  createDemoMovObservations,
  createDemoSeriesFunnel,
} from '../lib/movAnalytics';
import {
  appendPrivacyAuditEvent,
  clearPrivacyAuditLog,
  loadPrivacyAuditLog,
} from '../lib/privacyAuditLog';

describe('Wave 4 (12.4.0-super) upgrades', () => {
  describe('countrySchedulePacks', () => {
    it('provides 5 distinct country packs with only BD marked active', () => {
      const ids = new Set(COUNTRY_SCHEDULE_PACKS.map((p) => p.id));
      expect(COUNTRY_SCHEDULE_PACKS).toHaveLength(5);
      expect(ids.size).toBe(5);

      const active = COUNTRY_SCHEDULE_PACKS.filter((p) => p.liveDosingAllowed);
      expect(active.map((p) => p.id)).toEqual(['bd-epi']);
      for (const p of COUNTRY_SCHEDULE_PACKS) {
        if (p.id !== 'bd-epi') {
          expect(p.approvalStatus).toBe('ILLUSTRATIVE_BLUEPRINT_ONLY');
        }
      }
    });

    it('estimates localization & messaging cost envelopes transparently', () => {
      const bd = estimateReplicationCost('bd-epi', 50000, 12, 1.5);
      const ke = estimateReplicationCost('ke-kepi', 50000, 12, 1.5);
      expect(bd.engineeringLocalizationUsd).toBe(0);
      expect(bd.clinicalGovernanceReviewUsd).toBe(0);
      expect(ke.engineeringLocalizationUsd).toBeGreaterThan(0);
      expect(ke.clinicalGovernanceReviewUsd).toBeGreaterThan(0);
      expect(ke.messagingCostUsd).toBeLessThan(bd.messagingCostUsd);
      expect(getCountryPack('ke-kepi').smsEncoding).toBe('GSM-7');
    });
  });

  describe('movAnalytics', () => {
    it('separates synthetic demo records from real local records strictly', () => {
      const demoObs = createDemoMovObservations();
      const demoSummary = computeMovSummary(demoObs, 'demo_synthetic');
      const realSummary = computeMovSummary(demoObs, 'real_local');

      expect(demoSummary.totalEligibleVisits).toBe(600);
      expect(demoSummary.totalMissedOpportunities).toBe(116);
      expect(demoSummary.movRatePct).toBeCloseTo(19.3, 1);
      expect(demoSummary.recoveryRatePct).toBeCloseTo(56.0, 1);

      expect(realSummary.totalEligibleVisits).toBe(0);
      expect(realSummary.movRatePct).toBeNull();
      expect(realSummary.recoveryRatePct).toBeNull();
    });

    it('handles zero-denominator funnel safely and computes drop-off percentages', () => {
      const empty = computeSeriesDropoffFunnel([
        { stageId: 'a', labelEn: 'A', labelBn: 'ক', completedCount: 0 },
        { stageId: 'b', labelEn: 'B', labelBn: 'খ', completedCount: 0 },
      ]);
      expect(empty[0].retentionPct).toBe(0);
      expect(empty[1].dropoffFromPrevPct).toBe(0);

      const funnel = createDemoSeriesFunnel();
      expect(funnel[0].retentionPct).toBe(100);
      expect(funnel[funnel.length - 1].completedCount).toBe(162);
      expect(funnel[funnel.length - 1].retentionPct).toBeCloseTo(67.5, 1);
    });
  });

  describe('centreHours', () => {
    it('detects evening & Friday-open clinics and excludes morning-only/closed-Friday clinics', () => {
      const umch = allVaccinationCentres.find((c) => c.id === 'umch-dhaka');
      const dghs = allVaccinationCentres.find((c) => c.id === 'epi-dghs-mohakhali');

      expect(umch).toBeDefined();
      expect(dghs).toBeDefined();
      if (umch) {
        expect(hasEveningHours(umch)).toBe(true);
        expect(hasFridayOrWeekendHours(umch)).toBe(true);
      }
      if (dghs) {
        expect(hasEveningHours(dghs)).toBe(false);
        expect(hasFridayOrWeekendHours(dghs)).toBe(false);
      }

      const counts = getShiftCounts(allVaccinationCentres);
      expect(counts.all).toBe(allVaccinationCentres.length);
      expect(filterCentresByShift(allVaccinationCentres, 'evening')).toHaveLength(counts.evening);
      expect(filterCentresByShift(allVaccinationCentres, 'weekend')).toHaveLength(counts.weekend);
    });

    it('handles centres without workingHours gracefully', () => {
      const stub = {
        ...allVaccinationCentres[0],
        id: 'stub-no-hours',
        workingHours: undefined,
      };
      expect(hasEveningHours(stub)).toBe(false);
      expect(hasFridayOrWeekendHours(stub)).toBe(false);
    });
  });

  describe('privacyAuditLog', () => {
    beforeEach(() => {
      clearPrivacyAuditLog();
    });

    it('appends events, caps storage at 50 entries, and clears cleanly', () => {
      for (let i = 0; i < 60; i += 1) {
        appendPrivacyAuditEvent('backup_exported', `Export #${i}`, i);
      }
      const log = loadPrivacyAuditLog();
      expect(log).toHaveLength(50);
      expect(log[0].summary).toBe('Export #59');

      clearPrivacyAuditLog();
      expect(loadPrivacyAuditLog()).toHaveLength(0);
    });
  });
});
