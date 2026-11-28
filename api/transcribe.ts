// Optional Wispr-Speed Cloud Turbo Transcription Endpoint (Vercel Serverless)
// Zero secret keys ever reach the client bundle. When GROQ_API_KEY and SARVAM_API_KEY
// are unset (e.g., local Docker / zero-key hackathon mode), returns 501 { fallback: true }.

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
    let languageHint = '';

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = form.get('file') ?? form.get('audio');
      if (file instanceof Blob) {
        audioBlob = file;
      }
      const langField = form.get('language');
      if (typeof langField === 'string') {
        languageHint = langField;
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

      const data = (await res.json()) as { text?: string };
      return Response.json({
        text: (data.text || '').trim(),
        engine: 'groq-turbo'
      });
    }

    const sarvamForm = new FormData();
    sarvamForm.append('file', audioBlob, 'utterance.webm');
    sarvamForm.append('model', 'saaras:v2');
    if (languageHint) {
      sarvamForm.append('language_code', languageHint);
    }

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

    const sarvamData = (await sarvamRes.json()) as { transcript?: string; text?: string };
    return Response.json({
      text: (sarvamData.transcript || sarvamData.text || '').trim(),
      engine: 'sarvam-saaras'
    });
  } catch {
    return Response.json({ fallback: true }, { status: 500 });
  }
}

