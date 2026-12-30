import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Database,
  Download,
  KeyRound,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import { CampaignEquityPanel } from '../components/outreach/CampaignEquityPanel';
import { DropoutPlaybookPanel } from '../components/outreach/DropoutPlaybookPanel';
import { FollowUpCard } from '../components/outreach/FollowUpCard';
import { HpvMaternalPanel } from '../components/outreach/HpvMaternalPanel';
import { MicroplanPanel } from '../components/outreach/MicroplanPanel';
import { WhoBesdPanel } from '../components/outreach/WhoBesdPanel';
import type { CsvParsedHouseholdRow } from '../lib/outreachMicroplan';
import { useProfiles } from '../contexts/ProfilesContext';
import { useToast } from '../contexts/ToastContext';
import { useOnlineStatus } from '../hooks';
import { useI18n } from '../i18n';
import { downloadCSV } from '../lib/exporters';
import { localiseNumber, todayISO } from '../lib/format';
import { buildPrivacySafeReminderBody } from '../lib/notificationProvider';
import {
  assessVaccinationHistory,
  buildPrivacySafePairingPayload,
  computeOutreachMetrics,
  createDemoOutreachDataset,
  createFamilyPairingCode,
  DEFAULT_DEMO_ORG,
  DEFAULT_DEMO_WORKER,
  enqueueSyncOperation,
  filterAuthorizedHouseholds,
  filterAuthorizedTasks,
  generateFollowUpTasksForHouseholds,
  loadOutreachStore,
  logFollowUpContact,
  recordReminderDisplayed,
  redeemFamilyPairingCode,
  registerHousehold,
  retryFailedSyncItems,
  saveOutreachStore,
  type CommunityFollowUpTask,
  type ContactAttemptEntry,
  type FollowUpTaskStatus,
  type HistoryProvenance,
  type HouseholdRecord,
  type OutreachNetworkStore,
  type OutreachPrincipal,
  type OutreachRole,
  type VerificationSource,
} from '../lib/communityOutreach';
import {
  createOutreachTask,
  deriveOverdueTasksFromProfiles,
  loadOutreachTasks,
  logOutreachAttempt,
  saveOutreachTasks,
  sortOutreachTasks,
  type OutreachBarrierCode,
  type OutreachChannel,
  type OutreachStatus,
  type OutreachTask,
} from '../lib/outreachQueue';

type WorkspaceTab = 'dashboard' | 'households' | 'tasks' | 'review' | 'microplan' | 'playbook' | 'campaign' | 'pairing' | 'queue';
type LegacyFilterMode = 'open' | 'all' | OutreachStatus;

const PROVENANCE_OPTIONS: HistoryProvenance[] = [
  'official_card_verified',
  'chw_recorded',
  'caregiver_reported',
  'unknown',
  'potentially_overdue',
];

const TASK_STATUS_OPTIONS: FollowUpTaskStatus[] = [
  'pending',
  'contact_attempted',
  'caregiver_contacted',
  'visit_planned',
  'completed',
  'unable_to_contact',
  'referred',
  'cancelled',
];

const CONTACT_CHANNELS: ContactAttemptEntry['channel'][] = [
  'call',
  'home_visit',
  'sms',
  'whatsapp',
  'voice_call',
  'clinic_desk',
];

