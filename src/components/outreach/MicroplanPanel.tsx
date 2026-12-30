import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  MapPin,
  Printer,
  Upload,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { CommunityFollowUpTask, HouseholdRecord } from '../../lib/communityOutreach';
import { printElement } from '../../lib/exporters';
import { localiseNumber } from '../../lib/format';
import {
  buildLocalityMicroplan,
  parseHouseholdCsv,
  SAMPLE_HOUSEHOLD_CSV,
  type CsvParsedHouseholdRow,
} from '../../lib/outreachMicroplan';

interface MicroplanPanelProps {
  households: HouseholdRecord[];
  tasks: CommunityFollowUpTask[];
  today: string;
  onBatchImport: (rows: CsvParsedHouseholdRow[]) => number;
}

export function MicroplanPanel({
  households,
  tasks,
  today,
  onBatchImport,
}: MicroplanPanelProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const num = (v: number) => localiseNumber(v, language);

  const rosterRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [csvText, setCsvText] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [batchConsent, setBatchConsent] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const microplan = useMemo(
    () => buildLocalityMicroplan(households, tasks, today),
    [households, tasks, today],
  );

  const householdById = useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households],
  );

  const openFieldTasks = useMemo(
    () =>
      tasks
        .filter((task) => task.status !== 'completed' && task.status !== 'cancelled')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [tasks],
  );

  const parsedCsv = useMemo(() => {
    if (!csvText.trim()) return null;
    return parseHouseholdCsv(csvText, households);
  }, [csvText, households]);

  const importableRows = useMemo(() => {
    if (!parsedCsv || parsedCsv.headerError) return [];
    return parsedCsv.rows.filter(
      (row) => !row.error && (!skipDuplicates || !row.duplicate),
    );
  }, [parsedCsv, skipDuplicates]);

  const duplicateCount = parsedCsv
    ? parsedCsv.rows.filter((row) => !row.error && row.duplicate).length
    : 0;
  const errorCount = parsedCsv
    ? parsedCsv.rows.filter((row) => Boolean(row.error)).length
    : 0;

  const handlePrintRoster = () => {
    if (!rosterRef.current) return;
    printElement(
      rosterRef.current,
      isBangla ? 'ফিল্ড ফলো-আপ তালিকা — টিকাট্র্যাক' : 'TikaTrack Field Follow-Up Roster',
    );
  };

  const handleCsvFile = async (file: File) => {
    const content = await file.text();
    setCsvText(content);
    setImportNotice(null);
  };

  const handleCommitImport = () => {
    if (!batchConsent || importableRows.length === 0) return;
    const count = onBatchImport(importableRows);
    setImportNotice(
      isBangla
        ? `${num(count)}টি পরিবার সম্মতিসহ নিবন্ধিত হয়েছে।`
        : `Imported ${count} consented household(s) into the local outreach register.`,
    );
    setCsvText('');
    setBatchConsent(false);
  };

  return (
    <div className="space-y-6">
      {/* 1. Ward / Locality Priority Micro-Plan */}
      <section className="card-padded space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              className={`flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
            >
              <MapPin className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
              <span>
                {isBangla ? 'ওয়ার্ড / এলাকাভিত্তিক মাইক্রো-প্ল্যান' : 'Ward & Locality Priority Micro-Plan'}
              </span>
            </h2>
            <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
              {isBangla
                ? 'অগ্রাধিকার স্কোর = (বিলম্বিত × ৩) + খোলা কাজ + (কার্ডবিহীন × ২)। ডোজ সংখ্যা কেবল +১০% অপারেশনাল বাফার অনুমান — সরকারি বরাদ্দ নয়।'
                : 'Priority score = (overdue × 3) + open tasks + (missing EPI card × 2). Dose units include a +10% operational wastage buffer (planning estimate only, not official stock allocation).'}
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrintRoster}
            disabled={openFieldTasks.length === 0}
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'ফিল্ড রোস্টার প্রিন্ট' : 'Print Zero-Tech Roster'}</span>
          </button>
        </div>

        {microplan.length === 0 ? (
          <p className="rounded-lg bg-[var(--tt-subtle)]/50 p-4 text-xs text-[var(--tt-ink-muted)]">
            {isBangla
              ? 'এখনো কোনো পরিবার বা ফলো-আপ কাজ নেই। নিচে CSV আপলোড করুন অথবা পরিবার নিবন্ধন ট্যাব ব্যবহার করুন।'
              : 'No households registered yet. Upload a CSV below or register a household in the Households tab.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--tt-border)] text-[var(--tt-ink-muted)]">
                  <th className="py-2 pr-3 font-semibold">{isBangla ? 'এলাকা / ওয়ার্ড' : 'Locality / Ward'}</th>
                  <th className="px-2 py-2 text-right font-semibold">{isBangla ? 'পরিবার' : 'Households'}</th>
                  <th className="px-2 py-2 text-right font-semibold">{isBangla ? 'কার্ডবিহীন' : 'No EPI Card'}</th>
                  <th className="px-2 py-2 text-right font-semibold">{isBangla ? 'খোলা কাজ' : 'Open Tasks'}</th>
                  <th className="px-2 py-2 text-right font-semibold">{isBangla ? 'বিলম্বিত' : 'Overdue'}</th>
                  <th className="px-2 py-2 text-right font-semibold">{isBangla ? 'আনুমানিক ডোজ (+১০%)' : 'Est. Doses (+10%)'}</th>
                  <th className="py-2 pl-2 text-right font-semibold">{isBangla ? 'স্কোর' : 'Priority'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tt-border)] tabular-nums">
                {microplan.map((row) => (
                  <tr key={row.locality}>
                    <td className="py-2.5 pr-3 font-medium text-[var(--tt-ink)]">{row.locality}</td>
                    <td className="px-2 py-2.5 text-right">{num(row.households)}</td>
                    <td className="px-2 py-2.5 text-right text-amber-700 dark:text-amber-300">
                      {num(row.withoutEpiCard)}
                    </td>
                    <td className="px-2 py-2.5 text-right">{num(row.openTasks)}</td>
                    <td className="px-2 py-2.5 text-right font-semibold text-rose-700 dark:text-rose-300">
                      {num(row.overdueTasks)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono">{num(row.estimatedDoseUnits)}</td>
                    <td className="py-2.5 pl-2 text-right font-bold text-[var(--tt-accent)]">
                      {num(row.priorityScore)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Printable Zero-Tech Field Roster (rendered off-screen/print-only container) */}
      <div className="hidden">
        <div ref={rosterRef} className="space-y-4 p-4 text-xs text-black">
          <div className="border-b border-black pb-2">
            <h1 className="text-base font-bold">
              TikaTrack — Community Outreach Field Roster ({today})
            </h1>
            <p>
              Operational follow-up sheet only. Not an official DGHS/EPI registry. Verify every dose
              against the child&apos;s official EPI card before clinical action.
            </p>
          </div>
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr>
                <th className="border border-black p-1">#</th>
                <th className="border border-black p-1">Child / Ref</th>
                <th className="border border-black p-1">Locality</th>
                <th className="border border-black p-1">Due Dose</th>
                <th className="border border-black p-1">Due Date</th>
                <th className="border border-black p-1">Visited / Tick</th>
                <th className="border border-black p-1">Notes</th>
              </tr>
            </thead>
            <tbody>
              {openFieldTasks.map((task, idx) => {
                const hh = householdById.get(task.householdId);
                return (
                  <tr key={task.id}>
                    <td className="border border-black p-1">{idx + 1}</td>
                    <td className="border border-black p-1">{task.childName}</td>
                    <td className="border border-black p-1">{hh?.locality ?? '—'}</td>
                    <td className="border border-black p-1">{task.doseLabel}</td>
                    <td className="border border-black p-1">{task.dueDate}</td>
                    <td className="border border-black p-1">[ ] Reached  [ ] Absent</td>
                    <td className="border border-black p-1" />
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="pt-2 text-[10px]">
            Bangladesh Health Helpline: 16263 (Shastho Batayon) · Keep paper copies secure and
            dispose safely after recording in TikaTrack.
          </p>
        </div>
      </div>

      {/* 2. Bulk CSV Household Importer with Fuzzy Duplicate Detection */}
      <section className="card-padded space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              className={`flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
            >
              <FileSpreadsheet className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
              <span>
                {isBangla
                  ? 'CSV বাল্ক পরিবার আমদানি ও ডুপ্লিকেট শনাক্তকরণ'
                  : 'Bulk CSV Household Importer & Duplicate Detection'}
              </span>
            </h2>
            <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
              {isBangla
                ? 'কলাম: child_name, dob (YYYY-MM-DD), locality, guardian, phone, epi_card, lang (বাংলা ও ইংরেজি হেডার সমর্থিত)।'
                : 'Supports EN & BN headers: child_name, dob (YYYY-MM-DD), locality, guardian, phone, epi_card, lang. Checks exact EPI card ref, DOB, and fuzzy name+locality matches.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setCsvText(SAMPLE_HOUSEHOLD_CSV);
                setImportNotice(null);
              }}
              className="btn-ghost btn-sm whitespace-nowrap"
            >
              {isBangla ? 'নমুনা CSV লোড' : 'Load Sample CSV'}
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-secondary btn-sm whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isBangla ? 'CSV ফাইল আপলোড' : 'Upload CSV File'}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleCsvFile(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <textarea
          value={csvText}
          onChange={(e) => {
            setCsvText(e.target.value);
            setImportNotice(null);
          }}
          rows={4}
          placeholder="child_name,dob,locality,guardian,phone,epi_card,lang"
          aria-label={isBangla ? 'CSV টেক্সট' : 'Household CSV text'}
          className="input-field w-full font-mono text-xs"
        />

        {importNotice && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{importNotice}</span>
          </p>
        )}

        {parsedCsv && parsedCsv.headerError && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{parsedCsv.headerError}</span>
          </p>
        )}

        {parsedCsv && !parsedCsv.headerError && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs tabular-nums">
              <span className="font-semibold text-[var(--tt-ink)]">
                {num(parsedCsv.rows.length)} {isBangla ? 'টি সারি পাওয়া গেছে' : 'rows parsed'}
              </span>
              <span className="text-emerald-700 dark:text-emerald-300">
                {num(importableRows.length)} {isBangla ? 'টি আমদানির যোগ্য' : 'ready to import'}
              </span>
              {duplicateCount > 0 && (
                <span className="text-amber-700 dark:text-amber-300">
                  {num(duplicateCount)} {isBangla ? 'টি সম্ভাব্য ডুপ্লিকেট' : 'possible duplicate(s)'}
                </span>
              )}
              {errorCount > 0 && (
                <span className="text-rose-700 dark:text-rose-300">
                  {num(errorCount)} {isBangla ? 'টি ত্রুটি' : 'validation error(s)'}
                </span>
              )}
            </div>

            <div className="max-h-56 overflow-auto rounded-lg border border-[var(--tt-border)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--tt-subtle)]/60 text-[var(--tt-ink-muted)]">
                  <tr>
                    <th className="px-2.5 py-1.5 font-semibold">#</th>
                    <th className="px-2.5 py-1.5 font-semibold">{isBangla ? 'শিশু' : 'Child'}</th>
                    <th className="px-2.5 py-1.5 font-semibold">{isBangla ? 'এলাকা' : 'Locality'}</th>
                    <th className="px-2.5 py-1.5 font-semibold">{isBangla ? 'ফোন' : 'Phone'}</th>
                    <th className="px-2.5 py-1.5 font-semibold">{isBangla ? 'অবস্থা' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tt-border)]">
                  {parsedCsv.rows.slice(0, 50).map((row) => (
                    <tr key={row.rowNumber}>
                      <td className="px-2.5 py-1.5 font-mono text-[var(--tt-ink-muted)]">
                        {row.rowNumber}
                      </td>
                      <td className="px-2.5 py-1.5 font-medium text-[var(--tt-ink)]">
                        {row.childPreferredName || '—'}
                      </td>
                      <td className="px-2.5 py-1.5 text-[var(--tt-ink-muted)]">{row.locality}</td>
                      <td className="px-2.5 py-1.5 font-mono">{row.guardianContact || '—'}</td>
                      <td className="px-2.5 py-1.5">
                        {row.error ? (
                          <span className="text-rose-700 dark:text-rose-300">{row.error}</span>
                        ) : row.duplicate ? (
                          <span className="text-amber-700 dark:text-amber-300">
                            Possible duplicate of {row.duplicate.existingChildName} (
                            {row.duplicate.reason.replaceAll('_', ' ')},{' '}
                            {Math.round(row.duplicate.score * 100)}%)
                          </span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-300">
                            {isBangla ? 'প্রস্তুত' : 'Ready'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 rounded-lg bg-[var(--tt-subtle)]/40 p-3 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-[var(--tt-ink)]">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                />
                <span>
                  {isBangla
                    ? 'সম্ভাব্য ডুপ্লিকেট সারি বাদ দিন (সুপারিশকৃত)'
                    : 'Skip flagged possible duplicates (recommended)'}
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-[var(--tt-ink)]">
                <input
                  type="checkbox"
                  checked={batchConsent}
                  onChange={(e) => setBatchConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  {isBangla
                    ? 'আমি নিশ্চিত করছি যে এই তালিকার প্রতিটি পরিবারের মৌখিক বা লিখিত নিবন্ধন সম্মতি নেওয়া হয়েছে।'
                    : 'I confirm documented caregiver enrolment consent has been obtained for every household being imported.'}
                </span>
              </label>
            </div>

            <button
              type="button"
              onClick={handleCommitImport}
              disabled={!batchConsent || importableRows.length === 0}
              className="btn-primary btn-sm whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isBangla
                  ? `${num(importableRows.length)}টি পরিবার আমদানি করুন`
                  : `Import ${importableRows.length} Consented Household(s)`}
              </span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
