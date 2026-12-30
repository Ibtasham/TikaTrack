import { HeartPulse, Phone, ShieldAlert, CheckCircle2 } from 'lucide-react';

import { useI18n } from '../i18n';

/**
 * Plain-language 48-hour post-vaccination comfort & red-flag guidance card.
 * Strictly avoids medication dosing numbers (acetaminophen/paracetamol doses must
 * always come from a qualified clinician or pharmacist).
 */
export function PostVaccineCareCard() {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const comfortItems = isBangla
    ? [
        'শিশুকে আরামদায়ক হালকা কাপড় পরিয়ে রাখুন ও প্রচুর তরল/বুকের দুধ খাওয়ান।',
        'টিকার স্থানে হালকা ব্যথা বা ফোলা থাকলে পরিষ্কার ঠান্ডা ও ভেজা কাপড় আলতোভাবে ধরে রাখুন।',
        'বর্ষাকালে কাগজের ইপিআই কার্ড পলিথিন বা ওয়াটারপ্রুফ কাভারে সংরক্ষণ করুন এবং ফোনে ছবি তুলে রাখুন।',
      ]
    : [
        'Dress the child lightly and offer frequent breastfeeding or fluids for comfort.',
        'Apply a clean, cool damp cloth gently if the injection site feels sore or slightly swollen.',
        'During monsoon season, keep the paper EPI card in a waterproof sleeve and save a backup photo.',
      ];

  const redFlags = isBangla
    ? [
        'শ্বাসকষ্ট, মুখ বা ঠোঁট ফুলে যাওয়া, বা তীব্র অ্যালার্জির লক্ষণ।',
        'অস্বাভাবিক ঝিমুনি, টানা কান্না থামানো না যাওয়া, বা খিঁচুনি।',
        'জ্বর বা অস্বস্তি ৪৮ ঘণ্টার বেশি স্থায়ী হলে অথবা ক্রমেই বাড়তে থাকলে।',
      ]
    : [
        'Difficulty breathing, facial or lip swelling, or signs of a severe allergic reaction.',
        'Unusual drowsiness, inconsolable continuous crying, or any seizure/convulsion.',
        'High fever or worsening discomfort lasting longer than 48 hours.',
      ];

  return (
    <section
      aria-labelledby="post-vaccine-care-heading"
      className="card-padded space-y-4 border border-[var(--tt-border)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? 'টিকা-পরবর্তী ৪৮ ঘণ্টার যত্ন' : '48-Hour Post-Vaccine Care'}
          </p>
          <h2
            id="post-vaccine-care-heading"
            className={`mt-1 text-lg font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
          >
            {isBangla
              ? 'সাধারণ যত্ন ও কখন জরুরি চিকিৎসক দেখাবেন'
              : 'Comfort Checklist & Urgent Warning Signs'}
          </h2>
        </div>

        <a href="tel:16263" className="btn-secondary btn-sm whitespace-nowrap shrink-0">
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          {isBangla ? '১৬২৬৩ হেল্পলাইন' : 'Call 16263'}
        </a>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <h3 className={`text-xs font-bold text-emerald-900 uppercase dark:text-emerald-300 ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla ? 'ঘরোয়া আরামদায়ক যত্ন' : 'Routine Comfort Steps'}
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--tt-ink)]">
            {comfortItems.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-900/60 dark:bg-rose-950/25">
          <h3 className={`text-xs font-bold text-rose-900 uppercase dark:text-rose-300 ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla ? 'দ্রুত চিকিৎসকের পরামর্শ নিন যদি:' : 'Seek Immediate Medical Care If:'}
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--tt-ink)]">
            {redFlags.map((flag) => (
              <li key={flag} className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span className={isBangla ? 'font-bangla' : undefined}>{flag}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className={`text-[11px] leading-relaxed text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
        {isBangla
          ? 'ওষুধ বা জ্বরের ডোজ সম্পর্কিত যেকোনো সিদ্ধান্তের জন্য সর্বদা চিকিৎসক বা ফার্মাসিস্টের পরামর্শ নিন। জরুরি অবস্থায় নিকটস্থ হাসপাতাল বা ১৬২৬৩ নম্বরে কল করুন।'
          : 'Always consult a qualified doctor or pharmacist before giving any fever medication or dosing. In emergencies, visit the nearest hospital or call 16263.'}
      </p>
    </section>
  );
}