export default function OutreachPage() {
  const { t, language } = useI18n();
  const { profiles } = useProfiles();
  const toast = useToast();
  const online = useOnlineStatus();
  const isBangla = language === 'bn';
  const today = todayISO();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [role, setRole] = useState<OutreachRole>('community_worker');
  const [includeDemoInMetrics, setIncludeDemoInMetrics] = useState(false);

  const [store, setStore] = useState<OutreachNetworkStore>(() => loadOutreachStore());
  const [legacyTasks, setLegacyTasks] = useState<OutreachTask[]>(() => loadOutreachTasks());
  const [search, setSearch] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState<'ALL' | FollowUpTaskStatus>('ALL');
  const [legacyFilter, setLegacyFilter] = useState<LegacyFilterMode>('open');
  const [showLegacyAdd, setShowLegacyAdd] = useState(false);

  // Household assisted registration state
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [enrolChildName, setEnrolChildName] = useState('');
  const [enrolDob, setEnrolDob] = useState('');
  const [enrolApproxAge, setEnrolApproxAge] = useState('');
  const [enrolLocality, setEnrolLocality] = useState('');
  const [enrolGuardianLabel, setEnrolGuardianLabel] = useState('');
  const [enrolGuardianPhone, setEnrolGuardianPhone] = useState('');
  const [enrolHasCard, setEnrolHasCard] = useState(false);
  const [enrolCardRef, setEnrolCardRef] = useState('');
  const [enrolLanguage, setEnrolLanguage] = useState<'en' | 'bn'>(language);
  const [enrolProvenance, setEnrolProvenance] = useState<HistoryProvenance>('unknown');
  const [consentEnrol, setConsentEnrol] = useState(false);
  const [consentContact, setConsentContact] = useState(false);
  const [consentShare, setConsentShare] = useState(false);
  const [optSms, setOptSms] = useState(false);
  const [optVoice, setOptVoice] = useState(false);
  const [enrolError, setEnrolError] = useState<string | null>(null);

  // Follow-up contact logging inline state
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [logChannel, setLogChannel] = useState<ContactAttemptEntry['channel']>('call');
  const [logStatus, setLogStatus] = useState<FollowUpTaskStatus>('caregiver_contacted');
  const [logVisitDate, setLogVisitDate] = useState(today);
  const [logVerification, setLogVerification] = useState<VerificationSource>('none');
  const [logNote, setLogNote] = useState('');
  const [reminderPreviewText, setReminderPreviewText] = useState<string | null>(null);

  // Family pairing state
  const [redeemCode, setRedeemCode] = useState('');
  const [redeemConsent, setRedeemConsent] = useState(false);
  const [pairingFeedback, setPairingFeedback] = useState<string | null>(null);

  // Legacy quick queue form state
  const [legacyName, setLegacyName] = useState('');
  const [legacyDose, setLegacyDose] = useState('');
  const [legacyAntigen, setLegacyAntigen] = useState('');
  const [legacyDueDate, setLegacyDueDate] = useState(today);
  const [legacyPhone, setLegacyPhone] = useState('');
  const [legacyConsent, setLegacyConsent] = useState(false);
  const [legacyError, setLegacyError] = useState<string | null>(null);

  useEffect(() => {
    saveOutreachStore(store);
  }, [store]);

  useEffect(() => {
    saveOutreachTasks(legacyTasks);
  }, [legacyTasks]);

  const principal: OutreachPrincipal = useMemo(
    () => ({
      uid:
        role === 'caregiver'
          ? 'caregiver-demo-01'
          : role === 'partner_admin'
            ? 'admin-demo-01'
            : DEFAULT_DEMO_WORKER,
      displayName: t(`outreach.role.${role}`),
      role,
      orgId: DEFAULT_DEMO_ORG,
    }),
    [role, t],
  );

  const authorizedHouseholds = useMemo(
    () => filterAuthorizedHouseholds(principal, store.households),
    [principal, store.households],
  );

  const authorizedTasks = useMemo(
    () => filterAuthorizedTasks(principal, store.tasks, store.households),
    [principal, store.tasks, store.households],
  );

  const metrics = useMemo(
    () =>
      computeOutreachMetrics({
        households: authorizedHouseholds,
        tasks: authorizedTasks,
        includeDemo: includeDemoInMetrics,
      }),
    [authorizedHouseholds, authorizedTasks, includeDemoInMetrics],
  );

  const hasDemoRecords = useMemo(
    () => store.households.some((h) => h.isDemo) || store.tasks.some((task) => task.isDemo),
    [store.households, store.tasks],
  );

  const pendingSyncCount = useMemo(
    () => store.syncQueue.filter((item) => item.status === 'queued' || item.status === 'failed').length,
    [store.syncQueue],
  );
  const failedSyncCount = useMemo(
    () => store.syncQueue.filter((item) => item.status === 'failed').length,
    [store.syncQueue],
  );

  const sortedLegacyTasks = useMemo(() => sortOutreachTasks(legacyTasks, today), [legacyTasks, today]);
  const visibleLegacyTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedLegacyTasks.filter((task) => {
      if (legacyFilter === 'open' && ['completed', 'refused', 'relocated'].includes(task.status)) {
        return false;
      }
      if (legacyFilter !== 'all' && legacyFilter !== 'open' && task.status !== legacyFilter) {
        return false;
      }
      if (!q) return true;
      return (
        task.childDisplayName.toLowerCase().includes(q) ||
        task.doseLabel.toLowerCase().includes(q) ||
        task.contactPhone.toLowerCase().includes(q)
      );
    });
  }, [sortedLegacyTasks, legacyFilter, search]);

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return authorizedTasks.filter((task) => {
      if (taskStatusFilter !== 'ALL' && task.status !== taskStatusFilter) return false;
      if (!q) return true;
      return (
        task.childName.toLowerCase().includes(q) ||
        task.doseLabel.toLowerCase().includes(q) ||
        task.taskType.toLowerCase().includes(q)
      );
    });
  }, [authorizedTasks, search, taskStatusFilter]);

  const handleLoadDemo = () => {
    const demo = createDemoOutreachDataset(today);
    setStore((prev) => {
      const realHouseholds = prev.households.filter((h) => !h.isDemo);
      const realTasks = prev.tasks.filter((task) => !task.isDemo);
      return {
        ...prev,
        households: [...realHouseholds, ...demo.households],
        tasks: [...realTasks, ...demo.tasks],
      };
    });
    setIncludeDemoInMetrics(true);
    toast.info(t('outreach.network.demoBanner'));
  };

  const handleClearDemo = () => {
    setStore((prev) => ({
      ...prev,
      households: prev.households.filter((h) => !h.isDemo),
      tasks: prev.tasks.filter((task) => !task.isDemo),
      pairings: prev.pairings.filter((p) => !p.householdId.startsWith('demo-')),
    }));
    setIncludeDemoInMetrics(false);
  };

  const resetEnrolForm = () => {
    setEditingDraftId(null);
    setEnrolChildName('');
    setEnrolDob('');
    setEnrolApproxAge('');
    setEnrolLocality('');
    setEnrolGuardianLabel('');
    setEnrolGuardianPhone('');
    setEnrolHasCard(false);
    setEnrolCardRef('');
    setEnrolProvenance('unknown');
    setConsentEnrol(false);
    setConsentContact(false);
    setConsentShare(false);
    setOptSms(false);
    setOptVoice(false);
    setEnrolError(null);
  };

  const handleResumeDraft = (household: HouseholdRecord) => {
    const child = household.children[0];
    setEditingDraftId(household.id);
    setEnrolChildName(child?.preferredName === 'Draft Child' ? '' : (child?.preferredName ?? ''));
    setEnrolDob(child?.dateOfBirth ?? '');
    setEnrolApproxAge(
      child?.approximateAgeMonths !== null && child?.approximateAgeMonths !== undefined
        ? String(child.approximateAgeMonths)
        : '',
    );
    setEnrolLocality(household.locality);
    setEnrolGuardianLabel(household.guardianLabel);
    setEnrolGuardianPhone(household.guardianContact);
    setEnrolHasCard(Boolean(child?.hasEpiCard));
    setEnrolCardRef(child?.epiCardRef ?? '');
    setEnrolLanguage(household.preferredLanguage);
    setEnrolProvenance(child?.historyProvenance ?? 'unknown');
    setConsentEnrol(household.consent.enrolmentConsent);
    setConsentContact(household.consent.contactConsent);
    setConsentShare(household.consent.dataSharingConsent);
    setOptSms(household.consent.smsOptIn);
    setOptVoice(household.consent.voiceOptIn);
    setEnrolError(null);
  };

  const handleSaveHousehold = (isDraft: boolean) => {
    const approxAge = enrolApproxAge.trim() ? Number(enrolApproxAge) : null;
    const res = registerHousehold({
      id: editingDraftId ?? undefined,
      orgId: principal.orgId,
      assignedWorkerId: principal.role === 'community_worker' ? principal.uid : DEFAULT_DEMO_WORKER,
      locality: enrolLocality,
      preferredLanguage: enrolLanguage,
      guardianLabel: enrolGuardianLabel,
      guardianContact: enrolGuardianPhone,
      consent: {
        enrolmentConsent: consentEnrol,
        contactConsent: consentContact,
        dataSharingConsent: consentShare,
        smsOptIn: optSms,
        voiceOptIn: optVoice,
        whatsappOptIn: false,
        consentAt: consentEnrol || consentContact ? new Date().toISOString() : null,
      },
      childPreferredName: enrolChildName,
      childDateOfBirth: enrolDob || null,
      childApproxAgeMonths: Number.isFinite(approxAge) ? approxAge : null,
      hasEpiCard: enrolHasCard,
      epiCardRef: enrolCardRef,
      historyProvenance: enrolProvenance,
      isDraft,
      isDemo: false,
    });
    if (res.error || !res.household) {
      setEnrolError(res.error);
      return;
    }
    const saved = res.household;
    setStore((prev) => {
      const others = prev.households.filter((h) => h.id !== saved.id);
      const nextHouseholds = [saved, ...others];
      const autoTasks = isDraft
        ? []
        : generateFollowUpTasksForHouseholds([saved], prev.tasks, language, today);
      const nextQueue = enqueueSyncOperation(prev.syncQueue, {
        entityType: 'household',
        entityId: saved.id,
        operation: 'upsert',
        payload: { id: saved.id, orgId: saved.orgId, isDraft: saved.isDraft, version: saved.version },
      });
      return {
        ...prev,
        households: nextHouseholds,
        tasks: [...autoTasks, ...prev.tasks],
        syncQueue: nextQueue,
      };
    });
    resetEnrolForm();
    toast.success(t('outreach.toast.taskAdded'));
  };

  const handleBatchImportHouseholds = (rows: CsvParsedHouseholdRow[]): number => {
    const imported: HouseholdRecord[] = [];
    for (const row of rows) {
      if (row.error) continue;
      const res = registerHousehold({
        orgId: principal.orgId,
        assignedWorkerId: principal.role === 'community_worker' ? principal.uid : DEFAULT_DEMO_WORKER,
        locality: row.locality,
        preferredLanguage: row.preferredLanguage,
        guardianLabel: row.guardianLabel,
        guardianContact: row.guardianContact,
        consent: {
          enrolmentConsent: true,
          contactConsent: Boolean(row.guardianContact),
          dataSharingConsent: false,
          smsOptIn: false,
          voiceOptIn: false,
          whatsappOptIn: false,
          consentAt: new Date().toISOString(),
        },
        childPreferredName: row.childPreferredName,
        childDateOfBirth: row.childDateOfBirth,
        childApproxAgeMonths: row.childApproxAgeMonths,
        hasEpiCard: Boolean(row.epiCardRef),
        epiCardRef: row.epiCardRef,
        historyProvenance: row.epiCardRef ? 'official_card_verified' : 'unknown',
        isDraft: false,
        isDemo: false,
      });
      if (res.household) imported.push(res.household);
    }
    if (imported.length === 0) return 0;

    setStore((prev) => {
      const autoTasks = generateFollowUpTasksForHouseholds(imported, prev.tasks, language, today);
      let nextQueue = prev.syncQueue;
      for (const hh of imported) {
        nextQueue = enqueueSyncOperation(nextQueue, {
          entityType: 'household',
          entityId: hh.id,
          operation: 'upsert',
          payload: { id: hh.id, orgId: hh.orgId, isDraft: false, version: hh.version },
        });
      }
      return {
        ...prev,
        households: [...imported, ...prev.households],
        tasks: [...autoTasks, ...prev.tasks],
        syncQueue: nextQueue,
      };
    });
    toast.success(
      isBangla
        ? `${num(imported.length)}টি পরিবার আমদানি হয়েছে।`
        : `Imported ${imported.length} consented household(s).`,
    );
    return imported.length;
  };

  const handleGenerateSchedulerTasks = () => {
    const newTasks = generateFollowUpTasksForHouseholds(
      authorizedHouseholds,
      store.tasks,
      language,
      today,
    );
    if (newTasks.length === 0) {
      toast.info(t('outreach.toast.noNewOverdue'));
      return;
    }
    setStore((prev) => ({
      ...prev,
      tasks: [...newTasks, ...prev.tasks],
      syncQueue: newTasks.reduce(
        (q, item) =>
          enqueueSyncOperation(q, {
            entityType: 'task',
            entityId: item.id,
            operation: 'upsert',
            payload: { id: item.id, status: item.status, version: item.version },
          }),
        prev.syncQueue,
      ),
    }));
    toast.success(t('outreach.toast.imported', localiseNumber(newTasks.length, language)));
  };

  const handleSaveFollowUpLog = (taskId: string) => {
    setStore((prev) => {
      const nextTasks = logFollowUpContact(prev.tasks, taskId, {
        channel: logChannel,
        status: logStatus,
        note: logNote,
        recordedBy: principal.displayName,
        visitScheduledFor: logStatus === 'visit_planned' ? logVisitDate : null,
        verificationSource: logVerification,
      });
      const updated = nextTasks.find((tItem) => tItem.id === taskId);
      const nextQueue = updated
        ? enqueueSyncOperation(prev.syncQueue, {
            entityType: 'task',
            entityId: updated.id,
            operation: 'upsert',
            payload: { id: updated.id, status: updated.status, version: updated.version },
          })
        : prev.syncQueue;
      return { ...prev, tasks: nextTasks, syncQueue: nextQueue };
    });
    setActiveTaskId(null);
    setLogNote('');
    toast.success(t('outreach.toast.logSaved'));
  };

  const handlePreviewReminder = (task: CommunityFollowUpTask) => {
    const template =
      task.taskType === 'potentially_overdue'
        ? 'dose_overdue'
        : task.status === 'visit_planned'
          ? 'visit_instructions'
          : 'dose_due_soon';
    const message = buildPrivacySafeReminderBody(template, language, task.dueDate);
    setReminderPreviewText(message);
    // Safety invariant: previewing/displaying a reminder NEVER marks the task completed.
    setStore((prev) => ({
      ...prev,
      tasks: recordReminderDisplayed(prev.tasks, task.id),
    }));
  };

  const handleCreatePairing = (household: HouseholdRecord) => {
    const res = createFamilyPairingCode(principal, household, 24);
    if (res.error || !res.pairing) {
      setPairingFeedback(res.error);
      return;
    }
    setStore((prev) => ({
      ...prev,
      pairings: [res.pairing!, ...prev.pairings],
    }));
    setPairingFeedback(`Generated code ${res.pairing.codeDisplay} (expires in 24 hours).`);
  };

  const handleRevokePairing = (pairingId: string) => {
    const now = new Date().toISOString();
    setStore((prev) => ({
      ...prev,
      pairings: prev.pairings.map((p) => (p.id === pairingId ? { ...p, revokedAt: now } : p)),
    }));
  };

  const handleRedeemPairing = (event: React.FormEvent) => {
    event.preventDefault();
    const res = redeemFamilyPairingCode({
      code: redeemCode,
      caregiverUid: 'caregiver-demo-01',
      explicitCaregiverConsent: redeemConsent,
      pairings: store.pairings,
      households: store.households,
    });
    if (!res.ok) {
      setPairingFeedback(res.error);
      return;
    }
    setStore((prev) => ({ ...prev, pairings: res.pairings, households: res.households }));
    setRedeemCode('');
    setRedeemConsent(false);
    setPairingFeedback(`Linked household ${res.linkedHouseholdId} to caregiver-demo-01.`);
  };

  const handleExportActivityJson = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), metrics, households: authorizedHouseholds, tasks: authorizedTasks }, null, 2)],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tikatrack-outreach-activity-${today}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportLegacyCsv = () => {
    const rows = [
      ['Task ID', 'Household', 'Dose', 'Due Date', 'Days Overdue', 'Status', 'Attempts', 'Barrier', 'Rescheduled'],
      ...visibleLegacyTasks.map((task) => [
        task.id,
        task.childDisplayName,
        task.doseLabel,
        task.dueDate,
        String(task.daysOverdue),
        task.status,
        String(task.attemptCount),
        task.barrierCode,
        task.rescheduledDate || '',
      ]),
    ];
    downloadCSV(`tikatrack-outreach-${today}.csv`, rows);
  };

  const handleImportLegacyOverdue = () => {
    const imported = deriveOverdueTasksFromProfiles(profiles, legacyTasks, language, today);
    if (imported.length === 0) {
      toast.info(t('outreach.toast.noNewOverdue'));
      return;
    }
    setLegacyTasks((prev) => [...prev, ...imported]);
    toast.success(t('outreach.toast.imported', localiseNumber(imported.length, language)));
  };

  const handleAddLegacyTask = (event: React.FormEvent) => {
    event.preventDefault();
    const res = createOutreachTask(
      {
        childDisplayName: legacyName,
        doseLabel: legacyDose,
        antigenId: legacyAntigen || 'custom',
        dueDate: legacyDueDate,
        contactPhone: legacyPhone,
        consentRecorded: legacyConsent,
      },
      today,
    );
    if (res.error || !res.task) {
      setLegacyError(res.error);
      return;
    }
    setLegacyTasks((prev) => [res.task!, ...prev]);
    setLegacyName('');
    setLegacyDose('');
    setLegacyAntigen('');
    setLegacyPhone('');
    setLegacyConsent(false);
    setLegacyError(null);
    setShowLegacyAdd(false);
    toast.success(t('outreach.toast.taskAdded'));
  };

  const handleLogLegacyAttempt = (
    taskId: string,
    entry: {
      channel: OutreachChannel;
      outcome: OutreachStatus;
      barrierCode: OutreachBarrierCode;
      note?: string;
      rescheduledDate?: string | null;
    },
  ) => {
    setLegacyTasks((prev) => logOutreachAttempt(prev, taskId, entry));
    toast.success(t('outreach.toast.logSaved'));
  };

  const num = (v: number) => localiseNumber(v, language);

  return (
    <div className="page-shell space-y-6">
      <header className="border-b border-[var(--tt-border)] pb-6 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
              <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('outreach.eyebrow')}</span>
            </p>
            <h1 className={`section-title mt-2 ${isBangla ? 'font-bangla' : ''}`}>
              {t('outreach.title')}
            </h1>
            <p className={`section-subtitle max-w-2xl ${isBangla ? 'font-bangla' : ''}`}>
              {t('outreach.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--tt-ink-muted)]">
              <span>{t('outreach.network.roleLabel')}</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as OutreachRole)}
                className="input-field py-1.5 text-xs"
              >
                <option value="community_worker">{t('outreach.role.community_worker')}</option>
                <option value="partner_admin">{t('outreach.role.partner_admin')}</option>
                <option value="caregiver">{t('outreach.role.caregiver')}</option>
              </select>
            </label>
            {hasDemoRecords ? (
              <button type="button" onClick={handleClearDemo} className="btn-ghost btn-sm whitespace-nowrap">
                {t('outreach.network.clearDemo')}
              </button>
            ) : (
              <button type="button" onClick={handleLoadDemo} className="btn-secondary btn-sm whitespace-nowrap">
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('outreach.network.loadDemo')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--tt-ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            {online ? (
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--tt-accent)]" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            )}
            <span className={isBangla ? 'font-bangla' : undefined}>{t('outreach.network.bannerLocal')}</span>
          </span>
          <span className="font-medium tabular-nums">
            {t('outreach.sync.pending', num(pendingSyncCount))}
          </span>
        </div>

        {hasDemoRecords && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('outreach.network.demoBanner')}
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
              <input
                type="checkbox"
                checked={includeDemoInMetrics}
                onChange={(e) => setIncludeDemoInMetrics(e.target.checked)}
                className="h-3.5 w-3.5 accent-amber-600"
              />
              {t('outreach.network.includeDemo')}
            </label>
          </div>
        )}

        {/* Workspace tabs */}
        <div className="segmented-group flex-wrap" role="tablist">
          {(['dashboard', 'households', 'tasks', 'review', 'microplan', 'playbook', 'campaign', 'pairing', 'queue'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`segmented-tab whitespace-nowrap ${activeTab === tab ? 'segmented-tab-active' : ''}`}
            >
              <span className={isBangla ? 'font-bangla' : undefined}>
                {tab === 'microplan'
                  ? isBangla
                    ? 'মাইক্রো-প্ল্যান ও CSV'
                    : 'Micro-Plan & CSV'
                  : tab === 'playbook'
                    ? isBangla
                      ? 'ঝুঁকি ও প্লেবুক'
                      : 'Risk & Playbook'
                    : tab === 'campaign'
                      ? isBangla
                        ? 'BRN-গ্যাপ ও সময়'
                        : 'BRN-Gap & Shifts'
                      : t(`outreach.tab.${tab}`)}
              </span>
            </button>
          ))}
        </div>
      </header>

      {/* --- TAB 1: DASHBOARD ------------------------------------------------ */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-border)] sm:grid-cols-4">
            {[
              { label: t('outreach.metric.households'), value: metrics.householdsEnrolled },
              { label: t('outreach.metric.children'), value: metrics.childrenRegistered },
              { label: t('outreach.metric.needVerification'), value: metrics.recordsRequiringVerification },
              { label: t('outreach.metric.upcoming'), value: metrics.upcomingFollowUps },
              { label: t('outreach.metric.completed'), value: metrics.tasksCompleted },
              { label: t('outreach.metric.contacted'), value: metrics.familiesContacted },
              { label: t('outreach.metric.verifiedOutcomes'), value: metrics.outcomesRecordedVerified },
              { label: t('outreach.metric.reportedOutcomes'), value: metrics.outcomesRecordedCaregiverReported },
            ].map(({ label, value }) => (
              <div key={label} className="bg-[var(--tt-card)] p-4">
                <dt className={`text-xs font-medium text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                  {label}
                </dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--tt-ink)]">{num(value)}</dd>
              </div>
            ))}
          </dl>

          <section className="card-padded flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[var(--tt-ink)]">{t('outreach.sync.title')}</h2>
              <p className="mt-1 text-xs text-[var(--tt-ink-muted)] tabular-nums">
                {t('outreach.sync.pending', num(pendingSyncCount))}
                {' · '}
                {store.lastSyncedAt
                  ? t('outreach.sync.lastSynced', store.lastSyncedAt.slice(0, 16))
                  : t('outreach.sync.never')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {failedSyncCount > 0 && (
                <button
                  type="button"
                  onClick={() => setStore((prev) => ({ ...prev, syncQueue: retryFailedSyncItems(prev.syncQueue) }))}
                  className="btn-secondary btn-sm"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('outreach.sync.retry')}
                </button>
              )}
              <button type="button" onClick={handleExportActivityJson} className="btn-primary btn-sm">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {t('outreach.sync.exportJson')}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* --- TAB 2: HOUSEHOLDS & ASSISTED ENROLMENT -------------------------- */}
      {activeTab === 'households' && (
        <div className="space-y-6">
          {role !== 'caregiver' && (
            <section className="card-padded space-y-4">
              <div>
                <h2 className="text-base font-bold text-[var(--tt-ink)]">{t('outreach.enrol.title')}</h2>
                <p className="mt-1 text-xs text-[var(--tt-ink-muted)]">{t('outreach.enrol.privacyNote')}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                <label className="font-medium text-[var(--tt-ink-muted)]">
                  {t('outreach.enrol.childName')}
                  <input className="input-field mt-1 w-full" value={enrolChildName} onChange={(e) => setEnrolChildName(e.target.value)} />
                </label>
                <label className="font-medium text-[var(--tt-ink-muted)]">
                  {t('outreach.enrol.dob')}
                  <input type="date" className="input-field mt-1 w-full" value={enrolDob} onChange={(e) => setEnrolDob(e.target.value)} />
                </label>
                <label className="font-medium text-[var(--tt-ink-muted)]">
                  {t('outreach.enrol.approxAge')}
                  <input type="number" min={0} max={240} className="input-field mt-1 w-full" value={enrolApproxAge} onChange={(e) => setEnrolApproxAge(e.target.value)} />
                </label>
                <label className="font-medium text-[var(--tt-ink-muted)]">
                  {t('outreach.enrol.locality')}
                  <input className="input-field mt-1 w-full" value={enrolLocality} onChange={(e) => setEnrolLocality(e.target.value)} />
                </label>
                <label className="font-medium text-[var(--tt-ink-muted)]">
                  {t('outreach.enrol.guardianLabel')}
                  <input className="input-field mt-1 w-full" value={enrolGuardianLabel} onChange={(e) => setEnrolGuardianLabel(e.target.value)} />
                </label>
                <label className="font-medium text-[var(--tt-ink-muted)]">
                  {t('outreach.enrol.guardianPhone')}
                  <input type="tel" className="input-field mt-1 w-full" value={enrolGuardianPhone} onChange={(e) => setEnrolGuardianPhone(e.target.value)} placeholder="+8801..." />
                </label>
                <label className="font-medium text-[var(--tt-ink-muted)]">
                  {t('outreach.enrol.provenance')}
                  <select className="input-field mt-1 w-full" value={enrolProvenance} onChange={(e) => setEnrolProvenance(e.target.value as HistoryProvenance)}>
                    {PROVENANCE_OPTIONS.map((p) => (
                      <option key={p} value={p}>{t(`outreach.provenance.${p}`)}</option>
                    ))}
                  </select>
                </label>
                <label className="font-medium text-[var(--tt-ink-muted)]">
                  {t('outreach.enrol.cardRef')}
                  <input className="input-field mt-1 w-full" value={enrolCardRef} onChange={(e) => setEnrolCardRef(e.target.value)} />
                </label>
                <label className="font-medium text-[var(--tt-ink-muted)]">
                  {t('outreach.enrol.language')}
                  <select className="input-field mt-1 w-full" value={enrolLanguage} onChange={(e) => setEnrolLanguage(e.target.value as 'en' | 'bn')}>
                    <option value="bn">বাংলা</option>
                    <option value="en">English</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-[var(--tt-ink)]">
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={enrolHasCard} onChange={(e) => setEnrolHasCard(e.target.checked)} />{t('outreach.enrol.hasCard')}</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={consentEnrol} onChange={(e) => setConsentEnrol(e.target.checked)} />{t('outreach.enrol.consentEnrol')}</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={consentContact} onChange={(e) => setConsentContact(e.target.checked)} />{t('outreach.enrol.consentContact')}</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={consentShare} onChange={(e) => setConsentShare(e.target.checked)} />{t('outreach.enrol.consentShare')}</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={optSms} onChange={(e) => setOptSms(e.target.checked)} />{t('outreach.enrol.optSms')}</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={optVoice} onChange={(e) => setOptVoice(e.target.checked)} />{t('outreach.enrol.optVoice')}</label>
              </div>
              {enrolError && <p className="text-xs font-medium text-rose-700 dark:text-rose-400" role="alert">{enrolError}</p>}
              <div className="flex flex-wrap justify-end gap-2">
                {editingDraftId && (
                  <button type="button" onClick={resetEnrolForm} className="btn-ghost btn-sm">{t('outreach.actions.cancel')}</button>
                )}
                <button type="button" onClick={() => handleSaveHousehold(true)} className="btn-secondary btn-sm">
                  {t('outreach.enrol.saveDraft')}
                </button>
                <button type="button" onClick={() => handleSaveHousehold(false)} className="btn-primary btn-sm">
                  {t('outreach.enrol.saveComplete')}
                </button>
              </div>
            </section>
          )}

          <section className="space-y-3">
            {authorizedHouseholds.length === 0 ? (
              <div className="card-padded text-center text-sm text-[var(--tt-ink-muted)]">
                {t('outreach.empty.title')}
              </div>
            ) : (
              authorizedHouseholds.map((hh) => {
                const child = hh.children[0];
                return (
                  <article key={hh.id} className="card-padded flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[var(--tt-ink-muted)]">
                        {hh.locality || 'No locality'}
                        {' · '}
                        {t(`outreach.provenance.${child?.historyProvenance ?? 'unknown'}`)}
                        {hh.isDraft && ' · DRAFT'}
                        {hh.isDemo && ' · DEMO DATA'}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-[var(--tt-ink)]">{child?.preferredName}</h3>
                      <p className="mt-0.5 text-xs text-[var(--tt-ink-muted)]">
                        {hh.consent.contactConsent && hh.guardianContact ? hh.guardianContact : 'Contact withheld (no consent)'}
                      </p>
                    </div>
                    {hh.isDraft && role !== 'caregiver' && (
                      <button type="button" onClick={() => handleResumeDraft(hh)} className="btn-secondary btn-sm">
                        {t('outreach.enrol.resumeDraft')}
                      </button>
                    )}
                  </article>
                );
              })
            )}
          </section>
        </div>
      )}

      {/* --- TAB 3: FOLLOW-UP TASKS ------------------------------------------ */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tt-ink-muted)]" aria-hidden="true" />
                <input type="search" className="input-field w-full pl-8 text-xs" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('outreach.searchPlaceholder')} />
              </div>
              <select className="input-field text-xs" value={taskStatusFilter} onChange={(e) => setTaskStatusFilter(e.target.value as 'ALL' | FollowUpTaskStatus)}>
                <option value="ALL">{t('outreach.filter.all')}</option>
                {TASK_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{t(`outreach.taskStatus.${s}`)}</option>
                ))}
              </select>
            </div>
            {role !== 'caregiver' && (
              <button type="button" onClick={handleGenerateSchedulerTasks} className="btn-secondary btn-sm">
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {t('outreach.actions.syncOverdue')}
              </button>
            )}
          </div>

          <p className="text-xs text-[var(--tt-ink-muted)]">{t('outreach.reminder.neverCompletes')}</p>

          {reminderPreviewText && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
              <strong className="font-semibold">Privacy-safe reminder preview (not sent via SMS):</strong> {reminderPreviewText}
            </div>
          )}

          {visibleTasks.length === 0 ? (
            <div className="card-padded text-center text-sm text-[var(--tt-ink-muted)]">{t('outreach.empty.title')}</div>
          ) : (
            visibleTasks.map((task) => {
              const isEditing = activeTaskId === task.id;
              return (
                <article key={task.id} className="card-padded space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[var(--tt-ink-muted)] tabular-nums">
                        {t(`outreach.taskType.${task.taskType}`)}
                        {' · '}
                        <span className="font-semibold text-[var(--tt-ink)]">{t(`outreach.taskStatus.${task.status}`)}</span>
                        {' · '}
                        {task.dueDate}
                        {task.isDemo && ' · DEMO DATA'}
                      </p>
                      <h3 className="mt-1 text-sm font-bold text-[var(--tt-ink)]">{task.childName} — {task.doseLabel}</h3>
                      <p className="mt-0.5 text-xs text-[var(--tt-ink-muted)]">
                        Attempts: {num(task.contactAttempts.length)} · Reminders shown: {num(task.reminderDisplayedCount)} · Source: {task.verificationSource}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => handlePreviewReminder(task)} className="btn-ghost btn-sm">
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('outreach.reminder.preview')}
                      </button>
                      {role !== 'caregiver' && (
                        <button type="button" onClick={() => setActiveTaskId(isEditing ? null : task.id)} className="btn-primary btn-sm">
                          {isEditing ? t('outreach.actions.cancel') : t('outreach.actions.logAttempt')}
                        </button>
                      )}
                    </div>
                  </div>
                  {task.contactAttempts.length > 0 && (
                    <div className="border-t border-[var(--tt-border)] pt-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--tt-ink-muted)]">
                        {t('outreach.card.history', num(task.contactAttempts.length))}
                      </p>
                      <ul className="mt-1.5 space-y-1.5 text-xs text-[var(--tt-ink-muted)]">
                        {task.contactAttempts.map((attempt) => (
                          <li key={attempt.id} className="flex flex-wrap items-baseline justify-between gap-2">
                            <span>
                              <span className="font-medium text-[var(--tt-ink)]">{attempt.channel}</span>
                              {' · '}
                              {t(`outreach.taskStatus.${attempt.status}`)}
                              {attempt.note ? ` — ${attempt.note}` : ''}
                            </span>
                            <span className="tabular-nums text-[11px]">
                              {attempt.recordedBy} · {attempt.recordedAt.slice(0, 10)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {isEditing && (
                    <div className="grid gap-3 border-t border-[var(--tt-border)] pt-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                      <label>
                        {t('outreach.form.channel')}
                        <select className="input-field mt-1 w-full" value={logChannel} onChange={(e) => setLogChannel(e.target.value as ContactAttemptEntry['channel'])}>
                          {CONTACT_CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </label>
                      <label>
                        {t('outreach.form.outcome')}
                        <select className="input-field mt-1 w-full" value={logStatus} onChange={(e) => setLogStatus(e.target.value as FollowUpTaskStatus)}>
                          {TASK_STATUS_OPTIONS.map((s) => <option key={s} value={s}>{t(`outreach.taskStatus.${s}`)}</option>)}
                        </select>
                      </label>
                      <label>
                        Verification source
                        <select className="input-field mt-1 w-full" value={logVerification} onChange={(e) => setLogVerification(e.target.value as VerificationSource)}>
                          <option value="none">none</option>
                          {PROVENANCE_OPTIONS.map((p) => <option key={p} value={p}>{t(`outreach.provenance.${p}`)}</option>)}
                        </select>
                      </label>
                      {logStatus === 'visit_planned' && (
                        <label>
                          Visit date
                          <input type="date" className="input-field mt-1 w-full" value={logVisitDate} onChange={(e) => setLogVisitDate(e.target.value)} />
                        </label>
                      )}
                      <label className="sm:col-span-2 lg:col-span-3">
                        {t('outreach.form.note')}
                        <input className="input-field mt-1 w-full" value={logNote} onChange={(e) => setLogNote(e.target.value)} />
                      </label>
                      <div className="flex items-end justify-end">
                        <button type="button" onClick={() => handleSaveFollowUpLog(task.id)} className="btn-primary btn-sm">
                          {t('outreach.actions.saveLog')}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* --- TAB 4: OVERDUE & HISTORY REVIEW --------------------------------- */}
      {activeTab === 'review' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            {t('outreach.review.notice')}
          </div>
          {authorizedHouseholds.flatMap((hh) =>
            hh.children.map((child) => {
              const assessment = assessVaccinationHistory({
                provenance: child.historyProvenance,
                hasOfficialCard: child.hasEpiCard,
                doseRecords: child.doseRecords,
              });
              return (
                <article key={child.id} className="card-padded space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[var(--tt-ink)]">{child.preferredName}</h3>
                    <span className={`text-xs font-semibold ${assessment.requiresVerification ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      {t(`outreach.provenance.${assessment.classification}`)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--tt-ink-muted)]">
                    {isBangla ? assessment.explanationBn : assessment.explanationEn}
                  </p>
                  <p className="text-xs font-medium text-[var(--tt-ink)]">
                    Catch-up allowed: {assessment.canGenerateCatchUp ? 'Yes (confirm at EPI centre)' : 'Blocked until verified'} · Zero-dose assumed: No
                  </p>
                </article>
              );
            }),
          )}
        </div>
      )}

      {/* --- TAB 5: FAMILY PAIRING ------------------------------------------- */}
      {activeTab === 'pairing' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card-padded space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--tt-ink)]">
                <KeyRound className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
                {t('outreach.pairing.title')}
              </h2>
              <p className="mt-1 text-xs text-[var(--tt-ink-muted)]">{t('outreach.pairing.subtitle')}</p>
            </div>
            {pairingFeedback && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{pairingFeedback}</p>
            )}
            <ul className="space-y-2">
              {authorizedHouseholds.map((hh) => (
                <li key={hh.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--tt-border)] p-3 text-xs">
                  <span className="font-medium text-[var(--tt-ink)]">{hh.children[0]?.preferredName}</span>
                  {role !== 'caregiver' && (
                    <button type="button" onClick={() => handleCreatePairing(hh)} className="btn-secondary btn-sm">
                      {t('outreach.pairing.generate')}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {role !== 'caregiver' && (() => {
              const allowedIds = new Set(authorizedHouseholds.map((h) => h.id));
              const visiblePairings = store.pairings.filter((p) => allowedIds.has(p.householdId));
              if (visiblePairings.length === 0) return null;
              return (
                <ul className="space-y-2 border-t border-[var(--tt-border)] pt-3 text-xs">
                  {visiblePairings.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold">{p.codeDisplay}</span>
                        {' · '}
                        <span className="text-[var(--tt-ink-muted)]">{p.redeemedAt ? 'Used' : p.revokedAt ? 'Revoked' : `QR: ${buildPrivacySafePairingPayload(p.codeDisplay)}`}</span>
                      </div>
                      {!p.redeemedAt && !p.revokedAt && (
                        <button type="button" onClick={() => handleRevokePairing(p.id)} className="btn-ghost btn-sm">{t('outreach.pairing.revoke')}</button>
                      )}
                    </li>
                  ))}
                </ul>
              );
            })()}
          </section>

          <form onSubmit={handleRedeemPairing} className="card-padded space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--tt-ink)]">
              <Users className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
              {t('outreach.pairing.redeemTitle')}
            </h2>
            <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
              {t('outreach.pairing.codeLabel')}
              <input className="input-field mt-1 w-full font-mono uppercase" value={redeemCode} onChange={(e) => setRedeemCode(e.target.value)} placeholder="TT-XXXX-XXXX" />
            </label>
            <label className="flex items-start gap-2 text-xs text-[var(--tt-ink)]">
              <input type="checkbox" checked={redeemConsent} onChange={(e) => setRedeemConsent(e.target.checked)} className="mt-0.5" />
              <span>{t('outreach.pairing.consentLabel')}</span>
            </label>
            <button type="submit" className="btn-primary btn-sm">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t('outreach.pairing.redeemBtn')}
            </button>
          </form>
        </div>
      )}

      {/* --- TAB 6: LEGACY QUICK QUEUE (P1 COMPATIBILITY) -------------------- */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleImportLegacyOverdue} className="btn-secondary btn-sm whitespace-nowrap">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('outreach.actions.syncOverdue')}</span>
            </button>
            <button type="button" onClick={() => setShowLegacyAdd((v) => !v)} className="btn-primary btn-sm whitespace-nowrap">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showLegacyAdd ? t('outreach.actions.cancel') : t('outreach.actions.addTask')}</span>
            </button>
            <button type="button" onClick={handleExportLegacyCsv} disabled={visibleLegacyTasks.length === 0} className="btn-ghost btn-sm whitespace-nowrap">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('outreach.actions.exportCsv')}</span>
            </button>
          </div>

          {showLegacyAdd && (
            <form onSubmit={handleAddLegacyTask} className="card-padded space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                <label>{t('outreach.form.name')}<input required className="input-field mt-1 w-full" value={legacyName} onChange={(e) => setLegacyName(e.target.value)} /></label>
                <label>{t('outreach.form.dose')}<input required className="input-field mt-1 w-full" value={legacyDose} onChange={(e) => setLegacyDose(e.target.value)} /></label>
                <label>{t('outreach.form.antigenId')}<input className="input-field mt-1 w-full" value={legacyAntigen} onChange={(e) => setLegacyAntigen(e.target.value)} /></label>
                <label>{t('outreach.form.dueDate')}<input type="date" required className="input-field mt-1 w-full" value={legacyDueDate} onChange={(e) => setLegacyDueDate(e.target.value)} /></label>
                <label>{t('outreach.form.phone')}<input type="tel" className="input-field mt-1 w-full" value={legacyPhone} onChange={(e) => setLegacyPhone(e.target.value)} /></label>
              </div>
              <label className="flex items-start gap-2 text-xs text-[var(--tt-ink)]">
                <input type="checkbox" checked={legacyConsent} onChange={(e) => setLegacyConsent(e.target.checked)} />
                <span>{t('outreach.form.consent')}</span>
              </label>
              {legacyError && <p className="text-xs text-rose-700" role="alert">{legacyError}</p>}
              <button type="submit" className="btn-primary btn-sm">{t('outreach.actions.saveTask')}</button>
            </form>
          )}

          <section className="card-padded">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--tt-subtle)] p-1 mb-4">
              {(['open', 'all', 'pending', 'rescheduled', 'completed'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLegacyFilter(mode)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${legacyFilter === mode ? 'bg-[var(--tt-card)] text-[var(--tt-ink)] shadow-sm' : 'text-[var(--tt-ink-muted)]'}`}
                >
                  {mode === 'open' || mode === 'all' ? t(`outreach.filter.${mode}`) : t(`outreach.status.${mode}`)}
                </button>
              ))}
            </div>
            {visibleLegacyTasks.length === 0 ? (
              <div className="py-8 text-center text-sm text-[var(--tt-ink-muted)]">{t('outreach.empty.title')}</div>
            ) : (
              <ul>
                {visibleLegacyTasks.map((task) => (
                  <FollowUpCard key={task.id} task={task} onLogAttempt={handleLogLegacyAttempt} />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
      {/* --- TAB 7: WARD MICRO-PLAN, PRINTABLE ROSTER & CSV IMPORT ----------- */}
      {activeTab === 'microplan' && (
        <MicroplanPanel
          households={authorizedHouseholds}
          tasks={authorizedTasks}
          today={today}
          onBatchImport={handleBatchImportHouseholds}
        />
      )}

      {/* --- TAB 8: DROPOUT RISK QUEUE, BARRIER PLAYBOOK & WHO BeSD ---------- */}
      {activeTab === 'playbook' && (
        <div className="space-y-6">
          <WhoBesdPanel />
          <DropoutPlaybookPanel
            tasks={authorizedTasks}
            households={authorizedHouseholds}
            today={today}
          />
        </div>
      )}

      {/* --- TAB 9: BRN-GAP, SHIFT-AWARE & HPV/MATERNAL COMPANION ------------ */}
      {activeTab === 'campaign' && (
        <div className="space-y-6">
          <CampaignEquityPanel households={authorizedHouseholds} />
          <HpvMaternalPanel />
        </div>
      )}
    </div>
  );
}
