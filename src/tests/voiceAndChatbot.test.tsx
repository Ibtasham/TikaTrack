import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../App';
import { translations } from '../i18n';
import { LANGUAGE_STORAGE_KEY } from '../i18n/storage';
import type { SpeechRecognitionInstance } from '../hooks/useSpeechRecognition';

const en = translations.en;
const bn = translations.bn;

interface MockSpeechRecognition extends SpeechRecognitionInstance {
  emitStart: () => void;
  emitResult: (transcript: string, isFinal: boolean) => void;
  emitError: (error: string) => void;
  emitEnd: () => void;
  started: boolean;
  stopped: boolean;
  aborted: boolean;
}

function createSpeechRecognitionMock() {
  const instances: MockSpeechRecognition[] = [];

  class FakeSpeechRecognition implements MockSpeechRecognition {
    lang = 'en-US';
    continuous = false;
    interimResults = false;
    maxAlternatives = 1;
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onerror: SpeechRecognitionInstance['onerror'] = null;
    onresult: SpeechRecognitionInstance['onresult'] = null;
    started = false;
    stopped = false;
    aborted = false;

    constructor() {
      instances.push(this);
    }

    start() {
      this.started = true;
      this.onstart?.();
    }

    stop() {
      this.stopped = true;
      this.onend?.();
    }

    abort() {
      this.aborted = true;
    }

    emitStart() {
      this.onstart?.();
    }

    emitResult(transcript: string, isFinal: boolean) {
      const results = {
        length: 1,
        0: {
          isFinal,
          length: 1,
          0: { transcript },
        },
      };
      this.onresult?.({ results });
    }

    emitError(error: string) {
      this.onerror?.({ error });
    }

    emitEnd() {
      this.onend?.();
    }
  }

  return { FakeSpeechRecognition, instances };
}

function renderAt(path: string) {
  window.history.replaceState({}, '', path);
  return render(<App />);
}

