import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

import {
  BANGLADESH_EPI_SCHEDULE_METADATA,
  buildGovernedClaimCatalog,
  conflicts,
  GOVERNANCE_STATUSES,
  summarizeGovernedClaims,
  type GovernanceStatus,
  type GovernedClaim,
} from '../data/evidence';
import { DpgaAuditPanel } from '../components/evidence/DpgaAuditPanel';
import { EvidenceHygienePanel } from '../components/evidence/EvidenceHygienePanel';
import { SourceRegistryPanel } from '../components/evidence/SourceRegistryPanel';
import { WhoDakMatrixPanel } from '../components/evidence/WhoDakMatrixPanel';
import { useToast } from '../contexts/ToastContext';
import { useI18n } from '../i18n';
import { formatDate, localiseNumber } from '../lib/format';
import {
  buildConflictBriefMarkdown,
  buildSourceAuditList,
  computeEvidenceHygiene,
} from '../lib/evidenceAuditEngine';
import {
  applyReviewOverrides,
  createConflictResolutionDraft,
  createReviewDecision,
  deleteReviewOverride,
  generateGovernanceMarkdownReport,
  loadConflictDrafts,
  loadReviewOverrides,
  saveConflictDrafts,
  saveReviewOverrides,
  type ClaimReviewOverride,
  type ConflictResolutionDraft,
} from '../lib/evidenceReviewStore';

type FilterMode = 'ALL' | GovernanceStatus | 'EXPIRED' | 'MISSING_URL' | 'MISSING_DATE';

const PAGE_SIZE = 40;

function statusTextTone(status: GovernanceStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'CONFLICTING':
      return 'text-rose-700 dark:text-rose-400';
    case 'SOURCE_INSUFFICIENT':
    case 'OUTDATED':
      return 'text-amber-700 dark:text-amber-400';
    default:
      return 'text-sky-700 dark:text-sky-400';
  }
}

