import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChevronDown, ClipboardList, MessageSquareQuote, AlertTriangle } from 'lucide-react';

import { useI18n } from '../../i18n';
import {
  HULT_RUBRIC_CRITERIA,
  JUDGE_DEFENSE_QUESTIONS,
  type RubricReadiness,
} from '../../lib/judgeRubric';

const READINESS_META: Record<RubricReadiness, { en: string; bn: string; cls: string }> = {
  STRONG_SOFTWARE: {
    en: 'Strong Software',
    bn: 'সফটওয়্যার প্রস্তুত',
    cls: 'text-emerald-700 dark:text-emerald-400',
  },
  PARTIAL_READY: {
    en: 'Needs Field Check',
    bn: 'আংশিক প্রস্তুত',
    cls: 'text-amber-700 dark:text-amber-400',
  },
  NEEDS_FIELD_PROOF: {
    en: 'Needs Real Proof',
    bn: 'বাস্তব প্রমাণ প্রয়োজন',
    cls: 'text-rose-700 dark:text-rose-400',
  },
};

export function JudgeDefenseCoach() {
  const { language } = useI18n();
  const isBangla = language === 'bn';
  const [openQ, setOpenQ] = useState<string | null>(JUDGE_DEFENSE_QUESTIONS[0].id);

  return (
    <section
      aria-labelledby="judge-defense-heading"
      className="card-padded space-y-6 border border-[var(--tt-border)]"
    >
      <div>
        <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
          {isBangla ? 'প্রতিযোগিতা রুব্রিক ও প্রশ্নোত্তর প্রস্তুতি' : 'Hult Prize Rubric & Q&A Defense Coach'}
        </p>
        <h2
          id="judge-defense-heading"
          className={`section-title mt-1 ${isBangla ? 'font-bangla' : ''}`}
        >
          {isBangla
            ? '৭টি বিচার মানদণ্ডে সৎ মূল্যায়ন ও ৩০-সেকেন্ড উত্তর'
            : '7-Pillar Rubric Self-Audit & 30-Second Kill Answers'}
        </h2>
        <p className={`mt-1 max-w-3xl text-sm text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
          {isBangla
            ? 'গ্লোবাল ফাইনালের রুব্রিক অনুযায়ী কোন অংশ সফটওয়্যারে প্রস্তুত এবং কোন অংশে মাঠের প্রমাণ এখনো বাকি তা স্পষ্টভাবে দেখুন।'
            : 'Honest self-audit mapped to the progressive Hult Prize rubric—separating proven software engineering from open real-world validation gates.'}
        </p>
      </div>

      {/* Rubric Table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--tt-border)]">
        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead className="border-b border-[var(--tt-border)] bg-[var(--tt-surface)] font-bold text-[var(--tt-ink-muted)] uppercase">
            <tr>
              <th className="px-4 py-2.5">{isBangla ? 'মানদণ্ড' : 'Criterion'}</th>
              <th className="px-4 py-2.5">{isBangla ? 'অবস্থা' : 'Status'}</th>
              <th className="px-4 py-2.5">{isBangla ? 'বর্তমান প্রমাণ' : 'Current Software Evidence'}</th>
              <th className="px-4 py-2.5">{isBangla ? 'জয়ের জন্য বাকি কাজ' : 'Next Proof Needed'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--tt-border)] bg-[var(--tt-card)]">
            {HULT_RUBRIC_CRITERIA.map((item) => {
              const meta = READINESS_META[item.readiness];
              return (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-bold text-[var(--tt-ink)]">
                    <span className={isBangla ? 'font-bangla' : undefined}>{item.label[language]}</span>
                    <span className="mt-0.5 block text-[10px] font-medium text-[var(--tt-ink-muted)]">
                      {item.stage}
                    </span>
                  </td>
                  <td className={`px-4 py-3 font-bold whitespace-nowrap ${meta.cls}`}>
                    {item.readiness === 'STRONG_SOFTWARE' ? (
                      <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {meta[language]}
                  </td>
                  <td className={`px-4 py-3 text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
                    {item.evidenceNote[language]}
                  </td>
                  <td className={`px-4 py-3 text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                    {item.gapToWin[language]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Q&A Accordion */}
      <div className="space-y-2.5">
        <h3 className={`flex items-center gap-2 text-sm font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
          <MessageSquareQuote className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          {isBangla ? 'বিচারকদের সম্ভাব্য কঠিন প্রশ্ন ও উত্তর' : 'Judge Kill-Questions & Concise Answers'}
        </h3>

        <div className="divide-y divide-[var(--tt-border)] overflow-hidden rounded-xl border border-[var(--tt-border)]">
          {JUDGE_DEFENSE_QUESTIONS.map((q) => {
            const isOpen = openQ === q.id;
            return (
              <div key={q.id} className="bg-[var(--tt-card)]">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenQ(isOpen ? null : q.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--tt-surface)]"
                >
                  <div>
                    <span className="text-[10px] font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                      {q.category}
                    </span>
                    <p className={`text-sm font-semibold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
                      {q.question[language]}
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--tt-ink-muted)] transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="space-y-3 border-t border-[var(--tt-border)] bg-[var(--tt-surface)] px-4 py-3.5 text-sm leading-relaxed text-[var(--tt-ink-muted)]">
                    <p className={isBangla ? 'font-bangla' : undefined}>{q.answer30s[language]}</p>
                    <Link to={q.proofRoute} className="btn-secondary btn-sm inline-flex">
                      <span>{q.proofLabel[language]}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