describe('Voice SpeechRecognition input & conversational chatbot', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
  });

  afterEach(() => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    vi.restoreAllMocks();
  });

  it('captures voice questions via SpeechRecognition inside the TikaBot input field and submits them', async () => {
    const { FakeSpeechRecognition, instances } = createSpeechRecognitionMock();
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition =
      FakeSpeechRecognition;

    const user = userEvent.setup();
    renderAt('/tikabot');

    const micBtn = await screen.findByRole('button', { name: en['tikabot.mic.start'] });
    expect(micBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(micBtn);
    expect(instances).toHaveLength(1);
    expect(instances[0].started).toBe(true);
    expect(instances[0].lang).toBe('en-US');
    expect(instances[0].interimResults).toBe(true);

    expect(screen.getByRole('button', { name: en['tikabot.mic.stop'] })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText(en['tikabot.mic.listening'])).toBeInTheDocument();

    act(() => {
      instances[0].emitResult('What vaccines does', false);
    });
    const input = screen.getByLabelText(en['tikabot.inputPlaceholder']) as HTMLTextAreaElement;
    expect(input.value).toBe('What vaccines does');

    act(() => {
      instances[0].emitResult('What vaccines does my child need?', true);
      instances[0].emitEnd();
    });

    expect(input.value).toBe('What vaccines does my child need?');
    expect(screen.getByRole('button', { name: en['tikabot.mic.start'] })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await user.click(screen.getByRole('button', { name: en['tikabot.send'] }));
    await waitFor(
      () => expect(screen.queryByText(en['tikabot.thinking'])).toBeNull(),
      { timeout: 3000 },
    );

    expect(screen.getByText(/Bangladesh follows the national EPI schedule/i)).toBeInTheDocument();
  });

  it('supports webkitSpeechRecognition with bn-BD locale when language is Bangla', async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'bn');
    const { FakeSpeechRecognition, instances } = createSpeechRecognitionMock();
    (window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition =
      FakeSpeechRecognition;

    const user = userEvent.setup();
    renderAt('/tikabot');

    const micBtn = await screen.findByRole('button', { name: bn['tikabot.mic.start'] });
    await user.click(micBtn);

    expect(instances).toHaveLength(1);
    expect(instances[0].lang).toBe('bn-BD');

    act(() => {
      instances[0].emitResult('হ্যালো', true);
      instances[0].emitEnd();
    });

    const input = screen.getByLabelText(bn['tikabot.inputPlaceholder']) as HTMLTextAreaElement;
    expect(input.value).toBe('হ্যালো');
  });

  it('shows a helpful toast when SpeechRecognition is unsupported', async () => {
    const user = userEvent.setup();
    renderAt('/tikabot');

    const micBtn = await screen.findByRole('button', { name: en['tikabot.mic.start'] });
    await user.click(micBtn);

    expect(await screen.findByText(en['tikabot.mic.unsupported'])).toBeInTheDocument();
  });

  it('answers general greetings naturally in TikaBot without medical warning banners', async () => {
    const user = userEvent.setup();
    renderAt('/tikabot');

    const input = await screen.findByLabelText(en['tikabot.inputPlaceholder']);
    await user.type(input, 'hello');
    await user.click(screen.getByRole('button', { name: en['tikabot.send'] }));

    await waitFor(
      () => expect(screen.queryByText(en['tikabot.thinking'])).toBeNull(),
      { timeout: 3000 },
    );

    expect(
      screen.getByText(/your family vaccination assistant/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Confidence/i)).toBeNull();
    expect(screen.getAllByText(en['tracker.medicalAdvice'])).toHaveLength(1);
  });

  it('filters the vaccine search input via SpeechRecognition on VaccinesPage', async () => {
    const { FakeSpeechRecognition, instances } = createSpeechRecognitionMock();
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition =
      FakeSpeechRecognition;

    const user = userEvent.setup();
    renderAt('/vaccines');

    const voiceSearchBtn = await screen.findByRole('button', {
      name: en['tikabot.searchVoice.start'],
    });
    await user.click(voiceSearchBtn);

    expect(instances).toHaveLength(1);
    act(() => {
      instances[0].emitResult('BCG', true);
      instances[0].emitEnd();
    });

    const searchInput = screen.getByPlaceholderText(
      en['vaccines.searchPlaceholder'],
    ) as HTMLInputElement;
    expect(searchInput.value).toBe('BCG');
  });

  it('supports voice input inside the global Quick Search CommandPalette and hands off questions to TikaBot', async () => {
    const { FakeSpeechRecognition, instances } = createSpeechRecognitionMock();
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition =
      FakeSpeechRecognition;

    const user = userEvent.setup();
    renderAt('/');

    const trigger = await screen.findByRole('button', { name: en['nav.quickSearch'] });
    await user.click(trigger);

    const dialog = await screen.findByRole('dialog', { name: en['nav.quickSearch'] });
    const micBtn = dialog.querySelector<HTMLButtonElement>(
      `button[aria-label="${en['tikabot.mic.start']}"]`,
    );
    expect(micBtn).not.toBeNull();
    await user.click(micBtn!);

    expect(instances).toHaveLength(1);
    act(() => {
      instances[0].emitResult('hello', true);
      instances[0].emitEnd();
    });

    const askBotOption = await screen.findByRole('option', {
      name: /Ask TikaBot/i,
    });
    await user.click(askBotOption);

    await waitFor(
      () => expect(screen.getByText(/your family vaccination assistant/i)).toBeInTheDocument(),
      { timeout: 3000 },
    );
  });

  it('switches TikaBot toolbar to offline mode and falls back to browser speechSynthesis when offline', async () => {
    const originalOnLine = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });

    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    class FakeUtterance {
      text: string;
      lang = '';
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak: speakMock, cancel: cancelMock },
    });

    try {
      const user = userEvent.setup();
      renderAt('/tikabot');

      expect(await screen.findByText(en['tikabot.offlineActiveNote'])).toBeInTheDocument();
      expect(screen.getByRole('button', { name: en['tikabot.engine.gemini'] })).toBeDisabled();

      const input = screen.getByLabelText(en['tikabot.inputPlaceholder']);
      await user.type(input, 'What is BCG vaccine?');
      await user.click(screen.getByRole('button', { name: en['tikabot.send'] }));

      await waitFor(
        () => expect(screen.queryByText(en['tikabot.thinking'])).toBeNull(),
        { timeout: 3000 },
      );

      const listenBtns = await screen.findAllByRole('button', { name: en['tikabot.listen'] });
      await user.click(listenBtns[0]);

      expect(speakMock).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: en['tikabot.stopAudio'] })).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
      delete (window as { speechSynthesis?: unknown }).speechSynthesis;
      if (originalOnLine) {
        Object.defineProperty(Navigator.prototype, 'onLine', originalOnLine);
      } else {
        Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true });
      }
    }
  });
});
