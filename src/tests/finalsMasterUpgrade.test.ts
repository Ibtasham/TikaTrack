import { beforeEach, describe, expect, it } from 'vitest';

import { buildDisplacementReferralSlip } from '../lib/displacementReferral';
import { HULT_RUBRIC_CRITERIA, JUDGE_DEFENSE_QUESTIONS } from '../lib/judgeRubric';
import { computeRmgWorkplacePlan, DEFAULT_RMG_INPUTS } from '../lib/rmgWorkplaceModel';
import {
  addStockAlert,
  loadStockAlerts,
  removeStockAlert,
  summarizeStockReadiness,
} from '../lib/stockAlertLog';
import type { Profile } from '../types';

const SAMPLE_PROFILE: Profile = {
  id: 'child-test-001',
  name: 'Rafi Ahmed',
  dateOfBirth: '2025-11-01',
  gender: 'male',
  records: {},
  events: [
    {
      id: 'evt-bcg-1',
      profileId: 'child-test-001',
      vaccineId: 'bcg',
      scheduleVersion: 'bd-epi-2025',
      seriesId: 'bcg-routine',
      doseNumber: 1,
      scheduledDoseId: 'bcg#1@0d',
      date: '2025-11-02',
      createdAt: '2025-11-02T09:00:00Z',
      centre: 'Ward 7 Clinic',
      provenance: 'manual',
    },
  ],
};

describe('Wave 5 (12.5.0-finals-master) upgrades', () => {
  describe('displacementReferral', () => {
    it('generates opaque reference code and omits child name by default', () => {
      const slip = buildDisplacementReferralSlip(SAMPLE_PROFILE, {
        reason: 'monsoon_flood',
        destinationArea: 'Gazipur Shelter 2',
        surrogateAuthorized: true,
        includeChildFirstName: false,
        preferredLanguage: 'en',
      });

      expect(slip.referenceCode).toMatch(/^TT-REF-[A-F0-9]{8}$/);
      expect(slip.displayLabel).toBe(slip.referenceCode);
      expect(slip.completedCount).toBe(1);
      expect(slip.shareTextEn).not.toContain('Rafi');
      expect(slip.shareTextEn).toContain('Relative authorized');
      expect(slip.shareTextBn).toContain('১৬২৬৩');
    });

    it('includes only first name when caregiver explicitly opts in', () => {
      const slip = buildDisplacementReferralSlip(SAMPLE_PROFILE, {
        reason: 'surrogate_caregiver',
        destinationArea: '',
        surrogateAuthorized: false,
        includeChildFirstName: true,
        preferredLanguage: 'bn',
      });
      expect(slip.displayLabel).toBe('Rafi');
      expect(slip.shareTextEn).toContain('Rafi');
    });
  });

  describe('rmgWorkplaceModel', () => {
    it('computes illustrative RMG cost-per-family and marks model unvalidated', () => {
      const plan = computeRmgWorkplacePlan(DEFAULT_RMG_INPUTS);
      expect(plan.validationStatus).toBe('UNVALIDATED_PLANNING_MODEL');
      expect(plan.estimatedEligibleFamilies).toBe(216);
      expect(plan.estimatedMonthlyVisitsReached).toBeGreaterThan(0);
      expect(plan.sponsorCostPerReachedFamilyUsd).toBeGreaterThan(0);
      expect(plan.loiBriefText).toContain('NOT A SIGNED LOI');
    });
  });

  describe('stockAlertLog', () => {
    beforeEach(() => {
      window.localStorage.removeItem('tikatrack_local_stock_alerts_v1');
    });

    it('logs, summarizes, and removes local antigen stock alerts', () => {
      addStockAlert({
        facilityLabel: 'Clinic A',
        antigenCode: 'BCG',
        status: 'in_stock',
        alternateCentreNote: '',
      });
      addStockAlert({
        facilityLabel: 'Clinic A',
        antigenCode: 'Pentavalent',
        status: 'low_stock',
        alternateCentreNote: 'Resupply Friday',
      });
      addStockAlert({
        facilityLabel: 'Clinic B',
        antigenCode: 'MR',
        status: 'stocked_out',
        alternateCentreNote: 'Refer to UMCH',
      });

      const alerts = loadStockAlerts();
      const summary = summarizeStockReadiness(alerts);
      expect(summary.total).toBe(3);
      expect(summary.criticalCount).toBe(1);
      expect(summary.lowStockCount).toBe(1);
      expect(summary.inStockCount).toBe(1);

      const after = removeStockAlert(alerts[0].id);
      expect(after).toHaveLength(2);
    });
  });

  describe('judgeRubric', () => {
    it('covers all 7 progressive Hult Prize criteria and provides bilingual Q&A', () => {
      expect(HULT_RUBRIC_CRITERIA).toHaveLength(7);
      const ids = HULT_RUBRIC_CRITERIA.map((c) => c.id);
      expect(ids).toEqual(['team', 'idea', 'impact', 'business', 'pmf', 'traction', 'scaling']);

      expect(JUDGE_DEFENSE_QUESTIONS.length).toBeGreaterThanOrEqual(6);
      for (const q of JUDGE_DEFENSE_QUESTIONS) {
        expect(q.question.en.length).toBeGreaterThan(10);
        expect(q.question.bn.length).toBeGreaterThan(5);
        expect(q.answer30s.en.length).toBeGreaterThan(40);
        expect(q.proofRoute.startsWith('/')).toBe(true);
      }
    });
  });
});
