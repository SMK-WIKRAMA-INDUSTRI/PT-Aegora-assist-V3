import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { verifyInStayBooking } from '@/lib/conciergeTools';

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const body = (await req.json()) as {
      bookingCode?: string;
      whatsapp?: string;
      sessionId?: string;
    };

    const result = await verifyInStayBooking({
      bookingCode: String(body.bookingCode || ''),
      whatsapp: String(body.whatsapp || ''),
      sessionId: body.sessionId || null,
      userId: user?.id ?? null,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode });
    }

    return NextResponse.json({ status: 'success', ...result });
  } catch (err) {
    console.error('POST /api/stay/verify error:', err);
    return NextResponse.json({ error: 'Failed to verify in-stay booking.' }, { status: 500 });
  }
}
