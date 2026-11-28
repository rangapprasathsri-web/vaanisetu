import { LanguageCode } from '../types';

const BCP47_MAP: Record<LanguageCode, string> = {
  en: 'en-IN',
  ta: 'ta-IN',
  hi: 'hi-IN'
};

export function mapDetectedLangToCode(detected?: string, fallback: LanguageCode = 'en'): LanguageCode {
  if (!detected) return fallback;
  const lower = detected.toLowerCase();
  if (lower.includes('tamil') || lower.includes('tanglish')) return 'ta';
  if (lower.includes('hindi') || lower.includes('hinglish')) return 'hi';
  if (lower.includes('english')) return 'en';
  return fallback;
}

export function stopSpeaking(): void {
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

export function speakQuestion(
  text: string,
  lang: LanguageCode,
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

      window.setTimeout(finish, Math.min(9000, Math.max(3000, text.length * 75)));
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

