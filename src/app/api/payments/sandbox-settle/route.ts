import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  computeMidtransSignature,
  settleBookingFromWebhook,
  verifyMidtransWebhookSignature,
} from '@/lib/midtrans';

const SANDBOX_METHOD_MAP: Record<string, string> = {
  qris: 'qris',
  bca_va: 'bank_transfer',
  bni_va: 'bank_transfer',
  gopay: 'gopay',
  shopeepay: 'shopeepay',
  credit_card: 'credit_card',
};

/**
 * Triggers a Sandbox settlement through the exact same SHA-512 signature & idempotent settlement pipeline
 * used by live Midtrans Sandbox webhooks.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      bookingCode?: string;
      midtransOrderId?: string;
      method?: string;
    };

    const supabase = getSupabaseAdmin();
    let orderId = String(body.midtransOrderId || '').trim();

    if (!orderId && body.bookingCode) {
      const { data: booking } = await supabase
        .from('guest_bookings')
        .select('midtrans_order_id, total_amount')
        .eq('booking_code', String(body.bookingCode).trim().toUpperCase())
        .maybeSingle();

      if (!booking?.midtrans_order_id) {
        return NextResponse.json(
          { error: 'Checkout session not initialized for this booking.' },
          { status: 404 }
        );
      }
      orderId = booking.midtrans_order_id;
    }

    const { data: bookingRow } = await supabase
      .from('guest_bookings')
      .select('total_amount')
      .eq('midtrans_order_id', orderId)
      .maybeSingle();

    if (!bookingRow) {
      return NextResponse.json({ error: 'Booking order not found.' }, { status: 404 });
    }

    const grossStr = String(Math.round(Number(bookingRow.total_amount) || 0));
    const statusCode = '200';
    const paymentType = SANDBOX_METHOD_MAP[String(body.method || 'qris').toLowerCase()] || 'qris';
    const signatureKey = computeMidtransSignature({
      orderId,
      statusCode,
      grossAmount: grossStr,
    });

    if (
      !verifyMidtransWebhookSignature({
        orderId,
        statusCode,
        grossAmount: grossStr,
        signatureKey,
      })
    ) {
      return NextResponse.json({ error: 'Signature verification failed.' }, { status: 401 });
    }

    const result = await settleBookingFromWebhook({
      order_id: orderId,
      status_code: statusCode,
      gross_amount: grossStr,
      transaction_status: 'settlement',
      fraud_status: 'accept',
      payment_type: paymentType,
      transaction_id: `SBX-TX-${Date.now()}`,
      signature_key: signatureKey,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode || 409 });
    }

    return NextResponse.json({
      status: 'success',
      idempotent: result.idempotent,
      bookingStatus: result.bookingStatus,
      receipt: result.receipt ?? null,
      payment: result.payment ?? null,
    });
  } catch (err) {
    console.error('POST /api/payments/sandbox-settle error:', err);
    return NextResponse.json({ error: 'Sandbox settlement failed.' }, { status: 500 });
  }
}
