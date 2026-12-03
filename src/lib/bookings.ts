import { getSupabaseAdmin } from './supabase';

export interface UserBookingSummary {
  id: number;
  bookingCode: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string | null;
  roomType: string;
  checkInDate: Date;
  checkOutDate: Date;
  guestCount: number;
  specialRequests: string | null;
  status: string;
  createdAt: Date;
}

export interface SerializedBooking {
  id: number;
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
  specialRequests: string | null;
  status: string;
  statusLabel: string;
  createdAt: string;
}

export function formatBookingStatusLabel(status: string, locale: 'id' | 'en' = 'id'): string {
  const normalized = status.toLowerCase();
  if (locale === 'en') {
    switch (normalized) {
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
    case 'confirmed':
      return 'Terkonfirmasi';
    case 'checked_in':
      return 'Sedang Check-in';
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
    specialRequests: b.specialRequests,
    status: b.status,
    statusLabel: formatBookingStatusLabel(b.status, locale),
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
      'id, booking_code, guest_name, guest_phone, guest_email, room_type, check_in_date, check_out_date, guest_count, special_requests, status, created_at'
    )
    .or(orFilters.join(','))
    .order('created_at', { ascending: false });

  if (options.excludeCancelled) {
    query = query.neq('status', 'cancelled');
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data || []).map((row) => ({
    id: row.id,
    bookingCode: row.booking_code,
    guestName: row.guest_name,
    guestPhone: row.guest_phone,
    guestEmail: row.guest_email,
    roomType: row.room_type,
    checkInDate: new Date(row.check_in_date),
    checkOutDate: new Date(row.check_out_date),
    guestCount: row.guest_count,
    specialRequests: row.special_requests,
    status: row.status,
    createdAt: new Date(row.created_at),
  }));
}
