import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';

import { useI18n } from '../../i18n';

interface PitchCue {
  startSec: number;
  endSec: number;
  label: { en: string; bn: string };
  cue: { en: string; bn: string };
  route?: string;
}

const TOTAL_PITCH_SEC = 240; // Standard 4-minute Hult Prize pitch

const PITCH_CUES: readonly PitchCue[] = [
  {
    startSec: 0,
    endSec: 45,
    label: { en: '0:00 · Hook', bn: '০:০০ · সূচনা' },
    cue: {
      en: 'Open with the real story: a lost paper EPI card in a monsoon-hit urban ward.',
      bn: 'বাস্তব গল্প দিয়ে শুরু করুন: বর্ষায় হারিয়ে যাওয়া কাগজের ইপিআই কার্ড।',
    },
  },
  {
    startSec: 45,
    endSec: 90,
    label: { en: '0:45 · Problem', bn: '০:৪৫ · সমস্যা' },
    cue: {
      en: 'Cite ~400k under-immunized children & urban vs. rural equity gap (2025 UNICEF/WHO/Gavi).',
      bn: 'প্রায় ৪ লক্ষ আংশিক টিকাপ্রাপ্ত শিশু ও শহর-গ্রামের ব্যবধান তুলে ধরুন।',
    },
    route: '/showcase',
  },
  {
    startSec: 90,
    endSec: 155,
    label: { en: '1:30 · Live Demo', bn: '১:৩০ · লাইভ ডেমো' },
    cue: {
      en: 'Show bilingual Tracker, Evening Clinic Filter, QR Wallet Card & Offline Outreach queue.',
      bn: 'বাংলা ট্র্যাকার, সন্ধ্যার ক্লিনিক ফিল্টার, QR কার্ড ও অফলাইন আউটরিচ দেখান।',
    },
    route: '/outreach',
  },
  {
    startSec: 155,
    endSec: 195,
    label: { en: '2:35 · Economics', bn: '২:৩৫ · বিজনেস মডেল' },
    cue: {
      en: 'Parents free forever; clinics pay SaaS, RMG/CSR sponsors fund outreach. Show 0%-grant test.',
      bn: 'অভিভাবকদের ফ্রি; ক্লিনিক SaaS ও RMG/CSR স্পনসর মডেল এবং ০% গ্রান্ট স্ট্রেস-টেস্ট দেখান।',
    },
    route: '/partner',
  },
  {
    startSec: 195,
    endSec: 240,
    label: { en: '3:15 · Scale & Ask', bn: '৩:১৫ · সম্প্রসারণ ও আহ্বান' },
    cue: {
      en: 'Multi-country packs (IN/KE/NG/PK), honest pre-pilot status, 8–12 wk ward validation ask.',
      bn: 'বহু-দেশীয় প্যাক, সৎ প্রাক-পাইলট অবস্থান ও ৮–১২ সপ্তাহের পাইলট পরিকল্পনা উপস্থাপন করুন।',
    },
    route: '/impact',
  },
];

function formatMmSs(totalSec: number): string {
  const clamped = Math.max(0, totalSec);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PitchTimerWidget() {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= TOTAL_PITCH_SEC) {
          setRunning(false);
          return TOTAL_PITCH_SEC;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const remaining = TOTAL_PITCH_SEC - elapsed;
  const activeCue =
    PITCH_CUES.find((c) => elapsed >= c.startSec && elapsed < c.endSec) ??
    PITCH_CUES[PITCH_CUES.length - 1];
  const progressPct = Math.min(100, Math.round((elapsed / TOTAL_PITCH_SEC) * 100));

  return (
    <section
      aria-labelledby="pitch-timer-heading"
      className="card-padded space-y-4 border border-[var(--tt-border)] bg-[var(--tt-surface)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={`eyebrow ${isBangla ? 'font-bangla' : ''}`}>
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            {isBangla ? '৪-মিনিট পিচ প্র্যাকটিস টাইমার' : '4-Minute Stage Pitch Rehearsal Timer'}
          </p>
          <h3
            id="pitch-timer-heading"
            className={`mt-1 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}
          >
            {activeCue.label[language]}
          </h3>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`font-mono text-2xl font-extrabold tabular-nums ${
              remaining <= 30
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatMmSs(remaining)}
          </span>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="btn-primary btn-sm"
            aria-label={running ? 'Pause pitch timer' : 'Start pitch timer'}
          >
            {running ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            {running ? (isBangla ? 'বিরতি' : 'Pause') : isBangla ? 'শুরু' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setElapsed(0);
            }}
            className="btn-secondary btn-sm"
            aria-label="Reset pitch timer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <progress
        value={progressPct}
        max={100}
        aria-label="Pitch progress"
        className="h-2 w-full overflow-hidden rounded-full accent-emerald-600 [&::-webkit-progress-bar]:bg-neutral-200 dark:[&::-webkit-progress-bar]:bg-neutral-800 [&::-webkit-progress-value]:bg-emerald-600"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--tt-ink-muted)]">
        <p className={isBangla ? 'font-bangla' : undefined}>{activeCue.cue[language]}</p>
        {activeCue.route && (
          <Link to={activeCue.route} className="font-semibold text-emerald-700 underline dark:text-emerald-400">
            {isBangla ? 'পৃষ্ঠা খুলুন →' : 'Open route →'}
          </Link>
        )}
      </div>
    </section>
  );
}
