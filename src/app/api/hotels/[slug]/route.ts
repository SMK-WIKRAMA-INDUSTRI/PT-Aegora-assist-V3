import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { expireStalePendingBookings, INVENTORY_HOLDING_STATUSES } from '@/lib/bookingExpiry';
import { calculateDistanceKm, formatDistanceLabel } from '@/lib/geo';
import { evaluateRoomForStay, isFreeCancellationPolicy, normalizeStayDates } from '@/lib/guestSearch';
import type { ExtractedHotelSummary } from '@/lib/rag';

export async function GET(req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    await expireStalePendingBookings();

    const { slug } = await context.params;
    const url = new URL(req.url);
    const { checkIn, checkOut, nights } = normalizeStayDates(
      url.searchParams.get('checkIn'),
      url.searchParams.get('checkOut')
    );

    const supabase = getSupabaseAdmin();
    const { data: hotel, error } = await supabase
      .from('hotels')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'active')
      .maybeSingle();

    if (error) throw error;
    if (!hotel) {
      return NextResponse.json({ error: 'Hotel not found or currently inactive.' }, { status: 404 });
    }

    const [destRes, profileRes, docRes, roomsRes, ratesRes, bookingsRes, servicesRes, knowledgeRes, reviewsRes] =
      await Promise.all([
        supabase.from('destinations').select('*').eq('id', hotel.destination_id).single(),
        supabase.from('hotel_profiles').select('*').eq('hotel_id', hotel.id).maybeSingle(),
        supabase
          .from('hotel_documents')
          .select('extracted_summary')
          .eq('hotel_id', hotel.id)
          .eq('status', 'approved')
          .eq('is_live', true)
          .maybeSingle(),
        supabase.from('rooms').select('*').eq('hotel_id', hotel.id).order('price_per_night', { ascending: true }),
        supabase
          .from('room_rates')
          .select('room_id, date, price_override, is_closed, min_stay, ota_blocked_units')
          .eq('hotel_id', hotel.id)
          .gte('date', checkIn)
          .lt('date', checkOut),
        supabase
          .from('guest_bookings')
          .select('room_id, room_type, check_in_date, check_out_date, status, inventory_decremented')
          .eq('hotel_id', hotel.id)
          .in('status', [...INVENTORY_HOLDING_STATUSES])
          .lt('check_in_date', checkOut)
          .gt('check_out_date', checkIn),
        supabase
          .from('services')
          .select('id, category, name, description, price, operating_hours, location')
          .eq('hotel_id', hotel.id)
          .eq('is_active', true)
          .order('id', { ascending: true }),
        supabase
          .from('hotel_knowledge')
          .select('id, category, title, content, content_en, location, operating_hours, extra_fee')
          .eq('hotel_id', hotel.id)
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
        supabase
          .from('reviews')
          .select('id, guest_name, rating, comment, is_verified, created_at')
          .eq('hotel_id', hotel.id)
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

    const dest = destRes.data;
    const profile = profileRes.data;
    const pdfSummary = (docRes.data?.extracted_summary || {}) as ExtractedHotelSummary;

    const distanceKm = dest
      ? calculateDistanceKm(hotel.lat, hotel.lng, Number(dest.center_lat), Number(dest.center_lng))
      : null;

    const pdfAmenities = Array.isArray(pdfSummary.amenities) ? pdfSummary.amenities.map(String) : [];
    const profileAmenities = Array.isArray(profile?.amenities) ? profile.amenities.map(String) : [];
    const amenities = Array.from(new Set([...pdfAmenities, ...profileAmenities])).filter(Boolean);
    const cancellationPolicy = pdfSummary.cancellationPolicy || profile?.cancellation_policy || null;
    const profilePhotos = Array.isArray(profile?.photos) ? profile.photos.map(String) : [];
    const photos = Array.from(new Set([...(hotel.image_url ? [hotel.image_url] : []), ...profilePhotos]));

    const rates = ratesRes.data || [];
    const bookings = bookingsRes.data || [];
    const rooms = (roomsRes.data || []).map((room) =>
      evaluateRoomForStay(
        room,
        rates.filter((rt) => rt.room_id === room.id),
        bookings,
        nights
      )
    );

    return NextResponse.json({
      status: 'success',
      checkIn,
      checkOut,
      nightsCount: nights.length,
      hotel: {
        id: hotel.id,
        name: hotel.name,
        slug: hotel.slug,
        address: hotel.address,
        contactEmail: hotel.contact_email,
        contactPhone: hotel.contact_phone,
        lat: hotel.lat,
        lng: hotel.lng,
        tagline: pdfSummary.tagline || profile?.tagline || null,
        description: pdfSummary.description || profile?.description || hotel.description || null,
        descriptionEn: profile?.description_en || hotel.description_en || null,
        checkInTime: pdfSummary.checkInTime || profile?.check_in_time || '14:00',
        checkOutTime: pdfSummary.checkOutTime || profile?.check_out_time || '12:00',
        cancellationPolicy,
        freeCancellation: isFreeCancellationPolicy(cancellationPolicy),
        amenities,
        photos,
        distanceKm,
        distanceLabelEn: dest ? formatDistanceLabel(distanceKm, dest.name, 'en') : '',
        distanceLabelId: dest ? formatDistanceLabel(distanceKm, dest.name, 'id') : '',
        averageRating: (() => {
          const list = reviewsRes.data || [];
          if (list.length === 0) return null;
          return Math.round((list.reduce((s, r) => s + Number(r.rating || 0), 0) / list.length) * 10) / 10;
        })(),
        reviewCount: (reviewsRes.data || []).length,
        destination: dest
          ? {
              id: dest.id,
              name: dest.name,
              slug: dest.slug,
              country: dest.country,
              centerLat: Number(dest.center_lat),
              centerLng: Number(dest.center_lng),
            }
          : null,
      },
      rooms,
      experiences: (servicesRes.data || []).map((s) => ({
        id: s.id,
        category: s.category,
        name: s.name,
        description: s.description,
        price: Number(s.price) || 0,
        operatingHours: s.operating_hours,
        location: s.location,
      })),
      knowledge: knowledgeRes.data || [],
      reviews: (reviewsRes.data || []).map((r) => ({
        id: r.id,
        guestName: r.guest_name,
        rating: Number(r.rating),
        comment: r.comment,
        isVerified: Boolean(r.is_verified),
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error('GET /api/hotels/[slug] error:', err);
    return NextResponse.json({ error: 'Failed to load hotel details.' }, { status: 500 });
  }
}
