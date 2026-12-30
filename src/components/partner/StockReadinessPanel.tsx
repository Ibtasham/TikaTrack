import { useMemo, useState } from 'react';
import { PackageCheck, Plus, Trash2, AlertTriangle } from 'lucide-react';

import { useI18n } from '../../i18n';
import {
  addStockAlert,
  ANTIGEN_OPTIONS,
  loadStockAlerts,
  removeStockAlert,
  summarizeStockReadiness,
  type StockAlertEntry,
  type StockAlertStatus,
} from '../../lib/stockAlertLog';

const STATUS_LABELS: Record<StockAlertStatus, { en: string; bn: string; tone: string }> = {
  in_stock: {
    en: 'In Stock',
    bn: 'মজুদ আছে',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  low_stock: {
    en: 'Low Stock',
    bn: 'সীমিত মজুদ',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  stocked_out: {
    en: 'Stocked Out',
    bn: 'মজুদ শেষ',
    tone: 'text-rose-700 dark:text-rose-400',
  },
  cold_chain_hold: {
    en: 'Cold-Chain Hold',
    bn: 'কোল্ড-চেইন স্থগিত',
    tone: 'text-rose-700 dark:text-rose-400',
  },
};

export function StockReadinessPanel() {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [alerts, setAlerts] = useState<StockAlertEntry[]>(() => loadStockAlerts());
  const [facilityLabel, setFacilityLabel] = useState('Local Clinic Desk');
  const [antigenCode, setAntigenCode] = useState<string>(ANTIGEN_OPTIONS[1]);
  const [status, setStatus] = useState<StockAlertStatus>('in_stock');
  const [alternateCentreNote, setAlternateCentreNote] = useState('');

  const summary = useMemo(() => summarizeStockReadiness(alerts), [alerts]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const next = addStockAlert({
      facilityLabel,
      antigenCode,
      status,
      alternateCentreNote,
    });
    setAlerts(next);
    setAlternateCentreNote('');
  };

  return (
    <section
      aria-labelledby="stock-readiness-heading"
      className="card-padded space-y-4 border border-[var(--tt-border)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'স্টক ও কোল্ড-চেইন সতর্কতা' : 'Stockout & Cold-Chain Alert Log'}
          </p>
          <h2
            id="stock-readiness-heading"
            className={`mt-1 text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
          >
            {isBangla
              ? 'ক্লিনিক প্রস্তুতি ও বিকল্প কেন্দ্র লগ'
              : 'Facility Antigen Readiness Log'}
          </h2>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'যাত্রার আগেই টিকা ঘাটতি বা কোল্ড-চেইন সমস্যার তথ্য নথিভুক্ত করুন (শুধুমাত্র লোকাল প্রোটোটাইপ, লাইভ সরকারি ইনভেন্টরি নয়)।'
              : 'Tracks clinic antigen holds so families aren’t sent on wasted trips—local operational prototype only (not connected to DGHS e-MIS).'}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
          <span className="text-rose-700 dark:text-rose-400">
            {isBangla ? `জরুরি: ${summary.criticalCount}` : `Critical: ${summary.criticalCount}`}
          </span>
          <span className="text-amber-700 dark:text-amber-400">
            {isBangla ? `সীমিত: ${summary.lowStockCount}` : `Low: ${summary.lowStockCount}`}
          </span>
          <span className="text-emerald-700 dark:text-emerald-400">
            {isBangla ? `পর্যাপ্ত: ${summary.inStockCount}` : `OK: ${summary.inStockCount}`}
          </span>
        </div>
      </div>

      <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-4">
        <input
          type="text"
          value={facilityLabel}
          onChange={(e) => setFacilityLabel(e.target.value)}
          placeholder={isBangla ? 'কেন্দ্রের নাম' : 'Facility label'}
          className="input-field text-xs"
          aria-label="Facility label"
        />
        <select
          value={antigenCode}
          onChange={(e) => setAntigenCode(e.target.value)}
          className="input-field text-xs"
          aria-label="Antigen"
        >
          {ANTIGEN_OPTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as StockAlertStatus)}
          className="input-field text-xs"
          aria-label="Stock status"
        >
          {(Object.keys(STATUS_LABELS) as StockAlertStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s][language]}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-primary btn-sm whitespace-nowrap">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {isBangla ? 'স্ট্যাটাস যোগ' : 'Log Status'}
        </button>
        <input
          type="text"
          value={alternateCentreNote}
          onChange={(e) => setAlternateCentreNote(e.target.value)}
          placeholder={
            isBangla
              ? 'বিকল্প নিকটস্থ কেন্দ্রের নোট (ঐচ্ছিক)'
              : 'Nearby alternate centre note if stocked out (optional)'
          }
          className="input-field text-xs sm:col-span-4"
        />
      </form>

      {alerts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--tt-border)] bg-[var(--tt-surface)] px-4 py-4 text-center text-xs text-[var(--tt-ink-muted)]">
          {isBangla
            ? 'কোনো স্থানীয় স্টক সতর্কতা এখনো রেকর্ড করা হয়নি।'
            : 'No local facility stock alerts logged yet.'}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--tt-border)] overflow-hidden rounded-xl border border-[var(--tt-border)]">
          {alerts.slice(0, 8).map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-2 bg-[var(--tt-card)] px-4 py-2.5 text-xs"
            >
              <div>
                <p className="font-semibold text-[var(--tt-ink)]">
                  {entry.antigenCode} · {entry.facilityLabel}
                </p>
                {entry.alternateCentreNote && (
                  <p className="text-[var(--tt-ink-muted)]">{entry.alternateCentreNote}</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className={`font-bold ${STATUS_LABELS[entry.status].tone}`}>
                  {(entry.status === 'stocked_out' || entry.status === 'cold_chain_hold') && (
                    <AlertTriangle className="mr-1 inline h-3 w-3" aria-hidden="true" />
                  )}
                  {STATUS_LABELS[entry.status][language]}
                </span>
                <button
                  type="button"
                  onClick={() => setAlerts(removeStockAlert(entry.id))}
                  aria-label="Remove stock log"
                  className="text-[var(--tt-ink-muted)] hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
