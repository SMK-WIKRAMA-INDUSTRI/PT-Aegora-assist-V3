import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { resolveTenantScope, scopedSelect, TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    const supabase = getSupabaseAdmin();

    const rows = await scopedSelect<{
      id: number;
      booking_code: string;
      guest_name: string;
      guest_email: string | null;
      guest_phone: string;
      room_type: string;
      check_in_date: string;
      check_out_date: string;
      total_amount: number;
      status: string;
      paid_at: string | null;
    }>(
      'guest_bookings',
      user,
      'id, booking_code, guest_name, guest_email, guest_phone, room_type, check_in_date, check_out_date, total_amount, status, paid_at, created_at',
      {
        orderBy: 'created_at',
        ascending: false,
        limit: 60,
      }
    );

    const bookingIds = rows.map((r) => r.id);
    const [payRes, recRes, notifRes] = await Promise.all([
      bookingIds.length > 0
        ? supabase
            .from('payments')
            .select('booking_id, method, status, gross_amount, hotel_share, aegora_commission')
            .eq('hotel_id', where.hotelId)
            .in('booking_id', bookingIds)
        : Promise.resolve({ data: [] }),
      bookingIds.length > 0
        ? supabase
            .from('receipts')
            .select('booking_id, receipt_number, type, pdf_url, qr_token, checked_in_at')
            .eq('hotel_id', where.hotelId)
            .in('booking_id', bookingIds)
        : Promise.resolve({ data: [] }),
      supabase
        .from('tasks')
        .select('id, task_code, title, description, status, created_at')
        .eq('hotel_id', where.hotelId)
        .eq('department', 'bookings')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    const payByBooking = new Map((payRes.data || []).map((p) => [p.booking_id, p]));
    const recByBooking = new Map<number, { receiptNumber: string; type: string; pdfUrl: string; qrToken: string; checkedInAt: string | null }[]>();
    for (const r of recRes.data || []) {
      const list = recByBooking.get(r.booking_id) || [];
      list.push({
        receiptNumber: r.receipt_number,
        type: r.type,
        pdfUrl: r.pdf_url || `/api/receipts/${encodeURIComponent(r.receipt_number)}/pdf`,
        qrToken: r.qr_token,
        checkedInAt: r.checked_in_at ?? null,
      });
      recByBooking.set(r.booking_id, list);
    }

    const bookings = rows.map((b) => {
      const pay = payByBooking.get(b.id);
      const receipts = recByBooking.get(b.id) || [];
      return {
        id: b.id,
        bookingCode: b.booking_code,
        guestName: b.guest_name,
        guestEmail: b.guest_email,
        guestPhone: b.guest_phone,
        roomType: b.room_type,
        checkInDate: String(b.check_in_date).slice(0, 10),
        checkOutDate: String(b.check_out_date).slice(0, 10),
        totalAmount: Number(b.total_amount) || 0,
        status: b.status,
        paidAt: b.paid_at,
        paymentMethod: pay?.method ?? null,
        paymentStatus: pay?.status ?? null,
        receipts,
      };
    });

    return NextResponse.json({
      status: 'success',
      bookings,
      notifications: notifRes.data || [],
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('Partner bookings GET error:', err);
    return NextResponse.json({ error: 'Failed to load bookings.' }, { status: 500 });
  }
}
