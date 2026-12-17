import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const hotelIdParam = Number(url.searchParams.get('hotelId') || 0);
    const hotelSlug = url.searchParams.get('hotelSlug')?.trim() || '';
    const supabase = getSupabaseAdmin();

    let hotelId = hotelIdParam;
    if (!hotelId && hotelSlug) {
      const { data: h } = await supabase
        .from('hotels')
        .select('id')
        .eq('slug', hotelSlug)
        .maybeSingle();
      hotelId = h?.id || 0;
    }

    if (!hotelId) {
      return NextResponse.json({ error: 'hotelId or hotelSlug is required.' }, { status: 400 });
    }

    const { data: rows, error } = await supabase
      .from('reviews')
      .select('id, hotel_id, booking_id, guest_name, rating, comment, is_verified, created_at')
      .eq('hotel_id', hotelId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    const list = rows || [];
    const reviewCount = list.length;
    const averageRating =
      reviewCount > 0
        ? Math.round((list.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount) * 10) / 10
        : null;

    return NextResponse.json({
      hotelId,
      averageRating,
      reviewCount,
      reviews: list.map((r) => ({
        id: r.id,
        bookingId: r.booking_id,
        guestName: r.guest_name,
        rating: Number(r.rating),
        comment: r.comment,
        isVerified: Boolean(r.is_verified),
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error('GET /api/reviews error:', err);
    return NextResponse.json({ error: 'Failed to load reviews.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const body = (await req.json()) as {
      bookingCode?: string;
      rating?: number;
      comment?: string;
      guestEmail?: string;
    };

    const bookingCode = String(body.bookingCode || '').trim().toUpperCase();
    const rating = Math.round(Number(body.rating || 0));
    const comment = String(body.comment || '').trim();

    if (!bookingCode) {
      return NextResponse.json({ error: 'Booking code is required to submit a verified review.' }, { status: 422 });
    }
    if (rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Rating must be between 1 and 5 stars.' }, { status: 422 });
    }
    if (comment.length < 6) {
      return NextResponse.json({ error: 'Please write at least 6 characters for your review.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    const { data: booking, error: bErr } = await supabase
      .from('guest_bookings')
      .select('id, hotel_id, user_id, booking_code, guest_name, guest_email, check_out_date, status')
      .eq('booking_code', bookingCode)
      .maybeSingle();

    if (bErr) throw bErr;
    if (!booking) {
      return NextResponse.json({ error: 'Booking code not found.' }, { status: 404 });
    }

    // Verify ownership (logged-in owner OR matching booking email)
    const emailMatch =
      (user?.email && booking.guest_email && user.email.toLowerCase() === booking.guest_email.toLowerCase()) ||
      (user?.id && booking.user_id === user.id) ||
      (body.guestEmail &&
        booking.guest_email &&
        body.guestEmail.trim().toLowerCase() === booking.guest_email.toLowerCase());

    if (!emailMatch) {
      return NextResponse.json(
        { error: 'Only the verified guest who completed this booking may submit a review.' },
        { status: 403 }
      );
    }

    // Post-checkout check: must be completed/checked_out OR past checkout date on a confirmed/checked_in stay
    const todayYmd = new Date().toISOString().slice(0, 10);
    const checkOutYmd = String(booking.check_out_date).slice(0, 10);
    const isCompletedStay =
      booking.status === 'completed' ||
      booking.status === 'checked_out' ||
      ((booking.status === 'confirmed' || booking.status === 'checked_in') && checkOutYmd <= todayYmd);

    if (!isCompletedStay) {
      return NextResponse.json(
        { error: 'Reviews can only be submitted after check-out is completed.' },
        { status: 409 }
      );
    }

    // Prevent duplicate review per booking
    const { data: existing } = await supabase
      .from('reviews')
      .select('id')
      .eq('booking_id', booking.id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: 'A verified review has already been submitted for this booking.' }, { status: 409 });
    }

    const nowIso = new Date().toISOString();
    const { data: created, error: insErr } = await supabase
      .from('reviews')
      .insert({
        hotel_id: booking.hotel_id,
        booking_id: booking.id,
        user_id: user?.id ?? booking.user_id ?? null,
        guest_name: booking.guest_name,
        rating,
        comment,
        is_verified: true,
        updated_at: nowIso,
      })
      .select('id, hotel_id, booking_id, guest_name, rating, comment, is_verified, created_at')
      .single();

    if (insErr || !created) throw insErr || new Error('Failed to create review');

    return NextResponse.json(
      {
        status: 'success',
        review: {
          id: created.id,
          hotelId: created.hotel_id,
          bookingId: created.booking_id,
          guestName: created.guest_name,
          rating: Number(created.rating),
          comment: created.comment,
          isVerified: Boolean(created.is_verified),
          createdAt: created.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/reviews error:', err);
    return NextResponse.json({ error: 'Failed to submit verified review.' }, { status: 500 });
  }
}
