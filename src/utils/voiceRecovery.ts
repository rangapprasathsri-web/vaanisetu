import { LanguageCode } from '../types';

const REPEAT_PROMPTS: Partial<Record<LanguageCode, string>> = {
  en: "I didn't quite catch that. Could you repeat it?",
  ta: 'தெளிவாக கேட்கவில்லை, மீண்டும் சொல்ல முடியுமா?',
  hi: 'ठीक से सुनाई नहीं दिया, क्या आप फिर से बोल सकते हैं?',
  te: 'సరిగ్గా వినిపించలేదు, దయచేసి మళ్ళీ చెప్పగలరా?',
  ml: 'വ്യക്തമായി കേട്ടില്ല, ദയവായി വീണ്ടും പറയാമോ?',
  kn: 'ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ, ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಹೇಳಬಲ್ಲಿರಾ?',
  mr: 'नीट ऐकू आले नाही, कृपया पुन्हा सांगाल का?',
  bn: 'ঠিকমতো শুনতে পাইনি, অনুগ্রহ করে আবার বলবেন?',
  gu: 'બરાબર સંભળાયું નહીં, શું તમે ફરીથી કહી શકો?',
  pa: 'ਠੀਕ ਤਰ੍ਹਾਂ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤਾ, ਕੀ ਤੁਸੀਂ ਦੁਬਾਰਾ ਦੱਸ ਸਕਦੇ ਹੋ?',
  ur: 'صحیح سے سنائی نہیں دیا، کیا آپ دوبارہ کہہ سکتے ہیں؟'
};

/**
 * Returns true if the transcript is empty, under 2 characters, or contains no letters/digits.
 */
export function isMessyOrEmptyTranscript(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 2) return true;
  return !/[\p{L}\p{N}]/u.test(trimmed);
}

export function getRepeatPrompt(lang: LanguageCode): string {
  return REPEAT_PROMPTS[lang] || REPEAT_PROMPTS.en!;
}

/**
 * Tracks consecutive failed/empty captures and triggers a Hold-to-Talk suggestion after 2 failures.
 */
export function nextFailedCaptureState(
  prevFailures: number,
  succeeded: boolean
): { consecutiveFailures: number; suggestHoldToTalk: boolean } {
  if (succeeded) {
    return { consecutiveFailures: 0, suggestHoldToTalk: false };
  }
  const next = prevFailures + 1;
  return {
    consecutiveFailures: next,
    suggestHoldToTalk: next >= 2
  };
}

