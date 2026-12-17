import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';
import { expireStalePendingBookings } from '@/lib/bookingExpiry';
import { processCancellationAndRefund } from '@/lib/midtrans';

export async function PATCH(req: Request, context: { params: Promise<{ code: string }> }) {
  try {
    await expireStalePendingBookings();
    const { code } = await context.params;
    const bookingCode = decodeURIComponent(code).trim().toUpperCase();
    const body = (await req.json()) as {
      action?: 'cancel';
      reason?: string;
    };
    const user = await getSessionUser();

    const supabase = getSupabaseAdmin();
    const { data: booking, error: findErr } = await supabase
      .from('guest_bookings')
      .select('id, hotel_id, user_id, status')
      .eq('booking_code', bookingCode)
      .maybeSingle();

    if (findErr) throw findErr;
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    if (
      booking.user_id &&
      user &&
      booking.user_id !== user.id &&
      user.role !== 'superadmin' &&
      user.hotelId !== booking.hotel_id
    ) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    if (body.action === 'cancel') {
      if (['completed', 'cancelled', 'expired'].includes(booking.status)) {
        return NextResponse.json({ error: 'Booking cannot be cancelled.' }, { status: 409 });
      }
      const isStaffOverride = Boolean(
        user && (user.role === 'superadmin' || user.hotelId === booking.hotel_id)
      );
      const res = await processCancellationAndRefund({
        bookingCode,
        reason: body.reason,
        forceRefund: isStaffOverride,
      });

      return NextResponse.json({
        status: 'success',
        bookingStatus: res.bookingStatus,
        freeEligible: res.freeEligible,
        refundAmount: res.refundAmount,
        receipt: res.receipt,
      });
    }

    return NextResponse.json({ error: 'Invalid booking action.' }, { status: 400 });
  } catch (err) {
    console.error('PATCH /api/bookings/[code] error:', err);
    return NextResponse.json({ error: 'Failed to update booking.' }, { status: 500 });
  }
}
