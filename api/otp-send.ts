// Optional Twilio Verify SMS OTP Sender (Vercel Serverless)
// Zero secret keys ever reach the client bundle. When TWILIO_* env vars are unset
// (e.g., local Docker / zero-key mode), returns HTTP 501 { fallback: true }.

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
    const body = (await request.json()) as { phone?: string };
    const formattedPhone = formatIndianPhone(body?.phone || '');
    if (!formattedPhone) {
      return Response.json({ error: 'Invalid 10-digit Indian mobile number' }, { status: 400 });
    }

    const params = new URLSearchParams();
    params.set('To', formattedPhone);
    params.set('Channel', 'sms');

    const res = await fetch(
      `https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}/Verifications`,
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
      const errText = await res.text().catch(() => '');
      return Response.json(
        { error: 'Failed to send SMS OTP via Twilio Verify', detail: errText.slice(0, 160) },
        { status: res.status >= 500 ? 502 : 400 }
      );
    }

    return Response.json({ sent: true, to: formattedPhone }, { status: 200 });
  } catch {
    return Response.json({ error: 'Invalid request payload' }, { status: 400 });
  }
}

