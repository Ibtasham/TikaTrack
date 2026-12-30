import { useRef } from 'react';
import { FileText, Printer } from 'lucide-react';
import { useI18n } from '../../i18n';
import { printElement } from '../../lib/exporters';
import { todayISO } from '../../lib/format';
import { computeUnitEconomics, HULT_MILLION_ALLOCATION, SCENARIO_PRESETS } from '../../lib/unitEconomics';
import { summarizeDakAlignment } from '../../lib/whoDakAlignment';

/**
 * Printable 1-page Executive Brief for Hult Prize judges & institutional evaluators.
 * Preserves 100% honest traction & unvalidated assumption disclosures.
 */
export function JudgeOnePager() {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const briefRef = useRef<HTMLDivElement>(null);

  const dak = summarizeDakAlignment();
  const scaleModel = computeUnitEconomics(SCENARIO_PRESETS.sustainable.inputs);
  const today = todayISO();

  return (
    <section className="card-padded flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-2xl">
        <p className="eyebrow">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isBangla ? 'বিচারকদের ১-পৃষ্ঠার ব্রিফ' : 'Printable Judge Executive Brief'}</span>
        </p>
        <h2 className={`mt-1 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
          {isBangla
            ? 'এক ক্লিকে ১-পৃষ্ঠার পিচ সামারি প্রিন্ট বা PDF সেভ করুন'
            : 'Print or Save a 1-Page Executive Summary Sheet'}
        </h2>
        <p className="mt-1 text-xs text-[var(--tt-ink-muted)]">
          {isBangla
            ? 'উৎসসহ সমস্যা, VaxEPI পরিপূরক কৌশল, WHO DAK প্রস্তুতি, সৎ ট্র্যাকশন এবং $১ মিলিয়ন পরিকল্পনা।'
            : 'Includes sourced Bangladesh indicators, VaxEPI wedge, WHO DAK alignment, honest traction status, and milestone-gated $1M plan.'}
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          if (briefRef.current) {
            printElement(briefRef.current, `TikaTrack — Executive Brief (${today})`);
          }
        }}
        className="btn-secondary whitespace-nowrap"
      >
        <Printer className="h-4 w-4" aria-hidden="true" />
        <span>{isBangla ? '১-পৃষ্ঠার ব্রিফ প্রিন্ট' : 'Print 1-Page Brief'}</span>
      </button>

      {/* Hidden printable 1-page layout */}
      <div className="hidden">
        <div ref={briefRef} className="space-y-4 p-6 text-[11px] leading-relaxed text-black">
          <div className="border-b-2 border-black pb-2">
            <h1 className="text-xl font-bold">TikaTrack — Immunization Continuity Platform</h1>
            <p className="text-xs">
              Hult Prize Executive Brief · Generated {today} · Prototype (NOT claiming live pilots or DGHS endorsement)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <h2 className="font-bold uppercase">1. The Gap (Sourced Indicators)</h2>
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                <li>DTP3 routine coverage: <strong>97%</strong> (WUENIC 2024 data, Jul 2025)</li>
                <li>Fully Immunized (&lt;1 yr): <strong>81.6%</strong> (UNICEF/WHO/Gavi Apr 2025)</li>
                <li>Zero-dose: <strong>~70,000 (~1.5%)</strong> · Under-immunized: <strong>~400,000</strong></li>
                <li>Equity gap: <strong>~79% urban vs ~85% rural</strong> (dense urban settlements lag)</li>
              </ul>
            </div>
            <div>
              <h2 className="font-bold uppercase">2. Complementary VaxEPI Wedge</h2>
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                <li>Complements vaxepi.gov.bd (never duplicates or claims govt integration).</li>
                <li>Supports BRN-gap, out-of-school, madrasa &amp; migrant urban children.</li>
                <li>Offline-first PWA, foldable QR wallet card, Bangla SMS/IVR scripts &amp; printed rosters.</li>
                <li>Working-parent shift-aware evening/weekend clinic routing.</li>
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <h2 className="font-bold uppercase">3. Technical &amp; Standards Readiness</h2>
              <p className="mt-1">
                WHO Immunization DAK self-audit: <strong>~{dak.readinessPct}%</strong> ({dak.implemented}/{dak.total} implemented, {dak.partial} partial).
                Draft pseudonymized HL7 FHIR R4 Bundle + DHIS2 aggregate CSV (k &lt; 5 suppression).
                PostgreSQL RLS migration SQL + SHA-256 backup verifier.
              </p>
            </div>
            <div>
              <h2 className="font-bold uppercase">4. Honest Traction &amp; Open Gates</h2>
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                <li>Software prototype: <strong>Built &amp; tested</strong></li>
                <li>Field pilots / interviews: <strong>0 completed</strong> (8-doc toolkit ready)</li>
                <li>Paying partners / revenue: <strong>0 / $0</strong></li>
                <li>Clinical sign-off: <strong>Pending</strong> (C-005 &amp; C-006 gated safely)</li>
              </ul>
            </div>
          </div>

          <div>
            <h2 className="font-bold uppercase">5. Illustrative B2B2C Model (UNVALIDATED SCENARIO)</h2>
            <p className="mt-1">
              Free forever for families. Break-even scale scenario: {SCENARIO_PRESETS.sustainable.inputs.partnerClinics} clinics +{' '}
              {SCENARIO_PRESETS.sustainable.inputs.ngoChws} CHWs → ~${scaleModel.monthlyGrossRevenueUsd.toLocaleString()}/mo revenue,{' '}
              {scaleModel.grossMarginPct}% contribution margin, ~{scaleModel.activeFamilies.toLocaleString()} families reached
              (~${scaleModel.costPerActiveFamilyPerYearUsd.toFixed(2)}/family/year). Assumptions require live willingness-to-pay testing.
            </p>
          </div>

          <div>
            <h2 className="font-bold uppercase">6. Proposed $1,000,000 Seed Deployment (Milestone-Gated)</h2>
            <ul className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1">
              {HULT_MILLION_ALLOCATION.map((tr) => (
                <li key={tr.id}>
                  <strong>{tr.sharePct}% (${(tr.amountUsd / 1000).toFixed(0)}k)</strong> — {tr.title.en} ({tr.windowLabel})
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
