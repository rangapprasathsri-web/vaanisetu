// Multilingual Indian ASR Transcription Endpoint (Vercel Serverless)
// Priority: 1) Sarvam AI (SARVAM_API_KEY) -> 2) LOCAL_ASR_URL -> 3) Groq Whisper (GROQ_API_KEY)
// When no keys/endpoints are configured (local Docker zero-key mode), returns 501 { fallback: true }.

const SUPPORTED_ISO_CODES = new Set([
  'en',
  'hi',
  'ta',
  'te',
  'ml',
  'kn',
  'mr',
  'bn',
  'gu',
  'pa',
  'ur',
  'or'
]);

const NAME_TO_ISO: Record<string, string> = {
  english: 'en',
  hindi: 'hi',
  tamil: 'ta',
  telugu: 'te',
  malayalam: 'ml',
  kannada: 'kn',
  marathi: 'mr',
  bengali: 'bn',
  bangla: 'bn',
  gujarati: 'gu',
  punjabi: 'pa',
  panjabi: 'pa',
  urdu: 'ur',
  odia: 'or',
  oriya: 'or',
  od: 'or'
};

function normalizeIsoCode(raw?: string): string {
  if (!raw) return 'en';
  const clean = raw.toLowerCase().trim().split(/[-_]/)[0];
  if (clean === 'od') return 'or';
  if (SUPPORTED_ISO_CODES.has(clean)) return clean;
  return NAME_TO_ISO[clean] || 'en';
}

export async function GET(): Promise<Response> {
  const available = Boolean(
    process.env.SARVAM_API_KEY || process.env.LOCAL_ASR_URL || process.env.GROQ_API_KEY
  );
  return Response.json({ available }, { status: 200 });
}

export async function POST(request: Request): Promise<Response> {
  const sarvamKey = process.env.SARVAM_API_KEY;
  const localAsrUrl = process.env.LOCAL_ASR_URL;
  const groqKey = process.env.GROQ_API_KEY;

  if (!sarvamKey && !localAsrUrl && !groqKey) {
    return Response.json({ fallback: true }, { status: 501 });
  }

  try {
    const contentType = request.headers.get('content-type') || '';
    let audioBlob: Blob | null = null;

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = form.get('file') ?? form.get('audio');
      if (file instanceof Blob) {
        audioBlob = file;
      }
    } else {
      audioBlob = await request.blob();
    }

    if (!audioBlob || audioBlob.size === 0) {
      return Response.json({ error: 'Empty audio payload' }, { status: 400 });
    }

    // 1. Primary: Sarvam AI Speech-to-Text (24/7 Indian ASR with auto language detection)
    if (sarvamKey) {
      try {
        const sarvamForm = new FormData();
        sarvamForm.append('file', audioBlob, 'utterance.webm');
        sarvamForm.append('model', 'saaras:v4');
        sarvamForm.append('mode', 'codemix');
        sarvamForm.append('language_code', 'unknown');

        const sarvamRes = await fetch('https://api.sarvam.ai/speech-to-text', {
          method: 'POST',
          headers: {
            'api-subscription-key': sarvamKey
          },
          body: sarvamForm,
          signal: AbortSignal.timeout(15000)
        });

        if (sarvamRes.ok) {
          const sarvamData = (await sarvamRes.json()) as {
            transcript?: string;
            text?: string;
            language_code?: string;
          };
          const lang = normalizeIsoCode(sarvamData.language_code);
          return Response.json({
            text: (sarvamData.transcript || sarvamData.text || '').trim(),
            language: lang,
            detectedLanguage: lang,
            raw_language_code: sarvamData.language_code || null,
            provider: 'sarvam',
            engine: 'sarvam'
          });
        } else {
          const errBody = await sarvamRes.text().catch(() => '');
          console.error('[api/transcribe] Sarvam error:', sarvamRes.status, errBody);
        }
      } catch (err) {
        console.error('[api/transcribe] Sarvam request failed:', err);
      }
    }

    // 2. Fallback 1a: Optional self-hosted Indic ASR sidecar (e.g., Google Colab IndicConformer)
    if (localAsrUrl) {
      const targetUrl = localAsrUrl.endsWith('/transcribe')
        ? localAsrUrl
        : `${localAsrUrl.replace(/\/+$/, '')}/transcribe`;

      try {
        const localForm = new FormData();
        localForm.append('file', audioBlob, 'utterance.webm');

        const localRes = await fetch(targetUrl, {
          method: 'POST',
          body: localForm,
          signal: AbortSignal.timeout(15000)
        });

        if (localRes.ok) {
          const localData = (await localRes.json()) as {
            text?: string;
            transcript?: string;
            language?: string;
            detectedLanguage?: string;
          };
          const lang = normalizeIsoCode(localData.language || localData.detectedLanguage);
          return Response.json({
            text: (localData.text || localData.transcript || '').trim(),
            language: lang,
            detectedLanguage: lang,
            engine: 'local-asr'
          });
        }
      } catch {
        // Silently fall through to Groq Whisper
      }
    }

    // 3. Fallback 1b: Groq Whisper Large v3 Turbo
    if (groqKey) {
      const groqForm = new FormData();
      groqForm.append('file', audioBlob, 'utterance.webm');
      groqForm.append('model', 'whisper-large-v3-turbo');
      groqForm.append('response_format', 'verbose_json');

      const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`
        },
        body: groqForm,
        signal: AbortSignal.timeout(15000)
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        console.error('[api/transcribe] Groq error:', res.status, errBody);
        return Response.json({ fallback: true }, { status: 502 });
      }

      const data = (await res.json()) as { text?: string; language?: string };
      const lang = normalizeIsoCode(data.language);
      return Response.json({
        text: (data.text || '').trim(),
        language: lang,
        detectedLanguage: lang,
        raw_language_code: data.language || null,
        provider: 'groq',
        engine: 'groq-turbo'
      });
    }

    return Response.json({ fallback: true }, { status: 502 });
  } catch {
    return Response.json({ fallback: true }, { status: 500 });
  }
}
