import { getSupabaseAdmin } from './supabase';
import { expireStalePendingBookings, INVENTORY_HOLDING_STATUSES } from './bookingExpiry';
import { calculateDistanceKm, formatDistanceLabel } from './geo';
import type { ExtractedHotelSummary } from './rag';

export interface ActiveDestinationSummary {
  id: number;
  name: string;
  slug: string;
  country: string;
  category: string;
  description: string | null;
  descriptionEn: string | null;
  imageUrl: string | null;
  centerLat: number;
  centerLng: number;
  activeHotelCount: number;
  minNightlyRate: number | null;
}

export interface RoomStayQuote {
  id: number;
  hotelId: number;
  name: string;
  slug: string;
  category: string;
  basePricePerNight: number;
  nightlyRates: { date: string; rate: number }[];
  avgNightlyRate: number;
  nights: number;
  roomSubtotal: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  capacity: number;
  sizeSqm: number;
  bedType: string;
  totalUnits: number;
  minAvailableUnits: number;
  facilities: string[];
  photos: string[];
  description: string | null;
  available: boolean;
}

export interface SearchHotelCard {
  id: number;
  name: string;
  slug: string;
  destinationId: number;
  destinationSlug: string;
  destinationName: string;
  destinationCountry: string;
  destinationCenterLat: number;
  destinationCenterLng: number;
  lat: number | null;
  lng: number | null;
  distanceKm: number | null;
  distanceLabelEn: string;
  distanceLabelId: string;
  address: string | null;
  tagline: string | null;
  description: string | null;
  descriptionEn: string | null;
  imageUrl: string | null;
  photos: string[];
  checkInTime: string | null;
  checkOutTime: string | null;
  cancellationPolicy: string | null;
  freeCancellation: boolean;
  amenities: string[];
  lowestNightlyRate: number;
  lowestTotalAmount: number;
  availableRoomCount: number;
  averageRating?: number | null;
  reviewCount?: number;
  matchingRooms: RoomStayQuote[];
}

export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

export function normalizeStayDates(rawCheckIn?: string | null, rawCheckOut?: string | null): {
  checkIn: string;
  checkOut: string;
  nights: string[];
} {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const defaultIn = addDaysYmd(todayYmd(), 1);
  const checkIn = rawCheckIn && dateRegex.test(rawCheckIn) ? rawCheckIn : defaultIn;
  let checkOut = rawCheckOut && dateRegex.test(rawCheckOut) ? rawCheckOut : addDaysYmd(checkIn, 2);

  if (checkOut <= checkIn) {
    checkOut = addDaysYmd(checkIn, 1);
  }

  const nights: string[] = [];
  let cursor = checkIn;
  while (cursor < checkOut && nights.length < 30) {
    nights.push(cursor);
    cursor = addDaysYmd(cursor, 1);
  }

  if (nights.length === 0) {
    nights.push(checkIn);
    checkOut = addDaysYmd(checkIn, 1);
  }

  return { checkIn, checkOut, nights };
}

export function isFreeCancellationPolicy(policyText?: string | null): boolean {
  if (!policyText) return false;
  const text = policyText.trim();
  if (!text) return false;
  if (/non[-\s]?refundable|tidak\s*dapat\s*dikembalikan|no\s*refund/i.test(text)) {
    return false;
  }
  return /free\s*cancel|gratis\s*pembatal|bebas\s*batal|pembatalan\s*gratis|refundable/i.test(text);
}

