import { NextResponse } from 'next/server';
import { createMidtransSnapCheckout } from '@/lib/midtrans';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rateLimit';

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit(req, 'payments:snap', 20, 60_000);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.resetAt);
    }

    const body = (await req.json()) as { bookingCode?: string };
    const bookingCode = String(body.bookingCode || '').trim();
    if (!bookingCode) {
      return NextResponse.json({ error: 'bookingCode is required.' }, { status: 422 });
    }

    const checkout = await createMidtransSnapCheckout(bookingCode);
    return NextResponse.json({ status: 'success', ...checkout });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to initialize Midtrans Snap checkout.';
    const status = /not found/i.test(message) ? 404 : /expired|cannot accept/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
