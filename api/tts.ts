// Online-first Multilingual Text-to-Speech Endpoint (Vercel Serverless)
// Fetches natural audio/mpeg speech for Tamil (ta), Hindi (hi), and Indian English (en-IN)
// so playback works reliably across Brave, Chrome, and mobile browsers.

const LANG_MAP: Record<string, string> = {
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

async function synthesizeAudio(text: string, lang: string): Promise<Response> {
  const cleanText = text.trim().slice(0, 200);
  if (!cleanText) {
    return Response.json({ error: 'Text is required' }, { status: 400 });
  }

  const tl = LANG_MAP[lang] || 'en-IN';
  const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(cleanText)}`;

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

