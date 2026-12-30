import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Bot,
  Check,
  Copy,
  Eraser,
  ExternalLink,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Mic,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  UserRound,
  Volume2,
  WifiOff,
} from 'lucide-react';

import { LiveVoicePanel } from '../components/tikabot/LiveVoicePanel';
import { PosterStudio } from '../components/tikabot/PosterStudio';
import { VoiceInputButton } from '../components/VoiceInputButton';
import { useAuth } from '../contexts/AuthContext';
import { useProfiles } from '../contexts/ProfilesContext';
import { useToast } from '../contexts/ToastContext';
import {
  useOnlineStatus,
  usePersistentState,
  useSpeechRecognition,
  type VoiceRecognitionErrorCode,
} from '../hooks';
import { useI18n } from '../i18n';
import { buildBotContext, renderBotContext, shouldPersonalise } from '../lib/botContext';
import { copyToClipboard } from '../lib/exporters';
import { createMessageId } from '../lib/id';
import {
  answer,
  confidenceBand,
  getDocument,
  getKnowledgeBase,
  matchConversationalIntent,
  suggestedQuestions,
} from '../lib/ragEngine';
import { faqDatabase } from '../data/tikabot';
import { buildQuickReplies } from '../lib/quickReplies';
import { saveStudioNoteToFirestore } from '../services/cloudSync';
import type { ChatMessage } from '../types';
import type { Language } from '../i18n/types';

const HISTORY_KEY = 'tikatrack.tikabot-history';
const CONTEXT_KEY = 'tikatrack.tikabot-context-profile';
const MAX_HISTORY = 40;

type StudioTab = 'chat' | 'voice' | 'studio';
type EngineKind = 'gemini' | 'offline';
type GeminiTier = 'fast' | 'balanced' | 'deep';

interface GroundingSource {
  title: string;
  url: string;
}

interface PersistedBotMessage extends ChatMessage {
  sources?: string[];
  relatedQuestions?: string[];
  groundingSources?: GroundingSource[];
  modelUsed?: string;
  evidenceStatus?: string;
  containsUnverifiedClaims?: boolean;
  educationalDisclaimer?: string;
}

interface GeminiApiFailure {
  code: string;
  message: string;
  quotaExceeded: boolean;
  failedQuestion: string;
}

function isStoredMessages(value: unknown): value is ChatMessage[] {
  if (!Array.isArray(value)) return false;
  return value.every(
    (entry) =>
      entry &&
      typeof entry === 'object' &&
      typeof (entry as ChatMessage).id === 'string' &&
      typeof (entry as ChatMessage).text === 'string' &&
      ((entry as ChatMessage).role === 'user' || (entry as ChatMessage).role === 'bot'),
  );
}

