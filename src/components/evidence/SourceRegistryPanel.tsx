import { useMemo, useState } from 'react';
import { Database, ExternalLink, Filter, Search } from 'lucide-react';

import { useI18n } from '../../i18n';
import { formatDate, localiseNumber } from '../../lib/format';
import type { SourceAuditHealth, SourceAuditRow } from '../../lib/evidenceAuditEngine';

interface SourceRegistryPanelProps {
  rows: readonly SourceAuditRow[];
  onFilterClaimsBySource: (sourceId: string) => void;
}

type HealthFilter = 'ALL' | SourceAuditHealth;

function healthLabel(health: SourceAuditHealth, isBangla: boolean): string {
  switch (health) {
    case 'current':
      return isBangla ? 'হালনাগাদ (≤৫ বছর)' : 'Current (≤5y)';
    case 'outdated':
      return isBangla ? 'পুরোনো (>৫ বছর)' : 'Outdated (>5y)';
    case 'undated':
      return isBangla ? 'তারিখহীন' : 'Undated';
    case 'unverified':
      return isBangla ? 'পূর্ণপাঠ বাকি' : 'Pending full text';
    case 'rejected-guard':
      return isBangla ? 'প্রত্যাখ্যাত গার্ড' : 'Rejected guard';
  }
}

function healthTone(health: SourceAuditHealth): string {
  switch (health) {
    case 'current':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'outdated':
      return 'text-amber-700 dark:text-amber-400';
    case 'rejected-guard':
      return 'text-rose-700 dark:text-rose-400';
    default:
      return 'text-[var(--tt-ink-muted)]';
  }
}

export function SourceRegistryPanel({ rows, onFilterClaimsBySource }: SourceRegistryPanelProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const [query, setQuery] = useState('');
  const [healthFilter, setHealthFilter] = useState<HealthFilter>('ALL');

  const num = (v: number) => localiseNumber(v, language);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (healthFilter !== 'ALL' && row.health !== healthFilter) return false;
      if (!q) return true;
      return (
        row.source.id.toLowerCase().includes(q) ||
        row.source.title.toLowerCase().includes(q) ||
        row.source.publisher.toLowerCase().includes(q) ||
        row.source.url.toLowerCase().includes(q)
      );
    });
  }, [healthFilter, query, rows]);

  const counts = useMemo(() => {
    const map: Record<HealthFilter, number> = {
      ALL: rows.length,
      current: 0,
      outdated: 0,
      undated: 0,
      unverified: 0,
      'rejected-guard': 0,
    };
    for (const r of rows) map[r.health] += 1;
    return map;
  }, [rows]);

  return (
    <section className="card-padded" aria-labelledby="source-registry-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="source-registry-heading"
            className={`inline-flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
          >
            <Database className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            {isBangla ? 'নিবন্ধিত উৎস রেজিস্ট্রি ও স্বাস্থ্য নিরীক্ষা' : 'Registered Source Registry & Health Audit'}
          </h2>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'প্রতিটি উৎসকে যোগ্যতার স্তর, প্রকাশনার তারিখ ও ডকুমেন্ট-পর্যায়ের লিংক অনুযায়ী যাচাই করা হয়েছে। যেকোনো উৎসে ক্লিক করে তার সংশ্লিষ্ট দাবিগুলো দেখুন।'
              : 'Every declared source inspected for sufficiency tier, publication date, URL level, and linked claims. Rejected homepages remain deliberately registered to catch legacy citations.'}
          </p>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tt-ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isBangla ? 'উৎস আইডি, শিরোনাম বা প্রকাশক খুঁজুন...' : 'Search source id, title, publisher...'}
            className="input-field w-full pl-8 text-xs"
          />
        </div>
      </div>

      <div className="segmented-group mt-4 flex-wrap" role="tablist" aria-label={isBangla ? 'উৎস ফিল্টার' : 'Source health filter'}>
        {(
          ['ALL', 'current', 'outdated', 'undated', 'unverified', 'rejected-guard'] as HealthFilter[]
        ).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={healthFilter === key}
            onClick={() => setHealthFilter(key)}
            className={`segmented-tab whitespace-nowrap ${healthFilter === key ? 'segmented-tab-active' : ''}`}
          >
            <span className={isBangla ? 'font-bangla' : undefined}>
              {key === 'ALL' ? (isBangla ? 'সব' : 'All') : healthLabel(key, isBangla)}{' '}
              <span className="tabular-nums opacity-75">({num(counts[key])})</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--tt-border)]">
        <table className="min-w-full divide-y divide-[var(--tt-border)] text-left text-xs">
          <thead className="bg-[var(--tt-subtle)]/70 text-[11px] font-semibold uppercase tracking-wide text-[var(--tt-ink-muted)]">
            <tr>
              <th className="px-3 py-2.5">{isBangla ? 'উৎস' : 'Source'}</th>
              <th className="px-3 py-2.5">{isBangla ? 'যোগ্যতা' : 'Sufficiency'}</th>
              <th className="px-3 py-2.5">{isBangla ? 'প্রকাশনা' : 'Published'}</th>
              <th className="px-3 py-2.5">{isBangla ? 'অবস্থা' : 'Health'}</th>
              <th className="px-3 py-2.5 text-right">{isBangla ? 'দাবি' : 'Claims'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--tt-border)] bg-[var(--tt-card)]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-[var(--tt-ink-muted)]">
                  {isBangla ? 'কোনো উৎস পাওয়া যায়নি।' : 'No matching sources found.'}
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.source.id} className="hover:bg-[var(--tt-subtle)]/40">
                  <td className="px-3 py-2.5 align-top">
                    <div className="font-semibold text-[var(--tt-ink)]">{row.source.title}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--tt-ink-muted)]">
                      <code className="font-mono">{row.source.id}</code>
                      <span>·</span>
                      <span>{row.source.publisher}</span>
                      {row.source.url && (
                        <>
                          <span>·</span>
                          <a
                            href={row.source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link inline-flex items-center gap-0.5"
                          >
                            {isBangla ? 'খুলুন' : 'Open'}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </>
                      )}
                    </div>
                    {row.linkedConflictIds.length > 0 && (
                      <div className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        {isBangla ? 'সংশ্লিষ্ট দ্বন্দ্ব:' : 'Conflicts:'} {row.linkedConflictIds.join(', ')}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 align-top text-[11px] text-[var(--tt-ink-muted)] whitespace-nowrap">
                    {row.source.sufficiency}
                  </td>
                  <td className="px-3 py-2.5 align-top text-[11px] text-[var(--tt-ink)] whitespace-nowrap tabular-nums">
                    {row.source.publicationDate ? formatDate(row.source.publicationDate, language) : '—'}
                  </td>
                  <td className={`px-3 py-2.5 align-top text-[11px] font-semibold whitespace-nowrap ${healthTone(row.health)}`}>
                    {healthLabel(row.health, isBangla)}
                  </td>
                  <td className="px-3 py-2.5 align-top text-right whitespace-nowrap tabular-nums">
                    {row.linkedClaimCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => onFilterClaimsBySource(row.source.id)}
                        className="link inline-flex items-center gap-1 font-semibold"
                      >
                        <Filter className="h-3 w-3" aria-hidden="true" />
                        {num(row.linkedClaimCount)}
                      </button>
                    ) : (
                      <span className="text-[var(--tt-ink-muted)]">{num(0)}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
