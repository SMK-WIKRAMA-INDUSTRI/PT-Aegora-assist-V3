import { getSupabaseAdmin } from './supabase';
import { expireStalePendingBookings } from './bookingExpiry';

export type BookingCategory = 'upcoming' | 'in_stay' | 'completed' | 'cancelled';

export interface UserBookingSummary {
  id: number;
  hotelId: number;
  roomId: number | null;
  hotelName?: string | null;
  hotelSlug?: string | null;
  hotelImageUrl?: string | null;
  destinationName?: string | null;
  bookingCode: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string | null;
  roomType: string;
  checkInDate: Date;
  checkOutDate: Date;
  guestCount: number;
  nights: number;
  nightlyRate: number;
  roomSubtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  specialRequests: string | null;
  status: string;
  paymentExpiresAt: Date | null;
  paidAt: Date | null;
  createdAt: Date;
}

export interface SerializedBooking {
  id: number;
  hotelId: number;
  roomId: number | null;
  hotelName: string | null;
  hotelSlug: string | null;
  hotelImageUrl: string | null;
  destinationName: string | null;
  bookingCode: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string | null;
  roomType: string;
  checkInDate: string;
  checkOutDate: string;
  checkInFormatted: string;
  checkOutFormatted: string;
  guestCount: number;
  nights: number;
  nightlyRate: number;
  roomSubtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  specialRequests: string | null;
  status: string;
  statusLabel: string;
  category: BookingCategory;
  paymentExpiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

export function categorizeBooking(
  status: string,
  checkInDate: Date,
  checkOutDate: Date
): BookingCategory {
  const s = status.toLowerCase();
  if (s === 'cancelled' || s === 'expired') return 'cancelled';
  if (s === 'completed') return 'completed';
  if (s === 'checked_in') return 'in_stay';

  const todayStr = new Date().toISOString().slice(0, 10);
  const inStr = checkInDate.toISOString().slice(0, 10);
  const outStr = checkOutDate.toISOString().slice(0, 10);

  if (s === 'confirmed' && inStr <= todayStr && outStr > todayStr) {
    return 'in_stay';
  }
  if (s === 'confirmed' && outStr <= todayStr) {
    return 'completed';
  }
  return 'upcoming';
}

export function formatBookingStatusLabel(status: string, locale: 'id' | 'en' = 'id'): string {
  const normalized = status.toLowerCase();
  if (locale === 'en') {
    switch (normalized) {
      case 'pending_payment':
        return 'Pending Payment (15m Hold)';
      case 'expired':
        return 'Expired';
      case 'confirmed':
        return 'Confirmed';
      case 'checked_in':
        return 'Checked In';
      case 'completed':
        return 'Completed';
      case 'cancelled':
        return 'Cancelled';
      default:
        return 'Pending Hotel Confirmation';
    }
  }
  switch (normalized) {
    case 'pending_payment':
      return 'Menunggu Pembayaran (Hold 15 Menit)';
    case 'expired':
      return 'Kedaluwarsa';
    case 'confirmed':
      return 'Terkonfirmasi';
    case 'checked_in':
      return 'Sedang Menginap';
    case 'completed':
      return 'Selesai';
    case 'cancelled':
      return 'Dibatalkan';
    default:
      return 'Menunggu Konfirmasi Hotel';
  }
}

export function serializeBooking(b: UserBookingSummary, locale: 'id' | 'en' = 'id'): SerializedBooking {
  const fmt = (d: Date) =>
    d.toLocaleDateString(locale === 'en' ? 'en-US' : 'id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  return {
    id: b.id,
    hotelId: b.hotelId,
    roomId: b.roomId,
    hotelName: b.hotelName ?? null,
    hotelSlug: b.hotelSlug ?? null,
    hotelImageUrl: b.hotelImageUrl ?? null,
    destinationName: b.destinationName ?? null,
    bookingCode: b.bookingCode,
    guestName: b.guestName,
    guestPhone: b.guestPhone,
    guestEmail: b.guestEmail,
    roomType: b.roomType,
    checkInDate: b.checkInDate.toISOString(),
    checkOutDate: b.checkOutDate.toISOString(),
    checkInFormatted: fmt(b.checkInDate),
    checkOutFormatted: fmt(b.checkOutDate),
    guestCount: b.guestCount,
    nights: b.nights,
    nightlyRate: b.nightlyRate,
    roomSubtotal: b.roomSubtotal,
    taxAmount: b.taxAmount,
    totalAmount: b.totalAmount,
    currency: b.currency,
    specialRequests: b.specialRequests,
    status: b.status,
    statusLabel: formatBookingStatusLabel(b.status, locale),
    category: categorizeBooking(b.status, b.checkInDate, b.checkOutDate),
    paymentExpiresAt: b.paymentExpiresAt ? b.paymentExpiresAt.toISOString() : null,
    paidAt: b.paidAt ? b.paidAt.toISOString() : null,
    createdAt: b.createdAt.toISOString(),
  };
}

/**
 * Fetch all bookings associated with a user account (by userId, email, or any of their chat sessions).
 */
export async function getBookingsForUser(
  user: { id: number; email: string },
  options: { excludeCancelled?: boolean } = {}
): Promise<UserBookingSummary[]> {
  await expireStalePendingBookings();
  const supabase = getSupabaseAdmin();

  const { data: userConvs } = await supabase
    .from('conversations')
    .select('session_id')
    .eq('user_id', user.id);

  const sessionIds = (userConvs || [])
    .map((c) => c.session_id)
    .filter((sid): sid is string => Boolean(sid));

  const normalizedEmail = user.email.trim().toLowerCase();
  const orFilters = [`user_id.eq.${user.id}`, `guest_email.ilike.${normalizedEmail}`];
  if (sessionIds.length > 0) {
    const quotedIds = sessionIds.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
    orFilters.push(`session_id.in.(${quotedIds})`);
  }

  let query = supabase
    .from('guest_bookings')
    .select(
      'id, hotel_id, room_id, booking_code, guest_name, guest_phone, guest_email, room_type, check_in_date, check_out_date, guest_count, nights, nightly_rate, room_subtotal, tax_amount, total_amount, currency, special_requests, status, payment_expires_at, paid_at, created_at'
    )
    .or(orFilters.join(','))
    .order('created_at', { ascending: false });

  if (options.excludeCancelled) {
    query = query.not('status', 'in', '("cancelled","expired")');
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const rows = data || [];
  const hotelIds = Array.from(new Set(rows.map((r) => r.hotel_id).filter(Boolean)));
  const hotelMap = new Map<
    number,
    { name: string; slug: string; image_url: string | null; destination_id: number }
  >();
  const destMap = new Map<number, string>();

  if (hotelIds.length > 0) {
    const [hotelsRes, destsRes] = await Promise.all([
      supabase.from('hotels').select('id, name, slug, image_url, destination_id').in('id', hotelIds),
      supabase.from('destinations').select('id, name'),
    ]);
    for (const d of destsRes.data || []) {
      destMap.set(d.id, d.name);
    }
    for (const h of hotelsRes.data || []) {
      hotelMap.set(h.id, h);
    }
  }

  return rows.map((row) => {
    const hotel = hotelMap.get(row.hotel_id);
    return {
      id: row.id,
      hotelId: row.hotel_id,
      roomId: row.room_id ?? null,
      hotelName: hotel?.name ?? null,
      hotelSlug: hotel?.slug ?? null,
      hotelImageUrl: hotel?.image_url ?? null,
      destinationName: hotel ? destMap.get(hotel.destination_id) ?? null : null,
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
    };
  });
}
