import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Info,
  Printer,
  ShieldAlert,
  Upload,
} from 'lucide-react';

import type { GovernedClaim } from '../../data/evidence';
import type { ConflictEntry } from '../../data/evidence/types';
import { useI18n } from '../../i18n';
import { formatDate, localiseNumber } from '../../lib/format';
import {
  buildReReviewWatchlist,
  generateClinicianSignOffCsv,
  generateClinicianSignOffPacketMarkdown,
  generatePrintableEvidenceBriefHtml,
  type EvidenceHygieneReport,
} from '../../lib/evidenceAuditEngine';
import {
  exportReviewOverridesJson,
  importReviewOverridesJson,
  type ClaimReviewOverride,
} from '../../lib/evidenceReviewStore';

interface EvidenceHygienePanelProps {
  hygiene: EvidenceHygieneReport;
  claims: readonly GovernedClaim[];
  conflicts: readonly ConflictEntry[];
  overrides: Record<string, ClaimReviewOverride>;
  onImportOverrides: (imported: Record<string, ClaimReviewOverride>, rejectedCount: number, errors: string[]) => void;
  onQuickFilter: (mode: 'MISSING_URL' | 'MISSING_DATE' | 'OUTDATED' | 'CONFLICTING') => void;
}

function downloadBlob(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function EvidenceHygienePanel({
  hygiene,
  claims,
  conflicts,
  overrides,
  onImportOverrides,
  onQuickFilter,
}: EvidenceHygienePanelProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [watchlistOpen, setWatchlistOpen] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    tone: 'ok' | 'warn';
    message: string;
  } | null>(null);

  const num = (v: number) => localiseNumber(v, language);
  const overrideCount = Object.keys(overrides).length;
  const watchlist = buildReReviewWatchlist(hygiene.generatedAt);
  const overdueWatchlist = watchlist.filter((w) => w.status === 'overdue');
  const dueSoonWatchlist = watchlist.filter((w) => w.status === 'due-soon');

  const gradeTone =
    hygiene.grade === 'A'
      ? 'text-emerald-700 dark:text-emerald-400'
      : hygiene.grade === 'B'
        ? 'text-sky-700 dark:text-sky-400'
        : 'text-amber-700 dark:text-amber-400';

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = importReviewOverridesJson(text);
    if (!res.ok && res.imported === 0) {
      setImportFeedback({
        tone: 'warn',
        message: res.errors[0] ?? (isBangla ? 'ইমপোর্ট ব্যর্থ হয়েছে।' : 'Import failed.'),
      });
      return;
    }
    onImportOverrides(res.overrides, res.rejected, res.errors);
    setImportFeedback({
      tone: res.rejected > 0 ? 'warn' : 'ok',
      message: isBangla
        ? `${num(res.imported)}টি পর্যালোচনা ড্রাফট ইমপোর্ট হয়েছে${res.rejected > 0 ? ` (${num(res.rejected)}টি নিরাপত্তা নীতিতে প্রত্যাখ্যাত)` : ''}।`
        : `Imported ${res.imported} review draft(s)${res.rejected > 0 ? ` (${res.rejected} blocked by AI/validation gate)` : ''}.`,
    });
  };

  return (
    <section className="card-padded mt-6" aria-labelledby="hygiene-scorecard-heading">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]">
            <span className={`text-2xl font-extrabold leading-none tabular-nums ${gradeTone}`}>
              {num(hygiene.score)}
            </span>
            <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--tt-ink-muted)]">
              {isBangla ? `গ্রেড ${hygiene.grade}` : `Grade ${hygiene.grade}`}
            </span>
          </div>
          <div>
            <h2
              id="hygiene-scorecard-heading"
              className={`text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
            >
              {isBangla
                ? 'প্রমাণ মেটাডেটা স্বাস্থ্য সূচক (ক্লিনিক্যাল অনুমোদন নয়)'
                : 'Evidence Hygiene Scorecard (Metadata Integrity, Not Clinical Approval)'}
            </h2>
            <p className={`mt-1 max-w-2xl text-xs leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
              {isBangla
                ? 'এই স্কোরটি ডকুমেন্ট-পর্যায়ের লিংক, প্রকাশনার তারিখ, সাম্প্রতিকতা ও বাংলা-ইংরেজি সমতা পরিমাপ করে। শুধুমাত্র যোগ্য মানব চিকিৎসক কোনো দাবি VERIFIED হিসেবে চিহ্নিত করতে পারেন।'
                : 'Measures source URL validity, publication dates, 5-year currency, EN/BN parity, and validator integrity. Only a qualified human clinician may promote medical claims to VERIFIED.'}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => onQuickFilter('OUTDATED')}
                className="inline-flex items-center gap-1 font-medium text-amber-700 hover:underline dark:text-amber-400"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {isBangla
                  ? `${num(hygiene.outdatedSourceCount)}টি ৫+ বছরের পুরোনো উৎস`
                  : `${hygiene.outdatedSourceCount} outdated (>5y) sources`}
              </button>
              <span className="text-[var(--tt-ink-muted)]">·</span>
              <button
                type="button"
                onClick={() => onQuickFilter('MISSING_DATE')}
                className="inline-flex items-center gap-1 font-medium text-[var(--tt-ink-muted)] hover:underline"
              >
                {isBangla
                  ? `${num(hygiene.undatedActiveSourceCount)}টি তারিখহীন সক্রিয় উৎস`
                  : `${hygiene.undatedActiveSourceCount} undated active sources`}
              </button>
              <span className="text-[var(--tt-ink-muted)]">·</span>
              <button
                type="button"
                onClick={() => onQuickFilter('MISSING_URL')}
                className="inline-flex items-center gap-1 font-medium text-[var(--tt-ink-muted)] hover:underline"
              >
                {isBangla
                  ? `${num(hygiene.nonDocUrlActiveSourceCount)}টি নন-ডকুমেন্ট লিংক`
                  : `${hygiene.nonDocUrlActiveSourceCount} non-document URLs`}
              </button>
              <span className="text-[var(--tt-ink-muted)]">·</span>
              <button
                type="button"
                onClick={() => onQuickFilter('CONFLICTING')}
                className="inline-flex items-center gap-1 font-medium text-rose-700 hover:underline dark:text-rose-400"
              >
                {isBangla
                  ? `${num(hygiene.validatorReport.sections.conflictingSources.length)}টি খোলা দ্বন্দ্ব`
                  : `${hygiene.validatorReport.sections.conflictingSources.length} open conflicts`}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              downloadBlob(
                'tikatrack-clinician-signoff-packet.md',
                generateClinicianSignOffPacketMarkdown(claims, hygiene.generatedAt),
                'text/markdown',
              )
            }
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {isBangla ? 'চিকিৎসক সাইন-অফ প্যাকেট' : 'Sign-Off Packet (.md)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadBlob(
                'tikatrack-evidence-brief.html',
                generatePrintableEvidenceBriefHtml(hygiene, claims, conflicts),
                'text/html',
              )
            }
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {isBangla ? 'প্রিন্ট ব্রিফ (.html)' : 'Printable Brief (.html)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadBlob(
                'tikatrack-clinician-review-sheet.csv',
                generateClinicianSignOffCsv(claims),
                'text/csv',
              )
            }
            className="btn-secondary btn-sm whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {isBangla ? 'রিভিউ শিট (.csv)' : 'Review Sheet (.csv)'}
            </span>
          </button>
          {overrideCount > 0 && (
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  'tikatrack-evidence-overrides.json',
                  exportReviewOverridesJson(overrides),
                  'application/json',
                )
              }
              className="btn-ghost btn-sm whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span className={isBangla ? 'font-bangla' : undefined}>
                {isBangla ? `ড্রাফট (${num(overrideCount)})` : `Drafts (${overrideCount})`}
              </span>
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
            aria-label={isBangla ? 'পর্যালোচনা JSON ইমপোর্ট করুন' : 'Import reviewer decision JSON'}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-ghost btn-sm whitespace-nowrap"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {isBangla ? 'JSON ইমপোর্ট' : 'Import Reviews'}
            </span>
          </button>
        </div>
      </div>

      {importFeedback && (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            importFeedback.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100'
          }`}
        >
          {importFeedback.tone === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span className={isBangla ? 'font-bangla' : undefined}>{importFeedback.message}</span>
        </div>
      )}

      {/* Pillar breakdown */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {hygiene.pillars.map((pillar) => {
          const pct = Math.round((pillar.points / pillar.maxPoints) * 100);
          return (
            <div
              key={pillar.id}
              className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/40 p-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={`font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                  {pillar.label[language]}
                </span>
                <span className="font-mono font-bold text-[var(--tt-ink)] tabular-nums">
                  {num(pillar.points)}/{num(pillar.maxPoints)}
                </span>
              </div>
              <progress
                value={pct}
                max={100}
                aria-label={pillar.label[language]}
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full accent-emerald-600"
              />
              <p className={`mt-1.5 text-[11px] text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                {pillar.detail[language]}
              </p>
            </div>
          );
        })}
      </div>

      {/* Live Validator Findings Breakdown */}
      <div className="mt-5 border-t border-[var(--tt-border)] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            <Info className="h-3.5 w-3.5 text-[var(--tt-ink-muted)]" aria-hidden="true" />
            {isBangla
              ? 'লাইভ ভ্যালিডেটর ফাইন্ডিং সারসংক্ষেপ'
              : 'Live Validator Findings Breakdown'}
          </p>
          <span className="text-[11px] font-medium text-[var(--tt-ink-muted)] tabular-nums">
            {isBangla
              ? `${num(hygiene.validatorReport.summary.errors)} ত্রুটি · ${num(hygiene.validatorReport.summary.warnings)} সতর্কতা · ${num(hygiene.validatorReport.summary.gaps)} স্বীকৃত ঘাটতি`
              : `${hygiene.validatorReport.summary.errors} errors · ${hygiene.validatorReport.summary.warnings} warnings · ${hygiene.validatorReport.summary.gaps} accepted gaps`}
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
          {hygiene.findingCounts.map((row) => (
            <span key={row.code} className="inline-flex items-center gap-1.5 text-[var(--tt-ink-muted)]">
              <span
                className={`h-2 w-2 rounded-full ${
                  row.severity === 'error'
                    ? 'bg-rose-600'
                    : row.severity === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-sky-500'
                }`}
                aria-hidden="true"
              />
              <code className="font-mono text-[11px] text-[var(--tt-ink)]">{row.code}</code>
              <strong className="font-semibold tabular-nums text-[var(--tt-ink)]">
                {num(row.count)}
              </strong>
            </span>
          ))}
        </div>
      </div>

      {/* Expandable WHO 5-Year Re-Review Watchlist */}
      <div className="mt-4 border-t border-[var(--tt-border)] pt-3">
        <button
          type="button"
          onClick={() => setWatchlistOpen((v) => !v)}
          aria-expanded={watchlistOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg py-1 text-left text-xs font-semibold text-[var(--tt-ink)] hover:text-emerald-700 dark:hover:text-emerald-400"
        >
          <span className={`inline-flex items-center gap-1.5 ${isBangla ? 'font-bangla' : ''}`}>
            <CalendarClock className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            {isBangla
              ? `WHO ৫-বছরের পুনঃপর্যালোচনা সময়সূচি (${num(overdueWatchlist.length)} মেয়াদোত্তীর্ণ · ${num(dueSoonWatchlist.length)} আসন্ন)`
              : `WHO 5-Year Re-Review Watchlist (${overdueWatchlist.length} overdue · ${dueSoonWatchlist.length} due within 12 mo)`}
          </span>
          {watchlistOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--tt-ink-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--tt-ink-muted)]" aria-hidden="true" />
          )}
        </button>

        {watchlistOpen && (
          <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--tt-border)]">
            <table className="min-w-full divide-y divide-[var(--tt-border)] text-left text-xs">
              <thead className="bg-[var(--tt-subtle)]/70 text-[11px] font-semibold uppercase tracking-wide text-[var(--tt-ink-muted)]">
                <tr>
                  <th className="px-3 py-2">{isBangla ? 'উৎস' : 'Source'}</th>
                  <th className="px-3 py-2">{isBangla ? 'প্রকাশনা' : 'Published'}</th>
                  <th className="px-3 py-2">{isBangla ? '৫-বছর মেয়াদ' : '5-Year Review Due'}</th>
                  <th className="px-3 py-2">{isBangla ? 'অবস্থা' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tt-border)] bg-[var(--tt-card)]">
                {[...overdueWatchlist, ...dueSoonWatchlist].slice(0, 12).map((item) => (
                  <tr key={item.sourceId}>
                    <td className="px-3 py-2">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link inline-flex items-center gap-1 font-medium"
                      >
                        {item.title}
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <p className="mt-0.5 text-[11px] text-[var(--tt-ink-muted)]">{item.note}</p>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums text-[var(--tt-ink)]">
                      {formatDate(item.publicationDate, language)}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums text-[var(--tt-ink-muted)]">
                      {formatDate(item.fiveYearDueDate, language)}
                    </td>
                    <td
                      className={`px-3 py-2 whitespace-nowrap font-semibold tabular-nums ${
                        item.status === 'overdue'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-sky-700 dark:text-sky-400'
                      }`}
                    >
                      {item.status === 'overdue'
                        ? isBangla
                          ? `${num(Math.abs(item.daysUntilDue))} দিন বেশি`
                          : `${Math.abs(item.daysUntilDue)}d overdue`
                        : isBangla
                          ? `${num(item.daysUntilDue)} দিন বাকি`
                          : `in ${item.daysUntilDue}d`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
