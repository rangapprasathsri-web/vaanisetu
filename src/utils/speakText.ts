import { LanguageCode } from '../types';

const BCP47_MAP: Record<LanguageCode, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  ml: 'ml-IN',
  kn: 'kn-IN',
  mr: 'mr-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
  pa: 'pa-IN',
  ur: 'ur-IN'
};

let activeAudio: HTMLAudioElement | null = null;
let activePlaybackId = 0;

const LANG_NAME_MAP: Record<string, LanguageCode> = {
  english: 'en',
  hindi: 'hi',
  hinglish: 'hi',
  tamil: 'ta',
  tanglish: 'ta',
  telugu: 'te',
  malayalam: 'ml',
  kannada: 'kn',
  marathi: 'mr',
  bengali: 'bn',
  bangla: 'bn',
  gujarati: 'gu',
  punjabi: 'pa',
  panjabi: 'pa',
  urdu: 'ur'
};

/**
 * Strictly normalizes any language code or name (e.g., 'ta-IN', 'ta', 'Tamil')
 * to a supported ISO-639-1 LanguageCode, returning null if unrecognized.
 */
export function normalizeLangCode(code?: string): LanguageCode | null {
  if (!code) return null;
  const lower = code.toLowerCase().trim();
  if (!lower) return null;

  const iso = lower.split(/[-_]/)[0];
  if (iso in BCP47_MAP) return iso as LanguageCode;
  if (lower in LANG_NAME_MAP) return LANG_NAME_MAP[lower];

  for (const [name, mapped] of Object.entries(LANG_NAME_MAP)) {
    if (lower.includes(name)) return mapped;
  }
  return null;
}

export function mapDetectedLangToCode(detected?: string, fallback: LanguageCode = 'en'): LanguageCode {
  return normalizeLangCode(detected) ?? fallback;
}

export function stopSpeaking(): void {
  activePlaybackId += 1;

  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = '';
    } catch {
      // Ignore audio cleanup errors
    }
    activeAudio = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
}

function pickVoice(voices: SpeechSynthesisVoice[], bcpTag: string): SpeechSynthesisVoice | undefined {
  const exact = voices.find((v) => v.lang.toLowerCase() === bcpTag.toLowerCase());
  if (exact) return exact;

  const prefix = bcpTag.split('-')[0].toLowerCase();
  if (prefix === 'en') {
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en'))
    );
  }
  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
}

function speakWithWebSynthesis(
  text: string,
  lang: LanguageCode,
  playbackId: number,
  onEnd?: () => void,
  onStart?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onEnd?.();
    return;
  }

  const bcpTag = BCP47_MAP[lang] || 'en-IN';
  const synth = window.speechSynthesis;

  let settled = false;
  const finish = () => {
    if (!settled) {
      settled = true;
      onEnd?.();
    }
  };

  const dispatchUtterance = () => {
    if (playbackId !== activePlaybackId) {
      finish();
      return;
    }

    try {
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = bcpTag;
      utterance.rate = 0.95;
      utterance.pitch = 1.0;

      const voices = synth.getVoices();
      const matched = pickVoice(voices, bcpTag);
      if (matched) {
        utterance.voice = matched;
      }

      utterance.onstart = () => onStart?.();
      utterance.onend = finish;
      utterance.onerror = finish;

      window.setTimeout(finish, Math.min(9500, Math.max(3000, text.length * 75)));
      onStart?.();
      synth.speak(utterance);
    } catch {
      finish();
    }
  };

  const initialVoices = synth.getVoices();
  if (initialVoices.length > 0) {
    dispatchUtterance();
    return;
  }

  // Handle Chrome/Android async voice loading safely
  let started = false;
  const startOnce = () => {
    if (started) return;
    started = true;
    synth.removeEventListener?.('voiceschanged', startOnce);
    dispatchUtterance();
  };

  synth.addEventListener?.('voiceschanged', startOnce);
  window.setTimeout(startOnce, 180);
}

/**
 * Speaks a follow-up question in the citizen's language.
 * Primary: Online /api/tts audio/mpeg stream (reliable on Brave, Chrome, Android).
 * Fallback: Browser window.speechSynthesis when offline or /api/tts is unavailable.
 */
export function speakQuestion(
  text: string,
  lang: LanguageCode,
  onEnd?: () => void,
  onStart?: () => void
): void {
  stopSpeaking();
  const trimmed = text.trim();
  if (!trimmed || typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  const playbackId = activePlaybackId;
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (isOnline && typeof Audio !== 'undefined') {
    const ttsUrl = `/api/tts?lang=${encodeURIComponent(lang)}&text=${encodeURIComponent(trimmed.slice(0, 200))}`;
    const audio = new Audio(ttsUrl);
    activeAudio = audio;

    let fellBack = false;
    const triggerFallback = () => {
      if (fellBack || playbackId !== activePlaybackId) return;
      fellBack = true;
      activeAudio = null;
      speakWithWebSynthesis(trimmed, lang, playbackId, onEnd, onStart);
    };

    audio.onplay = () => {
      if (playbackId === activePlaybackId) onStart?.();
    };
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      onEnd?.();
    };
    audio.onerror = triggerFallback;

    onStart?.();
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(triggerFallback);
    }
    return;
  }

  speakWithWebSynthesis(trimmed, lang, playbackId, onEnd, onStart);
}
