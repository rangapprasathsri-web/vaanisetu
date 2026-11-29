import { LanguageCode } from '../types';

const REPEAT_PROMPTS: Partial<Record<LanguageCode, string>> = {
  en: "I didn't quite catch that, please hold and try again.",
  ta: 'தெளிவாக கேட்கவில்லை, அழுத்திப் பிடித்து மீண்டும் சொல்லவும்.',
  hi: 'ठीक से सुनाई नहीं दिया, दबाकर फिर से बोलें।',
  te: 'సరిగ్గా వినిపించలేదు, నొక్కి పట్టుకుని మళ్ళీ చెప్పండి.',
  ml: 'വ്യക്തമായി കേട്ടില്ല, അമർത്തിപ്പിടിച്ച് വീണ്ടും പറയൂ.',
  kn: 'ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ, ಒತ್ತಿ ಹಿಡಿದು ಮತ್ತೆ ಹೇಳಿ.',
  mr: 'नीट ऐकू आले नाही, दाबून धरून पुन्हा बोला.',
  bn: 'ঠিকমতো শুনতে পাইনি, চেপে ধরে আবার বলুন।',
  gu: 'બરાબર સંભળાયું નહીં, દબાવીને ફરીથી બોલો.',
  pa: 'ਠੀਕ ਤਰ੍ਹਾਂ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤਾ, ਦਬਾ ਕੇ ਦੁਬਾਰਾ ਬੋਲੋ।',
  ur: 'صحیح سے سنائی نہیں دیا، دبا کر دوبارہ بولیں۔'
};

const HOLD_HINTS: Partial<Record<LanguageCode, string>> = {
  en: 'Hold the mic while speaking.',
  ta: 'பேசும்போது மைக்கை அழுத்திப் பிடிக்கவும்.',
  hi: 'बोलते समय माइक को दबाकर रखें।'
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

export function getHoldHintPrompt(lang: LanguageCode): string {
  return HOLD_HINTS[lang] || HOLD_HINTS.en!;
}
