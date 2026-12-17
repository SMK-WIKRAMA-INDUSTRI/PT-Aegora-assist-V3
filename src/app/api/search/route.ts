import { NextResponse } from 'next/server';
import { searchAvailableHotels } from '@/lib/guestSearch';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const destination = url.searchParams.get('destination');
    const checkIn = url.searchParams.get('checkIn');
    const checkOut = url.searchParams.get('checkOut');
    const guests = Number(url.searchParams.get('guests') || 2);
    const minPriceRaw = url.searchParams.get('minPrice');
    const maxPriceRaw = url.searchParams.get('maxPrice');
    const amenitiesRaw = url.searchParams.get('amenities');
    const freeCancellationRaw = url.searchParams.get('freeCancellation');

    const result = await searchAvailableHotels({
      destinationQuery: destination,
      checkIn,
      checkOut,
      guests,
      minPrice: minPriceRaw ? Number(minPriceRaw) : null,
      maxPrice: maxPriceRaw ? Number(maxPriceRaw) : null,
      amenities: amenitiesRaw
        ? amenitiesRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      freeCancellation: freeCancellationRaw === 'true' || freeCancellationRaw === '1',
    });

    return NextResponse.json({
      status: 'success',
      ...result,
    });
  } catch (err) {
    console.error('GET /api/search error:', err);
    return NextResponse.json({ error: 'Failed to search partner hotels.' }, { status: 500 });
  }
}