export function evaluateRoomForStay(
  room: {
    id: number;
    hotel_id: number;
    name: string;
    slug: string;
    category: string;
    price_per_night: number | string;
    tax_percent: number;
    capacity: number;
    size_sqm: number;
    bed_type: string;
    total_units: number;
    is_available: boolean;
    facilities: unknown;
    photos: unknown;
    description: string | null;
  },
  ratesForRoom: {
    date: string;
    price_override: number | string | null;
    is_closed: boolean;
    min_stay: number;
    ota_blocked_units?: number | null;
  }[],
  bookingsForHotel: {
    room_id: number | null;
    room_type: string;
    check_in_date: string;
    check_out_date: string;
    inventory_decremented?: boolean | null;
  }[],
  nights: string[]
): RoomStayQuote {
  const basePrice = Number(room.price_per_night) || 0;
  const rateByDate = new Map(ratesForRoom.map((r) => [String(r.date).slice(0, 10), r]));

  const matchingBookings = bookingsForHotel.filter(
    (b) =>
      !b.inventory_decremented &&
      (b.room_id === room.id || (b.room_id === null && b.room_type === room.name))
  );

  let isClosedAnyNight = false;
  let minStayBlocked = false;
  let minAvailableUnits = Number(room.total_units) || 0;
  const nightlyRates: { date: string; rate: number }[] = [];

  for (const night of nights) {
    const rateRow = rateByDate.get(night);
    if (rateRow?.is_closed) {
      isClosedAnyNight = true;
    }
    if (rateRow?.min_stay && nights.length < Number(rateRow.min_stay)) {
      minStayBlocked = true;
    }
    const effectiveRate =
      rateRow && rateRow.price_override !== null && rateRow.price_override !== undefined
        ? Number(rateRow.price_override)
        : basePrice;

    const occupiedCount = matchingBookings.filter((b) => {
      const bIn = String(b.check_in_date).slice(0, 10);
      const bOut = String(b.check_out_date).slice(0, 10);
      return bIn <= night && bOut > night;
    }).length;

    const otaBlocked = Number(rateRow?.ota_blocked_units || 0);
    const availableTonight = Math.max(0, (Number(room.total_units) || 0) - occupiedCount - otaBlocked);
    if (availableTonight < minAvailableUnits) {
      minAvailableUnits = availableTonight;
    }

    nightlyRates.push({ date: night, rate: effectiveRate });
  }

  const roomSubtotal = nightlyRates.reduce((acc, item) => acc + item.rate, 0);
  const avgNightlyRate = nights.length > 0 ? Math.round(roomSubtotal / nights.length) : basePrice;
  const taxPercent = Number(room.tax_percent) || 21;
  const taxAmount = Math.round((roomSubtotal * taxPercent) / 100);
  const totalAmount = roomSubtotal + taxAmount;
  const available = Boolean(room.is_available) && !isClosedAnyNight && !minStayBlocked && minAvailableUnits >= 1;

  return {
    id: room.id,
    hotelId: room.hotel_id,
    name: room.name,
    slug: room.slug,
    category: room.category,
    basePricePerNight: basePrice,
    nightlyRates,
    avgNightlyRate,
    nights: nights.length,
    roomSubtotal,
    taxPercent,
    taxAmount,
    totalAmount,
    capacity: Number(room.capacity) || 2,
    sizeSqm: Number(room.size_sqm) || 32,
    bedType: room.bed_type || '1 King Bed',
    totalUnits: Number(room.total_units) || 0,
    minAvailableUnits,
    facilities: Array.isArray(room.facilities) ? room.facilities.map(String) : [],
    photos: Array.isArray(room.photos) ? room.photos.map(String) : [],
    description: room.description ?? null,
    available,
  };
}

/**
 * Returns destinations that have at least one `active` partner hotel.
 */
