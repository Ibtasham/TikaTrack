import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calculator,
  Download,
  KeyRound,
  Printer,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { ClinicPosterGenerator } from '../components/partner/ClinicPosterGenerator';
import { InteroperabilityExportPanel } from '../components/partner/InteroperabilityExportPanel';
import { RmgWorkplaceModule } from '../components/partner/RmgWorkplaceModule';
import { StockReadinessPanel } from '../components/partner/StockReadinessPanel';
import { VerifyDoseModal } from '../components/partner/VerifyDoseModal';
import { useProfiles } from '../contexts/ProfilesContext';
import { useToast } from '../contexts/ToastContext';
import { useI18n } from '../i18n';
import { buildAnonymizedCohortCsvRows } from '../lib/cohortExport';
import { computeOutreachMetrics, loadOutreachStore } from '../lib/communityOutreach';
import { downloadCSV, printElement } from '../lib/exporters';
import { localiseNumber, todayISO } from '../lib/format';
import {
  canRolePerformAction,
  generateIssuerKeyPair,
  verifyDoseAttestation,
  type IssuerKeyPair,
  type PartnerRole,
  type SignedDoseAttestation,
} from '../lib/issuerSigning';
import { loadOutreachTasks } from '../lib/outreachQueue';
import {
  addPartnerProspect,
  calculatePricingScenario,
  DEFAULT_PRICING_ASSUMPTIONS,
  inviteStaffMember,
  loadPartnerOrg,
  loadPartnerPipeline,
  savePartnerOrg,
  savePartnerPipeline,
  setStaffStatus,
  validatePartnerDemoRequest,
  type PartnerOrgType,
  type PartnerOrganizationRecord,
  type PartnerProspect,
  type PricingAssumptions,
} from '../lib/partnerEcosystem';
import { readJSON, STORAGE_PREFIX, writeJSON } from '../lib/storage';

const PARTNER_KEY_STORAGE = `${STORAGE_PREFIX}partner-issuer-key.v1`;
const PARTNER_ATTESTATIONS_STORAGE = `${STORAGE_PREFIX}partner-attestations.v1`;

type PartnerTab = 'overview' | 'organization' | 'operations' | 'pricing' | 'pipeline';

const ORG_TYPE_OPTIONS: Array<{ value: PartnerOrgType; label: string }> = [
  { value: 'private_clinic', label: 'Private pediatric clinic' },
  { value: 'vaccination_centre', label: 'Vaccination centre' },
  { value: 'ngo_programme', label: 'NGO immunization programme' },
  { value: 'social_enterprise', label: 'Health social enterprise' },
  { value: 'csr_sponsor', label: 'CSR / institutional sponsor' },
];

