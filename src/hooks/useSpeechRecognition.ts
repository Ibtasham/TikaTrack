import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../i18n/types';

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export type VoiceRecognitionErrorCode =
  | 'unsupported'
  | 'not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'unknown';

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as SpeechRecognitionWindow;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function speechRecognitionLocale(language: Language): string {
  return language === 'bn' ? 'bn-BD' : 'en-US';
}

function mapRecognitionError(code: string): VoiceRecognitionErrorCode {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'not-allowed';
    case 'no-speech':
      return 'no-speech';
    case 'audio-capture':
      return 'audio-capture';
    case 'network':
      return 'network';
    default:
      return 'unknown';
  }
}

export interface UseSpeechRecognitionOptions {
  language: Language;
  onTranscript: (transcript: string, meta: { isFinal: boolean }) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (code: VoiceRecognitionErrorCode) => void;
}

export interface UseSpeechRecognitionResult {
  isSupported: boolean;
  isListening: boolean;
  transcript: string;
  start: () => boolean;
  stop: () => void;
  toggle: () => boolean;
}

export function useSpeechRecognition({
  language,
  onTranscript,
  onStart,
  onEnd,
  onError,
}: UseSpeechRecognitionOptions): UseSpeechRecognitionResult {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSupported, setIsSupported] = useState<boolean>(() => isSpeechRecognitionSupported());

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const manualStopRef = useRef(false);
  const callbacksRef = useRef({ onTranscript, onStart, onEnd, onError });
  callbacksRef.current = { onTranscript, onStart, onEnd, onError };

  useEffect(() => {
    setIsSupported(isSpeechRecognitionSupported());
    return () => {
      manualStopRef.current = true;
      try {
        recognitionRef.current?.abort();
      } catch {
        /* ignore cleanup errors */
      }
      recognitionRef.current = null;
    };
  }, []);

  const stop = useCallback(() => {
    manualStopRef.current = true;
    const active = recognitionRef.current;
    if (!active) {
      setIsListening(false);
      return;
    }
    try {
      active.stop();
    } catch {
      try {
        active.abort();
      } catch {
        /* ignore */
      }
    }
    setIsListening(false);
  }, []);

  const start = useCallback((): boolean => {
    const Ctor = getSpeechRecognitionConstructor();
    setIsSupported(Ctor !== null);
    if (!Ctor) {
      callbacksRef.current.onError?.('unsupported');
      return false;
    }

    if (recognitionRef.current) {
      try {
        manualStopRef.current = true;
        recognitionRef.current.abort();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    }

    manualStopRef.current = false;
    setTranscript('');

    let recognition: SpeechRecognitionInstance;
    try {
      recognition = new Ctor();
    } catch {
      callbacksRef.current.onError?.('unsupported');
      return false;
    }

    recognition.lang = speechRecognitionLocale(language);
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      callbacksRef.current.onStart?.();
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let finalChunk = '';
      let interimChunk = '';
      let hasFinal = false;

      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result?.[0]?.transcript ?? '';
        if (!text) continue;
        if (result.isFinal) {
          finalChunk += text;
          hasFinal = true;
        } else {
          interimChunk += text;
        }
      }

      const combined = `${finalChunk}${interimChunk}`.replace(/\s+/g, ' ').trim();
      if (combined) {
        setTranscript(combined);
        callbacksRef.current.onTranscript(combined, { isFinal: hasFinal && !interimChunk });
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'aborted' && manualStopRef.current) {
        return;
      }
      setIsListening(false);
      recognitionRef.current = null;
      callbacksRef.current.onError?.(mapRecognitionError(event.error));
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      callbacksRef.current.onEnd?.();
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
      return true;
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      callbacksRef.current.onError?.('audio-capture');
      return false;
    }
  }, [language]);

  const toggle = useCallback((): boolean => {
    if (isListening) {
      stop();
      return false;
    }
    return start();
  }, [isListening, start, stop]);

  return {
    isSupported,
    isListening,
    transcript,
    start,
    stop,
    toggle,
  };
}
