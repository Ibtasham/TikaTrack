import { useMemo, useState } from 'react';
import { AlertTriangle, BookOpenCheck, ShieldAlert } from 'lucide-react';
import { useI18n } from '../../i18n';
import type { CommunityFollowUpTask, HouseholdRecord } from '../../lib/communityOutreach';
import {
  BANGLADESH_BARRIER_PLAYBOOKS,
  buildPriorityFollowUpQueue,
} from '../../lib/dropoutRisk';
import { localiseNumber } from '../../lib/format';

interface DropoutPlaybookPanelProps {
  tasks: CommunityFollowUpTask[];
  households: HouseholdRecord[];
  today: string;
}

export function DropoutPlaybookPanel({
  tasks,
  households,
  today,
}: DropoutPlaybookPanelProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const num = (v: number) => localiseNumber(v, language);
  const [selectedBarrier, setSelectedBarrier] = useState(BANGLADESH_BARRIER_PLAYBOOKS[0].code);

  const queue = useMemo(
    () => buildPriorityFollowUpQueue(tasks, households, today),
    [tasks, households, today],
  );

  const priorityCount = queue.filter((q) => q.tier === 'priority').length;
  const elevatedCount = queue.filter((q) => q.tier === 'elevated').length;
  const activePlaybook =
    BANGLADESH_BARRIER_PLAYBOOKS.find((b) => b.code === selectedBarrier) ??
    BANGLADESH_BARRIER_PLAYBOOKS[0];

  return (
    <div className="space-y-6">
      {/* Operational Risk Queue */}
      <section className="card-padded space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className={`flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>
                {isBangla
                  ? 'অগ্রাধিকারভিত্তিক ফলো-আপ রিস্ক কিউ'
                  : 'Transparent Operational Dropout-Risk Queue'}
              </span>
            </h2>
            <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
              {isBangla
                ? 'কেবল যাচাইযোগ্য পরিচালন তথ্যের (বিলম্বিত দিন, কার্ডবিহীন অবস্থা, যোগাযোগে ব্যর্থতা) ভিত্তিতে অগ্রাধিকার নির্ধারিত — এটি কোনো চিকিৎসা রোগ নির্ণয় নয়।'
                : 'Prioritizes follow-up effort using verifiable operational factors only (days overdue, missing physical card, failed attempts, missing phone consent). Never diagnoses or assumes zero-dose status.'}
            </p>
          </div>
          <div className="flex gap-3 text-xs font-mono tabular-nums">
            <span className="font-bold text-rose-700 dark:text-rose-300">
              {num(priorityCount)} {isBangla ? 'অগ্রাধিকার' : 'Priority'}
            </span>
            <span className="font-bold text-amber-700 dark:text-amber-300">
              {num(elevatedCount)} {isBangla ? 'মধ্যম' : 'Elevated'}
            </span>
          </div>
        </div>

        {queue.length === 0 ? (
          <p className="rounded-lg bg-[var(--tt-subtle)]/50 p-4 text-xs text-[var(--tt-ink-muted)]">
            {isBangla
              ? 'কোনো খোলা ফলো-আপ টাস্ক নেই। Households ট্যাব বা Showcase ডেমো থেকে ডেটা লোড করুন।'
              : 'No open follow-up tasks yet. Register a household or launch the synthetic demo from /showcase.'}
          </p>
        ) : (
          <div className="space-y-3">
            {queue.slice(0, 12).map((item) => (
              <article
                key={item.taskId}
                className={`rounded-xl border p-4 text-xs ${
                  item.tier === 'priority'
                    ? 'border-rose-300 bg-rose-50/60 dark:border-rose-900 dark:bg-rose-950/25'
                    : item.tier === 'elevated'
                      ? 'border-amber-300 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/25'
                      : 'border-[var(--tt-border)] bg-[var(--tt-card)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[var(--tt-ink)]">
                      {item.childName}{' '}
                      <span className="font-normal text-[var(--tt-ink-muted)]">
                        · {item.doseLabel} · {item.locality}
                      </span>
                    </p>
                  </div>
                  <p className="font-mono text-xs font-bold tabular-nums text-[var(--tt-ink)]">
                    {item.tier.toUpperCase()} · {num(item.score)}/100
                  </p>
                </div>

                {item.factors.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--tt-ink-muted)]">
                    {item.factors.map((f) => (
                      <li key={f.code} className="tabular-nums">
                        +{num(f.points)} · {f.label[language]}
                      </li>
                    ))}
                  </ul>
                )}

                <p className={`mt-2.5 flex items-start gap-1.5 font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--tt-accent)]" aria-hidden="true" />
                  <span>{item.recommendedAction[language]}</span>
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Bangladesh Urban-Slum Barrier Playbook */}
      <section className="card-padded space-y-4">
        <div>
          <h2 className={`flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            <BookOpenCheck className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>
              {isBangla
                ? 'বাংলাদেশ শহুরে টিকাদান বাধা ও সমাধান প্লেবুক'
                : 'Bangladesh Urban-Slum Barrier & Recovery Playbook'}
            </span>
          </h2>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'UNICEF/WHO/Gavi ও icddr,b গবেষণায় চিহ্নিত বাস্তব বাধাগুলোর জন্য স্বাস্থ্যকর্মীদের করণীয় চেকলিস্ট।'
              : 'Actionable frontline response guides aligned with documented UNICEF/WHO/Gavi and icddr,b urban immunization dropout barriers.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist">
          {BANGLADESH_BARRIER_PLAYBOOKS.map((b) => (
            <button
              key={b.code}
              type="button"
              role="tab"
              aria-selected={selectedBarrier === b.code}
              onClick={() => setSelectedBarrier(b.code)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedBarrier === b.code
                  ? 'border-[var(--tt-accent)] bg-[var(--tt-accent-soft)] text-[var(--tt-accent-ink)]'
                  : 'border-[var(--tt-border)] text-[var(--tt-ink-muted)] hover:text-[var(--tt-ink)]'
              }`}
            >
              {b.title[language]}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/35 p-4 space-y-3 text-xs">
          <p className={`text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {activePlaybook.researchContext[language]}
          </p>
          <ol className="list-decimal space-y-1.5 pl-5 font-medium text-[var(--tt-ink)]">
            {activePlaybook.chwActionSteps[language].map((step) => (
              <li key={step} className={isBangla ? 'font-bangla' : undefined}>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
