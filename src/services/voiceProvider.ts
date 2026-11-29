import { playMicCloseChime, playMicOpenChime } from '../utils/earcons';

export type VoiceEngineKind = 'streaming' | 'cloud-turbo';

export interface VoiceListenCallbacks {
  lang: string;
  onInterim: (text: string) => void;
  onFinal: (text: string, confidence: number, detectedLanguage?: string) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
  onFallbackToLocal?: () => void;
  onVolume?: (normalizedVolume: number) => void;
  holdToTalk?: boolean;
}

export function detectTranscriptLanguage(text: string): string {
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  if (/[\u0D00-\u0D7F]/.test(text)) return 'ml';
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu';
  if (/[\u0A00-\u0A7F]/.test(text)) return 'pa';
  if (/[\u0600-\u06FF]/.test(text)) return 'ur';
  if (/[\u0900-\u097F]/.test(text)) {
    // Distinguish Marathi-specific words from Hindi in Devanagari
    if (/\b(?:आहे|माझे|नाव|शेती|उत्पन्न|लाख|रुपये)\b/.test(text)) return 'mr';
    return 'hi';
  }
  if (
    /\b(?:naan|enakku|irukku|aama|aamam|illa|illai|thittam|padikkiren|kudumbam|varumanam|vellai|vivasayi|venum|latcham|ponnu|paiyan|mudichan|yaarum|nilam|sari|rendavathu|moonavathu|mudhal|anuppu|eppadi)\b/i.test(
      text
    )
  ) {
    return 'ta';
  }
  if (
    /\b(?:chahiye|mera|meri|khet|yojana|karta|hoon|hai|naam|kaam|kitna|haan|sahi|pehli|dusri|teesri|bhejo|kaise)\b/i.test(
      text
    )
  ) {
    return 'hi';
  }
  return 'en';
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
 * Post-processes Indian-accent STT output to fix common mishearings and collapse
 * accidental consecutive duplicate phrases emitted by mobile SpeechRecognition.
 */
export function normalizeSpeechTranscript(raw: string): string {
  let cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  // Collapse immediate consecutive duplicate 1-4 word phrases (case-insensitive)
  cleaned = cleaned.replace(/\b([a-zA-Z0-9]+(?:\s+[a-zA-Z0-9]+){0,3})(?:\s+\1\b)+/gi, '$1');

  // Common Indian-accent ASR domain normalizations
  cleaned = cleaned
    .replace(/\bgovernment\s+(?:of\s+)?(?:themes?|teams?|seems?)\b/gi, 'government schemes')
    .replace(/\btamil\s*nadu\b|\btamilnadu\b/gi, 'Tamil Nadu')
    .replace(/\bpm\s*kissan\b/gi, 'PM-KISAN')
    .replace(/\b(?:vishwa\s*karma|viswakarma)\b/gi, 'Vishwakarma');

  return cleaned.trim();
}

/**
 * Deduplicates cumulative or overlapping transcript chunks across SpeechRecognition events.
 */
export function mergeDeduplicatedTranscript(existing: string, incoming: string): string {
  const prev = existing.replace(/\s+/g, ' ').trim();
  const next = incoming.replace(/\s+/g, ' ').trim();
  if (!prev) return next;
  if (!next) return prev;

  const prevLower = prev.toLowerCase();
  const nextLower = next.toLowerCase();

  // Android cumulative results often repeat the entire previous prefix
  if (nextLower.startsWith(prevLower)) return next;
  if (prevLower.endsWith(nextLower) || prevLower === nextLower) return prev;

  // Check overlapping word suffix of `prev` with prefix of `next`
  const prevWords = prev.split(' ');
  const nextWords = next.split(' ');
  const maxOverlap = Math.min(prevWords.length, nextWords.length, 12);

  for (let k = maxOverlap; k >= 1; k--) {
    const tail = prevWords.slice(-k).join(' ').toLowerCase();
    const head = nextWords.slice(0, k).join(' ').toLowerCase();
    if (tail === head) {
      return [...prevWords, ...nextWords.slice(k)].join(' ').trim();
    }
  }

  return `${prev} ${next}`.trim();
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
      return () => { };
    }

    playMicOpenChime();

    const isAndroid =
      typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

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
      recognition.interimResults = !isAndroid;
      recognition.continuous = !isAndroid;
      recognition.maxAlternatives = 1;
      this.activeRecognition = recognition;

      let sessionFinal = '';

      recognition.onresult = (event) => {
        const finalChunks: string[] = [];
        const interimChunks: string[] = [];
        const startIndex = event.resultIndex ?? 0;

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const alt = result[0];
          if (!alt) continue;
          const chunk = alt.transcript.trim();
          if (!chunk) continue;

          if (result.isFinal) {
            // Merge deduplicating overlapping cumulative prefixes
            const merged = mergeDeduplicatedTranscript(finalChunks.join(' '), chunk);
            finalChunks.length = 0;
            finalChunks.push(merged);
            if (i >= startIndex && typeof alt.confidence === 'number' && alt.confidence > 0) {
              confidenceSum += alt.confidence;
              confidenceCount += 1;
            }
          } else {
            interimChunks.push(chunk);
          }
        }

        const finalizedInSession = finalChunks.join(' ').trim();
        if (finalizedInSession) {
          sessionFinal = finalizedInSession;
        }
        latestInterim = interimChunks.join(' ').trim();

        const combinedLive = normalizeSpeechTranscript(
          mergeDeduplicatedTranscript(
            mergeDeduplicatedTranscript(finalTranscript, sessionFinal),
            latestInterim
          )
        );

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
          finalTranscript = mergeDeduplicatedTranscript(finalTranscript, sessionFinal);
          sessionFinal = '';
        }

        if (this.isUserRecording && !hasEnded) {
          // Browser stopped due to silence pause or Android single-shot; seamlessly restart
          window.setTimeout(launchSession, isAndroid ? 120 : 60);
          return;
        }

        this.activeRecognition = null;
        if (!hasEnded) {
          hasEnded = true;
          const completeText = normalizeSpeechTranscript(
            mergeDeduplicatedTranscript(finalTranscript, latestInterim)
          );
          if (completeText && completeText.trim().length >= 2) {
            const avgConfidence =
              confidenceCount > 0 ? confidenceSum / confidenceCount : 0.92;
            callbacks.onFinal(
              completeText,
              avgConfidence,
              detectTranscriptLanguage(completeText)
            );
          } else {
            callbacks.onError('__EMPTY_CAPTURE__');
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

let cloudTurboDisabledForSession = false;

export function isCloudTurboDisabledForSession(): boolean {
  return cloudTurboDisabledForSession;
}

/**
 * Primary Cloud Transcription Provider (/api/transcribe -> Groq Whisper Large v3 Turbo / Sarvam Saaras)
 * Records full audio via MediaRecorder and transcribes on Vercel when keys exist,
 * silently falling back to browser Web Speech API when offline or unconfigured.
 */
export class CloudTurboVoiceProvider implements VoiceProvider {
  readonly id = 'cloud-turbo';
  readonly displayName = 'Cloud Turbo (Whisper v3 / Sarvam)';

  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private vadRafId: number | null = null;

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
      return () => { };
    }

    const chunks: BlobPart[] = [];
    let cancelled = false;
    let hasSpoken = false;
    let manualStop = false;

    const cleanupVad = () => {
      if (this.vadRafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(this.vadRafId);
        this.vadRafId = null;
      }
      if (this.audioContext) {
        this.audioContext.close().catch(() => {});
        this.audioContext = null;
      }
      callbacks.onVolume?.(0);
    };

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

        playMicOpenChime();

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = async () => {
          cleanupVad();
          this.releaseStream();
          this.mediaRecorder = null;

          if (cancelled || (!hasSpoken && !manualStop) || chunks.length === 0) {
            if (!cancelled) {
              callbacks.onError('__EMPTY_CAPTURE__');
            }
            callbacks.onEnd();
            return;
          }

          callbacks.onInterim('Transcribing speech...');
          try {
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
            const form = new FormData();
            form.append('file', blob, 'utterance.webm');

            const res = await fetch('/api/transcribe', {
              method: 'POST',
              body: form
            });

            if (!res.ok) {
              cloudTurboDisabledForSession = true;
              callbacks.onFallbackToLocal?.();
              callbacks.onError(
                streamingVoiceProvider.isSupported()
                  ? 'Switched to instant browser voice mode — tap the mic to speak.'
                  : 'Speech service unavailable — please type or use Sample Voice Scripts.'
              );
              callbacks.onEnd();
              return;
            }

            const data = (await res.json()) as {
              text?: string;
              language?: string;
              detectedLanguage?: string;
            };
            const text = (data.text || '').trim();
            if (text.length >= 2) {
              callbacks.onFinal(
                text,
                0.96,
                data.language || data.detectedLanguage || detectTranscriptLanguage(text)
              );
            } else {
              callbacks.onError('__EMPTY_CAPTURE__');
            }
          } catch {
            cloudTurboDisabledForSession = true;
            callbacks.onFallbackToLocal?.();
            callbacks.onError(
              streamingVoiceProvider.isSupported()
                ? 'Switched to instant browser voice mode — tap the mic to speak.'
                : 'Speech service unavailable — please type or use Sample Voice Scripts.'
            );
          } finally {
            callbacks.onEnd();
          }
        };

        recorder.start(200);
        callbacks.onInterim(
          callbacks.holdToTalk ? 'Listening… release when done' : 'Listening… speak naturally'
        );

        // Web Audio VAD: skipped for auto-stop when holdToTalk is enabled (still drives live volume ring)
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

        if (AudioCtx) {
          try {
            const audioCtx = new AudioCtx();
            this.audioContext = audioCtx;
            const source = audioCtx.createMediaStreamSource(stream);
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 512;
            source.connect(analyser);

            const floatBuf = new Float32Array(analyser.fftSize);
            const byteBuf = new Uint8Array(analyser.fftSize);
            const SPEECH_RMS_THRESHOLD = 0.025;
            const SILENCE_HOLD_MS = 1600;
            const NO_SPEECH_TIMEOUT_MS = 6000;
            const MAX_RECORDING_MS = 15000;

            const startedAt = performance.now();
            let silenceStart: number | null = null;

            const tick = () => {
              if (cancelled || !this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
                return;
              }

              let sumSquares = 0;
              if (typeof analyser.getFloatTimeDomainData === 'function') {
                analyser.getFloatTimeDomainData(floatBuf);
                for (let i = 0; i < floatBuf.length; i++) {
                  sumSquares += floatBuf[i] * floatBuf[i];
                }
              } else {
                analyser.getByteTimeDomainData(byteBuf);
                for (let i = 0; i < byteBuf.length; i++) {
                  const v = (byteBuf[i] - 128) / 128;
                  sumSquares += v * v;
                }
              }

              const rms = Math.sqrt(sumSquares / analyser.fftSize);
              const normalized = Math.min(1, rms * 8);
              callbacks.onVolume?.(normalized);

              if (!callbacks.holdToTalk) {
                const now = performance.now();
                if (rms >= SPEECH_RMS_THRESHOLD) {
                  hasSpoken = true;
                  silenceStart = null;
                } else if (hasSpoken) {
                  if (silenceStart === null) {
                    silenceStart = now;
                  } else if (now - silenceStart >= SILENCE_HOLD_MS) {
                    playMicCloseChime();
                    this.stopListening();
                    return;
                  }
                } else if (now - startedAt >= NO_SPEECH_TIMEOUT_MS) {
                  playMicCloseChime();
                  this.stopListening();
                  return;
                }

                if (now - startedAt >= MAX_RECORDING_MS) {
                  playMicCloseChime();
                  this.stopListening();
                  return;
                }
              }

              this.vadRafId = window.requestAnimationFrame(tick);
            };

            this.vadRafId = window.requestAnimationFrame(tick);
          } catch {
            // If AudioContext fails, manual tap-to-stop remains available
          }
        }
      })
      .catch(() => {
        cleanupVad();
        callbacks.onError('Microphone permission denied — Sample Voice Scripts work seamlessly.');
        callbacks.onEnd();
      });

    return () => {
      manualStop = true;
      cleanupVad();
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
  if (cloudTurboDisabledForSession) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  try {
    const res = await fetch('/api/transcribe', { method: 'GET' });
    if (!res.ok) {
      cloudTurboDisabledForSession = true;
      return false;
    }
    const data = (await res.json()) as { available?: boolean };
    const avail = Boolean(data.available);
    if (!avail) cloudTurboDisabledForSession = true;
    return avail;
  } catch {
    cloudTurboDisabledForSession = true;
    return false;
  }
}

export const streamingVoiceProvider = new StreamingVoiceProvider();
export const cloudTurboVoiceProvider = new CloudTurboVoiceProvider();

export function createVoiceProvider(kind: VoiceEngineKind = 'streaming'): VoiceProvider {
  return kind === 'cloud-turbo' ? cloudTurboVoiceProvider : streamingVoiceProvider;
}

export const defaultVoiceProvider: VoiceProvider = streamingVoiceProvider;
