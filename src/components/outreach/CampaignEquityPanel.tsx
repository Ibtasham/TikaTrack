import { useEffect, useMemo, useState } from 'react';
import { Clock, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  estimateChwWorkloadSavings,
  loadCampaignEquityTags,
  saveCampaignEquityTags,
  summarizeCampaignEquity,
  type BrnReadinessStatus,
  type CampaignEquityTag,
  type PreferredVisitWindow,
  type SchoolingCohort,
} from '../../lib/campaignCompanion';
import type { HouseholdRecord } from '../../lib/communityOutreach';
import { localiseNumber } from '../../lib/format';

interface CampaignEquityPanelProps {
  households: HouseholdRecord[];
}

export function CampaignEquityPanel({ households }: CampaignEquityPanelProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const num = (v: number) => localiseNumber(v, language);

  const [tags, setTags] = useState<Record<string, CampaignEquityTag>>(() =>
    loadCampaignEquityTags(),
  );

  useEffect(() => {
    saveCampaignEquityTags(tags);
  }, [tags]);

  const updateTag = (
    householdId: string,
    patch: Partial<Pick<CampaignEquityTag, 'brnStatus' | 'schoolingCohort' | 'preferredWindow'>>,
  ) => {
    setTags((prev) => {
      const existing = prev[householdId] ?? {
        householdId,
        brnStatus: 'unknown',
        schoolingCohort: 'unknown',
        preferredWindow: 'morning',
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        [householdId]: {
          ...existing,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  };

  const activeTags = useMemo(
    () =>
      households.map(
        (h) =>
          tags[h.id] ?? {
            householdId: h.id,
            brnStatus: 'unknown' as BrnReadinessStatus,
            schoolingCohort: 'unknown' as SchoolingCohort,
            preferredWindow: 'morning' as PreferredVisitWindow,
            updatedAt: h.updatedAt,
          },
      ),
    [households, tags],
  );

  const summary = useMemo(() => summarizeCampaignEquity(activeTags), [activeTags]);
  const workload = useMemo(
    () => estimateChwWorkloadSavings({ households: households.length }),
    [households.length],
  );

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <section className="card-padded space-y-4">
        <div>
          <p className="eyebrow">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isBangla
                ? 'জন্মনিবন্ধন (BRN)-বিহীন ও স্কুল-বহির্ভূত সহায়তা'
                : 'BRN-Gap, Out-of-School & Shift-Aware Companion'}
            </span>
          </p>
          <h2 className={`mt-1 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'VaxEPI ক্যাম্পেইনের বাইরে থেকে যাওয়া শেষ ৩% শিশুর জন্য ফলো-আপ পরিকল্পনা'
              : 'Reaching the Last-Mile Margin Alongside Official HPV & TCV Campaigns'}
          </h2>
          <p className="mt-1 flex items-start gap-1.5 text-xs text-[var(--tt-ink-muted)]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>
              {isBangla
                ? 'এখানে কোনো জন্মনিবন্ধন নম্বর (BRN) বা NID সংগ্রহ করা হয় না — কেবল স্পট-রেজিস্ট্রেশন সহায়তার জন্য সাধারণ অবস্থা রাখা হয়।'
                : 'Privacy rule: NEVER stores Birth Registration Numbers (BRN) or NIDs — tracks non-identifying referral readiness flags only.'}
            </span>
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--tt-border)] bg-[var(--tt-border)] sm:grid-cols-4">
          {[
            {
              label: isBangla ? 'BRN সহায়তা প্রয়োজন' : 'BRN-gap referrals',
              value: num(summary.brnGapCount),
            },
            {
              label: isBangla ? 'স্কুল-বহির্ভূত / মাদ্রাসা' : 'Out-of-school / madrasa',
              value: num(summary.outOfSchoolOrMadrasaCount),
            },
            {
              label: isBangla ? 'বিকেল / ছুটির দিন প্রয়োজন' : 'Need evening/weekend slot',
              value: num(summary.eveningOrWeekendCount),
            },
            {
              label: isBangla ? 'আনুমানিক সময় সাশ্রয়/মাস*' : 'Est. CHW hrs saved/mo*',
              value: `${workload.estimatedHoursSavedPerMonth}h`,
            },
          ].map((item) => (
            <div key={item.label} className="bg-[var(--tt-card)] p-3.5">
              <dt className="text-[11px] font-medium text-[var(--tt-ink-muted)]">{item.label}</dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--tt-ink)]">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        {/* Shift-Aware Clinic Window Breakdown */}
        <div className="grid gap-2 sm:grid-cols-4 text-xs">
          {(['morning', 'afternoon', 'evening', 'weekend'] as PreferredVisitWindow[]).map((win) => (
            <div
              key={win}
              className="flex items-center justify-between rounded-lg border border-[var(--tt-border)] bg-[var(--tt-subtle)]/35 px-3 py-2"
            >
              <span className="flex items-center gap-1.5 font-medium capitalize text-[var(--tt-ink)]">
                <Clock className="h-3.5 w-3.5 text-[var(--tt-accent)]" aria-hidden="true" />
                <span>
                  {isBangla
                    ? win === 'morning'
                      ? 'সকাল'
                      : win === 'afternoon'
                        ? 'বিকেল'
                        : win === 'evening'
                          ? 'সন্ধ্যা'
                          : 'ছুটির দিন'
                    : win}
                </span>
              </span>
              <span className="font-mono font-bold tabular-nums text-[var(--tt-accent)]">
                {num(summary.byWindow[win])}
              </span>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-[var(--tt-ink-muted)]">
          *
          {isBangla
            ? `ইল্লাস্ট্রেটিভ পাইলট অনুমান (১১ মিনিট কাগজ বনাম ৩ মিনিট ডিজিটাল/পরিবার) · আনুমানিক মাসিক ইনসেনটিভ পুল (৳২৫/পরিদর্শন ধরে): ৳${num(workload.estimatedMonthlyIncentivePoolBdt)} — যাচাইকৃত ফলাফল নয়।`
            : `Illustrative pilot hypothesis (11 min paper vs 3 min offline digital per household) · Example CHW incentive pool @ ৳25/visit: ৳${workload.estimatedMonthlyIncentivePoolBdt.toLocaleString()} — NOT validated field data.`}
        </p>
      </section>

      {/* Per-Household Non-Identifying Readiness Table */}
      <section className="card-padded space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--tt-ink)]">
          <Users className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
          <span>
            {isBangla ? 'পরিবারভিত্তিক ক্যাম্পেইন প্রস্তুতি ট্যাগ' : 'Household Campaign & Shift Preferences'}
          </span>
        </h3>

        {households.length === 0 ? (
          <p className="rounded-lg bg-[var(--tt-subtle)]/50 p-4 text-xs text-[var(--tt-ink-muted)]">
            {isBangla
              ? 'কোনো পরিবার নিবন্ধিত নেই। Households ট্যাব বা /showcase ডেমো থেকে ডেটা যোগ করুন।'
              : 'No households registered yet. Add a household or launch the synthetic demo from /showcase.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[var(--tt-border)] text-[var(--tt-ink-muted)]">
                <tr>
                  <th className="py-2 pr-3 font-semibold">{isBangla ? 'শিশু / এলাকা' : 'Child / Locality'}</th>
                  <th className="px-2 py-2 font-semibold">{isBangla ? 'BRN অবস্থা (নম্বর নয়)' : 'BRN Readiness (no ID stored)'}</th>
                  <th className="px-2 py-2 font-semibold">{isBangla ? 'শিক্ষা কোহর্ট' : 'Cohort'}</th>
                  <th className="py-2 pl-2 font-semibold">{isBangla ? 'পছন্দের সময়' : 'Preferred Slot'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tt-border)]">
                {households.map((hh) => {
                  const tag = tags[hh.id] ?? {
                    householdId: hh.id,
                    brnStatus: 'unknown',
                    schoolingCohort: 'unknown',
                    preferredWindow: 'morning',
                    updatedAt: hh.updatedAt,
                  };
                  return (
                    <tr key={hh.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-[var(--tt-ink)]">
                          {hh.children[0]?.preferredName ?? hh.id}
                        </p>
                        <p className="text-[11px] text-[var(--tt-ink-muted)]">{hh.locality}</p>
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          aria-label={`BRN readiness for ${hh.children[0]?.preferredName ?? hh.id}`}
                          className="input-field py-1 text-xs"
                          value={tag.brnStatus}
                          onChange={(e) =>
                            updateTag(hh.id, { brnStatus: e.target.value as BrnReadinessStatus })
                          }
                        >
                          <option value="unknown">Unknown</option>
                          <option value="has_brn">Has BRN</option>
                          <option value="pending">Pending BRN</option>
                          <option value="none_reported">None reported (spot reg.)</option>
                        </select>
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          aria-label={`Schooling cohort for ${hh.children[0]?.preferredName ?? hh.id}`}
                          className="input-field py-1 text-xs"
                          value={tag.schoolingCohort}
                          onChange={(e) =>
                            updateTag(hh.id, { schoolingCohort: e.target.value as SchoolingCohort })
                          }
                        >
                          <option value="unknown">Unknown</option>
                          <option value="under_5">Under 5</option>
                          <option value="in_school">In school</option>
                          <option value="out_of_school">Out of school</option>
                          <option value="madrasa">Informal / madrasa</option>
                        </select>
                      </td>
                      <td className="py-2.5 pl-2">
                        <select
                          aria-label={`Preferred visit window for ${hh.children[0]?.preferredName ?? hh.id}`}
                          className="input-field py-1 text-xs"
                          value={tag.preferredWindow}
                          onChange={(e) =>
                            updateTag(hh.id, {
                              preferredWindow: e.target.value as PreferredVisitWindow,
                            })
                          }
                        >
                          <option value="morning">Morning</option>
                          <option value="afternoon">Afternoon</option>
                          <option value="evening">Evening (working parents)</option>
                          <option value="weekend">Weekend</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
