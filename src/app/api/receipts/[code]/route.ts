import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { generateQrDataUrl, type ReceiptRecord } from '@/lib/receipts';

async function findReceiptByLookup(code: string, preferredType?: string | null): Promise<ReceiptRecord | null> {
  const supabase = getSupabaseAdmin();
  const clean = decodeURIComponent(code).trim();

  // 1. Direct match by receipt_number or qr_token
  const { data: direct } = await supabase
    .from('receipts')
    .select('*')
    .or(`receipt_number.eq.${clean},qr_token.eq.${clean}`)
    .maybeSingle();

  if (direct) return direct as ReceiptRecord;

  // 2. Match by booking_code
  const { data: booking } = await supabase
    .from('guest_bookings')
    .select('id')
    .eq('booking_code', clean.toUpperCase())
    .maybeSingle();

  if (!booking) return null;

  let query = supabase
    .from('receipts')
    .select('*')
    .eq('booking_id', booking.id)
    .order('created_at', { ascending: false });

  if (preferredType === 'payment' || preferredType === 'cancellation') {
    query = query.eq('type', preferredType);
  }

  const { data: rows } = await query.limit(1);
  return (rows && rows[0] ? rows[0] : null) as ReceiptRecord | null;
}

export async function GET(req: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const url = new URL(req.url);
    const preferredType = url.searchParams.get('type');
    const receipt = await findReceiptByLookup(code, preferredType);

    if (!receipt) {
      return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 });
    }

    const qrDataUrl = await generateQrDataUrl(receipt.receipt_number, receipt.qr_token);
    return NextResponse.json({
      status: 'success',
      receipt: {
        ...receipt,
        qrDataUrl,
      },
    });
  } catch (err) {
    console.error('GET /api/receipts/[code] error:', err);
    return NextResponse.json({ error: 'Failed to load receipt.' }, { status: 500 });
  }
}
