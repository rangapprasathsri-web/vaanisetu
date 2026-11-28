export type VoiceEngineKind = 'whisper' | 'web-speech';

export interface VoiceListenCallbacks {
  lang: string;
  onInterim: (text: string) => void;
  onFinal: (text: string, confidence: number) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
  onModelProgress?: (progressPercent: number | null) => void;
}

export interface VoiceSpeakHooks {
  onStart?: () => void;
  onEnd?: () => void;
}

/**
 * Swappable Voice Provider Interface
 * Supports both in-browser quantized multilingual Whisper (Web Worker) and
 * continuous native Web Speech API with zero secret keys.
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
 * Continuous Web Speech API provider — accumulates full-utterance transcript
 * across pauses until the user clicks Done Speaking / stops capture.
 */
export class WebSpeechVoiceProvider implements VoiceProvider {
  readonly id = 'web-speech-native';
  readonly displayName = 'Instant Browser Mic (Web Speech API)';
  private activeRecognition: SpeechRecognitionInstance | null = null;

  isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  startListening(callbacks: VoiceListenCallbacks): () => void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError(
        'Web Speech API unavailable in this browser — switch to Multilingual AI (Local Whisper) or use Sample Voice Scripts.'
      );
      callbacks.onEnd();
      return () => {};
    }

    const recognition = new Ctor();
    recognition.lang = callbacks.lang;
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;
    this.activeRecognition = recognition;

    let accumulatedTranscript = '';
    let confidenceSum = 0;
    let confidenceCount = 0;
    let finalized = false;

    recognition.onresult = (event) => {
      let fullText = '';
      confidenceSum = 0;
      confidenceCount = 0;

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (result[0]) {
          fullText += (fullText ? ' ' : '') + result[0].transcript.trim();
          if (typeof result[0].confidence === 'number' && result[0].confidence > 0) {
            confidenceSum += result[0].confidence;
            confidenceCount += 1;
          }
        }
      }

      accumulatedTranscript = fullText.trim();
      if (accumulatedTranscript) {
        callbacks.onInterim(accumulatedTranscript);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech') return;
      callbacks.onError(
        event.error === 'not-allowed'
          ? 'Microphone permission denied — Sample Voice Scripts and manual editing work seamlessly.'
          : `Microphone capture error (${event.error}) — try Local Whisper or Sample Voice Scripts.`
      );
    };

    recognition.onend = () => {
      this.activeRecognition = null;
      if (!finalized && accumulatedTranscript) {
        finalized = true;
        const avgConfidence =
          confidenceCount > 0 ? confidenceSum / confidenceCount : 0.9;
        callbacks.onFinal(accumulatedTranscript, avgConfidence);
      }
      callbacks.onEnd();
    };

    try {
      recognition.start();
    } catch {
      this.activeRecognition = null;
      callbacks.onError('Could not start microphone — use Local Whisper or Sample Voice Scripts.');
      callbacks.onEnd();
    }

    return () => this.stopListening();
  }

  stopListening(): void {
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

async function decodeAndResampleTo16kHz(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);
    const targetSampleRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetSampleRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);
    const rendered = await offlineCtx.startRendering();
    return rendered.getChannelData(0);
  } finally {
    await audioCtx.close().catch(() => {});
  }
}

/**
 * In-Browser Multilingual Whisper Engine (Web Worker + 16kHz Mono Resampling)
 * Captures full utterances without cutting off on pauses and transcribes
 * Tamil+English, Hindi+English, and other Indian languages offline.
 */
export class WhisperVoiceProvider implements VoiceProvider {
  readonly id = 'whisper-local-onnx';
  readonly displayName = 'Multilingual AI (Local Whisper)';

  private worker: Worker | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private activeCallbacks: VoiceListenCallbacks | null = null;
  private modelReady = false;

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof Worker !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  private ensureWorker(onProgress?: (pct: number | null) => void): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('../workers/whisperWorker.ts', import.meta.url), {
        type: 'module'
      });
    }

    this.worker.onmessage = (event: MessageEvent) => {
      const msg = event.data as {
        type?: string;
        progress?: number;
        text?: string;
        error?: string;
      };

      if (msg.type === 'progress' && typeof msg.progress === 'number') {
        onProgress?.(msg.progress);
        this.activeCallbacks?.onModelProgress?.(msg.progress);
      } else if (msg.type === 'ready') {
        this.modelReady = true;
        onProgress?.(null);
        this.activeCallbacks?.onModelProgress?.(null);
      } else if (msg.type === 'result') {
        const text = (msg.text || '').trim();
        const cb = this.activeCallbacks;
        this.activeCallbacks = null;
        if (text) {
          cb?.onFinal(text, 0.94);
        } else {
          cb?.onError('No speech detected in recording — please try speaking clearly or use Sample Scripts.');
        }
        cb?.onEnd();
      } else if (msg.type === 'error') {
        const cb = this.activeCallbacks;
        this.activeCallbacks = null;
        onProgress?.(null);
        cb?.onModelProgress?.(null);
        cb?.onError(msg.error || 'Local Whisper transcription failed.');
        cb?.onEnd();
      }
    };

    return this.worker;
  }

  preload(onProgress?: (pct: number | null) => void): void {
    if (!this.isSupported() || this.modelReady) return;
    const worker = this.ensureWorker(onProgress);
    worker.postMessage({ type: 'preload' });
  }

  startListening(callbacks: VoiceListenCallbacks): () => void {
    if (!this.isSupported()) {
      callbacks.onError(
        'Microphone recording unavailable in this browser — use Sample Voice Scripts or text input.'
      );
      callbacks.onEnd();
      return () => {};
    }

    this.activeCallbacks = callbacks;
    const worker = this.ensureWorker(callbacks.onModelProgress);
    if (!this.modelReady) {
      worker.postMessage({ type: 'preload' });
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
            this.activeCallbacks = null;
            callbacks.onEnd();
            return;
          }

          callbacks.onInterim('Transcribing full utterance locally...');
          try {
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
            const audio16k = await decodeAndResampleTo16kHz(blob);
            worker.postMessage({ type: 'transcribe', id: `utt-${Date.now()}`, audio: audio16k }, [
              audio16k.buffer
            ]);
          } catch {
            this.activeCallbacks = null;
            callbacks.onError('Could not decode microphone audio — try Instant Browser Mic or Sample Scripts.');
            callbacks.onEnd();
          }
        };

        recorder.start(250);
        callbacks.onInterim('Listening… speak freely, tap Done Speaking when finished.');
      })
      .catch(() => {
        this.activeCallbacks = null;
        callbacks.onError(
          'Microphone permission denied — Sample Voice Scripts and manual editing work seamlessly.'
        );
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

export const whisperVoiceProvider = new WhisperVoiceProvider();
export const webSpeechVoiceProvider = new WebSpeechVoiceProvider();

export function createVoiceProvider(kind: VoiceEngineKind = 'whisper'): VoiceProvider {
  return kind === 'web-speech' ? webSpeechVoiceProvider : whisperVoiceProvider;
}

export const defaultVoiceProvider: VoiceProvider = whisperVoiceProvider;
