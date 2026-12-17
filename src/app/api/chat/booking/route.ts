import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';
import { getBookingsForUser, serializeBooking } from '@/lib/bookings';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rateLimit';
import { resolveConversationContext } from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ status: 'success', bookings: [] });
    }
    const bookings = await getBookingsForUser(user, { excludeCancelled: true });
    return NextResponse.json({
      status: 'success',
      bookings: bookings.map((b) => serializeBooking(b)),
    });
  } catch (err) {
    console.error('Get bookings error:', err);
    return NextResponse.json({ error: 'Gagal memuat riwayat reservasi.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit(req, 'chat:booking', 10, 60_000);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.resetAt);
    }

    const user = await getSessionUser();
    const body = await req.json();
    const {
      session_id,
      guest_name,
      guest_phone,
      guest_email,
      room_type,
      check_in_date,
      check_out_date,
      guest_count,
      special_requests,
      confirm_repeat,
    } = body;

    if (!guest_name || !guest_phone || !room_type || !check_in_date || !check_out_date) {
      return NextResponse.json({ error: 'Mohon lengkapi data reservasi.' }, { status: 422 });
    }

    if (user && confirm_repeat !== true) {
      const existingBookings = await getBookingsForUser(user, { excludeCancelled: true });
      if (existingBookings.length > 0) {
        return NextResponse.json(
          {
            status: 'confirm_required',
            needs_confirmation: true,
            error:
              'Akun Anda sudah memiliki reservasi kamar sebelumnya. Mohon konfirmasi terlebih dahulu jika Anda ingin memesan kamar lagi.',
            existing_bookings: existingBookings.map((b) => serializeBooking(b)),
          },
          { status: 409 }
        );
      }
    }

    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();
    const bookingCode = 'AEG-BKG-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const normalizedEmail = guest_email
      ? String(guest_email).trim().toLowerCase()
      : user?.email
        ? user.email.trim().toLowerCase()
        : null;
    const requestedHotelId = Number(body.hotel_id) > 0 ? Number(body.hotel_id) : 1;
    const { conversationId, hotelId } = await resolveConversationContext(
      session_id ? String(session_id) : null,
      requestedHotelId
    );

    const { data: bookingRow, error: insertErr } = await supabase
      .from('guest_bookings')
      .insert({
        hotel_id: hotelId,
        room_id: Number(body.room_id) > 0 ? Number(body.room_id) : null,
        user_id: user?.id ?? null,
        conversation_id: conversationId,
        booking_code: bookingCode,
        guest_name: String(guest_name).trim(),
        guest_phone: String(guest_phone).trim(),
        guest_email: normalizedEmail,
        room_type: String(room_type),
        check_in_date: String(check_in_date),
        check_out_date: String(check_out_date),
        guest_count: Number(guest_count) || 2,
        special_requests: special_requests ? String(special_requests).trim() : null,
        status: 'pending_hotel_contact',
        updated_at: nowIso,
      })
      .select(
        'id, booking_code, guest_name, guest_phone, guest_email, room_type, check_in_date, check_out_date, guest_count, special_requests, status, created_at'
      )
      .single();

    if (insertErr || !bookingRow) throw insertErr || new Error('Insert booking gagal');

    if (session_id) {
      const { data: conversation } = await supabase
        .from('conversations')
        .select('id')
        .eq('session_id', String(session_id))
        .maybeSingle();

      if (conversation) {
        await supabase.from('messages').insert({
          conversation_id: conversation.id,
          role: 'assistant',
          content: `Formulir Booking Berhasil Terkirim!\n\nKode Booking Resmi Anda: ${bookingCode}\nNama Tamu: ${bookingRow.guest_name}\nTipe Kamar: ${bookingRow.room_type}\n\nPihak Hotel Aegora akan segera menghubungi WhatsApp Anda (${bookingRow.guest_phone}) untuk konfirmasi.`,
          updated_at: nowIso,
        });
      }
    }

    const serialized = serializeBooking({
      id: bookingRow.id,
      hotelId,
      roomId: Number(body.room_id) > 0 ? Number(body.room_id) : null,
      bookingCode: bookingRow.booking_code,
      guestName: bookingRow.guest_name,
      guestPhone: bookingRow.guest_phone,
      guestEmail: bookingRow.guest_email,
      roomType: bookingRow.room_type,
      checkInDate: new Date(bookingRow.check_in_date),
      checkOutDate: new Date(bookingRow.check_out_date),
      guestCount: bookingRow.guest_count,
      nights: 1,
      nightlyRate: 0,
      roomSubtotal: 0,
      taxAmount: 0,
      totalAmount: 0,
      currency: 'IDR',
      specialRequests: bookingRow.special_requests,
      status: bookingRow.status,
      paymentExpiresAt: null,
      paidAt: null,
      createdAt: new Date(bookingRow.created_at),
    });

    return NextResponse.json({
      status: 'success',
      data: {
        booking_code: bookingRow.booking_code,
        guest_name: bookingRow.guest_name,
        room_type: bookingRow.room_type,
        check_in: serialized.checkInFormatted,
        check_out: serialized.checkOutFormatted,
        phone: bookingRow.guest_phone,
        booking: serialized,
      },
    });
  } catch (err) {
    console.error('Booking error:', err);
    return NextResponse.json({ error: 'Gagal memproses reservasi.' }, { status: 500 });
  }
}