export async function getActiveDestinations(): Promise<ActiveDestinationSummary[]> {
  const supabase = getSupabaseAdmin();

  const [destsRes, hotelsRes, roomsRes] = await Promise.all([
    supabase.from('destinations').select('*').order('name', { ascending: true }),
    supabase.from('hotels').select('id, destination_id').eq('status', 'active'),
    supabase.from('rooms').select('hotel_id, price_per_night').eq('is_available', true),
  ]);

  if (destsRes.error) throw destsRes.error;
  if (hotelsRes.error) throw hotelsRes.error;

  const activeHotels = hotelsRes.data || [];
  const hotelCountByDest = new Map<number, number>();
  const destByHotel = new Map<number, number>();
  for (const h of activeHotels) {
    hotelCountByDest.set(h.destination_id, (hotelCountByDest.get(h.destination_id) || 0) + 1);
    destByHotel.set(h.id, h.destination_id);
  }

  const minRateByDest = new Map<number, number>();
  for (const r of roomsRes.data || []) {
    const destId = destByHotel.get(r.hotel_id);
    if (!destId) continue;
    const price = Number(r.price_per_night);
    if (!Number.isFinite(price) || price <= 0) continue;
    const prev = minRateByDest.get(destId);
    if (prev === undefined || price < prev) {
      minRateByDest.set(destId, price);
    }
  }

  return (destsRes.data || [])
    .filter((d) => (hotelCountByDest.get(d.id) || 0) >= 1)
    .map((d) => ({
      id: d.id,
      name: d.name,
      slug: d.slug,
      country: d.country,
      category: d.category,
      description: d.description ?? null,
      descriptionEn: d.description_en ?? null,
      imageUrl: d.image_url ?? null,
      centerLat: Number(d.center_lat),
      centerLng: Number(d.center_lng),
      activeHotelCount: hotelCountByDest.get(d.id) || 0,
      minNightlyRate: minRateByDest.get(d.id) ?? null,
    }));
}

