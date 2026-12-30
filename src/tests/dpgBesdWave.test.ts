import { beforeEach, describe, expect, it } from 'vitest';

import { DPGA_INDICATORS, summarizeDpgaAudit } from '../lib/dpgaCompliance';
import {
  addEquityOutreachLine,
  loadEquityOutreachLines,
  removeEquityOutreachLine,
  summarizeEquityLines,
} from '../lib/hpvMaternalCompanion';
import {
  aggregateBesdBottlenecks,
  clearBesdRecords,
  diagnosePrimaryBottleneck,
  loadBesdRecords,
  recordBesdAssessment,
} from '../lib/whoBesd';

describe('Wave 7 (12.7.0-dpg-besd) upgrades', () => {
  describe('whoBesd', () => {
    beforeEach(() => {
      clearBesdRecords();
    });

    it('prioritizes practical access barriers over messaging nudges', () => {
      expect(
        diagnosePrimaryBottleneck({
          thinkingFeeling: 'positive',
          socialProcesses: 'positive',
          motivation: 'barrier',
          practicalIssues: 'barrier',
        })
      ).toBe('practical_issues');

      expect(
        diagnosePrimaryBottleneck({
          thinkingFeeling: 'barrier',
          socialProcesses: 'positive',
          motivation: 'positive',
          practicalIssues: 'positive',
        })
      ).toBe('thinking_feeling');

      expect(
        diagnosePrimaryBottleneck({
          thinkingFeeling: 'positive',
          socialProcesses: 'positive',
          motivation: 'positive',
          practicalIssues: 'positive',
        })
      ).toBe('none');
    });

    it('records anonymous assessments and aggregates domain shares', () => {
      recordBesdAssessment({
        thinkingFeeling: 'positive',
        socialProcesses: 'positive',
        motivation: 'mixed',
        practicalIssues: 'barrier',
      });
      recordBesdAssessment({
        thinkingFeeling: 'barrier',
        socialProcesses: 'positive',
        motivation: 'positive',
        practicalIssues: 'positive',
      });

      const records = loadBesdRecords();
      expect(records).toHaveLength(2);
      const agg = aggregateBesdBottlenecks(records);
      const practical = agg.find((a) => a.domain === 'practical_issues');
      const thinking = agg.find((a) => a.domain === 'thinking_feeling');
      expect(practical?.sharePct).toBe(50);
      expect(thinking?.sharePct).toBe(50);
    });
  });

  describe('dpgaCompliance', () => {
    it('audits all 9 official DPGA indicators honestly with open governance steps', () => {
      expect(DPGA_INDICATORS).toHaveLength(9);
      const summary = summarizeDpgaAudit();
      expect(summary.total).toBe(9);
      expect(summary.engineered + summary.partial + summary.pendingGovernance).toBe(9);
      expect(summary.pendingGovernance).toBeGreaterThanOrEqual(2);
    });
  });

  describe('hpvMaternalCompanion', () => {
    beforeEach(() => {
      window.localStorage.removeItem('tikatrack_hpv_maternal_lines_v1');
    });

    it('tracks aggregate non-PII out-of-school HPV and maternal TT/Td cohorts', () => {
      addEquityOutreachLine({
        segment: 'oos_girl_10_14',
        locality: 'Ward 5',
        estimatedCount: 40,
        brnBarrierFlag: true,
        rumorConcernFlag: true,
        trustedChannel: 'female_chw_doorstep',
      });
      addEquityOutreachLine({
        segment: 'maternal_tt_td',
        locality: 'Ward 7',
        estimatedCount: 15,
        brnBarrierFlag: false,
        rumorConcernFlag: false,
        trustedChannel: 'factory_desk',
      });

      const lines = loadEquityOutreachLines();
      const summary = summarizeEquityLines(lines);
      expect(summary.totalEstimatedReached).toBe(55);
      expect(summary.oosAndMadrasaTotal).toBe(40);
      expect(summary.brnBarrierCohorts).toBe(1);
      expect(summary.rumorFlagCohorts).toBe(1);

      expect(removeEquityOutreachLine(lines[0].id)).toHaveLength(1);
    });
  });
});
