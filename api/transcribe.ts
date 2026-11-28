// Optional Wispr-Speed Cloud Turbo Transcription Endpoint (Vercel Serverless)
// Zero secret keys ever reach the client bundle. When GROQ_API_KEY and SARVAM_API_KEY
// are unset (e.g., local Docker / zero-key hackathon mode), returns 501 { fallback: true }.

function formatDetectedLang(raw?: string): string {
  if (!raw) return 'Auto-Detected';
  const lower = raw.toLowerCase().trim();
  if (lower === 'ta' || lower === 'tamil') return 'Tamil';
  if (lower === 'hi' || lower === 'hindi') return 'Hindi';
  if (lower === 'en' || lower === 'english') return 'English';
  if (lower === 'te' || lower === 'telugu') return 'Telugu';
  if (lower === 'kn' || lower === 'kannada') return 'Kannada';
  if (lower === 'ml' || lower === 'malayalam') return 'Malayalam';
  if (lower === 'bn' || lower === 'bengali') return 'Bengali';
  if (lower === 'mr' || lower === 'marathi') return 'Marathi';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export async function GET(): Promise<Response> {
  const available = Boolean(process.env.GROQ_API_KEY || process.env.SARVAM_API_KEY);
  return Response.json({ available }, { status: 200 });
}

export async function POST(request: Request): Promise<Response> {
  const groqKey = process.env.GROQ_API_KEY;
  const sarvamKey = process.env.SARVAM_API_KEY;

  if (!groqKey && !sarvamKey) {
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
        body: groqForm
      });

      if (!res.ok) {
        return Response.json({ fallback: true }, { status: 502 });
      }

      const data = (await res.json()) as { text?: string; language?: string };
      return Response.json({
        text: (data.text || '').trim(),
        detectedLanguage: formatDetectedLang(data.language),
        engine: 'groq-turbo'
      });
    }

    const sarvamForm = new FormData();
    sarvamForm.append('file', audioBlob, 'utterance.webm');
    sarvamForm.append('model', 'saaras:v2');
    sarvamForm.append('language_code', 'unknown');

    const sarvamRes = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      headers: {
        'api-subscription-key': sarvamKey as string
      },
      body: sarvamForm
    });

    if (!sarvamRes.ok) {
      return Response.json({ fallback: true }, { status: 502 });
    }

    const sarvamData = (await sarvamRes.json()) as {
      transcript?: string;
      text?: string;
      language_code?: string;
    };
    return Response.json({
      text: (sarvamData.transcript || sarvamData.text || '').trim(),
      detectedLanguage: formatDetectedLang(sarvamData.language_code),
      engine: 'sarvam-saaras'
    });
  } catch {
    return Response.json({ fallback: true }, { status: 500 });
  }
}
