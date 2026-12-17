import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { searchAvailableHotels } from '@/lib/guestSearch';

export async function GET(req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const url = new URL(req.url);
    const checkIn = url.searchParams.get('checkIn');
    const checkOut = url.searchParams.get('checkOut');
    const guests = Number(url.searchParams.get('guests') || 2);

    const supabase = getSupabaseAdmin();
    const { data: destination, error } = await supabase
      .from('destinations')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (error) throw error;
    if (!destination) {
      return NextResponse.json({ error: 'Destination not found.' }, { status: 404 });
    }

    const searchResult = await searchAvailableHotels({
      destinationQuery: destination.slug,
      checkIn,
      checkOut,
      guests,
    });

    return NextResponse.json({
      status: 'success',
      destination: {
        id: destination.id,
        name: destination.name,
        slug: destination.slug,
        country: destination.country,
        category: destination.category,
        description: destination.description ?? null,
        descriptionEn: destination.description_en ?? null,
        imageUrl: destination.image_url ?? null,
        centerLat: Number(destination.center_lat),
        centerLng: Number(destination.center_lng),
      },
      activeHotelCount: searchResult.hotels.length,
      checkIn: searchResult.checkIn,
      checkOut: searchResult.checkOut,
      nightsCount: searchResult.nightsCount,
      guests: searchResult.guests,
      hotels: searchResult.hotels,
      activeDestinations: searchResult.activeDestinations,
      alternativeDates: searchResult.alternativeDates,
    });
  } catch (err) {
    console.error('GET /api/destinations/[slug] error:', err);
    return NextResponse.json({ error: 'Failed to load destination details.' }, { status: 500 });
  }
}
