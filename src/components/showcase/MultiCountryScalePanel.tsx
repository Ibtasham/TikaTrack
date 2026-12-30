import { useMemo, useState } from 'react';
import { Globe2, ShieldAlert, CheckCircle2, Layers } from 'lucide-react';

import { useI18n } from '../../i18n';
import {
  COUNTRY_SCHEDULE_PACKS,
  estimateReplicationCost,
  getCountryPack,
  type CountryPackId,
} from '../../lib/countrySchedulePacks';
import { localiseNumber } from '../../lib/format';

/**
 * Multi-Country LMIC Replication Pack explorer for ShowcasePage.
 * Demonstrates how TikaTrack scales as a declarative Digital Public Good
 * without rewriting core scheduling, reminders, or FHIR export layers.
 */
export function MultiCountryScalePanel() {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [selectedId, setSelectedId] = useState<CountryPackId>('bd-epi');
  const [families, setFamilies] = useState(50000);

  const pack = useMemo(() => getCountryPack(selectedId), [selectedId]);
  const estimate = useMemo(
    () => estimateReplicationCost(selectedId, families, 12, 1.5),
    [selectedId, families]
  );

  return (
    <section
      aria-labelledby="multi-country-scale-heading"
      className="card-padded space-y-5 border border-[var(--tt-border)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'বৈশ্বিক সম্প্রসারণ নকশা' : 'Global Replication Blueprint'}
          </p>
          <h2
            id="multi-country-scale-heading"
            className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}
          >
            {isBangla
              ? 'একটি কোডবেস, বহু দেশের টিকাদান প্যাক'
              : 'One Engine, Multi-Country Schedule Packs'}
          </h2>
          <p className={`mt-1 max-w-3xl text-sm text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'বাংলাদেশের বাইরেও একই সফটওয়্যার আর্কিটেকচার কীভাবে স্থানীয় ভাষা, এসএমএস এনকোডিং ও জাতীয় রেজিস্ট্রির সঙ্গে খাপ খাইয়ে নেওয়া যায় তার নকশা।'
              : 'Declarative country packs decouple language, SMS encoding economics, and national registry adapters from the core platform—avoiding a single-country rebuild.'}
          </p>
        </div>
        <span className="status-inline text-xs font-semibold text-amber-800 dark:text-amber-300">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {isBangla ? 'নকশা · শুধুমাত্র বাংলাদেশ সক্রিয়' : 'Blueprint · BD Only Active'}
        </span>
      </div>

      {/* Country selector tabs */}
      <div
        role="tablist"
        aria-label={isBangla ? 'দেশ নির্বাচন করুন' : 'Select country replication pack'}
        className="flex flex-wrap gap-2"
      >
        {COUNTRY_SCHEDULE_PACKS.map((item) => {
          const active = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedId(item.id)}
              className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                active
                  ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-neutral-950'
                  : 'border-[var(--tt-border)] bg-[var(--tt-card)] text-[var(--tt-ink)] hover:border-emerald-400'
              } ${isBangla ? 'font-bangla' : ''}`}
            >
              <span className="mr-1.5" aria-hidden="true">
                {item.flag}
              </span>
              {item.isoCode}
            </button>
          );
        })}
      </div>

      {/* Pack detail grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className={`text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                <span className="mr-2" aria-hidden="true">
                  {pack.flag}
                </span>
                {pack.name[language]}
              </h3>
              <p className={`text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                {pack.programName[language]}
              </p>
            </div>
            <span
              className={`text-xs font-bold tracking-wide uppercase ${
                pack.approvalStatus === 'ACTIVE_PRIMARY_MARKET'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {pack.approvalStatus === 'ACTIVE_PRIMARY_MARKET'
                ? isBangla
                  ? 'সক্রিয় মূল বাজার'
                  : 'Active Primary Market'
                : isBangla
                  ? 'নকশা মাত্র · অননুমোদিত'
                  : 'Blueprint Only · Not Live'}
            </span>
          </div>

          <dl className="grid gap-3 border-y border-[var(--tt-border)] py-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'এসএমএস এনকোডিং ও খরচ' : 'SMS Encoding & Unit Rate'}
              </dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[var(--tt-ink)]">
                {pack.smsEncoding} · {pack.typicalSmsSegments} seg · ~${pack.estimatedSmsCostUsd.toFixed(3)}/msg
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'অফলাইন সিঙ্ক অগ্রাধিকার' : 'Offline Sync Priority'}
              </dt>
              <dd className="mt-0.5 font-semibold text-[var(--tt-ink)]">{pack.offlineSyncPriority}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'জাতীয় রেজিস্ট্রি সংযোগ' : 'National Registry Analog'}
              </dt>
              <dd className="mt-0.5 text-[var(--tt-ink)]">{pack.registryAnalog}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[var(--tt-ink-muted)] uppercase">
                {isBangla ? 'ভাষা ও লোকালাইজেশন সময়' : 'Languages & Adapt Effort'}
              </dt>
              <dd className="mt-0.5 text-[var(--tt-ink)]">
                {pack.primaryLanguages.join(', ')} ·{' '}
                {pack.localizationEffortWeeks === 0
                  ? isBangla
                    ? 'প্রস্তুত'
                    : 'Built'
                  : `~${pack.localizationEffortWeeks} wks`}
              </dd>
            </div>
          </dl>

          <div>
            <p className={`flex items-center gap-1.5 text-xs font-bold text-[var(--tt-ink)] uppercase ${isBangla ? 'font-bangla' : ''}`}>
              <Layers className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              {isBangla ? 'মূল অভিযোজন প্রয়োজনীয়তা' : 'Key Adaptation Needs'}
            </p>
            <ul className="mt-2 space-y-1.5 text-sm text-[var(--tt-ink-muted)]">
              {pack.keyAdaptationNeeds[language].map((need) => (
                <li key={need} className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span className={isBangla ? 'font-bangla' : undefined}>{need}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-[11px] leading-relaxed text-[var(--tt-ink-muted)]">
            {pack.cohortSourceNote}
          </p>
        </div>

        {/* Illustrative Replication Cost Simulator */}
        <div className="flex flex-col justify-between space-y-4 rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] p-4 lg:col-span-5">
          <div className="space-y-3">
            <h3 className={`text-sm font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
              {isBangla
                ? 'আনুমানিক সম্প্রসারণ বাজেট (১২ মাস)'
                : 'Illustrative 12-Mo Replication Envelope'}
            </h3>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold">
                <label htmlFor="replication-families-slider" className="text-[var(--tt-ink-muted)]">
                  {isBangla ? 'পরিবার সংখ্যা' : 'Target Families'}
                </label>
                <span className="tabular-nums text-[var(--tt-ink)]">
                  {localiseNumber(families.toLocaleString('en-US'), language)}
                </span>
              </div>
              <input
                id="replication-families-slider"
                type="range"
                min={10000}
                max={250000}
                step={10000}
                value={families}
                onChange={(e) => setFamilies(Number(e.target.value))}
                className="mt-1.5 w-full accent-emerald-600"
              />
            </div>

            <dl className="space-y-2 border-t border-[var(--tt-border)] pt-3 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[var(--tt-ink-muted)]">
                  {isBangla ? 'ইঞ্জিনিয়ারিং ও লোকালাইজেশন' : 'Engineering localization'}
                </dt>
                <dd className="font-semibold tabular-nums text-[var(--tt-ink)]">
                  ${estimate.engineeringLocalizationUsd.toLocaleString('en-US')}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--tt-ink-muted)]">
                  {isBangla ? 'ক্লিনিক্যাল গভর্নেন্স পর্যালোচনা' : 'Local clinical governance review'}
                </dt>
                <dd className="font-semibold tabular-nums text-[var(--tt-ink)]">
                  ${estimate.clinicalGovernanceReviewUsd.toLocaleString('en-US')}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--tt-ink-muted)]">
                  {isBangla ? 'অনুবাদ ও আইভিআর ভয়েস' : 'Translation & IVR voice packs'}
                </dt>
                <dd className="font-semibold tabular-nums text-[var(--tt-ink)]">
                  ${estimate.translationAndIvrRecordingUsd.toLocaleString('en-US')}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--tt-ink-muted)]">
                  {isBangla ? 'বার্তা খরচ (১.৫/মাস)' : 'Messaging (1.5 reminders/mo)'}
                </dt>
                <dd className="font-semibold tabular-nums text-[var(--tt-ink)]">
                  ${estimate.messagingCostUsd.toLocaleString('en-US')}
                </dd>
              </div>
            </dl>

            <div className="flex items-baseline justify-between rounded-lg bg-emerald-50 px-3 py-2.5 dark:bg-emerald-950/35">
              <div>
                <p className="text-[11px] font-bold text-emerald-900 uppercase dark:text-emerald-200">
                  {isBangla ? 'মোট আনুমানিক খরচ' : 'Total Illustrative Envelope'}
                </p>
                <p className="text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                  ${estimate.totalIllustrativeUsd.toLocaleString('en-US')}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200/80">
                  {isBangla ? 'প্রতি পরিবার / বছর' : 'Per family / yr'}
                </p>
                <p className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  ${estimate.costPerFamilyUsd.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          <p className="border-t border-[var(--tt-border)] pt-2.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
            {isBangla
              ? 'সতর্কতা: এটি শুধুমাত্র পরিকল্পনাগত উদাহরণ। স্থানীয় স্বাস্থ্য মন্ত্রণালয়ের অনুমোদন ছাড়া বাংলাদেশের বাইরে কোনো সময়সূচি লাইভ ডোজিংয়ের জন্য ব্যবহারযোগ্য নয়।'
              : 'Notice: Unvalidated planning model. Non-Bangladesh packs cannot be activated for live dosing without local Ministry of Health / NITAG approval.'}
          </p>
        </div>
      </div>
    </section>
  );
}
