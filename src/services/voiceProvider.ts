export interface VoiceListenCallbacks {
  lang: string;
  onInterim: (text: string) => void;
  onFinal: (text: string, confidence: number) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}

export interface VoiceSpeakHooks {
  onStart?: () => void;
  onEnd?: () => void;
}

/**
 * Swappable Voice Provider Interface
 * Allows hot-swapping native browser Web Speech API with optional server-backed
 * regional adapters (e.g., Sarvam AI Saaras/Bulbul) or local ONNX Whisper/Piper models
 * without exposing any secret keys in client-side VITE_* environment variables.
 */
export interface VoiceProvider {
  readonly id: string;
  readonly displayName: string;
  isSupported(): boolean;
  startListening(callbacks: VoiceListenCallbacks): () => void;
  stopListening(): void;
  speak(text: string, lang: string, hooks?: VoiceSpeakHooks): void;
  stopSpeaking(): void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export class WebSpeechVoiceProvider implements VoiceProvider {
  readonly id = 'web-speech-native';
  readonly displayName = 'Native Web Speech API (Zero-Key)';
  private activeRecognition: SpeechRecognitionInstance | null = null;

  isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  startListening(callbacks: VoiceListenCallbacks): () => void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError(
        'SpeechRecognition unavailable in this browser — Sample Voice Scripts and text input remain active.'
      );
      callbacks.onEnd();
      return () => {};
    }

    const recognition = new Ctor();
    recognition.lang = callbacks.lang;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    this.activeRecognition = recognition;

    let finalized = false;

    recognition.onresult = (event) => {
      let combined = '';
      let hasFinal = false;
      let confidenceSum = 0;
      let confidenceCount = 0;

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (result[0]) {
          combined += result[0].transcript;
          if (typeof result[0].confidence === 'number' && result[0].confidence > 0) {
            confidenceSum += result[0].confidence;
            confidenceCount += 1;
          }
        }
        if (result.isFinal) hasFinal = true;
      }

      if (hasFinal && !finalized) {
        finalized = true;
        const avgConfidence =
          confidenceCount > 0 ? confidenceSum / confidenceCount : 0.9;
        callbacks.onFinal(combined.trim(), avgConfidence);
      } else {
        callbacks.onInterim(combined.trim());
      }
    };

    recognition.onerror = (event) => {
      callbacks.onError(
        event.error === 'not-allowed'
          ? 'Microphone permission denied — Sample Voice Scripts and manual editing work seamlessly.'
          : `Microphone capture error (${event.error}) — try again or use Sample Voice Scripts.`
      );
    };

    recognition.onend = () => {
      this.activeRecognition = null;
      callbacks.onEnd();
    };

    try {
      recognition.start();
    } catch {
      this.activeRecognition = null;
      callbacks.onError('Could not start microphone — use Sample Voice Scripts below.');
      callbacks.onEnd();
    }

    return () => this.stopListening();
  }

  stopListening(): void {
    try {
      this.activeRecognition?.abort();
    } catch {
      // Ignore abort errors
    } finally {
      this.activeRecognition = null;
    }
  }

  speak(text: string, lang: string, hooks?: VoiceSpeakHooks): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      hooks?.onEnd?.();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = 0.98;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const prefix = lang.split('-')[0].toLowerCase();
      const matched =
        voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (matched) utterance.voice = matched;

      let settled = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          hooks?.onEnd?.();
        }
      };

      utterance.onstart = () => hooks?.onStart?.();
      utterance.onend = finish;
      utterance.onerror = finish;

      window.setTimeout(finish, Math.min(7500, Math.max(2500, text.length * 65)));
      hooks?.onStart?.();
      window.speechSynthesis.speak(utterance);
    } catch {
      hooks?.onEnd?.();
    }
  }

  stopSpeaking(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}

/**
 * Adapter Blueprint: Server-Proxy Sarvam AI (Saaras STT / Bulbul TTS)
 * Proxies audio blobs through a backend endpoint (`/api/voice/sarvam`) so no
 * API keys ever touch the client bundle.
 */
export function createVoiceProvider(
  kind: 'web-speech' | 'sarvam-proxy' | 'local-onnx' = 'web-speech'
): VoiceProvider {
  // Both future providers cleanly fall back to WebSpeechVoiceProvider in offline zero-key builds
  if (kind === 'sarvam-proxy' || kind === 'local-onnx') {
    return new WebSpeechVoiceProvider();
  }
  return new WebSpeechVoiceProvider();
}

export const defaultVoiceProvider: VoiceProvider = createVoiceProvider('web-speech');

