// Optional Twilio Verify SMS OTP Checker (Vercel Serverless)
// Returns HTTP 501 { fallback: true } when TWILIO_* env vars are not configured.

function formatIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (raw.startsWith('+') && digits.length >= 10) return `+${digits}`;
  return null;
}

export async function POST(request: Request): Promise<Response> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID;

  if (!accountSid || !authToken || !serviceSid) {
    return Response.json({ fallback: true }, { status: 501 });
  }

  try {
    const body = (await request.json()) as { phone?: string; code?: string };
    const formattedPhone = formatIndianPhone(body?.phone || '');
    const code = (body?.code || '').trim();

    if (!formattedPhone || !code) {
      return Response.json({ error: 'Phone and verification code are required' }, { status: 400 });
    }

    const params = new URLSearchParams();
    params.set('To', formattedPhone);
    params.set('Code', code);

    const res = await fetch(
      `https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}/VerificationCheck`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${btoa(`${accountSid}:${authToken}`)}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: params.toString()
      }
    );

    if (!res.ok) {
      return Response.json({ verified: false }, { status: 200 });
    }

    const data = (await res.json()) as { status?: string };
    return Response.json({ verified: data.status === 'approved' }, { status: 200 });
  } catch {
    return Response.json({ error: 'Invalid verification request' }, { status: 400 });
  }
}

