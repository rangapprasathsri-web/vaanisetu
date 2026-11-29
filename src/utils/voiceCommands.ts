export type PostResultCommand =
  | { type: 'read_scheme'; index: 0 | 1 | 2 }
  | { type: 'how_to_apply'; index: 0 | 1 | 2 }
  | { type: 'share_whatsapp' }
  | { type: 'print_slip' }
  | { type: 'start_over' };

function extractOrdinalIndex(text: string): 0 | 1 | 2 | null {
  const lower = text.toLowerCase();
  if (
    /\b(?:3|third|3rd|moonavathu|teesri|teesra)\b|மூன்றாவது|तीसरी|तीसरा/i.test(
      lower
    )
  ) {
    return 2;
  }
  if (
    /\b(?:2|second|2nd|rendavathu|irandavathu|dusri|dusra|doosri|doosra)\b|இரண்டாவது|दूसरी|दूसरा/i.test(
      lower
    )
  ) {
    return 1;
  }
  if (
    /\b(?:1|first|1st|mudhal|modhal|pehli|pehla)\b|முதல்|पहली|पहला/i.test(
      lower
    )
  ) {
    return 0;
  }
  return null;
}

/**
 * Deterministic multilingual voice-command parser activated ONLY after Top 3 schemes are displayed.
 * Never hijacks initial intake or Yes/No document readiness replies.
 */
export function parsePostResultVoiceCommand(rawText: string): PostResultCommand | null {
  const text = rawText.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // 1. Start over / New citizen
  if (
    /\b(?:start\s+over|reset|new\s+search|new\s+citizen)\b|புதிதாக|फिर\s*से\s*शुरू/i.test(
      lower
    )
  ) {
    return { type: 'start_over' };
  }

  // 2. Share on WhatsApp
  if (/\b(?:whatsapp|share|anuppu|bhejo)\b|அனுப்பு|भेजो/i.test(lower)) {
    return { type: 'share_whatsapp' };
  }

  // 3. Print / Save e-Sevai Slip
  if (/\b(?:print|slip|pdf|save)\b|ரசீது/i.test(lower)) {
    return { type: 'print_slip' };
  }

  const ord = extractOrdinalIndex(lower);

  // 4. How to apply (Scheme 1/2/3, defaults to #1)
  if (
    /\b(?:how\s+to\s+apply|apply|eppadi\s+apply|kaise\s+apply)\b|எப்படி\s*விண்ணப்பிக்க|आवेदन\s*कैसे/i.test(
      lower
    )
  ) {
    return { type: 'how_to_apply', index: ord ?? 0 };
  }

  // 5. Read Scheme 1/2/3
  if (
    ord !== null ||
    /\b(?:read\s+scheme|padi|padho)\b|படி|पढ़ो/i.test(lower)
  ) {
    return { type: 'read_scheme', index: ord ?? 0 };
  }

  return null;
}