export default function TikabotPage() {
  const { t, language } = useI18n();
  const toast = useToast();
  const { firebaseUser, getFirebaseIdToken } = useAuth();
  const { profiles } = useProfiles();
  const [searchParams, setSearchParams] = useSearchParams();
  const isBangla = language === 'bn';

  const online = useOnlineStatus();
  const [studioTab, setStudioTab] = useState<StudioTab>('chat');
  const [engine, setEngine] = useState<EngineKind>('gemini');
  const effectiveEngine: EngineKind = online ? engine : 'offline';
  const [tier, setTier] = useState<GeminiTier>('balanced');
  const [useSearch, setUseSearch] = useState(true);
  const handledUrlQueryRef = useRef<string | null>(null);

  const [messages, setMessages] = usePersistentState<ChatMessage[]>(
    HISTORY_KEY,
    [],
    isStoredMessages,
  );
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [apiError, setApiError] = useState<GeminiApiFailure | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [savedNoteIds, setSavedNoteIds] = useState<Record<string, boolean>>({});
  const [contextProfileId, setContextProfileId] = usePersistentState<string | null>(
    CONTEXT_KEY,
    null,
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimer = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const draftPrefixRef = useRef('');

  const handleVoiceError = useCallback(
    (code: VoiceRecognitionErrorCode) => {
      if (code === 'unsupported') {
        toast.info(t('tikabot.mic.unsupported'));
      } else if (code === 'not-allowed') {
        toast.error(t('tikabot.mic.permissionDenied'));
      } else if (code === 'no-speech') {
        toast.info(t('tikabot.mic.noSpeech'));
      } else {
        toast.error(t('tikabot.mic.error'));
      }
    },
    [t, toast],
  );

  const {
    isSupported: isSpeechSupported,
    isListening: isMicListening,
    stop: stopMic,
    toggle: toggleMic,
  } = useSpeechRecognition({
    language,
    onStart: () => {
      draftPrefixRef.current = draft.trim();
    },
    onTranscript: (spoken) => {
      const prefix = draftPrefixRef.current;
      setDraft(prefix ? `${prefix} ${spoken}` : spoken);
    },
    onEnd: () => {
      inputRef.current?.focus();
    },
    onError: handleVoiceError,
  });

  const suggestions = useMemo(() => suggestedQuestions(language, 4), [language]);

  const personalContext = useMemo(() => {
    const member = profiles.find((profile) => profile.id === contextProfileId);
    return member ? buildBotContext(member, language) : null;
  }, [profiles, contextProfileId, language]);

  const renderedContext = useMemo(
    () => (personalContext ? renderBotContext(personalContext, language) : undefined),
    [personalContext, language],
  );

  const quickReplies = useMemo(
    () =>
      buildQuickReplies({
        messages: messages as PersistedBotMessage[],
        language,
        profileName: personalContext?.memberName ?? null,
      }),
    [messages, language, personalContext?.memberName],
  );

  const corpusSize = useMemo(() => getKnowledgeBase().length, []);

  const relatedLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of faqDatabase) map.set(entry.id, entry.question[language]);
    return map;
  }, [language]);

  useEffect(() => {
    return () => {
      if (typingTimer.current !== null) window.clearTimeout(typingTimer.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (node && studioTab === 'chat') node.scrollTop = node.scrollHeight;
  }, [messages, thinking, studioTab]);

  const runOfflineRag = useCallback(
    (text: string): PersistedBotMessage => {
      const result = answer(text, language as Language);
      const personalised =
        personalContext && (shouldPersonalise(text) || result.fallback)
          ? renderBotContext(personalContext, language)
          : undefined;
      const related = result.relatedIds
        .map((id) => getDocument(id)?.title[language as Language] ?? relatedLookup.get(id))
        .filter((value): value is string => Boolean(value))
        .slice(0, 3);

      return {
        id: createMessageId(),
        role: 'bot',
        text: result.fallback && !result.text ? t('tikabot.fallback') : result.text,
        category: result.category,
        confidence: result.confidence,
        sources: result.sources,
        relatedQuestions: related,
        personalised,
        modelUsed: 'offline-rag',
        evidenceStatus: result.evidenceStatus,
        containsUnverifiedClaims: result.containsUnverifiedClaims,
        educationalDisclaimer: result.educationalDisclaimer,
        createdAt: Date.now(),
      };
    },
    [language, personalContext, relatedLookup, t],
  );

  const ask = useCallback(
    async (
      question: string,
      options: { forceOffline?: boolean; skipUserEcho?: boolean } = {},
    ) => {
      const text = question.trim();
      if (!text || thinking) return;

      if (isMicListening) {
        stopMic();
      }

      const priorHistory = messages.slice(-12).map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('model' as const),
        text: m.text,
      }));

      setApiError(null);
      if (!options.skipUserEcho) {
        const userMessage: ChatMessage = {
          id: createMessageId(),
          role: 'user',
          text,
          createdAt: Date.now(),
        };
        setMessages((previous) => [...previous, userMessage].slice(-MAX_HISTORY));
        setDraft('');
      }
      setThinking(true);

      const conversationalReply = matchConversationalIntent(text, language as Language);
      const useOfflineOnly =
        options.forceOffline ||
        effectiveEngine === 'offline' ||
        import.meta.env?.MODE === 'test' ||
        !online ||
        conversationalReply !== null;

      if (useOfflineOnly) {
        typingTimer.current = window.setTimeout(() => {
          const botMessage = runOfflineRag(text);
          setMessages((previous) => [...previous, botMessage].slice(-MAX_HISTORY));
          setThinking(false);
          typingTimer.current = null;
          inputRef.current?.focus();
        }, 280);
        return;
      }

      try {
        const token = await getFirebaseIdToken();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const response = await fetch('/api/ai/chat', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            message: text,
            history: priorHistory,
            language,
            mode: tier,
            useSearchGrounding: useSearch && tier !== 'fast',
            profileContext: renderedContext,
          }),
        });

        const data = (await response.json().catch(() => ({}))) as {
          text?: string;
          modelUsed?: string;
          groundingSources?: GroundingSource[];
          error?: string;
          code?: string;
          quotaExceeded?: boolean;
        };

        if (!response.ok) {
          const hasApiErrorPayload =
            typeof data.code === 'string' || typeof data.error === 'string';
          if ((response.status === 404 && !hasApiErrorPayload) || data.code === 'MISSING_API_KEY') {
            // Static host or unconfigured Gemini key: answer seamlessly via Offline KB.
            const fallbackMsg = runOfflineRag(text);
            setMessages((previous) => [...previous, fallbackMsg].slice(-MAX_HISTORY));
            toast.info(t('tikabot.fallbackUsed'));
            return;
          }

          const quotaExceeded = response.status === 429 || Boolean(data.quotaExceeded);
          const failure: GeminiApiFailure = {
            code: data.code || (quotaExceeded ? 'RESOURCE_EXHAUSTED' : `HTTP_${response.status}`),
            message: data.error || `API error (${response.status})`,
            quotaExceeded,
            failedQuestion: text,
          };
          setApiError(failure);
          toast.error(
            quotaExceeded ? t('tikabot.apiError.quotaTitle') : failure.message,
          );
          return;
        }

        if (!data.text?.trim()) {
          setApiError({
            code: 'EMPTY_RESPONSE',
            message: t('tikabot.apiError.title'),
            quotaExceeded: false,
            failedQuestion: text,
          });
          toast.error(t('tikabot.apiError.title'));
          return;
        }

        const botMessage: PersistedBotMessage = {
          id: createMessageId(),
          role: 'bot',
          text: data.text.trim(),
          modelUsed: data.modelUsed || (tier === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen'),
          groundingSources: data.groundingSources ?? [],
          personalised:
            personalContext && shouldPersonalise(text) ? renderedContext : undefined,
          createdAt: Date.now(),
        };

        setMessages((previous) => [...previous, botMessage].slice(-MAX_HISTORY));
      } catch (err) {
        const isBrowserOffline =
          typeof navigator !== 'undefined' && navigator.onLine === false;
        if (isBrowserOffline) {
          const fallbackMsg = runOfflineRag(text);
          setMessages((previous) => [...previous, fallbackMsg].slice(-MAX_HISTORY));
          toast.info(t('tikabot.fallbackUsed'));
        } else {
          const msg = err instanceof Error ? err.message : t('tikabot.apiError.title');
          setApiError({
            code: 'NETWORK_ERROR',
            message: msg,
            quotaExceeded: false,
            failedQuestion: text,
          });
          toast.error(msg);
        }
      } finally {
        setThinking(false);
        inputRef.current?.focus();
      }
    },
    [
      effectiveEngine,
      getFirebaseIdToken,
      isMicListening,
      language,
      messages,
      online,
      personalContext,
      renderedContext,
      runOfflineRag,
      setMessages,
      stopMic,
      t,
      thinking,
      tier,
      toast,
      useSearch,
    ],
  );

  useEffect(() => {
    const incomingQuery = searchParams.get('q')?.trim();
    if (!incomingQuery || handledUrlQueryRef.current === incomingQuery) return;
    handledUrlQueryRef.current = incomingQuery;
    setStudioTab('chat');
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    setSearchParams(next, { replace: true });
    void ask(incomingQuery);
  }, [ask, searchParams, setSearchParams]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void ask(draft);
  };

  const handleClear = () => {
    setMessages([]);
    setDraft('');
    setApiError(null);
  };

  const handleCopyChat = async () => {
    if (messages.length === 0) return;
    const userLabel = isBangla ? 'আপনি' : 'You';
    const botLabel = isBangla ? 'টিকাবট' : 'TikaBot';
    const transcript = (messages as PersistedBotMessage[])
      .map((entry) => {
        const speaker = entry.role === 'user' ? userLabel : botLabel;
        const body = entry.personalised ? `${entry.text}\n${entry.personalised}` : entry.text;
        return `${speaker}: ${body}`;
      })
      .join('\n\n');

    const ok = await copyToClipboard(transcript);
    if (ok) {
      toast.success(t('tikabot.chatCopied'));
    } else {
      toast.error(t('common.status.error'));
    }
  };

  const handleCopyAnswer = async (id: string, text: string, personalised?: string) => {
    const payload = personalised ? `${text}\n\n${personalised}` : text;
    const ok = await copyToClipboard(payload);
    if (ok) {
      setCopiedId(id);
      toast.success(t('tikabot.copied'));
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } else {
      toast.error(t('common.status.error'));
    }
  };

  const speakWithBrowserTts = (id: string, text: string): boolean => {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      return false;
    }
    try {
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/[*_`#>]+/g, ' ').replace(/\s+/g, ' ').trim();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      utterance.onend = () => {
        setSpeakingId((curr) => (curr === id ? null : curr));
      };
      utterance.onerror = () => {
        setSpeakingId((curr) => (curr === id ? null : curr));
      };
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      return false;
    }
  };

  const handleSpeak = async (id: string, text: string) => {
    if (speakingId === id) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setSpeakingId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setSpeakingId(id);

    if (!online) {
      if (!speakWithBrowserTts(id, text)) {
        setSpeakingId(null);
        toast.error(t('tikabot.ttsError'));
      }
      return;
    }

    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || t('tikabot.ttsError'));
      if (!data.audioBase64) throw new Error(t('tikabot.ttsError'));

      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => {
        setSpeakingId((curr) => (curr === id ? null : curr));
        audioRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingId((curr) => (curr === id ? null : curr));
        audioRef.current = null;
      };
      await audio.play();
    } catch (err) {
      if (speakWithBrowserTts(id, text)) {
        return;
      }
      setSpeakingId(null);
      toast.error(err instanceof Error && err.message ? err.message : t('tikabot.ttsError'));
    }
  };

  const handleSaveNote = async (bot: PersistedBotMessage) => {
    if (!firebaseUser) return;
    try {
      const title = bot.text.split('\n')[0].slice(0, 120) || 'TikaBot Note';
      await saveStudioNoteToFirestore(
        firebaseUser.uid,
        title,
        bot.text,
        bot.modelUsed || 'gemini-4-hydrogen',
      );
      setSavedNoteIds((prev) => ({ ...prev, [bot.id]: true }));
      toast.success(t('tikabot.noteSaved'));
    } catch {
      toast.error(t('common.status.error'));
    }
  };

  const band = (confidence?: number) =>
    confidence === undefined ? 'low' : confidenceBand(confidence);

  const bandTextClass = (confidence?: number) => {
    switch (band(confidence)) {
      case 'high':
        return 'text-emerald-700 dark:text-emerald-400';
      case 'medium':
        return 'text-sky-700 dark:text-sky-400';
      default:
        return 'text-amber-700 dark:text-amber-400';
    }
  };

  return (
    <div className="page-shell max-w-5xl">
      <header className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-6 dark:border-neutral-800">
        <div>
          <p className="eyebrow">
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            {t('nav.tikabot')}
          </p>
          <h1 className={`section-title mt-2 ${isBangla ? 'font-bangla' : ''}`}>
            {t('tikabot.title')}
          </h1>
          <p className={`section-subtitle ${isBangla ? 'font-bangla' : ''}`}>
            {t('tikabot.subtitle')}
          </p>
        </div>

        {/* Clean 3-tab Studio Workspace Switcher */}
        <div
          className="segmented-group"
          role="tablist"
          aria-label={t('tikabot.studioTabs')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'chat'}
            onClick={() => setStudioTab('chat')}
            className={`segmented-tab ${studioTab === 'chat' ? 'segmented-tab-active' : ''}`}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>{t('tikabot.tab.chat')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'voice'}
            onClick={() => setStudioTab('voice')}
            className={`segmented-tab ${studioTab === 'voice' ? 'segmented-tab-active' : ''}`}
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>{t('tikabot.tab.voice')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'studio'}
            onClick={() => setStudioTab('studio')}
            className={`segmented-tab ${studioTab === 'studio' ? 'segmented-tab-active' : ''}`}
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span className={isBangla ? 'font-bangla' : undefined}>{t('tikabot.tab.studio')}</span>
          </button>
        </div>
      </header>

      <div className="card mt-6 flex min-h-[34rem] flex-col overflow-hidden">
        {studioTab === 'voice' && <LiveVoicePanel profileContextSummary={renderedContext} />}

        {studioTab === 'studio' && <PosterStudio />}

        {studioTab === 'chat' && (
          <div className="flex h-[70vh] min-h-[34rem] flex-col">
            {/* Engine + Reasoning Tier Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50/70 px-4 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-900/80">
              <div className="segmented-group">
                <button
                  type="button"
                  disabled={!online}
                  onClick={() => setEngine('gemini')}
                  title={!online ? t('tikabot.offlineActiveNote') : undefined}
                  className={`segmented-tab ${effectiveEngine === 'gemini' ? 'segmented-tab-active' : ''} disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('tikabot.engine.gemini')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEngine('offline')}
                  className={`segmented-tab ${effectiveEngine === 'offline' ? 'segmented-tab-active' : ''}`}
                >
                  <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('tikabot.engine.offline')}</span>
                </button>
              </div>

              {!online ? (
                <p
                  className={`inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 ${isBangla ? 'font-bangla' : ''}`}
                >
                  <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('tikabot.offlineActiveNote')}</span>
                </p>
              ) : (
                effectiveEngine === 'gemini' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="segmented-group">
                      {(['fast', 'balanced', 'deep'] as const).map((modeOption) => (
                        <button
                          key={modeOption}
                          type="button"
                          onClick={() => setTier(modeOption)}
                          className={`segmented-tab ${tier === modeOption ? 'segmented-tab-active' : ''}`}
                        >
                          {t(`tikabot.tier.${modeOption}`)}
                        </button>
                      ))}
                    </div>

                    {tier !== 'fast' && (
                      <button
                        type="button"
                        onClick={() => setUseSearch((v) => !v)}
                        aria-pressed={useSearch}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                          useSearch
                            ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
                            : 'border-neutral-200 bg-white text-neutral-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400'
                        }`}
                      >
                        <Globe className="h-3 w-3" aria-hidden="true" />
                        <span>{t('tikabot.searchGrounding')}</span>
                      </button>
                    )}
                  </div>
                )
              )}
            </div>

            {/* Transcript */}
            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <div className="flex gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                  aria-hidden="true"
                >
                  <Bot className="h-5 w-5" />
                </span>
                <div className="card max-w-[85%] rounded-tl-none bg-neutral-50 p-3 text-sm dark:bg-neutral-800">
                  <p className={isBangla ? 'font-bangla' : undefined}>{t('tikabot.greeting')}</p>
                </div>
              </div>

              {messages.length === 0 && (
                <div className="space-y-4 pl-12">
                  <div>
                    <p
                      className={`text-xs font-semibold text-neutral-500 uppercase dark:text-neutral-400 ${isBangla ? 'font-bangla' : ''}`}
                    >
                      {t('tikabot.topics.label')}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {(['epi', 'effects', 'missed', 'tt', 'travel'] as const).map((topic) => (
                        <li key={topic}>
                          <button
                            type="button"
                            className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 dark:border-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-200 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                            onClick={() => void ask(t(`tikabot.topics.${topic}Query`))}
                          >
                            <span className={isBangla ? 'font-bangla' : undefined}>
                              {t(`tikabot.topics.${topic}`)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p
                      className={`text-xs font-semibold text-neutral-500 uppercase dark:text-neutral-400 ${isBangla ? 'font-bangla' : ''}`}
                    >
                      {t('tikabot.suggestions')}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {suggestions.map((question) => (
                        <li key={question}>
                          <button
                            type="button"
                            className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-emerald-900 dark:bg-neutral-900 dark:text-emerald-300 dark:hover:bg-neutral-800"
                            onClick={() => void ask(question)}
                          >
                            <span className={isBangla ? 'font-bangla' : undefined}>{question}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {messages.map((message) => {
                const isUser = message.role === 'user';
                const bot = message as PersistedBotMessage;
                return (
                  <div key={message.id} className={`flex gap-3 ${isUser ? 'justify-end' : ''}`}>
                    {!isUser && (
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        aria-hidden="true"
                      >
                        <Bot className="h-5 w-5" />
                      </span>
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl p-3.5 text-sm ${
                        isUser
                          ? 'rounded-tr-none bg-emerald-600 text-white'
                          : 'card rounded-tl-none bg-neutral-50 dark:bg-neutral-800'
                      }`}
                    >
                      <p
                        className={`whitespace-pre-line leading-relaxed ${isBangla ? 'font-bangla' : ''}`}
                        lang={language}
                      >
                        {message.text}
                      </p>

                      {bot.personalised && (
                        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
                          <p
                            className={`flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 ${isBangla ? 'font-bangla' : ''}`}
                          >
                            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('tikabot.context.title')}
                          </p>
                          <p
                            className="mt-1.5 whitespace-pre-line text-xs text-emerald-950 dark:text-emerald-100"
                            lang={language}
                          >
                            {bot.personalised}
                          </p>
                          <p
                            className={`mt-2 text-[11px] text-emerald-900/70 dark:text-emerald-200/70 ${isBangla ? 'font-bangla' : ''}`}
                          >
                            {t('tikabot.context.source')}
                          </p>
                        </div>
                      )}

                      {/* Search Grounding clickable links */}
                      {!isUser && bot.groundingSources && bot.groundingSources.length > 0 && (
                        <div className="mt-3 border-t border-neutral-200 pt-2.5 dark:border-neutral-700">
                          <p className="text-[11px] font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
                            {t('tikabot.verifiedSources')}
                          </p>
                          <ul className="mt-1.5 flex flex-wrap gap-2">
                            {bot.groundingSources
                              .filter((src) => src.url.startsWith('https://') || src.url.startsWith('http://'))
                              .map((src) => (
                                <li key={src.url}>
                                  <a
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50/70 px-2 py-1 text-xs font-medium text-sky-800 hover:underline dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300"
                                  >
                                    <span className="max-w-[14rem] truncate">{src.title}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  </a>
                                </li>
                              ))}
                          </ul>
                        </div>
                      )}

                      {!isUser && (
                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-neutral-200 pt-2 dark:border-neutral-700">
                          {bot.confidence !== undefined && bot.category !== 'conversation' && (
                            <span
                              className={`status-inline tabular-nums ${bandTextClass(bot.confidence)}`}
                              title={`${t('tikabot.confidence')}: ${Math.round(bot.confidence * 100)}%`}
                            >
                              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {t('tikabot.confidence')} {Math.round(bot.confidence * 100)}%
                            </span>
                          )}
                          {bot.modelUsed && bot.modelUsed !== 'offline-rag' && (
                            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                              {bot.modelUsed}
                            </span>
                          )}
                          {bot.evidenceStatus && bot.category !== 'conversation' && (
                            <span
                              className={`text-[11px] font-semibold ${
                                bot.evidenceStatus === 'VERIFIED'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : bot.evidenceStatus === 'CONFLICTING' ||
                                      bot.evidenceStatus === 'UNVERIFIABLE'
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-sky-700 dark:text-sky-400'
                              }`}
                            >
                              {bot.evidenceStatus}
                            </span>
                          )}
                          {bot.sources?.map((source) => (
                            <span key={source} className="text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                              <BookOpen className="mr-1 inline h-3 w-3" aria-hidden="true" />
                              {source}
                            </span>
                          ))}

                          <div className="ml-auto flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleSpeak(message.id, message.text)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
                              aria-label={speakingId === message.id ? t('tikabot.stopAudio') : t('tikabot.listen')}
                            >
                              {speakingId === message.id ? (
                                <Square className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>
                                {speakingId === message.id ? t('tikabot.stopAudio') : t('tikabot.listen')}
                              </span>
                            </button>

                            {firebaseUser && (
                              <button
                                type="button"
                                onClick={() => void handleSaveNote(bot)}
                                disabled={Boolean(savedNoteIds[message.id])}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
                              >
                                {savedNoteIds[message.id] ? (
                                  <BookmarkCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                                ) : (
                                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>
                                  {savedNoteIds[message.id]
                                    ? t('tikabot.savedNote')
                                    : t('tikabot.saveNote')}
                                </span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => void handleCopyAnswer(message.id, message.text, bot.personalised)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
                              aria-label={t('tikabot.copyAnswer')}
                            >
                              {copiedId === message.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span className={isBangla ? 'font-bangla' : undefined}>
                                {copiedId === message.id ? t('tikabot.copied') : t('tikabot.copyAnswer')}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}

                      {!isUser && bot.relatedQuestions && bot.relatedQuestions.length > 0 && (
                        <div className="mt-3">
                          <p
                            className={`text-xs text-neutral-500 dark:text-neutral-400 ${isBangla ? 'font-bangla' : ''}`}
                          >
                            {t('tikabot.relatedQuestions')}
                          </p>
                          <ul className="mt-1.5 flex flex-wrap gap-1.5">
                            {bot.relatedQuestions.map((question) => (
                              <li key={question}>
                                <button
                                  type="button"
                                  className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs text-neutral-700 transition-colors hover:border-emerald-300 hover:text-emerald-700 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-emerald-700 dark:hover:text-emerald-300"
                                  onClick={() => void ask(question)}
                                >
                                  <span className={isBangla ? 'font-bangla' : undefined}>
                                    {question}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {!isUser &&
                        bot.confidence !== undefined &&
                        bot.category !== 'conversation' &&
                        band(bot.confidence) === 'low' && (
                          <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className={isBangla ? 'font-bangla' : undefined}>
                              {t('tracker.medicalAdvice')}
                            </span>
                          </p>
                        )}
                    </div>

                    {isUser && (
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-200 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-200"
                        aria-hidden="true"
                      >
                        <ShieldCheck className="h-5 w-5" />
                      </span>
                    )}
                  </div>
                );
              })}

              {thinking && (
                <div className="flex gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    aria-hidden="true"
                  >
                    <Bot className="h-5 w-5" />
                  </span>
                  <div className="card rounded-tl-none bg-neutral-50 p-3 text-sm text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin" aria-hidden="true" />
                    <span className={isBangla ? 'font-bangla' : undefined}>
                      {t('tikabot.thinking')}
                    </span>
                  </div>
                </div>
              )}

              {apiError && !thinking && (
                <div
                  role="alert"
                  className="ml-12 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                >
                  <p className={`flex items-center gap-1.5 font-bold ${isBangla ? 'font-bangla' : ''}`}>
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    {apiError.quotaExceeded ? t('tikabot.apiError.quotaTitle') : t('tikabot.apiError.title')}
                  </p>
                  <p className={`mt-1 leading-relaxed text-amber-900/90 dark:text-amber-200/90 ${isBangla ? 'font-bangla' : ''}`}>
                    {apiError.quotaExceeded ? t('tikabot.apiError.quotaHint') : apiError.message}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() =>
                        void ask(apiError.failedQuestion, { skipUserEcho: true })
                      }
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className={isBangla ? 'font-bangla' : undefined}>
                        {t('tikabot.apiError.retry')}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => {
                        setEngine('offline');
                        void ask(apiError.failedQuestion, {
                          forceOffline: true,
                          skipUserEcho: true,
                        });
                      }}
                    >
                      <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className={isBangla ? 'font-bangla' : undefined}>
                        {t('tikabot.apiError.useOffline')}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {profiles.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-neutral-200 bg-white px-3 py-2 sm:px-4 dark:border-neutral-800 dark:bg-neutral-900">
                <label
                  htmlFor="tikabot-context"
                  className={`flex items-center gap-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400 ${isBangla ? 'font-bangla' : ''}`}
                >
                  <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('tikabot.context.about')}
                </label>
                <select
                  id="tikabot-context"
                  className="input-field w-auto min-h-[36px] py-1 text-xs"
                  value={
                    profiles.some((profile) => profile.id === contextProfileId)
                      ? (contextProfileId ?? '')
                      : ''
                  }
                  onChange={(event) => setContextProfileId(event.target.value || null)}
                >
                  <option value="">{t('tikabot.context.everyone')}</option>
                  {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.name}
                    </option>
                  ))}
                </select>
                <span
                  className={`text-[11px] text-neutral-400 dark:text-neutral-500 ${isBangla ? 'font-bangla' : ''}`}
                >
                  {t('tikabot.context.hint')}
                </span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="border-t border-neutral-200 bg-white p-3 sm:p-4 dark:border-neutral-800 dark:bg-neutral-900"
            >
              {quickReplies.length > 0 && (
                <div
                  role="region"
                  aria-label={t('tikabot.quickReplies.label')}
                  className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5"
                >
                  {quickReplies.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={thinking}
                      onClick={() => void ask(chip.query)}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        chip.kind === 'greeting'
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100/80 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:border-emerald-700 dark:hover:bg-emerald-900/50'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300'
                      } ${isBangla ? 'font-bangla' : ''}`}
                    >
                      {chip.kind === 'greeting' && (
                        <MessageSquare className="h-3 w-3 shrink-0" aria-hidden="true" />
                      )}
                      <span>{chip.label}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-end gap-2">
                <label className="sr-only" htmlFor="tikabot-input">
                  {t('tikabot.inputPlaceholder')}
                </label>
                <div className="relative flex-1">
                  <textarea
                    id="tikabot-input"
                    ref={inputRef}
                    rows={1}
                    className="input-field max-h-32 min-h-[44px] w-full resize-y pr-11"
                    placeholder={t('tikabot.inputPlaceholder')}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        void ask(draft);
                      }
                    }}
                  />
                  <div className="absolute right-1.5 bottom-1.5">
                    <VoiceInputButton
                      isListening={isMicListening}
                      isSupported={isSpeechSupported}
                      onToggle={() => toggleMic()}
                      labelStart={t('tikabot.mic.start')}
                      labelStop={t('tikabot.mic.stop')}
                      labelUnsupported={t('tikabot.mic.unsupported')}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="btn-primary whitespace-nowrap shrink-0"
                  disabled={thinking || draft.trim().length === 0}
                  aria-label={t('tikabot.send')}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('tikabot.send')}</span>
                </button>
                <button
                  type="button"
                  className="btn-ghost shrink-0"
                  onClick={() => void handleCopyChat()}
                  disabled={messages.length === 0}
                  aria-label={t('tikabot.copyChat')}
                  title={t('tikabot.copyChat')}
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn-ghost shrink-0"
                  onClick={handleClear}
                  disabled={messages.length === 0}
                  aria-label={t('tikabot.clear')}
                  title={t('tikabot.clear')}
                >
                  <Eraser className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {isMicListening && (
                <p
                  className={`mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 ${isBangla ? 'font-bangla' : ''}`}
                  aria-live="polite"
                >
                  {t('tikabot.mic.listening')}
                </p>
              )}

              <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                <span className={isBangla ? 'font-bangla' : undefined}>{t('tikabot.disclaimer')}</span>{' '}
                <a className="link" href="tel:16263">
                  16263
                </a>
              </p>
            </form>
          </div>
        )}
      </div>

      {/* Honesty + Hotline Footer */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 no-print">
        <div className="card-padded">
          <h2
            className={`flex items-center gap-2 font-bold text-neutral-900 dark:text-white ${isBangla ? 'font-bangla' : ''}`}
          >
            <ShieldCheck
              className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            {t('tikabot.offline')}
          </h2>
          <p
            className={`mt-2 text-sm text-neutral-600 dark:text-neutral-300 ${isBangla ? 'font-bangla' : ''}`}
          >
            {t('about.tech.body')}
          </p>
          <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
            {t('common.label.results', corpusSize)}
          </p>
        </div>

        <div className="card-padded border-amber-200/80 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20">
          <h2
            className={`flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200 ${isBangla ? 'font-bangla' : ''}`}
          >
            <Phone className="h-5 w-5" aria-hidden="true" />
            {t('about.hotline')}
          </h2>
          <p
            className={`mt-2 text-sm text-amber-900/90 dark:text-amber-100/90 ${isBangla ? 'font-bangla' : ''}`}
          >
            {t('tracker.medicalAdvice')}
          </p>
          <a href="tel:16263" className="btn-secondary btn-sm mt-4 border-amber-300 text-amber-900 hover:bg-amber-100/70 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-950/60">
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            16263
          </a>
        </div>
      </div>
    </div>
  );
}
