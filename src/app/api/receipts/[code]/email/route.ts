import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { sendBookingReceiptEmail } from '@/lib/email';
import { formatIDR } from '@/lib/geo';
import type { ReceiptRecord } from '@/lib/receipts';

export async function POST(req: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const clean = decodeURIComponent(code).trim();
    const body = (await req.json().catch(() => ({}))) as { email?: string };
    const supabase = getSupabaseAdmin();

    const { data: row } = await supabase
      .from('receipts')
      .select('*')
      .or(`receipt_number.eq.${clean},qr_token.eq.${clean}`)
      .maybeSingle();

    const receipt = row as ReceiptRecord | null;
    if (!receipt) {
      return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 });
    }

    const targetEmail = (body.email || receipt.metadata.guestEmail || '').trim().toLowerCase();
    if (!targetEmail) {
      return NextResponse.json({ error: 'Guest email is missing.' }, { status: 422 });
    }

    const result = await sendBookingReceiptEmail({
      to: targetEmail,
      hotelId: receipt.hotel_id,
      hotelName: receipt.metadata.hotelName,
      guestName: receipt.metadata.guestName,
      bookingCode: receipt.metadata.bookingCode,
      receiptNumber: receipt.receipt_number,
      receiptPdfUrl: receipt.pdf_url || `/api/receipts/${receipt.receipt_number}/pdf`,
      totalFormatted: formatIDR(
        receipt.type === 'cancellation'
          ? receipt.metadata.refundAmount ?? 0
          : receipt.metadata.totalAmount
      ),
      type: receipt.type,
    });

    await supabase
      .from('receipts')
      .update({ email_sent: true, updated_at: new Date().toISOString() })
      .eq('id', receipt.id);

    return NextResponse.json({
      status: 'success',
      delivered: result.delivered,
      provider: result.provider,
    });
  } catch (err) {
    console.error('POST /api/receipts/[code]/email error:', err);
    return NextResponse.json({ error: 'Failed to email receipt.' }, { status: 500 });
  }
}