function downloadFile(filename: string, content: string, mimeType: string): void {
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

/**
 * `/evidence` — Evidence Transparency & Administrative Review Workflow.
 *
 * Shows every governed clinical/programme claim, its exact source provenance,
 * Bangladesh EPI schedule version metadata (including the unresolved C-006 TCV
 * gap), open source conflicts, and a local-only review workflow that strictly
 * blocks AI models from promoting claims to VERIFIED.
 */
export default function EvidencePage() {
  const { t, language } = useI18n();
  const isBangla = language === 'bn';
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [overrides, setOverrides] = useState<Record<string, ClaimReviewOverride>>(() =>
    loadReviewOverrides(),
  );
  const [conflictDrafts, setConflictDrafts] = useState<Record<string, ConflictResolutionDraft>>(() =>
    loadConflictDrafts(),
  );
  const [activeConflictId, setActiveConflictId] = useState<string | null>(null);
  const [draftUrl, setDraftUrl] = useState('');
  const [draftEffectiveDate, setDraftEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [draftRole, setDraftRole] = useState('');
  const [draftRationale, setDraftRationale] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const [filterMode, setFilterMode] = useState<FilterMode>('ALL');
  const [epiOnly, setEpiOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Local review editor state for the currently expanded claim
  const [reviewerRole, setReviewerRole] = useState('');
  const [reviewStatus, setReviewStatus] = useState<GovernanceStatus>('PENDING_REVIEW');
  const [reviewDate, setReviewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reviewConflictRef, setReviewConflictRef] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  const baseCatalog = useMemo(() => buildGovernedClaimCatalog(), []);
  const catalog = useMemo(
    () => applyReviewOverrides(baseCatalog, overrides),
    [baseCatalog, overrides],
  );
  const summary = useMemo(() => summarizeGovernedClaims(catalog), [catalog]);
  const hygiene = useMemo(() => computeEvidenceHygiene(), []);
  const sourceAuditRows = useMemo(() => buildSourceAuditList(catalog), [catalog]);
  const [sourceFilterId, setSourceFilterId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((claim) => {
      if (epiOnly && !claim.isBangladeshRoutineEpi) return false;
      if (sourceFilterId && claim.sourceId !== sourceFilterId) return false;
      if (filterMode === 'EXPIRED' && !claim.isSourceExpired) return false;
      if (filterMode === 'MISSING_URL' && !claim.hasInvalidOrMissingUrl) return false;
      if (filterMode === 'MISSING_DATE' && Boolean(claim.publicationDate)) return false;
      if (
        filterMode !== 'ALL' &&
        filterMode !== 'EXPIRED' &&
        filterMode !== 'MISSING_URL' &&
        filterMode !== 'MISSING_DATE' &&
        claim.reviewStatus !== filterMode
      ) {
        return false;
      }
      if (!q) return true;
      return (
        claim.claimId.toLowerCase().includes(q) ||
        claim.subjectId.toLowerCase().includes(q) ||
        claim.subjectLabel.en.toLowerCase().includes(q) ||
        claim.subjectLabel.bn.toLowerCase().includes(q) ||
        claim.textEn.toLowerCase().includes(q) ||
        claim.textBn.toLowerCase().includes(q) ||
        claim.sourceOrganization.toLowerCase().includes(q) ||
        claim.claimKind.toLowerCase().includes(q) ||
        (claim.sourceId ?? '').toLowerCase().includes(q)
      );
    });
  }, [catalog, epiOnly, filterMode, query, sourceFilterId]);

  const shown = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - shown.length);
  const scheduleMeta = BANGLADESH_EPI_SCHEDULE_METADATA;

  const toggleClaim = (claim: GovernedClaim) => {
    if (expandedId === claim.claimId) {
      setExpandedId(null);
      setReviewError(null);
      return;
    }
    const existing = overrides[claim.claimId];
    setExpandedId(claim.claimId);
    setReviewerRole(existing?.reviewerRole ?? '');
    setReviewStatus(existing?.status ?? claim.reviewStatus);
    setReviewDate(existing?.reviewedAt ?? new Date().toISOString().slice(0, 10));
    setReviewConflictRef(existing?.conflictRef ?? '');
    setReviewNotes(existing?.notes ?? '');
    setReviewError(null);
  };

  const handleSaveReview = (claimId: string) => {
    const decision = createReviewDecision({
      claimId,
      status: reviewStatus,
      reviewerRole,
      actorType: 'human-clinical-reviewer',
      reviewedAt: reviewDate,
      notes: reviewNotes,
      conflictRef: reviewConflictRef,
    });
    if (!decision.ok) {
      setReviewError(decision.error);
      return;
    }
    const next = { ...overrides, [claimId]: decision.override };
    setOverrides(next);
    saveReviewOverrides(next);
    setReviewError(null);
    toast.success(t('evidence.review.saved', claimId));
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      scheduleMetadata: scheduleMeta,
      summary,
      conflicts,
      claims: catalog,
    };
    downloadFile(
      'tikatrack-evidence-governance.json',
      JSON.stringify(payload, null, 2),
      'application/json',
    );
    toast.success(t('evidence.actions.exported'));
  };

  const handleExportMarkdown = () => {
    const report = generateGovernanceMarkdownReport(catalog);
    downloadFile('tikatrack-evidence-governance-report.md', report, 'text/markdown');
    toast.success(t('evidence.actions.exported'));
  };

  const handleResetOverrides = () => {
    setOverrides({});
    saveReviewOverrides({});
    setExpandedId(null);
    toast.info(t('evidence.actions.resetDone'));
  };

  const handleDeleteSingleOverride = (claimId: string) => {
    const next = deleteReviewOverride(overrides, claimId);
    setOverrides(next);
    saveReviewOverrides(next);
    setExpandedId(null);
    toast.info(isBangla ? `${claimId} ড্রাফট মুছে ফেলা হয়েছে` : `Cleared draft override for ${claimId}`);
  };

  const handleImportOverrides = (
    imported: Record<string, ClaimReviewOverride>,
    rejectedCount: number,
  ) => {
    const next = { ...overrides, ...imported };
    setOverrides(next);
    saveReviewOverrides(next);
    if (rejectedCount > 0) {
      toast.warning(
        isBangla
          ? `${rejectedCount}টি অননুমোদিত এন্ট্রি প্রত্যাখ্যাত হয়েছে`
          : `${rejectedCount} invalid/AI-promoted entry blocked`,
      );
    } else {
      toast.success(
        isBangla
          ? `${Object.keys(imported).length}টি পর্যালোচনা ড্রাফট ইমপোর্ট হয়েছে`
          : `Imported ${Object.keys(imported).length} review draft(s)`,
      );
    }
  };

  const handleQuickFilter = (mode: 'MISSING_URL' | 'MISSING_DATE' | 'OUTDATED' | 'CONFLICTING') => {
    setSourceFilterId(null);
    setFilterMode(mode);
    setVisibleCount(PAGE_SIZE);
    document.getElementById('claims-audit-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleFilterBySource = (sourceId: string) => {
    setSourceFilterId(sourceId);
    setFilterMode('ALL');
    setEpiOnly(false);
    setVisibleCount(PAGE_SIZE);
    document.getElementById('claims-audit-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopyConflictBrief = async (conflict: (typeof conflicts)[number]) => {
    try {
      await navigator.clipboard.writeText(buildConflictBriefMarkdown(conflict));
      toast.success(isBangla ? `${conflict.id} পর্যালোচনা ব্রিফ কপি হয়েছে` : `Copied ${conflict.id} review brief`);
    } catch {
      toast.info(isBangla ? 'ক্লিপবোর্ড অ্যাক্সেস পাওয়া যায়নি' : 'Clipboard unavailable');
    }
  };

  const openConflictDraft = (conflictId: string) => {
    if (activeConflictId === conflictId) {
      setActiveConflictId(null);
      setDraftError(null);
      return;
    }
    const existing = conflictDrafts[conflictId];
    setActiveConflictId(conflictId);
    setDraftUrl(existing?.primarySourceUrl ?? '');
    setDraftEffectiveDate(existing?.effectiveDate ?? new Date().toISOString().slice(0, 10));
    setDraftRole(existing?.reviewerRole ?? '');
    setDraftRationale(existing?.rationale ?? '');
    setDraftError(null);
  };

  const handleSaveConflictDraft = (conflictId: string) => {
    const res = createConflictResolutionDraft({
      conflictId,
      primarySourceUrl: draftUrl,
      effectiveDate: draftEffectiveDate,
      reviewerRole: draftRole,
      rationale: draftRationale,
    });
    if (!res.ok) {
      setDraftError(res.error);
      return;
    }
    const next = { ...conflictDrafts, [conflictId]: res.draft };
    setConflictDrafts(next);
    saveConflictDrafts(next);
    setDraftError(null);
    setActiveConflictId(null);
    toast.success(
      isBangla
        ? `${conflictId}-এর স্থানীয় ড্রাফট সংরক্ষিত হয়েছে`
        : `Saved local resolution draft for ${conflictId}`,
    );
  };

  const baseStatusById = useMemo(
    () => new Map(baseCatalog.map((c) => [c.claimId, c.reviewStatus])),
    [baseCatalog],
  );

  const num = (value: number) => localiseNumber(value, language);

  return (
    <div className="page-shell max-w-6xl">
      <header className="flex flex-col gap-4 border-b border-[var(--tt-border)] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {t('evidence.eyebrow')}
          </p>
          <h1 className={`section-title mt-2 ${isBangla ? 'font-bangla' : ''}`}>
            {t('evidence.title')}
          </h1>
          <p className={`section-subtitle max-w-3xl ${isBangla ? 'font-bangla' : ''}`}>
            {t('evidence.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="btn-primary btn-sm whitespace-nowrap shrink-0"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {t('evidence.actions.exportReport')}
            </span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="btn-secondary btn-sm whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>
              {t('evidence.actions.exportJson')}
            </span>
          </button>
          {Object.keys(overrides).length > 0 && (
            <button
              type="button"
              onClick={handleResetOverrides}
              className="btn-ghost btn-sm whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span className={isBangla ? 'font-bangla' : undefined}>
                {t('evidence.actions.resetOverrides')}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* --- Summary KPI grid ------------------------------------------------ */}
      <section className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-border)] sm:grid-cols-4 lg:grid-cols-8">
        {[
          { label: t('evidence.stats.total'), value: summary.total, tone: 'text-[var(--tt-ink)]' },
          { label: t('evidence.stats.verified'), value: summary.byStatus.VERIFIED, tone: 'text-emerald-700 dark:text-emerald-400' },
          { label: t('evidence.stats.pending'), value: summary.byStatus.PENDING_REVIEW, tone: 'text-sky-700 dark:text-sky-400' },
          { label: t('evidence.stats.insufficient'), value: summary.byStatus.SOURCE_INSUFFICIENT, tone: 'text-amber-700 dark:text-amber-400' },
          { label: t('evidence.stats.outdated'), value: summary.byStatus.OUTDATED, tone: 'text-amber-700 dark:text-amber-400' },
          { label: t('evidence.stats.conflicting'), value: summary.byStatus.CONFLICTING, tone: 'text-rose-700 dark:text-rose-400' },
          { label: t('evidence.stats.sources'), value: summary.totalSources, tone: 'text-[var(--tt-ink)]' },
          { label: t('evidence.stats.missingUrls'), value: summary.missingOrInvalidUrls, tone: 'text-neutral-700 dark:text-neutral-300' },
        ].map((item) => (
          <div key={item.label} className="bg-[var(--tt-card)] p-3.5">
            <p className={`text-[11px] font-medium text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
              {item.label}
            </p>
            <p className={`mt-1 text-xl font-bold tabular-nums ${item.tone}`}>
              {num(item.value)}
            </p>
          </div>
        ))}
      </section>

      {/* --- Evidence Hygiene Scorecard & Review Packet Exports -------------- */}
      <EvidenceHygienePanel
        hygiene={hygiene}
        claims={catalog}
        conflicts={conflicts}
        overrides={overrides}
        onImportOverrides={handleImportOverrides}
        onQuickFilter={handleQuickFilter}
      />

      {/* --- Versioned Bangladesh EPI Schedule Metadata ---------------------- */}
      <section className="card-padded mt-6" aria-labelledby="schedule-meta-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="schedule-meta-heading"
            className={`text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
          >
            {t('evidence.schedule.title')}
          </h2>
          <span className={`text-xs font-semibold ${statusTextTone(scheduleMeta.reviewStatus)}`}>
            {t(`evidence.status.${scheduleMeta.reviewStatus}`)}
          </span>
        </div>

        <dl className="mt-4 grid gap-px overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-border)] sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: t('evidence.schedule.version'), value: scheduleMeta.scheduleVersion },
            { label: t('evidence.schedule.country'), value: scheduleMeta.country },
            {
              label: t('evidence.schedule.published'),
              value: scheduleMeta.publicationDate
                ? formatDate(scheduleMeta.publicationDate, language)
                : t('evidence.schedule.notEstablished'),
            },
            {
              label: t('evidence.schedule.effective'),
              value: scheduleMeta.effectiveDate
                ? formatDate(scheduleMeta.effectiveDate, language)
                : t('evidence.schedule.notEstablished'),
            },
            {
              label: t('evidence.schedule.superseded'),
              value: scheduleMeta.supersededDate
                ? formatDate(scheduleMeta.supersededDate, language)
                : t('evidence.schedule.active'),
            },
            { label: t('evidence.schedule.authority'), value: scheduleMeta.issuingAuthority },
            {
              label: t('evidence.schedule.officialSource'),
              value: scheduleMeta.officialSource ?? t('evidence.schedule.notRegistered'),
            },
            {
              label: t('evidence.schedule.status'),
              value: t(`evidence.status.${scheduleMeta.reviewStatus}`),
            },
          ].map((row) => (
            <div key={row.label} className="bg-[var(--tt-card)] p-3">
              <dt className={`text-[11px] font-medium uppercase tracking-wide text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                {row.label}
              </dt>
              <dd className={`mt-1 text-xs font-medium text-[var(--tt-ink)] break-words ${isBangla ? 'font-bangla' : ''}`}>
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          <p className={`flex items-center gap-1.5 font-semibold ${isBangla ? 'font-bangla' : ''}`}>
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            {t('evidence.schedule.tcvGapTitle')}
          </p>
          <p className={`mt-1 leading-relaxed ${isBangla ? 'font-bangla' : ''}`}>
            {scheduleMeta.verificationNote[language]}
          </p>
        </div>

        <div className="mt-3 flex items-start gap-2.5 text-xs text-[var(--tt-ink-muted)]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <p className={isBangla ? 'font-bangla' : undefined}>
            <strong className="font-semibold text-[var(--tt-ink)]">{t('evidence.guard.title')}:</strong>{' '}
            {t('evidence.guard.body')}
          </p>
        </div>
      </section>

      {/* --- Search & Filters ------------------------------------------------ */}
      <section id="claims-audit-section" className="mt-6 space-y-3" aria-label={t('evidence.title')}>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--tt-ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder={t('evidence.filters.search')}
              className="input-field w-full pl-9 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {sourceFilterId && (
              <button
                type="button"
                onClick={() => setSourceFilterId(null)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--tt-border)] bg-[var(--tt-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--tt-ink)] hover:border-rose-400"
              >
                {isBangla ? 'উৎস:' : 'Source:'} {sourceFilterId} ×
              </button>
            )}
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[var(--tt-ink-muted)]">
              <input
                type="checkbox"
                checked={epiOnly}
                onChange={(event) => {
                  setEpiOnly(event.target.checked);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="h-4 w-4 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className={isBangla ? 'font-bangla' : undefined}>
                {t('evidence.filters.epiOnly')}
              </span>
            </label>
            <span className="font-medium text-[var(--tt-ink-muted)] tabular-nums">
              {t('evidence.filters.results', num(filtered.length))}
            </span>
          </div>
        </div>

        <div className="segmented-group flex-wrap" role="tablist" aria-label={t('evidence.filters.all')}>
          {(
            [
              { id: 'ALL', label: t('evidence.filters.all') },
              ...GOVERNANCE_STATUSES.map((status) => ({
                id: status,
                label: t(`evidence.status.${status}`),
              })),
              { id: 'EXPIRED', label: t('evidence.filters.expired') },
              { id: 'MISSING_URL', label: isBangla ? 'লিংক নেই' : 'Missing URL' },
              { id: 'MISSING_DATE', label: isBangla ? 'তারিখ নেই' : 'No Pub Date' },
            ] as Array<{ id: FilterMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filterMode === tab.id}
              onClick={() => {
                setFilterMode(tab.id);
                setVisibleCount(PAGE_SIZE);
              }}
              className={`segmented-tab whitespace-nowrap ${filterMode === tab.id ? 'segmented-tab-active' : ''}`}
            >
              <span className={isBangla ? 'font-bangla' : undefined}>{tab.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* --- Claim Audit List ------------------------------------------------ */}
      <section className="mt-4 space-y-2">
        {shown.length === 0 ? (
          <div className="card-padded text-center text-sm text-[var(--tt-ink-muted)]">
            {t('evidence.list.empty')}
          </div>
        ) : (
          shown.map((claim) => {
            const isExpanded = expandedId === claim.claimId;
            const hasOverride = Boolean(overrides[claim.claimId]);
            return (
              <article key={claim.claimId} className="card overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleClaim(claim)}
                  className="flex w-full cursor-pointer items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-[var(--tt-subtle)]"
                  aria-expanded={isExpanded}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[var(--tt-ink-muted)] tabular-nums">
                      <span className="font-mono font-medium">{claim.claimId}</span>
                      {' · '}
                      <span>{claim.claimKind}</span>
                      {' · '}
                      <span>
                        {claim.isBangladeshRoutineEpi
                          ? t('evidence.claim.routineEpi')
                          : t('evidence.claim.otherProgramme')}
                      </span>
                      {' · '}
                      <span className={`font-semibold ${statusTextTone(claim.reviewStatus)}`}>
                        {t(`evidence.status.${claim.reviewStatus}`)}
                      </span>
                      {claim.isSourceExpired && (
                        <>
                          {' · '}
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            {t('evidence.filters.expired')}
                          </span>
                        </>
                      )}
                      {hasOverride && (
                        <>
                          {' · '}
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {baseStatusById.get(claim.claimId) !== claim.reviewStatus
                              ? `${baseStatusById.get(claim.claimId)} → ${claim.reviewStatus}`
                              : isBangla
                                ? 'ড্রাফট হালনাগাদ'
                                : 'Draft updated'}
                          </span>
                        </>
                      )}
                    </p>
                    <h3 className={`mt-1 text-sm font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                      {claim.subjectLabel[language]}
                    </h3>
                    <p className={`mt-1 line-clamp-2 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                      {isBangla ? claim.textBn : claim.textEn}
                    </p>
                  </div>
                  <span className="mt-1 shrink-0 text-[var(--tt-ink-muted)]" aria-hidden="true">
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </span>
                </button>

                {isExpanded && (
                  <div className="border-t border-[var(--tt-border)] bg-[var(--tt-subtle)]/50 p-4 space-y-4">
                    <div className="grid gap-3 md:grid-cols-2 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--tt-ink)]">{t('evidence.claim.english')}</p>
                        <p className="mt-1 text-[var(--tt-ink-muted)] leading-relaxed">{claim.textEn}</p>
                      </div>
                      <div>
                        <p className={`font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                          {t('evidence.claim.bangla')}
                        </p>
                        <p className="mt-1 font-bangla text-[var(--tt-ink-muted)] leading-relaxed">{claim.textBn}</p>
                      </div>
                    </div>

                    <dl className="grid gap-3 border-t border-[var(--tt-border)] pt-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <dt className="font-medium text-[var(--tt-ink-muted)]">{t('evidence.claim.sourceOrg')}</dt>
                        <dd className="mt-0.5 font-medium text-[var(--tt-ink)]">{claim.sourceOrganization}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[var(--tt-ink-muted)]">{t('evidence.claim.sourceType')}</dt>
                        <dd className="mt-0.5 font-medium text-[var(--tt-ink)]">{claim.sourceType}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[var(--tt-ink-muted)]">{t('evidence.claim.published')}</dt>
                        <dd className="mt-0.5 font-medium text-[var(--tt-ink)]">
                          {claim.publicationDate ? formatDate(claim.publicationDate, language) : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[var(--tt-ink-muted)]">{t('evidence.claim.effective')}</dt>
                        <dd className="mt-0.5 font-medium text-[var(--tt-ink)]">
                          {claim.effectiveDate ? formatDate(claim.effectiveDate, language) : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[var(--tt-ink-muted)]">{t('evidence.claim.reviewerRole')}</dt>
                        <dd className="mt-0.5 font-medium text-[var(--tt-ink)]">{claim.reviewerRole}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[var(--tt-ink-muted)]">{t('evidence.claim.reviewDate')}</dt>
                        <dd className="mt-0.5 font-medium text-[var(--tt-ink)]">
                          {claim.reviewDate ? formatDate(claim.reviewDate, language) : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[var(--tt-ink-muted)]">{t('evidence.claim.lastCheck')}</dt>
                        <dd className="mt-0.5 font-medium text-[var(--tt-ink)]">
                          {formatDate(claim.lastVerificationDate, language)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[var(--tt-ink-muted)]">TikaBot</dt>
                        <dd className={`mt-0.5 font-semibold ${claim.approvedForAssistantFact ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                          {claim.approvedForAssistantFact
                            ? t('evidence.claim.assistantAllowed')
                            : t('evidence.claim.assistantBlocked')}
                        </dd>
                      </div>
                    </dl>

                    <div className="text-xs">
                      <p className="font-medium text-[var(--tt-ink-muted)]">{t('evidence.claim.sourceUrl')}</p>
                      {claim.sourceUrl ? (
                        <a
                          href={claim.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link mt-0.5 inline-flex items-center gap-1 break-all"
                        >
                          {claim.sourceUrl}
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ) : (
                        <p className="mt-0.5 text-amber-700 dark:text-amber-400">{t('evidence.claim.noUrl')}</p>
                      )}
                      {claim.isSourceExpired && (
                        <p className="mt-1 font-medium text-amber-700 dark:text-amber-400">
                          {t('evidence.claim.expiredWarning')}
                        </p>
                      )}
                    </div>

                    <div className="text-xs">
                      <p className="font-medium text-[var(--tt-ink-muted)]">{t('evidence.claim.context')}</p>
                      <p className="mt-0.5 text-[var(--tt-ink)]">{claim.clinicalContext}</p>
                      {claim.claimKind !== 'faq-general' &&
                        claim.claimKind !== 'faq-schedule' &&
                        !claim.claimId.startsWith('CLM-faq-') && (
                          <Link
                            to={`/vaccines/${claim.subjectId}`}
                            className="link mt-1.5 inline-flex items-center gap-1"
                          >
                            {claim.subjectLabel[language]}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        )}
                    </div>

                    {/* --- Local administrative review form ---------------- */}
                    <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] p-4">
                      <h4 className={`text-xs font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                        {t('evidence.review.title')}
                      </h4>
                      <p className={`mt-1 text-[11px] text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                        {t('evidence.review.notice')}
                      </p>

                      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="text-xs">
                          <span className="font-medium text-[var(--tt-ink-muted)]">
                            {t('evidence.review.roleLabel')}
                          </span>
                          <input
                            type="text"
                            value={reviewerRole}
                            onChange={(event) => setReviewerRole(event.target.value)}
                            placeholder={t('evidence.review.rolePlaceholder')}
                            className="input-field mt-1 w-full text-xs"
                          />
                        </label>
                        <label className="text-xs">
                          <span className="font-medium text-[var(--tt-ink-muted)]">
                            {t('evidence.review.statusLabel')}
                          </span>
                          <select
                            value={reviewStatus}
                            onChange={(event) => setReviewStatus(event.target.value as GovernanceStatus)}
                            className="input-field mt-1 w-full text-xs"
                          >
                            {GOVERNANCE_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {t(`evidence.status.${status}`)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs">
                          <span className="font-medium text-[var(--tt-ink-muted)]">
                            {t('evidence.review.dateLabel')}
                          </span>
                          <input
                            type="date"
                            value={reviewDate}
                            onChange={(event) => setReviewDate(event.target.value)}
                            className="input-field mt-1 w-full text-xs"
                          />
                        </label>
                        <label className="text-xs">
                          <span className="font-medium text-[var(--tt-ink-muted)]">
                            {t('evidence.review.conflictLabel')}
                          </span>
                          <input
                            type="text"
                            value={reviewConflictRef}
                            onChange={(event) => setReviewConflictRef(event.target.value)}
                            placeholder="e.g., C-006"
                            className="input-field mt-1 w-full text-xs"
                          />
                        </label>
                      </div>

                      <label className="mt-3 block text-xs">
                        <span className="font-medium text-[var(--tt-ink-muted)]">
                          {t('evidence.review.notesLabel')}
                        </span>
                        <textarea
                          rows={2}
                          value={reviewNotes}
                          onChange={(event) => setReviewNotes(event.target.value)}
                          placeholder={t('evidence.review.notesPlaceholder')}
                          className="input-field mt-1 w-full text-xs"
                        />
                      </label>

                      {reviewError && (
                        <p className="mt-2 text-xs font-medium text-rose-700 dark:text-rose-400" role="alert">
                          {reviewError}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        {hasOverride ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteSingleOverride(claim.claimId)}
                            className="btn-ghost btn-sm text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className={isBangla ? 'font-bangla' : undefined}>
                              {isBangla ? 'ড্রাফট রিসেট' : 'Clear Draft'}
                            </span>
                          </button>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          onClick={() => handleSaveReview(claim.claimId)}
                          className="btn-primary btn-sm"
                        >
                          <span className={isBangla ? 'font-bangla' : undefined}>
                            {t('evidence.review.save')}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}

        {remaining > 0 && (
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              className="btn-secondary btn-sm"
            >
              {t('evidence.list.showMore', num(remaining))}
            </button>
          </div>
        )}
      </section>

      {/* --- Conflict Register ----------------------------------------------- */}
      <section className="card-padded mt-8" aria-labelledby="conflicts-heading">
        <h2
          id="conflicts-heading"
          className={`text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
        >
          {t('evidence.conflicts.title')}
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {conflicts.map((conflict) => {
            const isOpen = conflict.status === 'unresolved';
            return (
              <div
                key={conflict.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  isOpen
                    ? 'border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/30'
                    : 'border-[var(--tt-border)] bg-[var(--tt-subtle)]/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={`font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {conflict.id} — {conflict.title[language]}
                  </p>
                  <span
                    className={`font-semibold ${
                      isOpen
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {isOpen ? t('evidence.conflicts.open') : t('evidence.conflicts.resolved')}
                  </span>
                </div>
                <p className="mt-1.5 text-[var(--tt-ink-muted)] leading-relaxed">
                  <strong>{t('evidence.conflicts.requiredAction')}:</strong> {conflict.requiredAction}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--tt-border)]/70 pt-2">
                  <span className="font-mono text-[10px] text-[var(--tt-ink-muted)]">
                    {conflict.affectedLegacyIds.slice(0, 4).join(', ')}
                    {conflict.affectedLegacyIds.length > 4 ? ` +${conflict.affectedLegacyIds.length - 4}` : ''}
                    {conflictDrafts[conflict.id] ? ' · DRAFT STAGED' : ''}
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    {isOpen && (
                      <button
                        type="button"
                        onClick={() => openConflictDraft(conflict.id)}
                        className="link text-[11px] font-semibold"
                      >
                        <span className={isBangla ? 'font-bangla' : undefined}>
                          {conflictDrafts[conflict.id]
                            ? isBangla
                              ? 'ড্রাফট সম্পাদনা'
                              : 'Edit Draft'
                            : isBangla
                              ? 'সমাধান ড্রাফট'
                              : 'Stage Draft'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyConflictBrief(conflict)}
                      className="link inline-flex items-center gap-1 text-[11px] font-semibold"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span className={isBangla ? 'font-bangla' : undefined}>
                        {isBangla ? 'ব্রিফ কপি করুন' : 'Copy Review Brief'}
                      </span>
                    </button>
                  </div>
                </div>

                {activeConflictId === conflict.id && (
                  <div className="mt-3 space-y-2.5 rounded-lg border border-[var(--tt-border)] bg-[var(--tt-card)] p-3">
                    <p className={`text-[11px] text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                      {isBangla
                        ? 'শুধুমাত্র স্থানীয় ড্রাফট — মূল দ্বন্দ্ব রেজিস্টার পরিবর্তন করে না।'
                        : 'Local draft only — never modifies the canonical conflict register or bypasses human sign-off.'}
                    </p>
                    <input
                      type="url"
                      value={draftUrl}
                      onChange={(e) => setDraftUrl(e.target.value)}
                      placeholder="https://dghs.gov.bd/... (primary document URL)"
                      className="input-field w-full text-xs"
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="date"
                        value={draftEffectiveDate}
                        onChange={(e) => setDraftEffectiveDate(e.target.value)}
                        className="input-field w-full text-xs"
                      />
                      <input
                        type="text"
                        value={draftRole}
                        onChange={(e) => setDraftRole(e.target.value)}
                        placeholder={isBangla ? 'চিকিৎসক / ইপিআই বিশেষজ্ঞের পদবি' : 'Human reviewer role'}
                        className="input-field w-full text-xs"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={draftRationale}
                      onChange={(e) => setDraftRationale(e.target.value)}
                      placeholder={isBangla ? 'সমাধানের সংক্ষিপ্ত ভিত্তি ও সার্কুলার রেফারেন্স...' : 'Rationale and circular reference (min 10 chars)...'}
                      className="input-field w-full text-xs"
                    />
                    {draftError && (
                      <p className="text-[11px] font-medium text-rose-700 dark:text-rose-400" role="alert">
                        {draftError}
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveConflictId(null)}
                        className="btn-ghost btn-sm"
                      >
                        {isBangla ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveConflictDraft(conflict.id)}
                        className="btn-primary btn-sm"
                      >
                        {isBangla ? 'ড্রাফট সংরক্ষণ' : 'Save Draft'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* --- Source Registry, WHO DAK Matrix & DPGA Readiness --------------- */}
      <div className="mt-8 space-y-8">
        <SourceRegistryPanel rows={sourceAuditRows} onFilterClaimsBySource={handleFilterBySource} />
        <WhoDakMatrixPanel />
        <DpgaAuditPanel />
      </div>
    </div>
  );
}
