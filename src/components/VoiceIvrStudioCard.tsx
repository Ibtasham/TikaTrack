import { useMemo, useState } from 'react';
import { Copy, Download, PhoneCall, Square, Volume2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { copyToClipboard, downloadJSON } from '../lib/exporters';
import { todayISO } from '../lib/format';
import {
  buildVoiceReminderScript,
  type VoiceScriptKind,
} from '../lib/voiceIvrBuilder';
import type { Profile } from '../types';

interface VoiceIvrStudioCardProps {
  profiles: Profile[];
}

export function VoiceIvrStudioCard({ profiles }: VoiceIvrStudioCardProps) {
  const { language } = useI18n();
  const isBangla = language === 'bn';

  const [kind, setKind] = useState<VoiceScriptKind>('upcoming');
  const [scriptLang, setScriptLang] = useState<'en' | 'bn'>(language);
  const [privacySafe, setPrivacySafe] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);

  const script = useMemo(
    () =>
      buildVoiceReminderScript({
        kind,
        language: scriptLang,
        childName: profiles[0]?.name,
        privacySafe,
      }),
    [kind, scriptLang, profiles, privacySafe],
  );

  const canSpeak =
    typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined';

  const handleSpeak = () => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(script.spokenText);
    utter.lang = script.language;
    utter.rate = 0.92;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleStop = () => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(script.spokenText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportJson = () => {
    downloadJSON(`tikatrack-ivr-script-${kind}-${scriptLang}-${todayISO()}.json`, script);
  };

  return (
    <section className="card-padded space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className={`flex items-center gap-2 text-base font-bold text-[var(--tt-ink)] ${isBangla ? 'font-bangla' : ''}`}>
            <PhoneCall className="h-4 w-4 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>
              {isBangla
                ? 'কম-সাক্ষরতা অডিও ও IVR ভয়েস স্ক্রিপ্ট স্টুডিও'
                : 'Low-Literacy Audio & IVR Script Studio'}
            </span>
          </h2>
          <p className={`mt-1 text-xs text-[var(--tt-ink-muted)] ${isBangla ? 'font-bangla' : ''}`}>
            {isBangla
              ? 'ফিচার-ফোন ও বাংলা ভয়েস কল পরিকল্পনার জন্য ব্রাউজারে শুনে দেখুন এবং IVR JSON ডাউনলোড করুন (লাইভ কল গেটওয়ে যুক্ত নয়)।'
              : 'Preview spoken reminders locally using browser audio and export draft telecom-ready IVR scripts (live automated calling is NOT connected).'}
          </p>
        </div>
        <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--tt-accent)]">
          ~{script.estimatedDurationSec}s · {script.language}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <label className="space-y-1">
          <span className="font-medium text-[var(--tt-ink-muted)]">
            {isBangla ? 'বার্তার ধরন' : 'Script type'}
          </span>
          <select
            className="input-field w-full"
            value={kind}
            onChange={(e) => setKind(e.target.value as VoiceScriptKind)}
          >
            <option value="upcoming">{isBangla ? 'আসন্ন ডোজ' : 'Upcoming Dose'}</option>
            <option value="due_today">{isBangla ? 'আজ নির্ধারিত' : 'Due Today'}</option>
            <option value="overdue">{isBangla ? 'বিলম্বিত ফলো-আপ' : 'Overdue Follow-Up'}</option>
            <option value="post_vaccine">{isBangla ? 'টিকা-পরবর্তী যত্ন' : 'Post-Vaccine Care'}</option>
            <option value="evening_clinic">{isBangla ? 'কর্মজীবী / সান্ধ্য কেন্দ্র' : 'Evening Clinic Notice'}</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="font-medium text-[var(--tt-ink-muted)]">
            {isBangla ? 'ভাষা' : 'Language'}
          </span>
          <select
            className="input-field w-full"
            value={scriptLang}
            onChange={(e) => setScriptLang(e.target.value as 'en' | 'bn')}
          >
            <option value="bn">বাংলা (bn-BD)</option>
            <option value="en">English (en-US)</option>
          </select>
        </label>

        <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-[var(--tt-ink)]">
          <input
            type="checkbox"
            checked={privacySafe}
            onChange={(e) => setPrivacySafe(e.target.checked)}
          />
          <span>{isBangla ? 'শিশুর নাম বাদ দিন' : 'Privacy-safe (omit name)'}</span>
        </label>
      </div>

      <div className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-subtle)]/40 p-4 space-y-3">
        <p className={`text-sm leading-relaxed text-[var(--tt-ink)] ${scriptLang === 'bn' ? 'font-bangla' : ''}`}>
          {script.spokenText}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--tt-border)] pt-2 text-[11px] text-[var(--tt-ink-muted)]">
          {script.dtmfMenu.map((item) => (
            <span key={item.key} className="font-mono">
              [{item.key}] {item.meaning}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {canSpeak && !speaking && (
          <button type="button" onClick={handleSpeak} className="btn-primary btn-sm whitespace-nowrap">
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'শুনে দেখুন' : 'Play Audio Preview'}</span>
          </button>
        )}
        {canSpeak && speaking && (
          <button type="button" onClick={handleStop} className="btn-secondary btn-sm whitespace-nowrap">
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBangla ? 'থামান' : 'Stop'}</span>
          </button>
        )}
        <button type="button" onClick={() => void handleCopy()} className="btn-secondary btn-sm whitespace-nowrap">
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copied ? (isBangla ? 'কপি হয়েছে' : 'Copied') : isBangla ? 'স্ক্রিপ্ট কপি' : 'Copy Script'}</span>
        </button>
        <button type="button" onClick={handleExportJson} className="btn-ghost btn-sm whitespace-nowrap">
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isBangla ? 'IVR JSON এক্সপোর্ট' : 'Export IVR JSON'}</span>
        </button>
      </div>
    </section>
  );
}
