import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';
import { getBookingsForUser, serializeBooking } from '@/lib/bookings';
import {
  BOOKING_HOLD_MINUTES,
  expireStalePendingBookings,
  INVENTORY_HOLDING_STATUSES,
} from '@/lib/bookingExpiry';
import { evaluateRoomForStay, normalizeStayDates } from '@/lib/guestSearch';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rateLimit';

async function loadPaymentsAndReceiptsMap(bookingIds: number[]) {
  const supabase = getSupabaseAdmin();
  const paymentByBooking = new Map<
    number,
    {
      id: number;
      method: string;
      status: string;
      grossAmount: number;
      hotelShare: number;
      aegoraCommission: number;
      payoutMode: string;
      paidAt: string | null;
      refundedAt: string | null;
      refundAmount: number | null;
    }
  >();
  const receiptsByBooking = new Map<
    number,
    {
      receiptNumber: string;
      type: string;
      pdfUrl: string;
      qrToken: string;
      checkedInAt: string | null;
    }[]
  >();

  if (bookingIds.length === 0) {
    return { paymentByBooking, receiptsByBooking };
  }

  const [payRes, recRes] = await Promise.all([
    supabase
      .from('payments')
      .select('id, booking_id, method, status, gross_amount, hotel_share, aegora_commission, payout_mode, paid_at, refunded_at, refund_amount')
      .in('booking_id', bookingIds),
    supabase
      .from('receipts')
      .select('booking_id, receipt_number, type, pdf_url, qr_token, checked_in_at')
      .in('booking_id', bookingIds)
      .order('created_at', { ascending: false }),
  ]);

  for (const p of payRes.data || []) {
    paymentByBooking.set(p.booking_id, {
      id: p.id,
      method: p.method,
      status: p.status,
      grossAmount: Number(p.gross_amount) || 0,
      hotelShare: Number(p.hotel_share) || 0,
      aegoraCommission: Number(p.aegora_commission) || 0,
      payoutMode: p.payout_mode,
      paidAt: p.paid_at ?? null,
      refundedAt: p.refunded_at ?? null,
      refundAmount: p.refund_amount != null ? Number(p.refund_amount) : null,
    });
  }

  for (const r of recRes.data || []) {
    const arr = receiptsByBooking.get(r.booking_id) || [];
    arr.push({
      receiptNumber: r.receipt_number,
      type: r.type,
      pdfUrl: r.pdf_url || `/api/receipts/${encodeURIComponent(r.receipt_number)}/pdf`,
      qrToken: r.qr_token,
      checkedInAt: r.checked_in_at ?? null,
    });
    receiptsByBooking.set(r.booking_id, arr);
  }

  return { paymentByBooking, receiptsByBooking };
}

