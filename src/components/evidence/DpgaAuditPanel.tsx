import { useMemo } from 'react';
import { CheckCircle2, Globe2, AlertTriangle, ShieldCheck } from 'lucide-react';

import { useI18n } from '../../i18n';
import {
  DPGA_INDICATORS,
  summarizeDpgaAudit,
  type DpgaStatus,
} from '../../lib/dpgaCompliance';

const STATUS_META: Record<DpgaStatus, { en: string; bn: string; cls: string }> = {
  ENGINEERED: {
    en: 'Engineered',
    bn: 'প্রস্তুত',
    cls: 'text-emerald-700 dark:text-emerald-400',
  },
  PARTIAL: {
    en: 'Partial',
    bn: 'আংশিক',
    cls: 'text-amber-700 dark:text-amber-400',
  },
  GOVERNANCE_PENDING: {
    en: 'Governance Open',
    bn: 'গভর্ন্যান্স বাকি',
    cls: 'text-sky-700 dark:text-sky-400',
  },
};

export function DpgaAuditPanel() {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const summary = useMemo(() => summarizeDpgaAudit(DPGA_INDICATORS), []);

  return (
    <section
      aria-labelledby="dpga-audit-heading"
      className="card-padded space-y-5 border border-[var(--tt-border)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'ডিজিটাল পাবলিক গুডস মানদণ্ড' : 'DPGA 9-Indicator Standard Self-Audit'}
          </p>
          <h2
            id="dpga-audit-heading"
            className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}
          >
            {isBangla
              ? 'ডিজিটাল পাবলিক গুড (DPG) ও OpenHIE প্রস্তুতি যাচাই'
              : 'Digital Public Good Readiness Matrix (Self-Assessment)'}
          </h2>
          <p className={`mt-1 max-w-3xl text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'DPGA রেজিস্ট্রিতে আনুষ্ঠানিক স্বীকৃতির আগে কোন ৯টি সূচক সফটওয়্যারে প্রস্তুত এবং কোন আইনি/লাইসেন্স ধাপ এখনো বাকি তা স্বচ্ছভাবে দেখুন।'
              : 'Transparent self-audit against all 9 Digital Public Goods Alliance indicators—clearly distinguishing engineered safeguards from open legal/licensing steps (NOT officially DPGA-listed).'}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
          <span className="text-emerald-700 dark:text-emerald-400">
            {isBangla ? `প্রস্তুত: ${summary.engineered}/৯` : `Engineered: ${summary.engineered}/9`}
          </span>
          <span className="text-amber-700 dark:text-amber-400">
            {isBangla ? `আংশিক: ${summary.partial}` : `Partial: ${summary.partial}`}
          </span>
          <span className="text-sky-700 dark:text-sky-400">
            {isBangla ? `বাকি: ${summary.pendingGovernance}` : `Open: ${summary.pendingGovernance}`}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--tt-border)]">
        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead className="border-b border-[var(--tt-border)] bg-[var(--tt-surface)] font-bold text-[var(--tt-ink-muted)] uppercase">
            <tr>
              <th className="px-3 py-2.5 w-10">#</th>
              <th className="px-3 py-2.5">{isBangla ? 'DPGA সূচক' : 'Indicator'}</th>
              <th className="px-3 py-2.5">{isBangla ? 'অবস্থা' : 'Status'}</th>
              <th className="px-3 py-2.5">{isBangla ? 'বর্তমান প্রমাণ' : 'Repository Evidence'}</th>
              <th className="px-3 py-2.5">{isBangla ? 'পরবর্তী ধাপ' : 'Open Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--tt-border)] bg-[var(--tt-card)]">
            {DPGA_INDICATORS.map((item) => {
              const meta = STATUS_META[item.status];
              return (
                <tr key={item.code}>
                  <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-[var(--tt-ink-muted)]">
                    {item.code}
                  </td>
                  <td className={`px-3 py-2.5 font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {item.indicator[language]}
                  </td>
                  <td className={`px-3 py-2.5 font-bold whitespace-nowrap ${meta.cls}`}>
                    {item.status === 'ENGINEERED' ? (
                      <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    ) : item.status === 'PARTIAL' ? (
                      <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {meta[language]}
                  </td>
                  <td className={`px-3 py-2.5 text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                    {item.evidence[language]}
                  </td>
                  <td className={`px-3 py-2.5 text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {item.nextAction[language]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
