import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { generateReceiptPdfBuffer, type ReceiptRecord } from '@/lib/receipts';

export async function GET(req: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const clean = decodeURIComponent(code).trim();
    const url = new URL(req.url);
    const inline = url.searchParams.get('inline') === '1';
    const supabase = getSupabaseAdmin();

    let receipt: ReceiptRecord | null = null;
    const { data: direct } = await supabase
      .from('receipts')
      .select('*')
      .or(`receipt_number.eq.${clean},qr_token.eq.${clean}`)
      .maybeSingle();

    if (direct) {
      receipt = direct as ReceiptRecord;
    } else {
      const { data: booking } = await supabase
        .from('guest_bookings')
        .select('id')
        .eq('booking_code', clean.toUpperCase())
        .maybeSingle();
      if (booking) {
        const { data: rows } = await supabase
          .from('receipts')
          .select('*')
          .eq('booking_id', booking.id)
          .order('created_at', { ascending: false })
          .limit(1);
        receipt = (rows?.[0] || null) as ReceiptRecord | null;
      }
    }

    if (!receipt) {
      return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 });
    }

    const pdfBuffer = await generateReceiptPdfBuffer(receipt);
    const filename = `Aegora-${receipt.receipt_number}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('GET /api/receipts/[code]/pdf error:', err);
    return NextResponse.json({ error: 'Failed to render PDF receipt.' }, { status: 500 });
  }
}