export async function GET(req: Request) {
  try {
    await expireStalePendingBookings();
    const url = new URL(req.url);
    const codeParam = url.searchParams.get('code')?.trim().toUpperCase();
    const supabase = getSupabaseAdmin();

    if (codeParam) {
      const { data: row, error } = await supabase
        .from('guest_bookings')
        .select('*')
        .eq('booking_code', codeParam)
        .maybeSingle();

      if (error) throw error;
      if (!row) {
        return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
      }

      const [{ data: hotel }, { paymentByBooking, receiptsByBooking }] = await Promise.all([
        supabase
          .from('hotels')
          .select('id, name, slug, image_url, destination_id, address')
          .eq('id', row.hotel_id)
          .maybeSingle(),
        loadPaymentsAndReceiptsMap([row.id]),
      ]);

      const { data: dest } = hotel
        ? await supabase.from('destinations').select('name').eq('id', hotel.destination_id).maybeSingle()
        : { data: null };

      const serialized = serializeBooking({
        id: row.id,
        hotelId: row.hotel_id,
        roomId: row.room_id ?? null,
        hotelName: hotel?.name ?? null,
        hotelSlug: hotel?.slug ?? null,
        hotelImageUrl: hotel?.image_url ?? null,
        destinationName: dest?.name ?? null,
        bookingCode: row.booking_code,
        guestName: row.guest_name,
        guestPhone: row.guest_phone,
        guestEmail: row.guest_email,
        roomType: row.room_type,
        checkInDate: new Date(row.check_in_date),
        checkOutDate: new Date(row.check_out_date),
        guestCount: row.guest_count,
        nights: Number(row.nights) || 1,
        nightlyRate: Number(row.nightly_rate) || 0,
        roomSubtotal: Number(row.room_subtotal) || 0,
        taxAmount: Number(row.tax_amount) || 0,
        totalAmount: Number(row.total_amount) || 0,
        currency: row.currency || 'IDR',
        specialRequests: row.special_requests,
        status: row.status,
        paymentExpiresAt: row.payment_expires_at ? new Date(row.payment_expires_at) : null,
        paidAt: row.paid_at ? new Date(row.paid_at) : null,
        createdAt: new Date(row.created_at),
      });

      return NextResponse.json({
        status: 'success',
        booking: {
          ...serialized,
          payment: paymentByBooking.get(row.id) ?? null,
          receipts: receiptsByBooking.get(row.id) ?? [],
        },
      });
    }

    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ status: 'success', authenticated: false, bookings: [], experiencesByHotel: {} });
    }

    const bookings = await getBookingsForUser(user);
    const serialized = bookings.map((b) => serializeBooking(b));
    const bookingIds = serialized.map((b) => b.id);
    const hotelIds = Array.from(new Set(serialized.map((b) => b.hotelId).filter(Boolean)));

    const [{ paymentByBooking, receiptsByBooking }, svcRes] = await Promise.all([
      loadPaymentsAndReceiptsMap(bookingIds),
      hotelIds.length > 0
        ? supabase
            .from('services')
            .select('id, hotel_id, category, name, description, price, operating_hours, location')
            .in('hotel_id', hotelIds)
            .eq('is_active', true)
            .order('id', { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);

    const experiencesByHotel: Record<
      number,
      { id: number; category: string; name: string; description: string | null; price: number; operatingHours: string | null; location: string | null }[]
    > = {};

    for (const s of svcRes.data || []) {
      if (!experiencesByHotel[s.hotel_id]) {
        experiencesByHotel[s.hotel_id] = [];
      }
      experiencesByHotel[s.hotel_id].push({
        id: s.id,
        category: s.category,
        name: s.name,
        description: s.description,
        price: Number(s.price) || 0,
        operatingHours: s.operating_hours,
        location: s.location,
      });
    }

    return NextResponse.json({
      status: 'success',
      authenticated: true,
      bookings: serialized.map((b) => ({
        ...b,
        payment: paymentByBooking.get(b.id) ?? null,
        receipts: receiptsByBooking.get(b.id) ?? [],
      })),
      experiencesByHotel,
    });
  } catch (err) {
    console.error('GET /api/bookings error:', err);
    return NextResponse.json({ error: 'Failed to load bookings.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit(req, 'guest:bookings', 15, 60_000);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.resetAt);
    }

    await expireStalePendingBookings();

    const user = await getSessionUser();
    const body = await req.json();

    const hotelId = Number(body.hotelId);
    const roomId = Number(body.roomId);
    const guestName = String(body.guestName || '').trim();
    const guestPhone = String(body.guestPhone || '').trim();
    const guestEmail = String(body.guestEmail || user?.email || '')
      .trim()
      .toLowerCase();
    const guestCount = Math.max(1, Number(body.guestCount) || 2);
    const specialRequests = body.specialRequests ? String(body.specialRequests).trim() : null;

    if (!hotelId || !roomId || !guestName || !guestPhone || !guestEmail) {
      return NextResponse.json(
        { error: 'Please complete hotel, room, guest name, phone, and email.' },
        { status: 422 }
      );
    }

    const { checkIn, checkOut, nights } = normalizeStayDates(
      String(body.checkIn || ''),
      String(body.checkOut || '')
    );

    const supabase = getSupabaseAdmin();
    const [{ data: hotel }, { data: room }] = await Promise.all([
      supabase.from('hotels').select('id, name, slug, image_url, destination_id, status').eq('id', hotelId).maybeSingle(),
      supabase.from('rooms').select('*').eq('id', roomId).eq('hotel_id', hotelId).maybeSingle(),
    ]);

    if (!hotel || hotel.status !== 'active') {
      return NextResponse.json({ error: 'Selected hotel is not currently active.' }, { status: 404 });
    }
    if (!room) {
      return NextResponse.json({ error: 'Selected room not found in this hotel.' }, { status: 404 });
    }
    if (guestCount > room.capacity) {
      return NextResponse.json(
        { error: `Room capacity is up to ${room.capacity} guests.` },
        { status: 422 }
      );
    }

    const [ratesRes, bookingsRes, destRes] = await Promise.all([
      supabase
        .from('room_rates')
        .select('room_id, date, price_override, is_closed, min_stay')
        .eq('room_id', roomId)
        .gte('date', checkIn)
        .lt('date', checkOut),
      supabase
        .from('guest_bookings')
        .select('room_id, room_type, check_in_date, check_out_date, status, inventory_decremented')
        .eq('hotel_id', hotelId)
        .in('status', [...INVENTORY_HOLDING_STATUSES])
        .lt('check_in_date', checkOut)
        .gt('check_out_date', checkIn),
      supabase.from('destinations').select('name').eq('id', hotel.destination_id).maybeSingle(),
    ]);

    const quote = evaluateRoomForStay(room, ratesRes.data || [], bookingsRes.data || [], nights);
    if (!quote.available || quote.minAvailableUnits < 1) {
      return NextResponse.json(
        { error: 'No rooms available across all selected dates. Please pick another date or room.' },
        { status: 409 }
      );
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const expiresAtIso = new Date(now.getTime() + BOOKING_HOLD_MINUTES * 60_000).toISOString();
    const bookingCode = 'AEG-BKG-' + Math.random().toString(36).substring(2, 8).toUpperCase();

    const { data: inserted, error: insertErr } = await supabase
      .from('guest_bookings')
      .insert({
        hotel_id: hotel.id,
        room_id: room.id,
        user_id: user?.id ?? null,
        booking_code: bookingCode,
        guest_name: guestName,
        guest_phone: guestPhone,
        guest_email: guestEmail,
        room_type: room.name,
        check_in_date: checkIn,
        check_out_date: checkOut,
        guest_count: guestCount,
        nights: quote.nights,
        nightly_rate: quote.avgNightlyRate,
        room_subtotal: quote.roomSubtotal,
        tax_amount: quote.taxAmount,
        total_amount: quote.totalAmount,
        currency: 'IDR',
        special_requests: specialRequests,
        status: 'pending_payment',
        payment_expires_at: expiresAtIso,
        updated_at: nowIso,
      })
      .select('*')
      .single();

    if (insertErr || !inserted) {
      throw insertErr || new Error('Failed to create booking.');
    }

    await supabase.from('audit_logs').insert({
      hotel_id: hotel.id,
      user_id: user?.id ?? null,
      action: 'booking_hold_created',
      entity_type: 'guest_bookings',
      entity_id: String(inserted.id),
      metadata: {
        bookingCode,
        roomId: room.id,
        checkIn,
        checkOut,
        totalAmount: quote.totalAmount,
        paymentExpiresAt: expiresAtIso,
      },
    });

    const serialized = serializeBooking({
      id: inserted.id,
      hotelId: hotel.id,
      roomId: room.id,
      hotelName: hotel.name,
      hotelSlug: hotel.slug,
      hotelImageUrl: hotel.image_url,
      destinationName: destRes.data?.name ?? null,
      bookingCode: inserted.booking_code,
      guestName: inserted.guest_name,
      guestPhone: inserted.guest_phone,
      guestEmail: inserted.guest_email,
      roomType: inserted.room_type,
      checkInDate: new Date(inserted.check_in_date),
      checkOutDate: new Date(inserted.check_out_date),
      guestCount: inserted.guest_count,
      nights: Number(inserted.nights),
      nightlyRate: Number(inserted.nightly_rate),
      roomSubtotal: Number(inserted.room_subtotal),
      taxAmount: Number(inserted.tax_amount),
      totalAmount: Number(inserted.total_amount),
      currency: inserted.currency,
      specialRequests: inserted.special_requests,
      status: inserted.status,
      paymentExpiresAt: inserted.payment_expires_at ? new Date(inserted.payment_expires_at) : null,
      paidAt: inserted.paid_at ? new Date(inserted.paid_at) : null,
      createdAt: new Date(inserted.created_at),
    });

    return NextResponse.json(
      {
        status: 'success',
        holdMinutes: BOOKING_HOLD_MINUTES,
        booking: { ...serialized, payment: null, receipts: [] },
        quote,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/bookings error:', err);
    return NextResponse.json({ error: 'Failed to create booking hold.' }, { status: 500 });
  }
}