export async function searchAvailableHotels(options: {
  destinationQuery?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  guests?: number;
  minPrice?: number | null;
  maxPrice?: number | null;
  amenities?: string[];
  freeCancellation?: boolean;
}) {
  await expireStalePendingBookings();

  const supabase = getSupabaseAdmin();
  const { checkIn, checkOut, nights } = normalizeStayDates(options.checkIn, options.checkOut);
  const guests = Math.max(1, Number(options.guests) || 2);
  const rawDest = (options.destinationQuery || '').trim().toLowerCase();

  const [destsRes, hotelsRes, activeDestinations] = await Promise.all([
    supabase.from('destinations').select('*').order('name', { ascending: true }),
    supabase.from('hotels').select('*').eq('status', 'active').order('id', { ascending: true }),
    getActiveDestinations(),
  ]);

  if (destsRes.error) throw destsRes.error;
  if (hotelsRes.error) throw hotelsRes.error;

  const allDestinations = destsRes.data || [];
  const destMap = new Map(allDestinations.map((d) => [d.id, d]));

  let selectedDestination = null;
  if (rawDest && rawDest !== 'all') {
    selectedDestination =
      allDestinations.find(
        (d) =>
          d.slug.toLowerCase() === rawDest ||
          d.name.toLowerCase() === rawDest ||
          d.name.toLowerCase().includes(rawDest) ||
          d.slug.toLowerCase().includes(rawDest)
      ) || null;
  }

  let candidateHotels = hotelsRes.data || [];
  if (rawDest && rawDest !== 'all') {
    if (selectedDestination) {
      candidateHotels = candidateHotels.filter((h) => h.destination_id === selectedDestination.id);
    } else {
      candidateHotels = candidateHotels.filter((h) => h.name.toLowerCase().includes(rawDest));
    }
  }

  if (candidateHotels.length === 0) {
    return {
      checkIn,
      checkOut,
      nightsCount: nights.length,
      guests,
      selectedDestination: selectedDestination
        ? {
            id: selectedDestination.id,
            name: selectedDestination.name,
            slug: selectedDestination.slug,
            country: selectedDestination.country,
            description: selectedDestination.description,
            descriptionEn: selectedDestination.description_en,
            imageUrl: selectedDestination.image_url,
            centerLat: Number(selectedDestination.center_lat),
            centerLng: Number(selectedDestination.center_lng),
          }
        : null,
      hotels: [] as SearchHotelCard[],
      availableAmenities: [] as string[],
      activeDestinations,
      alternativeDates: [
        { checkIn: addDaysYmd(checkIn, 3), checkOut: addDaysYmd(checkIn, 3 + nights.length) },
        { checkIn: addDaysYmd(checkIn, 7), checkOut: addDaysYmd(checkIn, 7 + nights.length) },
      ],
    };
  }

  const hotelIds = candidateHotels.map((h) => h.id);
  const [roomsRes, ratesRes, bookingsRes, profilesRes, docsRes, reviewsRes] = await Promise.all([
    supabase
      .from('rooms')
      .select('*')
      .in('hotel_id', hotelIds)
      .eq('is_available', true)
      .gte('capacity', guests)
      .order('price_per_night', { ascending: true }),
    supabase
      .from('room_rates')
      .select('hotel_id, room_id, date, price_override, is_closed, min_stay, ota_blocked_units')
      .in('hotel_id', hotelIds)
      .gte('date', checkIn)
      .lt('date', checkOut),
    supabase
      .from('guest_bookings')
      .select('hotel_id, room_id, room_type, check_in_date, check_out_date, status, payment_expires_at, inventory_decremented')
      .in('hotel_id', hotelIds)
      .in('status', [...INVENTORY_HOLDING_STATUSES])
      .lt('check_in_date', checkOut)
      .gt('check_out_date', checkIn),
    supabase.from('hotel_profiles').select('*').in('hotel_id', hotelIds),
    supabase
      .from('hotel_documents')
      .select('hotel_id, extracted_summary')
      .in('hotel_id', hotelIds)
      .eq('status', 'approved')
      .eq('is_live', true),
    supabase
      .from('reviews')
      .select('hotel_id, rating')
      .in('hotel_id', hotelIds),
  ]);

  const rooms = roomsRes.data || [];
  const rates = ratesRes.data || [];
  const bookings = bookingsRes.data || [];
  const profileByHotel = new Map((profilesRes.data || []).map((p) => [p.hotel_id, p]));
  const summaryByHotel = new Map<number, ExtractedHotelSummary>(
    (docsRes.data || []).map((d) => [d.hotel_id, (d.extracted_summary || {}) as ExtractedHotelSummary])
  );

  const ratingStatsByHotel = new Map<number, { sum: number; count: number }>();
  for (const rev of reviewsRes.data || []) {
    const prev = ratingStatsByHotel.get(rev.hotel_id) || { sum: 0, count: 0 };
    prev.sum += Number(rev.rating) || 0;
    prev.count += 1;
    ratingStatsByHotel.set(rev.hotel_id, prev);
  }

  const amenityFacetSet = new Set<string>();
  const builtCards: SearchHotelCard[] = [];

  for (const hotel of candidateHotels) {
    const dest = destMap.get(hotel.destination_id);
    if (!dest) continue;

    const hotelRooms = rooms.filter((r) => r.hotel_id === hotel.id);
    const hotelBookings = bookings.filter((b) => b.hotel_id === hotel.id);

    const quotes = hotelRooms
      .map((room) =>
        evaluateRoomForStay(
          room,
          rates.filter((rt) => rt.room_id === room.id),
          hotelBookings,
          nights
        )
      )
      .filter((q) => q.available)
      .sort((a, b) => a.avgNightlyRate - b.avgNightlyRate);

    if (quotes.length === 0) {
      continue;
    }

    const profile = profileByHotel.get(hotel.id);
    const pdfSummary = summaryByHotel.get(hotel.id);

    const pdfAmenities = Array.isArray(pdfSummary?.amenities) ? pdfSummary.amenities.map(String) : [];
    const profileAmenities = Array.isArray(profile?.amenities) ? profile.amenities.map(String) : [];
    const mergedAmenities = Array.from(new Set([...pdfAmenities, ...profileAmenities])).filter(Boolean);
    for (const am of mergedAmenities) {
      amenityFacetSet.add(am);
    }

    const cancellationPolicy =
      pdfSummary?.cancellationPolicy || profile?.cancellation_policy || null;
    const freeCancellation = isFreeCancellationPolicy(cancellationPolicy);

    const profilePhotos = Array.isArray(profile?.photos) ? profile.photos.map(String) : [];
    const photos = Array.from(
      new Set([...(hotel.image_url ? [hotel.image_url] : []), ...profilePhotos])
    );

    const distanceKm = calculateDistanceKm(
      hotel.lat ?? null,
      hotel.lng ?? null,
      Number(dest.center_lat),
      Number(dest.center_lng)
    );

    builtCards.push({
      id: hotel.id,
      name: hotel.name,
      slug: hotel.slug,
      destinationId: dest.id,
      destinationSlug: dest.slug,
      destinationName: dest.name,
      destinationCountry: dest.country,
      destinationCenterLat: Number(dest.center_lat),
      destinationCenterLng: Number(dest.center_lng),
      lat: hotel.lat ?? null,
      lng: hotel.lng ?? null,
      distanceKm,
      distanceLabelEn: formatDistanceLabel(distanceKm, dest.name, 'en'),
      distanceLabelId: formatDistanceLabel(distanceKm, dest.name, 'id'),
      address: hotel.address ?? null,
      tagline: pdfSummary?.tagline || profile?.tagline || null,
      description: pdfSummary?.description || profile?.description || hotel.description || null,
      descriptionEn: profile?.description_en || hotel.description_en || null,
      imageUrl: photos[0] || hotel.image_url || null,
      photos,
      checkInTime: pdfSummary?.checkInTime || profile?.check_in_time || '14:00',
      checkOutTime: pdfSummary?.checkOutTime || profile?.check_out_time || '12:00',
      cancellationPolicy,
      freeCancellation,
      amenities: mergedAmenities,
      lowestNightlyRate: quotes[0].avgNightlyRate,
      lowestTotalAmount: quotes[0].totalAmount,
      availableRoomCount: quotes.length,
      averageRating: (() => {
        const st = ratingStatsByHotel.get(hotel.id);
        return st && st.count > 0 ? Math.round((st.sum / st.count) * 10) / 10 : null;
      })(),
      reviewCount: ratingStatsByHotel.get(hotel.id)?.count || 0,
      matchingRooms: quotes,
    });
  }

  // Apply guest-selected PDF & price filters
  const minPrice = options.minPrice && options.minPrice > 0 ? options.minPrice : null;
  const maxPrice = options.maxPrice && options.maxPrice > 0 ? options.maxPrice : null;
  const requiredAmenities = (options.amenities || [])
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);

  const filteredHotels = builtCards.filter((h) => {
    if (minPrice !== null && h.lowestNightlyRate < minPrice) return false;
    if (maxPrice !== null && h.lowestNightlyRate > maxPrice) return false;
    if (options.freeCancellation && !h.freeCancellation) return false;
    if (requiredAmenities.length > 0) {
      const hotelAmenitiesLower = h.amenities.map((a) => a.toLowerCase());
      const hasAll = requiredAmenities.every((reqAm) =>
        hotelAmenitiesLower.some((ha) => ha.includes(reqAm))
      );
      if (!hasAll) return false;
    }
    return true;
  });

  return {
    checkIn,
    checkOut,
    nightsCount: nights.length,
    guests,
    selectedDestination: selectedDestination
      ? {
          id: selectedDestination.id,
          name: selectedDestination.name,
          slug: selectedDestination.slug,
          country: selectedDestination.country,
          description: selectedDestination.description,
          descriptionEn: selectedDestination.description_en,
          imageUrl: selectedDestination.image_url,
          centerLat: Number(selectedDestination.center_lat),
          centerLng: Number(selectedDestination.center_lng),
        }
      : null,
    hotels: filteredHotels,
    availableAmenities: Array.from(amenityFacetSet),
    activeDestinations,
    alternativeDates: [
      { checkIn: addDaysYmd(checkIn, 3), checkOut: addDaysYmd(checkIn, 3 + nights.length) },
      { checkIn: addDaysYmd(checkIn, 7), checkOut: addDaysYmd(checkIn, 7 + nights.length) },
    ],
  };
}
