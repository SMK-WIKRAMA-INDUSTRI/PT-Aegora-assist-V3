import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { recordAuditLog, resolveTenantScope, TenantIsolationError } from '@/lib/tenant';

/**
 * Allows Hotel Admins to verify a guest receipt QR code (qrToken, scan URL, receiptNumber, or bookingCode)
 * at check-in and transition the booking cleanly to `checked_in`.
 */
export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    const body = (await req.json()) as { codeOrToken?: string };
    let raw = String(body.codeOrToken || '').trim();

    if (!raw) {
      return NextResponse.json({ error: 'QR token, receipt number, or booking code is required.' }, { status: 422 });
    }

    // Extract qrToken if a full QR URL was scanned/pasted
    try {
      if (raw.startsWith('http://') || raw.startsWith('https://')) {
        const parsed = new URL(raw);
        const paramToken = parsed.searchParams.get('scanReceipt');
        if (paramToken) raw = paramToken.trim();
      }
    } catch {
      // Keep raw input
    }

    const supabase = getSupabaseAdmin();
    const { data: receiptDirect } = await supabase
      .from('receipts')
      .select('*')
      .eq('hotel_id', where.hotelId)
      .or(`qr_token.eq.${raw},receipt_number.eq.${raw.toUpperCase()}`)
      .maybeSingle();

    let receipt = receiptDirect;
    if (!receipt) {
      const { data: bRow } = await supabase
        .from('guest_bookings')
        .select('id')
        .eq('hotel_id', where.hotelId)
        .eq('booking_code', raw.toUpperCase())
        .maybeSingle();

      if (bRow) {
        const { data: rRow } = await supabase
          .from('receipts')
          .select('*')
          .eq('hotel_id', where.hotelId)
          .eq('booking_id', bRow.id)
          .eq('type', 'payment')
          .maybeSingle();
        receipt = rRow;
      }
    }

    if (!receipt) {
      return NextResponse.json({ error: 'Receipt not found for this hotel.' }, { status: 404 });
    }

    const { data: booking } = await supabase
      .from('guest_bookings')
      .select('*')
      .eq('id', receipt.booking_id)
      .eq('hotel_id', where.hotelId)
      .single();

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }
    if (booking.status === 'cancelled' || booking.status === 'expired' || receipt.type === 'cancellation') {
      return NextResponse.json(
        { error: `Cannot check in: booking ${booking.booking_code} is ${booking.status}.` },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const assignedRoomNumber = booking.room_number || String(301 + (booking.id % 40));
    await Promise.all([
      supabase
        .from('receipts')
        .update({
          checked_in_at: receipt.checked_in_at || nowIso,
          checked_in_by_user_id: user?.id ?? null,
          updated_at: nowIso,
        })
        .eq('id', receipt.id),
      supabase
        .from('guest_bookings')
        .update({
          status: 'checked_in',
          room_number: assignedRoomNumber,
          updated_at: nowIso,
        })
        .eq('id', booking.id)
        .eq('hotel_id', where.hotelId),
      supabase
        .from('tasks')
        .update({ status: 'completed', updated_at: nowIso })
        .eq('hotel_id', where.hotelId)
        .eq('department', 'bookings')
        .eq('task_code', `BKG-${booking.booking_code.replace('AEG-BKG-', '')}`),
    ]);

    await recordAuditLog({
      hotelId: where.hotelId,
      userId: user?.id,
      action: 'qr_receipt_checkin',
      entityType: 'receipts',
      entityId: receipt.receipt_number,
      metadata: { bookingCode: booking.booking_code, guestName: booking.guest_name },
    });

    return NextResponse.json({
      status: 'success',
      bookingCode: booking.booking_code,
      guestName: booking.guest_name,
      roomType: booking.room_type,
      receiptNumber: receipt.receipt_number,
      checkedInAt: receipt.checked_in_at || nowIso,
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/receipts/scan error:', err);
    return NextResponse.json({ error: 'Failed to scan check-in QR.' }, { status: 500 });
  }
}
