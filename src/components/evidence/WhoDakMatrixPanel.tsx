import { CheckCircle2, Clock, Layers, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  summarizeDakAlignment,
  VAXEPI_COMPLEMENTARY_MATRIX,
  WHO_DAK_COMPONENTS,
  type DakAlignmentStatus,
} from '../../lib/whoDakAlignment';

function statusTone(status: DakAlignmentStatus): string {
  if (status === 'implemented') return 'text-emerald-700 dark:text-emerald-300';
  if (status === 'partial') return 'text-amber-700 dark:text-amber-300';
  return 'text-sky-700 dark:text-sky-300';
}

function statusLabel(status: DakAlignmentStatus, isBangla: boolean): string {
  if (status === 'implemented') return isBangla ? 'বাস্তবায়িত' : 'IMPLEMENTED';
  if (status === 'partial') return isBangla ? 'আংশিক' : 'PARTIAL';
  return isBangla ? 'বাহ্যিক পর্যালোচনা বাকি' : 'PENDING REVIEW';
}

export function WhoDakMatrixPanel() {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const summary = summarizeDakAlignment();

  return (
    <div className="space-y-6">
      {/* 1. WHO SMART Guidelines Immunization DAK Self-Audit */}
      <section className="card-padded space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isBangla
                  ? 'WHO SMART Guidelines (DAK) সেল্ফ-অডিট'
                  : 'WHO Immunization DAK 8-Component Self-Audit'}
              </span>
            </p>
            <h2 className={`mt-1 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
              {isBangla
                ? 'বিশ্ব স্বাস্থ্য সংস্থার মানদণ্ডের বিপরীতে আমাদের বর্তমান অবস্থা'
                : 'Honest Architectural Alignment vs. WHO SMART Guidelines'}
            </h2>
          </div>
          <dl className="flex flex-wrap gap-4 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {summary.implemented}/{summary.total} {isBangla ? 'পূর্ণ' : 'implemented'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {summary.partial} {isBangla ? 'আংশিক' : 'partial'}
              </span>
            </div>
            <div className="font-bold text-[var(--tt-accent)]">
              ~{summary.readinessPct}% {isBangla ? 'প্রস্তুতি' : 'self-assessed'}
            </div>
          </dl>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--tt-border)]">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--tt-border)] bg-[var(--tt-subtle)] text-[var(--tt-ink-muted)]">
                <th className="px-3.5 py-2.5 font-semibold">{isBangla ? 'DAK উপাদান' : 'DAK Component'}</th>
                <th className="px-3.5 py-2.5 font-semibold">{isBangla ? 'অবস্থা' : 'Status'}</th>
                <th className="px-3.5 py-2.5 font-semibold">{isBangla ? 'বর্তমান প্রমাণ' : 'In TikaTrack Today'}</th>
                <th className="px-3.5 py-2.5 font-semibold">{isBangla ? 'বাকি কাজ' : 'Open Gap'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tt-border)]">
              {WHO_DAK_COMPONENTS.map((row) => (
                <tr key={row.id} className="align-top">
                  <td className="px-3.5 py-3 font-semibold text-[var(--tt-ink)]">
                    {row.component[language]}
                  </td>
                  <td className={`px-3.5 py-3 font-mono font-bold whitespace-nowrap ${statusTone(row.status)}`}>
                    {statusLabel(row.status, isBangla)}
                  </td>
                  <td className="px-3.5 py-3 text-[var(--tt-ink-muted)]">
                    {row.tikaTrackEvidence[language]}
                  </td>
                  <td className="px-3.5 py-3 text-[var(--tt-ink-muted)]">
                    {row.remainingGap[language]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. VaxEPI Complementary Positioning */}
      <section className="card-padded space-y-4">
        <div>
          <p className="eyebrow">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isBangla
                ? 'VaxEPI-এর বিকল্প নয় — পরিপূরক'
                : 'Complementary to Bangladesh VaxEPI (Never a Silo)'}
            </span>
          </p>
          <h2 className={`mt-1 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'সরকারি VaxEPI পোর্টালের পাশাপাশি শেষ-মাইল ব্যবধান পূরণে আমাদের ভূমিকা'
              : 'How TikaTrack Bridges the Last-Mile Margin Alongside vaxepi.gov.bd'}
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--tt-border)]">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--tt-border)] bg-[var(--tt-subtle)] text-[var(--tt-ink-muted)]">
                <th className="px-3.5 py-2.5 font-semibold">{isBangla ? 'ক্ষেত্র' : 'Dimension'}</th>
                <th className="px-3.5 py-2.5 font-semibold">VaxEPI (Official Govt)</th>
                <th className="px-3.5 py-2.5 font-semibold text-[var(--tt-accent)]">
                  TikaTrack (Companion Wedge)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tt-border)]">
              {VAXEPI_COMPLEMENTARY_MATRIX.map((row) => (
                <tr key={row.dimension.en} className="align-top">
                  <td className="px-3.5 py-3 font-semibold text-[var(--tt-ink)]">
                    {row.dimension[language]}
                  </td>
                  <td className="px-3.5 py-3 text-[var(--tt-ink-muted)]">
                    {row.vaxEpiRole[language]}
                  </td>
                  <td className="px-3.5 py-3 font-medium text-[var(--tt-ink)]">
                    {row.tikaTrackWedge[language]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
