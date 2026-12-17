import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { scopedSelect, TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    const rows = await scopedSelect<{
      id: number;
      booking_code: string;
      guest_name: string;
      room_type: string;
      status: string;
    }>('guest_bookings', user, 'id, booking_code, guest_name, room_type, status, created_at', {
      orderBy: 'created_at',
      ascending: false,
      limit: 50,
    });

    const bookings = rows.map((b) => ({
      id: b.id,
      bookingCode: b.booking_code,
      guestName: b.guest_name,
      roomType: b.room_type,
      status: b.status,
    }));

    return NextResponse.json({ status: 'success', bookings });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('Partner bookings GET error:', err);
    return NextResponse.json({ error: 'Failed to load bookings.' }, { status: 500 });
  }
}
