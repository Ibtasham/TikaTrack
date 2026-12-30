import { useMemo, useState } from 'react';
import { Download, FileJson2, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../i18n';
import { loadOutreachStore } from '../../lib/communityOutreach';
import { downloadCSV, downloadJSON } from '../../lib/exporters';
import {
  buildDhis2AggregateCsvRows,
  buildFhirR4ImmunizationBundle,
} from '../../lib/fhirExport';
import { todayISO } from '../../lib/format';
import { deriveImpactEventsFromOutreach } from '../../lib/impactIntelligence';
import { appendPrivacyAuditEvent } from '../../lib/privacyAuditLog';
import type { Profile } from '../../types';

interface InteroperabilityExportPanelProps {
  profiles: Profile[];
}

export function InteroperabilityExportPanel({
  profiles,
}: InteroperabilityExportPanelProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const [pseudonymize, setPseudonymize] = useState(true);
  const [includeDemoAggregate, setIncludeDemoAggregate] = useState(false);

  const doseCount = useMemo(
    () => profiles.reduce((sum, p) => sum + (p.events?.length ?? 0), 0),
    [profiles],
  );

  const dhis2PreviewCount = useMemo(() => {
    const store = loadOutreachStore();
    const events = deriveImpactEventsFromOutreach(store.households, store.tasks);
    return buildDhis2AggregateCsvRows(events, { includeDemo: includeDemoAggregate }).length;
  }, [includeDemoAggregate]);

  const handleExportFhir = () => {
    const bundle = buildFhirR4ImmunizationBundle(profiles, { pseudonymize });
    downloadJSON(`tikatrack-fhir-r4-bundle-${todayISO()}.json`, bundle);
    appendPrivacyAuditEvent(
      'fhir_exported',
      `HL7 FHIR R4 Bundle (${pseudonymize ? 'pseudonymized' : 'full'}, ${profiles.length} profile(s))`,
      profiles.length,
    );
  };

  const handleExportDhis2 = () => {
    const store = loadOutreachStore();
    const events = deriveImpactEventsFromOutreach(store.households, store.tasks);
    const rows = buildDhis2AggregateCsvRows(events, { includeDemo: includeDemoAggregate });
    if (rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const matrix: Array<Array<string | number>> = [
      headers,
      ...rows.map((row) => headers.map((h) => row[h] ?? '')),
    ];
    downloadCSV(`tikatrack-dhis2-aggregate-${todayISO()}.csv`, matrix);
    appendPrivacyAuditEvent(
      'dhis2_exported',
      `DHIS2 CSV (${rows.length} district row(s), demo=${includeDemoAggregate ? 'included' : 'excluded'})`,
      rows.length,
    );
  };

  return (
    <section className="card-padded space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className={`flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            <ShieldCheck className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>
              {isBangla
                ? 'ইন্টারঅপারেবিলিটি এক্সপোর্ট (HL7 FHIR R4 ও DHIS2 CSV)'
                : 'Standards Interoperability Exports (HL7 FHIR R4 & DHIS2)'}
            </span>
          </h2>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'ডিজিটাল পাবলিক গুড প্রস্তুতির জন্য খসড়া FHIR R4 বান্ডেল ও ব্যক্তিগত তথ্যহীন DHIS2 CSV এক্সপোর্ট — সরকারি সার্টিফায়েড নয়।'
              : 'Draft Digital Public Good exports preventing vendor lock-in: pseudonymized HL7 FHIR R4 Immunization Bundles and k < 5 suppressed DHIS2 monthly CSVs (draft — not DGHS/WHO certified).'}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/35 p-4 text-xs">
          <p className="flex items-center gap-2 text-sm font-bold text-[var(--tt-ink)]">
            <FileJson2 className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>HL7 FHIR R4 Bundle</span>
          </p>
          <p className="text-[var(--tt-ink-muted)] tabular-nums">
            {profiles.length} {isBangla ? 'টি প্রোফাইল' : 'profile(s)'} · {doseCount}{' '}
            {isBangla ? 'টি ডোজ রেকর্ড' : 'immunization event(s)'}
          </p>
          <label className="flex cursor-pointer items-center gap-2 text-[var(--tt-ink)]">
            <input
              type="checkbox"
              checked={pseudonymize}
              onChange={(e) => setPseudonymize(e.target.checked)}
            />
            <span>
              {isBangla
                ? 'নাম ও ID ছদ্মনামে রূপান্তর করুন (সুপারিশকৃত)'
                : 'Pseudonymize names, IDs & exact DOB day (recommended)'}
            </span>
          </label>
          <button
            type="button"
            onClick={handleExportFhir}
            disabled={profiles.length === 0}
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'FHIR R4 JSON ডাউনলোড' : 'Export FHIR R4 JSON'}</span>
          </button>
        </div>

        <div className="space-y-3 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/35 p-4 text-xs">
          <p className="flex items-center gap-2 text-sm font-bold text-[var(--tt-ink)]">
            <FileSpreadsheet className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>DHIS2-Ready Aggregate CSV</span>
          </p>
          <p className="text-[var(--tt-ink-muted)] tabular-nums">
            {dhis2PreviewCount}{' '}
            {isBangla
              ? 'টি জেলা সারি (k < 5 হলে তথ্য গোপন থাকবে)'
              : 'district org-unit row(s) (k < 5 suppressed automatically)'}
          </p>
          <label className="flex cursor-pointer items-center gap-2 text-[var(--tt-ink)]">
            <input
              type="checkbox"
              checked={includeDemoAggregate}
              onChange={(e) => setIncludeDemoAggregate(e.target.checked)}
            />
            <span>
              {isBangla
                ? 'ডেমো আউটরিচ ডেটা অন্তর্ভুক্ত করুন'
                : 'Include synthetic DEMO outreach rows (tagged)'}
            </span>
          </label>
          <button
            type="button"
            onClick={handleExportDhis2}
            disabled={dhis2PreviewCount === 0}
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'DHIS2 CSV ডাউনলোড' : 'Export DHIS2 CSV'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
