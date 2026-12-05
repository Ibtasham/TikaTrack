import { Mic, MicOff } from 'lucide-react';

export interface VoiceInputButtonProps {
  isListening: boolean;
  isSupported: boolean;
  onToggle: () => void;
  labelStart: string;
  labelStop: string;
  labelUnsupported: string;
  disabled?: boolean;
  className?: string;
}

export function VoiceInputButton({
  isListening,
  isSupported,
  onToggle,
  labelStart,
  labelStop,
  labelUnsupported,
  disabled = false,
  className = '',
}: VoiceInputButtonProps) {
  const title = !isSupported ? labelUnsupported : isListening ? labelStop : labelStart;
  const ariaLabel = isListening ? labelStop : labelStart;

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={isListening}
      title={title}
      data-voice-listening={isListening ? 'true' : 'false'}
      className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 ${
        isListening
          ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-300 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800 dark:hover:bg-rose-900/60'
          : isSupported
            ? 'text-neutral-500 hover:bg-neutral-100 hover:text-emerald-700 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-emerald-300'
            : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-300'
      } ${className}`}
    >
      {isListening ? (
        <MicOff className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Mic className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
