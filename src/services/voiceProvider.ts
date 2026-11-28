export type VoiceEngineKind = 'streaming' | 'cloud-turbo';

export interface VoiceListenCallbacks {
  lang: string;
  onInterim: (text: string) => void;
  onFinal: (text: string, confidence: number, detectedLanguage?: string) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}

export function detectTranscriptLanguage(text: string): string {
  const hasTamil = /[\u0B80-\u0BFF]/.test(text);
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasLatinWords = /[a-zA-Z]{2,}/.test(text);

  if (hasTamil) {
    return hasLatinWords ? 'Tamil + EN' : 'Tamil';
  }
  if (hasDevanagari) {
    return hasLatinWords ? 'Hindi + EN' : 'Hindi';
  }
  if (
    /\b(?:venum|enakku|padikkiren|mudichan|irukku|illa|yaarum|nilam|latcham|ponnu|paiyan)\b/i.test(
      text
    )
  ) {
    return 'Tanglish';
  }
  if (
    /\b(?:chahiye|mera|meri|khet|yojana|karta|hoon|hai|naam|kaam|kitna)\b/i.test(text)
  ) {
    return 'Hinglish';
  }
  return 'English';
}

export interface VoiceSpeakHooks {
  onStart?: () => void;
  onEnd?: () => void;
}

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
  resultIndex?: number;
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

export function speakViaWebSynthesis(text: string, lang: string, hooks?: VoiceSpeakHooks): void {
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

export function stopWebSynthesis(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Wispr-Style Zero-Key Streaming Voice Accumulator
 * - continuous = true, interimResults = true
 * - Auto-restarts on browser silence cutoff while isUserRecording === true
 * - Streams live finalTranscript + interimTranscript to UI
 * - Only finalizes when the user taps Stop / Done Speaking
 */
export class StreamingVoiceProvider implements VoiceProvider {
  readonly id = 'streaming-accumulator';
  readonly displayName = 'Instant Streaming Mic (Zero-Key)';

  private activeRecognition: SpeechRecognitionInstance | null = null;
  private isUserRecording = false;

  isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  startListening(callbacks: VoiceListenCallbacks): () => void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError(
        'Live microphone SpeechRecognition is unavailable in this browser — use Sample Voice Scripts or text input.'
      );
      callbacks.onEnd();
      return () => {};
    }

    this.isUserRecording = true;
    let finalTranscript = '';
    let latestInterim = '';
    let confidenceSum = 0;
    let confidenceCount = 0;
    let hasEnded = false;

    const launchSession = () => {
      if (!this.isUserRecording || hasEnded) return;

      const recognition = new Ctor();
      recognition.lang = callbacks.lang;
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;
      this.activeRecognition = recognition;

      let sessionFinal = '';

      recognition.onresult = (event) => {
        let finalizedInSession = '';
        let interimInSession = '';
        const startIndex = event.resultIndex ?? 0;

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const alt = result[0];
          if (!alt) continue;
          const chunk = alt.transcript.trim();
          if (!chunk) continue;

          if (result.isFinal) {
            finalizedInSession += (finalizedInSession ? ' ' : '') + chunk;
            if (i >= startIndex && typeof alt.confidence === 'number' && alt.confidence > 0) {
              confidenceSum += alt.confidence;
              confidenceCount += 1;
            }
          } else {
            interimInSession += (interimInSession ? ' ' : '') + chunk;
          }
        }

        if (finalizedInSession) {
          sessionFinal = finalizedInSession;
        }
        latestInterim = interimInSession;

        const combinedLive = [finalTranscript, sessionFinal, latestInterim]
          .filter(Boolean)
          .join(' ')
          .trim();

        if (combinedLive) {
          callbacks.onInterim(combinedLive);
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'no-speech' || event.error === 'aborted') {
          return;
        }
        this.isUserRecording = false;
        hasEnded = true;
        this.activeRecognition = null;
        callbacks.onError(
          event.error === 'not-allowed'
            ? 'Microphone permission denied — Sample Voice Scripts and text input work seamlessly.'
            : `Microphone error (${event.error}) — try again or use Sample Voice Scripts.`
        );
        callbacks.onEnd();
      };

      recognition.onend = () => {
        if (sessionFinal) {
          finalTranscript = [finalTranscript, sessionFinal].filter(Boolean).join(' ').trim();
          sessionFinal = '';
        }

        if (this.isUserRecording && !hasEnded) {
          // Browser stopped due to silence pause; seamlessly restart to capture complete query
          window.setTimeout(launchSession, 60);
          return;
        }

        this.activeRecognition = null;
        if (!hasEnded) {
          hasEnded = true;
          const completeText = [finalTranscript, latestInterim].filter(Boolean).join(' ').trim();
          if (completeText) {
            const avgConfidence =
              confidenceCount > 0 ? confidenceSum / confidenceCount : 0.92;
            callbacks.onFinal(
              completeText,
              avgConfidence,
              detectTranscriptLanguage(completeText)
            );
          }
          callbacks.onEnd();
        }
      };

      try {
        recognition.start();
      } catch {
        this.isUserRecording = false;
        this.activeRecognition = null;
        if (!hasEnded) {
          hasEnded = true;
          callbacks.onError('Could not start microphone — use Sample Voice Scripts or text input.');
          callbacks.onEnd();
        }
      }
    };

    launchSession();
    return () => this.stopListening();
  }

  stopListening(): void {
    this.isUserRecording = false;
    try {
      this.activeRecognition?.stop();
    } catch {
      try {
        this.activeRecognition?.abort();
      } catch {
        // Ignore
      }
    }
  }

  speak(text: string, lang: string, hooks?: VoiceSpeakHooks): void {
    speakViaWebSynthesis(text, lang, hooks);
  }

  stopSpeaking(): void {
    stopWebSynthesis();
  }
}

