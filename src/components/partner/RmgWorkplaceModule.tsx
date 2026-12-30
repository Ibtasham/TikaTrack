import { useMemo, useState } from 'react';
import { Factory, Copy, Check, AlertTriangle } from 'lucide-react';

import { useI18n } from '../../i18n';
import { copyToClipboard } from '../../lib/exporters';
import { localiseNumber } from '../../lib/format';
import {
  computeRmgWorkplacePlan,
  DEFAULT_RMG_INPUTS,
  type RmgPlannerInputs,
} from '../../lib/rmgWorkplaceModel';

export function RmgWorkplaceModule() {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [inputs, setInputs] = useState<RmgPlannerInputs>(DEFAULT_RMG_INPUTS);
  const [copied, setCopied] = useState(false);

  const plan = useMemo(() => computeRmgWorkplacePlan(inputs), [inputs]);

  const handleCopy = async () => {
    const ok = await copyToClipboard(plan.loiBriefText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <section
      aria-labelledby="rmg-workplace-heading"
      className="card-padded space-y-4 border border-[var(--tt-border)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <Factory className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'গার্মেন্টস ও কর্মক্ষেত্র মডেল' : 'RMG Workplace & Maternal Shift'}
          </p>
          <h2
            id="rmg-workplace-heading"
            className={`mt-1 text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
          >
            {isBangla
              ? 'ফ্যাক্টরি হেলথ-ডেস্ক স্পনসরশিপ প্ল্যানার'
              : 'Factory Health-Desk & Evening Referral Planner'}
          </h2>
          <p className={`mt-1 max-w-3xl text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'কর্মজীবী মায়েদের শিফট-জটিলতা ও সময়ের অভাব কমাতে গার্মেন্টস ফ্যাক্টরি মেডিকেল রুমের সঙ্গে পরিপূরক রেফারেল পরিকল্পনার মডেল।'
              : 'Models how CSR/factory sponsors fund shift-friendly referral desks and Bangla reminders for working mothers without disrupting production lines.'}
          </p>
        </div>

        <span className="status-inline text-xs font-semibold text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {isBangla ? 'অযাচাইকৃত পরিকল্পনা' : 'UNVALIDATED MODEL'}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-4 lg:col-span-6">
          <div>
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="rmg-workers">{isBangla ? 'মোট কর্মী সংখ্যা' : 'Factory Workforce'}</label>
              <span className="tabular-nums">{localiseNumber(inputs.factoryWorkers, language)}</span>
            </div>
            <input
              id="rmg-workers"
              type="range"
              min={300}
              max={6000}
              step={100}
              value={inputs.factoryWorkers}
              onChange={(e) => setInputs((p) => ({ ...p, factoryWorkers: Number(e.target.value) }))}
              className="mt-1 w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="rmg-mothers">
                {isBangla ? 'ছোট শিশুর মা (আনুমানিক %)' : 'Mothers w/ <2y child (%)'}
              </label>
              <span className="tabular-nums">{localiseNumber(inputs.mothersWithYoungChildPct, language)}%</span>
            </div>
            <input
              id="rmg-mothers"
              type="range"
              min={4}
              max={25}
              step={1}
              value={inputs.mothersWithYoungChildPct}
              onChange={(e) =>
                setInputs((p) => ({ ...p, mothersWithYoungChildPct: Number(e.target.value) }))
              }
              className="mt-1 w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="rmg-fee">
                {isBangla ? 'মাসিক স্পনসর বাজেট (USD)' : 'Monthly Sponsor Fee (USD)'}
              </label>
              <span className="tabular-nums">${inputs.monthlySponsorFeeUsd}</span>
            </div>
            <input
              id="rmg-fee"
              type="range"
              min={100}
              max={800}
              step={25}
              value={inputs.monthlySponsorFeeUsd}
              onChange={(e) =>
                setInputs((p) => ({ ...p, monthlySponsorFeeUsd: Number(e.target.value) }))
              }
              className="mt-1 w-full accent-emerald-600"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] p-4 lg:col-span-6">
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'যোগ্য পরিবার' : 'Eligible Families'}
              </dt>
              <dd className="mt-0.5 text-xl font-extrabold tabular-nums text-[var(--tt-ink)]">
                {localiseNumber(plan.estimatedEligibleFamilies, language)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'মাসিক যোগাযোগ (আনু.)' : 'Monthly Reached (est.)'}
              </dt>
              <dd className="mt-0.5 text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                {localiseNumber(plan.estimatedMonthlyVisitsReached, language)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'খরচ / পরিবার / মাস' : 'Cost / Family / Mo'}
              </dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums text-[var(--tt-ink)]">
                ${plan.sponsorCostPerReachedFamilyUsd.toFixed(2)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'সাশ্রয়ী কর্মঘণ্টা (আনু.)' : 'Est. Work Hours Saved'}
              </dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums text-[var(--tt-ink)]">
                {localiseNumber(plan.workerHoursSavedPerMonth, language)} h
              </dd>
            </div>
          </dl>

          <button type="button" onClick={() => void handleCopy()} className="btn-secondary btn-sm self-start">
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied
              ? isBangla
                ? 'খসড়া কপি হয়েছে'
                : 'Draft Brief Copied'
              : isBangla
                ? 'অংশীদারিত্ব খসড়া কপি'
                : 'Copy Draft Factory Brief'}
          </button>
        </div>
      </div>
    </section>
  );
}
