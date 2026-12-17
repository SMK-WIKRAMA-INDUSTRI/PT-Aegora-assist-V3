import { NextResponse } from 'next/server';
import { settleBookingFromWebhook, verifyMidtransWebhookSignature } from '@/lib/midtrans';

export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as {
      order_id?: string;
      status_code?: string;
      gross_amount?: string | number;
      signature_key?: string;
      transaction_status?: string;
      fraud_status?: string;
      payment_type?: string;
      transaction_id?: string;
      [key: string]: unknown;
    };

    const orderId = String(payload.order_id || '').trim();
    const statusCode = String(payload.status_code || '').trim();
    const grossAmount = String(payload.gross_amount ?? '').trim();
    const signatureKey = String(payload.signature_key || '').trim();

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return NextResponse.json(
        { error: 'Missing required Midtrans notification fields.' },
        { status: 400 }
      );
    }

    const validSignature = verifyMidtransWebhookSignature({
      orderId,
      statusCode,
      grossAmount,
      signatureKey,
    });

    if (!validSignature) {
      return NextResponse.json({ error: 'Invalid Midtrans webhook signature.' }, { status: 401 });
    }

    const result = await settleBookingFromWebhook({
      ...payload,
      order_id: orderId,
      status_code: statusCode,
      gross_amount: grossAmount,
      transaction_status: String(payload.transaction_status || ''),
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode || 409 });
    }

    return NextResponse.json({
      status: 'success',
      idempotent: result.idempotent,
      bookingStatus: result.bookingStatus,
      receiptNumber: result.receipt?.receipt_number ?? null,
    });
  } catch (err) {
    console.error('POST /api/webhooks/midtrans error:', err);
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}