export default function PartnerDashboardPage() {
  const { t, language } = useI18n();
  const { profiles } = useProfiles();
  const toast = useToast();
  const isBangla = language === 'bn';
  const today = todayISO();

  const [activeTab, setActiveTab] = useState<PartnerTab>('operations');
  const [org, setOrg] = useState<PartnerOrganizationRecord>(() => loadPartnerOrg());
  const [cohortId, setCohortId] = useState('pilot-cohort-01');
  const [role, setRole] = useState<PartnerRole>('org_admin');
  const [keyPair, setKeyPair] = useState<IssuerKeyPair | null>(() =>
    readJSON<IssuerKeyPair | null>(PARTNER_KEY_STORAGE, null),
  );
  const [attestations, setAttestations] = useState<SignedDoseAttestation[]>(() =>
    readJSON<SignedDoseAttestation[]>(PARTNER_ATTESTATIONS_STORAGE, []),
  );
  const [verificationMap, setVerificationMap] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [receiptRef, setReceiptRef] = useState<HTMLElement | null>(null);

  // Staff invite state
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<PartnerRole>('clinician');
  const [locationDraft, setLocationDraft] = useState('');
  const [orgError, setOrgError] = useState<string | null>(null);

  // Pricing experiment state (editable scenario assumptions)
  const [assumptions, setAssumptions] = useState<PricingAssumptions>(DEFAULT_PRICING_ASSUMPTIONS);

  // Empty-first validation pipeline
  const [pipeline, setPipeline] = useState<PartnerProspect[]>(() => loadPartnerPipeline());
  const [prosOrg, setProsOrg] = useState('');
  const [prosType, setProsType] = useState<PartnerOrgType>('private_clinic');
  const [prosWtp, setProsWtp] = useState('');
  const [prosObjection, setProsObjection] = useState('');
  const [prosNext, setProsNext] = useState('');
  const [prosError, setProsError] = useState<string | null>(null);

  // Partner demo request form
  const [demoOrg, setDemoOrg] = useState('');
  const [demoType, setDemoType] = useState<PartnerOrgType>('private_clinic');
  const [demoName, setDemoName] = useState('');
  const [demoEmail, setDemoEmail] = useState('');
  const [demoNotes, setDemoNotes] = useState('');
  const [demoConsent, setDemoConsent] = useState(false);
  const [demoFeedback, setDemoFeedback] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    savePartnerOrg(org);
  }, [org]);

  useEffect(() => {
    savePartnerPipeline(pipeline);
  }, [pipeline]);

  useEffect(() => {
    if (keyPair) writeJSON(PARTNER_KEY_STORAGE, keyPair);
  }, [keyPair]);

  useEffect(() => {
    writeJSON(PARTNER_ATTESTATIONS_STORAGE, attestations);
  }, [attestations]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      attestations.map(async (att) => {
        const res = await verifyDoseAttestation(att);
        return [att.payload.id, res.valid] as const;
      }),
    ).then((pairs) => {
      if (cancelled) return;
      const next: Record<string, boolean> = {};
      for (const [id, ok] of pairs) next[id] = ok;
      setVerificationMap(next);
    });
    return () => {
      cancelled = true;
    };
  }, [attestations]);

  const outreachSummary = useMemo(() => {
    const store = loadOutreachStore();
    return computeOutreachMetrics({
      households: store.households,
      tasks: store.tasks,
      includeDemo: false,
    });
  }, []);

  const pricing = useMemo(() => calculatePricingScenario(assumptions), [assumptions]);

  const activeActor = useMemo(
    () =>
      org.members.find((m) => m.role === role && m.status === 'active') ?? {
        id: 'mem-preview',
        orgId: org.id,
        name: t(`partner.org.role.${role}`),
        email: 'preview@example.local',
        role,
        status: 'active' as const,
        addedAt: org.createdAt,
      },
    [org, role, t],
  );

  const handleGenerateKey = async () => {
    const pair = await generateIssuerKeyPair(org.id || 'clinic-local-01', org.name || 'Partner Clinic');
    setKeyPair(pair);
    toast.success(t('partner.org.keyReady'));
  };

  const handleInviteStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const res = inviteStaffMember(org, activeActor, {
      name: inviteName,
      email: inviteEmail,
      role: inviteRole,
    });
    if (res.error) {
      setOrgError(res.error);
      return;
    }
    setOrg(res.org);
    setInviteName('');
    setInviteEmail('');
    setOrgError(null);
  };

  const handleToggleMemberStatus = (memberId: string, nextStatus: 'active' | 'suspended') => {
    const res = setStaffStatus(org, activeActor, memberId, nextStatus);
    if (res.error) {
      setOrgError(res.error);
      return;
    }
    setOrg(res.org);
    setOrgError(null);
  };

  const handleAddLocation = () => {
    const trimmed = locationDraft.trim();
    if (!trimmed) return;
    setOrg((prev) => ({
      ...prev,
      serviceLocations: prev.serviceLocations.includes(trimmed)
        ? prev.serviceLocations
        : [...prev.serviceLocations, trimmed],
    }));
    setLocationDraft('');
  };

  const handleRevoke = (id: string) => {
    setAttestations((prev) =>
      prev.map((att) =>
        att.payload.id === id ? { ...att, revokedAt: new Date().toISOString() } : att,
      ),
    );
  };

  const handleExportAnonymized = () => {
    const rows = buildAnonymizedCohortCsvRows({
      cohortId: cohortId || 'pilot-cohort-01',
      profiles,
      outreachTasks: loadOutreachTasks(),
      attestations,
      todayISO: today,
    });
    downloadCSV(`tikatrack-anonymized-cohort-${today}.csv`, rows);
  };

  const handleAddProspect = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPartnerProspect(pipeline, {
      organization: prosOrg,
      prospectType: prosType,
      contactStatus: 'not_contacted',
      interviewCompleted: false,
      productInterest: 'unknown',
      willingnessToPay: prosWtp,
      mainObjections: prosObjection,
      nextAction: prosNext,
    });
    if (res.error) {
      setProsError(res.error);
      return;
    }
    setPipeline(res.prospects);
    setProsOrg('');
    setProsWtp('');
    setProsObjection('');
    setProsNext('');
    setProsError(null);
  };

  const handleExportPipeline = () => {
    const rows = [
      ['Organization', 'Type', 'Status', 'Interview Completed', 'Interest', 'Willingness to Pay', 'Objections', 'Next Action'],
      ...pipeline.map((p) => [
        p.organization,
        p.prospectType,
        p.contactStatus,
        p.interviewCompleted ? 'Yes' : 'No',
        p.productInterest,
        p.willingnessToPay,
        p.mainObjections,
        p.nextAction,
      ]),
    ];
    downloadCSV(`tikatrack-partner-pipeline-${today}.csv`, rows);
  };

  const handleSubmitDemoRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = validatePartnerDemoRequest({
      organizationName: demoOrg,
      organizationType: demoType,
      contactName: demoName,
      contactEmail: demoEmail,
      notes: demoNotes,
      privacyConsent: demoConsent,
    });
    if (error) {
      setDemoFeedback({ tone: 'error', text: error });
      return;
    }
    try {
      const resp = await fetch('/api/partners/demo-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationName: demoOrg,
          organizationType: demoType,
          contactName: demoName,
          contactEmail: demoEmail,
          notes: demoNotes,
          privacyConsent: demoConsent,
        }),
      });
      const body = (await resp.json().catch(() => ({}))) as { error?: string };
      setDemoFeedback({
        tone: 'info',
        text:
          body.error ||
          'Request validated locally. Server email intake is not configured yet.',
      });
    } catch {
      setDemoFeedback({
        tone: 'info',
        text: 'Offline mode: request validated on-device, but no server message was sent.',
      });
    }
  };

  const canVerify = canRolePerformAction(role, 'verify_dose');
  const canExport = canRolePerformAction(role, 'export_anonymized');
  const num = (v: number) => localiseNumber(v, language);

  const updateAssumption = (key: keyof PricingAssumptions, value: number) => {
    setAssumptions((prev) => ({ ...prev, [key]: Number.isFinite(value) ? value : 0 }));
  };

  return (
    <div className="page-shell space-y-6">
      <header className="border-b border-[var(--tt-border)] pb-6 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('partner.eyebrow')}</span>
            </p>
            <h1 className={`section-title mt-2 ${isBangla ? 'font-bangla' : ''}`}>
              {t('partner.title')}
            </h1>
            <p className={`section-subtitle max-w-2xl ${isBangla ? 'font-bangla' : ''}`}>
              {t('partner.subtitle')}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--tt-ink-muted)]">
            <span>{t('partner.org.roleLabel')}</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as PartnerRole)}
              className="input-field py-1.5 text-xs"
            >
              {(['org_admin', 'clinician', 'chw', 'viewer'] as const).map((r) => (
                <option key={r} value={r}>
                  {t(`partner.org.role.${r}`)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>
            {t('partner.prototypeNotice')} No DGHS or government system integration is claimed.
          </span>
        </p>

        <div className="segmented-group flex-wrap" role="tablist">
          {(
            [
              { id: 'overview', en: 'Partner overview', bn: 'পার্টনার পরিচিতি' },
              { id: 'operations', en: 'Clinic & NGO ops', bn: 'ক্লিনিক ও এনজিও' },
              { id: 'organization', en: 'Organization & staff', bn: 'প্রতিষ্ঠান ও কর্মী' },
              { id: 'pricing', en: 'Pricing scenarios', bn: 'মূল্য পরিকল্পনা' },
              { id: 'pipeline', en: 'Validation pipeline', bn: 'বাজার যাচাই' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeTab === item.id}
              onClick={() => setActiveTab(item.id)}
              className={`segmented-tab whitespace-nowrap ${activeTab === item.id ? 'segmented-tab-active' : ''}`}
            >
              <span className={isBangla ? 'font-bangla' : undefined}>
                {isBangla ? item.bn : item.en}
              </span>
            </button>
          ))}
        </div>
      </header>

      {/* --- TAB: PARTNER LANDING OVERVIEW + DEMO REQUEST -------------------- */}
      {activeTab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <section className="card-padded space-y-3">
              <h2 className="text-lg font-bold text-[var(--tt-ink)]">
                B2B2C Immunization Continuity for Bangladesh
              </h2>
              <p className="text-sm leading-relaxed text-[var(--tt-ink-muted)]">
                Essential family vaccination tracking and reminders stay free so disadvantaged households are never locked out. Clinics, NGOs, and sponsors fund optional partner dashboards, follow-up coordination, and verified cohort reporting — with zero advertising and zero monetization of children’s health data.
              </p>
              <ul className="grid gap-3 pt-2 sm:grid-cols-2 text-xs text-[var(--tt-ink)]">
                <li className="border-t border-[var(--tt-border)] pt-2">
                  <strong>Family & CHW Loop</strong>
                  <p className="mt-1 text-[var(--tt-ink-muted)]">Connects caregivers, community workers, and participating centres through expiring zero-PII pairing codes.</p>
                </li>
                <li className="border-t border-[var(--tt-border)] pt-2">
                  <strong>Offline Accessibility</strong>
                  <p className="mt-1 text-[var(--tt-ink-muted)]">Core schedules, dose logging, and outreach queues continue working on affordable Android devices without reliable data.</p>
                </li>
                <li className="border-t border-[var(--tt-border)] pt-2">
                  <strong>Auditable Impact</strong>
                  <p className="mt-1 text-[var(--tt-ink-muted)]">Tracks caregiver-reported vs. card/partner-verified outcomes separately with small-group privacy suppression.</p>
                </li>
                <li className="border-t border-[var(--tt-border)] pt-2">
                  <strong>Data Protection</strong>
                  <p className="mt-1 text-[var(--tt-ink-muted)]">Minimal fields, explicit consent gates, organization-level isolation, and no NID or default GPS collection.</p>
                </li>
              </ul>
            </section>
          </div>

          <form onSubmit={(e) => void handleSubmitDemoRequest(e)} className="card-padded space-y-3 lg:col-span-5 text-xs">
            <h2 className="text-base font-bold text-[var(--tt-ink)]">Request a Partner Pilot Demo</h2>
            <label className="block font-medium text-[var(--tt-ink-muted)]">
              Organization name
              <input className="input-field mt-1 w-full" value={demoOrg} onChange={(e) => setDemoOrg(e.target.value)} />
            </label>
            <label className="block font-medium text-[var(--tt-ink-muted)]">
              Organization type
              <select className="input-field mt-1 w-full" value={demoType} onChange={(e) => setDemoType(e.target.value as PartnerOrgType)}>
                {ORG_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
            <label className="block font-medium text-[var(--tt-ink-muted)]">
              Contact name
              <input className="input-field mt-1 w-full" value={demoName} onChange={(e) => setDemoName(e.target.value)} />
            </label>
            <label className="block font-medium text-[var(--tt-ink-muted)]">
              Work email
              <input type="email" className="input-field mt-1 w-full" value={demoEmail} onChange={(e) => setDemoEmail(e.target.value)} />
            </label>
            <label className="block font-medium text-[var(--tt-ink-muted)]">
              Notes (optional)
              <input className="input-field mt-1 w-full" value={demoNotes} onChange={(e) => setDemoNotes(e.target.value)} />
            </label>
            <label className="flex items-start gap-2 text-[var(--tt-ink)]">
              <input type="checkbox" className="mt-0.5" checked={demoConsent} onChange={(e) => setDemoConsent(e.target.checked)} />
              <span>I consent to TikaTrack storing this inquiry solely to follow up on a partner demo.</span>
            </label>
            {demoFeedback && (
              <p className={demoFeedback.tone === 'error' ? 'text-rose-700 dark:text-rose-400' : 'text-[var(--tt-ink-muted)]'} role="status">
                {demoFeedback.text}
              </p>
            )}
            <button type="submit" className="btn-primary btn-sm">Validate & submit inquiry</button>
          </form>
        </div>
      )}

      {/* --- TAB: CLINIC & NGO OPERATIONS (Preserves existing issuer flow) --- */}
      {activeTab === 'operations' && (
        <div className="space-y-6">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-border)] sm:grid-cols-4">
            <div className="bg-[var(--tt-card)] p-4">
              <dt className="text-xs text-[var(--tt-ink-muted)]">Enrolled households (real)</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums">{num(outreachSummary.householdsEnrolled)}</dd>
            </div>
            <div className="bg-[var(--tt-card)] p-4">
              <dt className="text-xs text-[var(--tt-ink-muted)]">Records needing verification</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums">{num(outreachSummary.recordsRequiringVerification)}</dd>
            </div>
            <div className="bg-[var(--tt-card)] p-4">
              <dt className="text-xs text-[var(--tt-ink-muted)]">Open follow-ups</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums">{num(outreachSummary.upcomingFollowUps)}</dd>
            </div>
            <div className="bg-[var(--tt-card)] p-4">
              <dt className="text-xs text-[var(--tt-ink-muted)]">Local attestations signed</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums">{num(attestations.length)}</dd>
            </div>
          </dl>

          <section className="card-padded space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--tt-ink)]">{t('partner.org.heading')}</h2>
                <p className="mt-1 text-xs text-[var(--tt-ink-muted)]">
                  {keyPair ? `${t('partner.org.keyReady')} · ${keyPair.issuerId}` : t('partner.org.keyMissing')}
                </p>
              </div>
              <button type="button" className="btn-secondary btn-sm whitespace-nowrap" onClick={() => void handleGenerateKey()}>
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('partner.org.generateKey')}</span>
              </button>
            </div>
          </section>

          <section ref={setReceiptRef} className="card-padded space-y-4 print-area">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[var(--tt-ink)]">{t('partner.attest.heading')}</h2>
              <div className="flex flex-wrap gap-2 no-print">
                <button type="button" onClick={() => receiptRef && printElement(receiptRef, `${org.name} Attestation Receipt`)} className="btn-ghost btn-sm">
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  Print receipt
                </button>
                <button type="button" disabled={!canVerify || !keyPair} onClick={() => setModalOpen(true)} className="btn-primary btn-sm whitespace-nowrap">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('partner.attest.openBtn')}</span>
                </button>
              </div>
            </div>
            {!canVerify && <p className="text-xs text-[var(--tt-ink-muted)]">{t('partner.attest.noPermission')}</p>}
            {attestations.length === 0 ? (
              <p className="py-6 text-sm text-[var(--tt-ink-muted)]">{t('partner.attest.empty')}</p>
            ) : (
              <ul className="divide-y divide-[var(--tt-border)]">
                {attestations.map((att) => {
                  const valid = verificationMap[att.payload.id];
                  return (
                    <li key={att.payload.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <p className="font-semibold text-[var(--tt-ink)]">
                          {att.payload.vaccineId.toUpperCase()}{att.payload.doseNumber ? ` #${att.payload.doseNumber}` : ''}
                          <span className="font-normal text-[var(--tt-ink-muted)]"> · {att.payload.administeredDate} · {att.payload.organizationName}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--tt-ink-muted)]">
                          <span className="font-mono">{att.payload.id}</span> · {att.payload.signerLabel} ·{' '}
                          <span className={att.revokedAt ? 'font-semibold text-rose-700' : valid ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-700'}>
                            {att.revokedAt ? t('partner.attest.revoked') : valid ? t('partner.attest.valid') : t('partner.attest.invalid')}
                          </span>
                        </p>
                      </div>
                      {canVerify && !att.revokedAt && (
                        <button type="button" onClick={() => handleRevoke(att.payload.id)} className="btn-ghost btn-sm text-rose-700 no-print">
                          {t('partner.attest.revokeBtn')}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <ClinicPosterGenerator organizationName={org.name} cohortId={cohortId} onCohortChange={setCohortId} />

          <section className="card-padded flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[var(--tt-ink)]">{t('partner.export.heading')}</h2>
              <p className="mt-1 max-w-2xl text-sm text-[var(--tt-ink-muted)]">{t('partner.export.subtitle')}</p>
            </div>
            <button type="button" disabled={!canExport} onClick={handleExportAnonymized} className="btn-secondary whitespace-nowrap">
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{t('partner.export.button')}</span>
            </button>
          </section>
        </div>
      )}

      {/* --- TAB: ORGANIZATION, STAFF & AUDIT TRAIL -------------------------- */}
      {activeTab === 'organization' && (
        <div className="space-y-6">
          <section className="card-padded space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--tt-ink)]">
              <Users className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
              Organization profile & service locations
            </h2>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <label>
                {t('partner.org.nameLabel')}
                <input className="input-field mt-1 w-full" value={org.name} onChange={(e) => setOrg((p) => ({ ...p, name: e.target.value }))} />
              </label>
              <label>
                {t('partner.org.idLabel')}
                <input className="input-field mt-1 w-full font-mono" value={org.id} onChange={(e) => setOrg((p) => ({ ...p, id: e.target.value }))} />
              </label>
              <div className="flex items-end gap-2">
                <input className="input-field flex-1" placeholder="Add service location" value={locationDraft} onChange={(e) => setLocationDraft(e.target.value)} />
                <button type="button" className="btn-secondary btn-sm" onClick={handleAddLocation}>Add</button>
              </div>
            </div>
            <p className="text-xs text-[var(--tt-ink-muted)]">
              Locations: {org.serviceLocations.join(' · ')}
            </p>
          </section>

          <section className="card-padded space-y-4">
            <h2 className="text-base font-bold text-[var(--tt-ink)]">Authorized staff & invitations</h2>
            <form onSubmit={handleInviteStaff} className="grid gap-3 sm:grid-cols-4 text-xs">
              <input className="input-field" placeholder="Staff name" value={inviteName} onChange={(e) => setInviteName(e.target.value)} />
              <input type="email" className="input-field" placeholder="staff@org.org" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
              <select className="input-field" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as PartnerRole)}>
                {(['org_admin', 'clinician', 'chw', 'viewer'] as const).map((r) => (
                  <option key={r} value={r}>{t(`partner.org.role.${r}`)}</option>
                ))}
              </select>
              <button type="submit" className="btn-primary btn-sm">Invite member</button>
            </form>
            {orgError && <p className="text-xs text-rose-700 dark:text-rose-400" role="alert">{orgError}</p>}
            <ul className="divide-y divide-[var(--tt-border)] text-xs">
              {org.members.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-semibold text-[var(--tt-ink)]">{m.name}</span> · {m.email} · {m.role} ·{' '}
                    <span className={m.status === 'suspended' ? 'text-rose-700' : 'text-emerald-700'}>{m.status}</span>
                  </div>
                  {role === 'org_admin' && m.id !== activeActor.id && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => handleToggleMemberStatus(m.id, m.status === 'suspended' ? 'active' : 'suspended')}
                    >
                      {m.status === 'suspended' ? 'Restore' : 'Suspend'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="card-padded space-y-2">
            <h2 className="text-base font-bold text-[var(--tt-ink)]">Audit trail</h2>
            <ul className="divide-y divide-[var(--tt-border)] text-xs tabular-nums">
              {org.auditLog.slice(0, 12).map((a) => (
                <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2 text-[var(--tt-ink-muted)]">
                  <span><strong className="text-[var(--tt-ink)]">{a.action}</strong> · {a.target} · by {a.actorName}</span>
                  <span>{a.timestamp.slice(0, 16).replace('T', ' ')}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* --- TAB: CONFIGURABLE PRICING SCENARIO CALCULATOR ------------------- */}
      {activeTab === 'pricing' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            Scenario projections only — all prices and volumes are editable assumptions, not validated market pricing or actual revenue. Essential family tracking remains free; children’s health records are never monetized or used for ads.
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <section className="card-padded grid gap-3 sm:grid-cols-2 lg:col-span-7 text-xs">
              {(
                [
                  ['partnerOrganizations', 'Partner organizations'],
                  ['participatingCentres', 'Participating centres'],
                  ['activeWorkerSeats', 'Active worker accounts'],
                  ['activeHouseholds', 'Active households'],
                  ['monthlySubscriptionPerOrgUsd', 'Monthly subscription / org (USD)'],
                  ['monthlySeatPriceUsd', 'Monthly seat price (USD)'],
                  ['monthlySponsoredHouseholdFeeUsd', 'Sponsored household fee / mo (USD)'],
                  ['monthlyHostingCostUsd', 'Hosting cost / mo (USD)'],
                  ['monthlySupportCostUsd', 'Support cost / mo (USD)'],
                  ['monthlyNotificationCostPerHouseholdUsd', 'Notification cost / household / mo (USD)'],
                  ['customerAcquisitionCostPerOrgUsd', 'CAC / org (USD)'],
                ] as Array<[keyof PricingAssumptions, string]>
              ).map(([key, label]) => (
                <label key={key} className="font-medium text-[var(--tt-ink-muted)]">
                  {label}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    className="input-field mt-1 w-full tabular-nums"
                    value={assumptions[key]}
                    onChange={(e) => updateAssumption(key, Number(e.target.value))}
                  />
                </label>
              ))}
            </section>

            <section className="card-padded space-y-4 lg:col-span-5">
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--tt-ink)]">
                <Calculator className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
                Scenario Output (USD)
              </h2>
              <dl className="divide-y divide-[var(--tt-border)] text-sm tabular-nums">
                {[
                  ['Monthly recurring revenue (scenario)', `$${pricing.mrrUsd.toLocaleString()}`],
                  ['Annual recurring revenue (scenario)', `$${pricing.arrUsd.toLocaleString()}`],
                  ['Variable operating cost / mo', `$${pricing.variableOperatingCostUsd.toLocaleString()}`],
                  ['Gross profit / mo', `$${pricing.grossProfitMonthlyUsd.toLocaleString()}`],
                  ['Gross margin', pricing.grossMarginPct !== null ? `${pricing.grossMarginPct}%` : '—'],
                  ['Break-even organizations', pricing.breakEvenOrganizations !== null ? String(pricing.breakEvenOrganizations) : '—'],
                  ['Est. 3-mo cash requirement', `$${pricing.estimatedUpfrontCashRequirementUsd.toLocaleString()}`],
                ].map(([label, val]) => (
                  <div key={label} className="flex items-center justify-between py-2.5">
                    <dt className="text-xs text-[var(--tt-ink-muted)]">{label}</dt>
                    <dd className="font-bold text-[var(--tt-ink)]">{val}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
      )}

      {/* --- TAB: MARKET VALIDATION PIPELINE (EMPTY-FIRST) ------------------- */}
      {activeTab === 'pipeline' && (
        <div className="space-y-6">
          <form onSubmit={handleAddProspect} className="card-padded grid gap-3 sm:grid-cols-3 text-xs">
            <input className="input-field" placeholder="Prospect organization" value={prosOrg} onChange={(e) => setProsOrg(e.target.value)} />
            <select className="input-field" value={prosType} onChange={(e) => setProsType(e.target.value as PartnerOrgType)}>
              {ORG_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <input className="input-field" placeholder="Willingness to pay (notes)" value={prosWtp} onChange={(e) => setProsWtp(e.target.value)} />
            <input className="input-field sm:col-span-2" placeholder="Main objections" value={prosObjection} onChange={(e) => setProsObjection(e.target.value)} />
            <input className="input-field" placeholder="Next action" value={prosNext} onChange={(e) => setProsNext(e.target.value)} />
            <div className="flex items-center justify-between gap-2 sm:col-span-3">
              {prosError ? <span className="text-rose-700">{prosError}</span> : <span className="text-[var(--tt-ink-muted)]">Zero pre-filled fake partners or signed contracts.</span>}
              <div className="flex gap-2">
                {pipeline.length > 0 && (
                  <button type="button" onClick={handleExportPipeline} className="btn-ghost btn-sm">Export CSV</button>
                )}
                <button type="submit" className="btn-primary btn-sm">Add prospect</button>
              </div>
            </div>
          </form>

          {pipeline.length === 0 ? (
            <div className="card-padded text-center text-sm text-[var(--tt-ink-muted)]">
              No partner prospects recorded yet. Add real customer-discovery interviews above as outreach begins.
            </div>
          ) : (
            <div className="overflow-x-auto card-padded">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--tt-border)] text-[var(--tt-ink-muted)]">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Organization</th>
                    <th className="py-2 pr-3 font-semibold">Type</th>
                    <th className="py-2 pr-3 font-semibold">Interview</th>
                    <th className="py-2 pr-3 font-semibold">Willingness to pay</th>
                    <th className="py-2 pr-3 font-semibold">Objections</th>
                    <th className="py-2 font-semibold">Next action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tt-border)]">
                  {pipeline.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 pr-3 font-semibold text-[var(--tt-ink)]">{p.organization}</td>
                      <td className="py-2 pr-3 text-[var(--tt-ink-muted)]">{p.prospectType}</td>
                      <td className="py-2 pr-3">
                        <input
                          type="checkbox"
                          checked={p.interviewCompleted}
                          onChange={(e) =>
                            setPipeline((prev) =>
                              prev.map((row) =>
                                row.id === p.id ? { ...row, interviewCompleted: e.target.checked } : row,
                              ),
                            )
                          }
                        />
                      </td>
                      <td className="py-2 pr-3 text-[var(--tt-ink-muted)]">{p.willingnessToPay || '—'}</td>
                      <td className="py-2 pr-3 text-[var(--tt-ink-muted)]">{p.mainObjections || '—'}</td>
                      <td className="py-2 text-[var(--tt-ink-muted)]">{p.nextAction || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="mt-6 space-y-6">
        <RmgWorkplaceModule />
        <StockReadinessPanel />
        <InteroperabilityExportPanel profiles={profiles} />
      </div>

      <VerifyDoseModal
        open={modalOpen}
        keyPair={keyPair}
        profiles={profiles}
        onClose={() => setModalOpen(false)}
        onSigned={(att) => setAttestations((prev) => [att, ...prev])}
      />
    </div>
  );
}
