import { useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardCheck, Phone } from 'lucide-react';
import { useI18n } from '../../i18n';
import { localiseNumber, todayISO } from '../../lib/format';
import type {
  OutreachBarrierCode,
  OutreachChannel,
  OutreachStatus,
  OutreachTask,
} from '../../lib/outreachQueue';

interface FollowUpCardProps {
  task: OutreachTask;
  onLogAttempt: (
    taskId: string,
    entry: {
      channel: OutreachChannel;
      outcome: OutreachStatus;
      barrierCode: OutreachBarrierCode;
      note?: string;
      rescheduledDate?: string | null;
    },
  ) => void;
}

const CHANNELS: OutreachChannel[] = ['call', 'sms', 'whatsapp', 'home_visit', 'clinic_desk'];
const OUTCOMES: OutreachStatus[] = [
  'attempted',
  'rescheduled',
  'completed',
  'refused',
  'relocated',
];
const BARRIERS: OutreachBarrierCode[] = [
  'none',
  'unreachable',
  'travel_cost',
  'vaccine_stockout',
  'fear_side_effects',
  'busy_work',
  'child_unwell',
  'relocated',
];

export function FollowUpCard({ task, onLogAttempt }: FollowUpCardProps) {
  const { t, language } = useI18n();
  const isBangla = language === 'bn';

  const [logging, setLogging] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [channel, setChannel] = useState<OutreachChannel>('call');
  const [outcome, setOutcome] = useState<OutreachStatus>('attempted');
  const [barrierCode, setBarrierCode] = useState<OutreachBarrierCode>(task.barrierCode || 'none');
  const [rescheduledDate, setRescheduledDate] = useState(task.rescheduledDate || todayISO());
  const [note, setNote] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onLogAttempt(task.id, {
      channel,
      outcome,
      barrierCode,
      note,
      rescheduledDate: outcome === 'rescheduled' ? rescheduledDate : null,
    });
    setNote('');
    setLogging(false);
    setShowHistory(true);
  };

  const statusTone =
    task.status === 'completed'
      ? 'text-emerald-700 dark:text-emerald-400'
      : task.status === 'pending'
        ? 'text-rose-700 dark:text-rose-400'
        : task.status === 'rescheduled'
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-[var(--tt-ink-muted)]';

  return (
    <li className="border-b border-[var(--tt-border)] py-5 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h3
              className={`text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
            >
              {task.childDisplayName}
            </h3>
            <span className={`text-xs font-semibold ${statusTone}`}>
              {t(`outreach.status.${task.status}`)}
            </span>
          </div>

          <p
            className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[var(--tt-ink-muted)] ${
              isBangla ? 'font-bangla' : ''
            }`}
          >
            <span className="font-medium text-[var(--tt-ink)]">{task.doseLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{t('outreach.card.due', task.dueDate)}</span>
            {task.daysOverdue > 0 && task.status !== 'completed' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                  {t('outreach.card.overdueDays', localiseNumber(task.daysOverdue, language))}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {t('outreach.card.attempts', localiseNumber(task.attemptCount, language))}
            </span>
            {task.rescheduledDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-amber-700 dark:text-amber-400">
                  {t('outreach.card.rescheduledFor', task.rescheduledDate)}
                </span>
              </>
            )}
          </p>

          {task.contactPhone && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--tt-ink-muted)]">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <a
                href={`tel:${task.contactPhone.replace(/[^\d+]/g, '')}`}
                className="link tabular-nums"
              >
                {task.contactPhone}
              </a>
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {task.logs.length > 0 && (
            <button
              type="button"
              className="btn-ghost btn-sm whitespace-nowrap"
              onClick={() => setShowHistory((v) => !v)}
              aria-expanded={showHistory}
            >
              {showHistory ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {t('outreach.card.history', localiseNumber(task.logs.length, language))}
              </span>
            </button>
          )}
          <button
            type="button"
            className={logging ? 'btn-secondary btn-sm whitespace-nowrap' : 'btn-primary btn-sm whitespace-nowrap'}
            onClick={() => setLogging((v) => !v)}
          >
            <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{logging ? t('outreach.actions.cancel') : t('outreach.actions.logAttempt')}</span>
          </button>
        </div>
      </div>

      {logging && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 grid gap-3 rounded-lg border border-[var(--tt-border)] bg-[var(--tt-subtle)]/50 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
            {t('outreach.form.channel')}
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as OutreachChannel)}
              className="input mt-1 w-full"
            >
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {t(`outreach.channel.${c}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
            {t('outreach.form.outcome')}
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as OutreachStatus)}
              className="input mt-1 w-full"
            >
              {OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {t(`outreach.status.${o}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
            {t('outreach.form.barrier')}
            <select
              value={barrierCode}
              onChange={(e) => setBarrierCode(e.target.value as OutreachBarrierCode)}
              className="input mt-1 w-full"
            >
              {BARRIERS.map((b) => (
                <option key={b} value={b}>
                  {t(`outreach.barrier.${b}`)}
                </option>
              ))}
            </select>
          </label>

          {outcome === 'rescheduled' && (
            <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
              {t('outreach.form.rescheduledDate')}
              <input
                type="date"
                value={rescheduledDate}
                onChange={(e) => setRescheduledDate(e.target.value)}
                required
                className="input mt-1 w-full"
              />
            </label>
          )}

          <label className="block text-xs font-medium text-[var(--tt-ink-muted)] sm:col-span-2 lg:col-span-3">
            {t('outreach.form.note')}
            <input
              type="text"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input mt-1 w-full"
            />
          </label>

          <div className="flex items-end justify-end gap-2">
            <button type="submit" className="btn-primary btn-sm whitespace-nowrap">
              {t('outreach.actions.saveLog')}
            </button>
          </div>
        </form>
      )}

      {showHistory && task.logs.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-[var(--tt-border)] pt-3 text-xs text-[var(--tt-ink-muted)]">
          {[...task.logs].reverse().map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-mono tabular-nums">{entry.recordedAt.slice(0, 10)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[var(--tt-ink)]">
                {t(`outreach.channel.${entry.channel}`)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t(`outreach.status.${entry.outcome}`)}</span>
              {entry.barrierCode !== 'none' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{t(`outreach.barrier.${entry.barrierCode}`)}</span>
                </>
              )}
              {entry.note && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--tt-ink)]">{entry.note}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