/**
 * Optional Cloud Turbo Provider (/api/transcribe -> Groq Whisper Large v3 Turbo / Sarvam Saaras)
 * Records full audio via MediaRecorder and transcribes in ~300-500ms on Vercel when keys exist.
 */
export class CloudTurboVoiceProvider implements VoiceProvider {
  readonly id = 'cloud-turbo';
  readonly displayName = 'Cloud Turbo (Whisper v3 / Sarvam)';

  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  startListening(callbacks: VoiceListenCallbacks): () => void {
    if (!this.isSupported()) {
      callbacks.onError('Microphone recording unavailable in this browser.');
      callbacks.onEnd();
      return () => {};
    }

    const chunks: BlobPart[] = [];
    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        this.mediaStream = stream;
        const recorder = new MediaRecorder(stream);
        this.mediaRecorder = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = async () => {
          this.releaseStream();
          this.mediaRecorder = null;
          if (chunks.length === 0) {
            callbacks.onEnd();
            return;
          }

          callbacks.onInterim('Transcribing via Cloud Turbo...');
          try {
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
            const form = new FormData();
            form.append('file', blob, 'utterance.webm');

            const res = await fetch('/api/transcribe', {
              method: 'POST',
              body: form
            });

            if (!res.ok) {
              callbacks.onError('Cloud Turbo unavailable (no server keys) — switch to Instant Streaming Mic.');
              callbacks.onEnd();
              return;
            }

            const data = (await res.json()) as { text?: string; detectedLanguage?: string };
            const text = (data.text || '').trim();
            if (text) {
              callbacks.onFinal(
                text,
                0.96,
                data.detectedLanguage || detectTranscriptLanguage(text)
              );
            } else {
              callbacks.onError('No speech detected — please try again.');
            }
          } catch {
            callbacks.onError('Cloud Turbo request failed — switch to Instant Streaming Mic.');
          } finally {
            callbacks.onEnd();
          }
        };

        recorder.start(200);
        callbacks.onInterim('Recording… tap Done Speaking when finished.');
      })
      .catch(() => {
        callbacks.onError('Microphone permission denied — Sample Voice Scripts work seamlessly.');
        callbacks.onEnd();
      });

    return () => {
      cancelled = true;
      this.stopListening();
    };
  }

  private releaseStream(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
  }

  stopListening(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        this.releaseStream();
      }
    } else {
      this.releaseStream();
    }
  }

  speak(text: string, lang: string, hooks?: VoiceSpeakHooks): void {
    speakViaWebSynthesis(text, lang, hooks);
  }

  stopSpeaking(): void {
    stopWebSynthesis();
  }
}

export async function checkCloudTurboAvailable(): Promise<boolean> {
  try {
    const res = await fetch('/api/transcribe', { method: 'GET' });
    if (!res.ok) return false;
    const data = (await res.json()) as { available?: boolean };
    return Boolean(data.available);
  } catch {
    return false;
  }
}

export const streamingVoiceProvider = new StreamingVoiceProvider();
export const cloudTurboVoiceProvider = new CloudTurboVoiceProvider();

export function createVoiceProvider(kind: VoiceEngineKind = 'streaming'): VoiceProvider {
  return kind === 'cloud-turbo' ? cloudTurboVoiceProvider : streamingVoiceProvider;
}

export const defaultVoiceProvider: VoiceProvider = streamingVoiceProvider;
