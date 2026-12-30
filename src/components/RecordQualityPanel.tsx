import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Info, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n';
import { localiseNumber } from '../lib/format';
import { auditFamilyRecords } from '../lib/recordQualityAuditor';
import type { Profile } from '../types';

interface RecordQualityPanelProps {
  profiles: Profile[];
}

export function RecordQualityPanel({ profiles }: RecordQualityPanelProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const [expanded, setExpanded] = useState(false);

  const report = useMemo(() => auditFamilyRecords(profiles), [profiles]);

  if (profiles.length === 0) return null;

  const toneClass =
    report.criticalCount > 0
      ? 'text-rose-700 dark:text-rose-300'
      : report.warningCount > 0
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-emerald-700 dark:text-emerald-300';

  return (
    <section className="card-padded mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-[var(--tt-ink-muted)] uppercase">
            {isBangla ? 'স্বয়ংক্রিয় রেকর্ড মান অডিট' : 'Automated Record Quality Audit'}
          </p>
          <h2 className={`mt-1 flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            <ShieldCheck className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>
              {isBangla
                ? 'তথ্যের ধারাবাহিকতা ও সম্পূর্ণতা স্কোর'
                : 'Record completeness & consistency score'}
            </span>
          </h2>
          <p className={`mt-0.5 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'এটি কেবল লিপিবদ্ধ তথ্যের মান যাচাই করে—রোগপ্রতিরোধ ক্ষমতার ক্লিনিকাল পরিমাপ নয়।'
              : 'Checks recorded date integrity and completeness only — never a clinical immunity score.'}
          </p>
        </div>

        <div className="flex items-center gap-5">
          <div className="text-right">
            <p className={`text-2xl font-extrabold tabular-nums ${toneClass}`}>
              {localiseNumber(report.overallScore, language)}%
            </p>
            <p className="text-[11px] text-[var(--tt-ink-muted)] tabular-nums">
              {localiseNumber(report.criticalCount, language)} {isBangla ? 'গুরুত্বপূর্ণ' : 'critical'} ·{' '}
              {localiseNumber(report.warningCount, language)} {isBangla ? 'সতর্কতা' : 'warning'} ·{' '}
              {localiseNumber(report.infoCount, language)} {isBangla ? 'পরামর্শ' : 'info'}
            </p>
          </div>
          {report.issues.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="btn-secondary btn-sm whitespace-nowrap"
            >
              <span>{expanded ? (isBangla ? 'লুকান' : 'Hide') : (isBangla ? 'বিস্তারিত' : 'Inspect')}</span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {report.issues.length === 0 ? (
        <p className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>
            {report.totalEvents === 0
              ? isBangla
                ? 'এখনো কোনো ডোজ নথিভুক্ত নেই। রেকর্ড যোগ করলে স্বয়ংক্রিয় যাচাই শুরু হবে।'
                : 'No dose events recorded yet. Integrity checks run automatically as you log doses.'
              : isBangla
                ? 'সব নথিভুক্ত ডোজের তারিখ ও ক্রম সামঞ্জস্যপূর্ণ।'
                : 'All recorded dose dates, sequences, and details look internally consistent.'}
          </span>
        </p>
      ) : (
        expanded && (
          <ul className="divide-y divide-[var(--tt-border)] rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/35">
            {report.issues.slice(0, 20).map((issue) => (
              <li key={issue.id} className="flex items-start gap-3 px-4 py-3 text-xs">
                {issue.severity === 'critical' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                ) : issue.severity === 'warning' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tt-ink-muted)]" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[var(--tt-ink)]">
                    {issue.profileName} ·{' '}
                    <span className="font-mono text-[10px] uppercase text-[var(--tt-ink-muted)]">
                      {issue.severity}
                    </span>
                  </p>
                  <p className={`mt-0.5 text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                    {issue.message[language]}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}
