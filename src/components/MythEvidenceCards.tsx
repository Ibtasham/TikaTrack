import { useState } from 'react';
import { ChevronDown, HelpCircle, Phone } from 'lucide-react';

import { useI18n } from '../i18n';

interface MythCardItem {
  id: string;
  myth: { en: string; bn: string };
  fact: { en: string; bn: string };
  sourceNote: { en: string; bn: string };
}

/**
 * Plain-language caregiver FAQ / myth-vs-guidance cards aligned with
 * public WHO / UNICEF immunization communication guidance.
 * Intentionally avoids prescribing individual doses or emergency triage.
 */
const MYTH_ITEMS: readonly MythCardItem[] = [
  {
    id: 'mild-cold',
    myth: {
      en: '“My child has a mild cold or slight cough—we must skip vaccination completely.”',
      bn: '“শিশুর হালকা সর্দি বা কাশি আছে—টিকা পুরোপুরি বাদ দিতে হবে।”',
    },
    fact: {
      en: 'A mild cold without high fever rarely requires delaying routine vaccines. Always inform the vaccinator so a trained health worker can decide safely during screening.',
      bn: 'উচ্চ জ্বর ছাড়া সাধারণ সর্দিতে সাধারণত নিয়মিত টিকা স্থগিত করার প্রয়োজন হয় না। তবে টিকা দেওয়ার আগে অবশ্যই স্বাস্থ্যকর্মীকে শিশুর অবস্থা জানান।',
    },
    sourceNote: { en: 'General WHO / UNICEF guidance', bn: 'WHO / UNICEF সাধারণ নির্দেশনা' },
  },
  {
    id: 'multiple-same-day',
    myth: {
      en: '“Receiving multiple scheduled vaccines on the same visit overwhelms a baby’s immune system.”',
      bn: '“একই দিনে একাধিক নির্ধারিত টিকা নিলে শিশুর রোগ প্রতিরোধ ক্ষমতা দুর্বল হয়ে যায়।”',
    },
    fact: {
      en: 'Routine EPI visits are timed so vaccines can be given safely together, reducing extra clinic trips and lowering the risk of missed doses.',
      bn: 'নিয়মিত ইপিআই সূচি অনুযায়ী একাধিক টিকা একসাথে নেওয়া নিরাপদ। এতে বারবার কেন্দ্রে যাওয়ার ঝামেলা ও ডোজ বাদ পড়ার ঝুঁকি কমে।',
    },
    sourceNote: { en: 'General WHO / EPI guidance', bn: 'WHO / ইপিআই সাধারণ নির্দেশনা' },
  },
  {
    id: 'lost-card',
    myth: {
      en: '“If we lose the paper EPI card, my child has to restart every vaccine from zero.”',
      bn: '“কাগজের ইপিআই কার্ড হারিয়ে গেলে শিশুকে আবার শুরু থেকে সব টিকা দিতে হবে।”',
    },
    fact: {
      en: 'Do not restart blindly. Bring any photos, backup wallet card, or clinic records you have—the vaccinator can assess prior history and continue the schedule safely.',
      bn: 'নিজে থেকে শুরু থেকে দেবেন না। ফোনে থাকা ছবি, ব্যাকআপ ওয়ালেট কার্ড বা ক্লিনিকের তথ্য নিয়ে যান—স্বাস্থ্যকর্মী আগের ইতিহাস দেখে নিরাপদভাবে চালিয়ে নেবেন।',
    },
    sourceNote: { en: 'EPI continuity practice', bn: 'ইপিআই ধারাবাহিকতা অনুশীলন' },
  },
  {
    id: 'breastfeeding',
    myth: {
      en: '“I should stop breastfeeding before or right after a vaccination visit.”',
      bn: '“টিকা দেওয়ার আগে বা ঠিক পরে শিশুকে বুকের দুধ খাওয়ানো বন্ধ রাখতে হয়।”',
    },
    fact: {
      en: 'Breastfeeding before, during, or after vaccination is safe and can help comfort your baby during the visit.',
      bn: 'টিকা দেওয়ার আগে, সময়ে বা পরে বুকের দুধ খাওয়ানো সম্পূর্ণ নিরাপদ এবং এটি শিশুকে শান্ত থাকতে সাহায্য করে।',
    },
    sourceNote: { en: 'WHO comforting guidance', bn: 'WHO শিশুর আরাম নির্দেশনা' },
  },
  {
    id: 'mild-fever',
    myth: {
      en: '“Mild fever or soreness after a shot means the vaccine failed or harmed my child.”',
      bn: '“টিকার পর হালকা জ্বর বা ব্যথা মানে টিকা কাজ করেনি বা ক্ষতি হয়েছে।”',
    },
    fact: {
      en: 'Mild soreness or a short low-grade fever can be a normal immune response. Seek immediate medical care for severe, persistent, or alarming symptoms.',
      bn: 'হালকা ব্যথা বা সামান্য জ্বর শরীরের স্বাভাবিক প্রতিরোধ প্রতিক্রিয়া হতে পারে। তবে তীব্র বা দীর্ঘস্থায়ী উপসর্গ দেখা দিলে দ্রুত চিকিৎসকের পরামর্শ নিন।',
    },
    sourceNote: { en: 'General vaccine safety FAQ', bn: 'সাধারণ টিকা নিরাপত্তা তথ্য' },
  },
];

export function MythEvidenceCards() {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const [openId, setOpenId] = useState<string | null>(MYTH_ITEMS[0].id);

  return (
    <section
      aria-labelledby="myth-guidance-heading"
      className="card-padded space-y-4 border border-[var(--tt-border)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'সচেতনতা ও সাধারণ প্রশ্ন' : 'Caregiver Confidence FAQ'}
          </p>
          <h2
            id="myth-guidance-heading"
            className={`mt-1 text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
          >
            {isBangla
              ? 'সাধারণ ভুল ধারণা বনাম প্রমাণভিত্তিক তথ্য'
              : 'Common Myths vs. Public Health Guidance'}
          </h2>
        </div>
        <a
          href="tel:16263"
          className="btn-secondary btn-sm whitespace-nowrap shrink-0"
        >
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          <span className={isBangla ? 'font-bangla' : undefined}>
            {isBangla ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩' : 'Shastho Batayon 16263'}
          </span>
        </a>
      </div>

      <div className="divide-y divide-[var(--tt-border)] overflow-hidden rounded-xl border border-[var(--tt-border)]">
        {MYTH_ITEMS.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id} className="bg-[var(--tt-card)]">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--tt-surface)]"
              >
                <span className={`text-sm font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                  {item.myth[language]}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[var(--tt-ink-muted)] transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {isOpen && (
                <div className="space-y-1.5 border-t border-[var(--tt-border)] bg-[var(--tt-surface)] px-4 py-3 text-sm text-[var(--tt-ink-muted)]">
                  <p className={isBangla ? 'font-bangla' : undefined}>{item.fact[language]}</p>
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {item.sourceNote[language]}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className={`text-[11px] leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
        {isBangla
          ? 'তথ্যসূত্র সতর্কতা: এটি শুধুমাত্র সাধারণ জনস্বাস্থ্য তথ্য, ব্যক্তিগত চিকিৎসা পরামর্শ নয়। জরুরি প্রয়োজনে চিকিৎসক বা ১৬২৬৩ নম্বরে যোগাযোগ করুন।'
          : 'Informational only—not a substitute for clinical screening. Consult a qualified vaccinator, pediatrician, or call 16263 for individual decisions.'}
      </p>
    </section>
  );
}
