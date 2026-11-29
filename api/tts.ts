// Online-first Multilingual Text-to-Speech Endpoint (Vercel Serverless)
// Primary (if SARVAM_API_KEY set): Sarvam Bulbul TTS (natural ta-IN, hi-IN, en-IN, etc.)
// Fallback: Google Translate TTS audio/mpeg stream for all 11 Indian languages.

const GOOGLE_LANG_MAP: Record<string, string> = {
  en: 'en-IN',
  hi: 'hi',
  ta: 'ta',
  te: 'te',
  ml: 'ml',
  kn: 'kn',
  mr: 'mr',
  bn: 'bn',
  gu: 'gu',
  pa: 'pa',
  ur: 'ur'
};

const SARVAM_BCP_MAP: Record<string, string> = {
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
  or: 'od-IN'
};

async function synthesizeAudio(text: string, lang: string): Promise<Response> {
  const cleanText = text.trim().slice(0, 300);
  if (!cleanText) {
    return Response.json({ error: 'Text is required' }, { status: 400 });
  }

  const normalized = lang.toLowerCase().trim().split(/[-_]/)[0];
  const sarvamKey = process.env.SARVAM_API_KEY;
  const sarvamLang = SARVAM_BCP_MAP[normalized];

  // 1. Optional Sarvam Bulbul TTS for crisp Indian regional voices
  if (sarvamKey && sarvamLang) {
    try {
      const sarvamRes = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': sarvamKey
        },
        body: JSON.stringify({
          inputs: [cleanText],
          target_language_code: sarvamLang,
          model: 'bulbul:v2',
          speech_sample_rate: 16000,
          enable_preprocessing: true
        }),
        signal: AbortSignal.timeout(10000)
      });

      if (sarvamRes.ok) {
        const data = (await sarvamRes.json()) as { audios?: string[] };
        const base64Audio = data.audios?.[0];
        if (base64Audio) {
          const bytes = Uint8Array.from(atob(base64Audio), (c) => c.charCodeAt(0));
          return new Response(bytes, {
            status: 200,
            headers: {
              'Content-Type': 'audio/wav',
              'Cache-Control': 'public, max-age=3600'
            }
          });
        }
      }
    } catch {
      // Fall through to Google TTS
    }
  }

  // 2. Zero-key Google TTS fallback
  const tl = GOOGLE_LANG_MAP[normalized] || 'en-IN';
  const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(cleanText.slice(0, 200))}`;

  try {
    const upstream = await fetch(ttsUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/'
      }
    });

    if (!upstream.ok) {
      return Response.json({ error: 'Upstream TTS unavailable' }, { status: 502 });
    }

    const audioBuffer = await upstream.arrayBuffer();
    return new Response(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=3600'
      }
    });
  } catch {
    return Response.json({ error: 'TTS fetch failed' }, { status: 502 });
  }
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const text = url.searchParams.get('text') || '';
  const lang = url.searchParams.get('lang') || 'en';
  return synthesizeAudio(text, lang);
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as { text?: string; lang?: string };
    return synthesizeAudio(body?.text || '', body?.lang || 'en');
  } catch {
    return Response.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }
}
