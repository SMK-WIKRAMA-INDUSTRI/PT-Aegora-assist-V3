import { getSupabaseAdmin } from './supabase';
import {
  evaluateRoomForStay,
  isFreeCancellationPolicy,
  normalizeStayDates,
  searchAvailableHotels,
} from './guestSearch';
import { INVENTORY_HOLDING_STATUSES } from './bookingExpiry';
import { retrieveHotelChunksScoped } from './rag';
import { formatIDR } from './geo';
import { notifyHotelDevicesForNewTask } from './notifications';

export type ConciergeTier = 'discovery' | 'hotel_view' | 'in_stay';

export interface PendingContextSwitch {
  type: 'destination' | 'hotel';
  targetId: number;
  targetName: string;
  targetSlug: string;
  destinationId?: number | null;
}

export interface ConciergeConversationContext {
  conversationId: number | null;
  sessionId: string | null;
  tier: ConciergeTier;
  destinationId: number | null;
  destinationName: string | null;
  destinationSlug: string | null;
  hotelId: number | null;
  hotelName: string | null;
  hotelSlug: string | null;
  bookingId: number | null;
  bookingCode: string | null;
  roomNumber: string | null;
  guestName: string | null;
  pendingContextSwitch: PendingContextSwitch | null;
}

function randomCode(prefix: string, len = 5): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${out}`;
}

export function normalizePhoneDigits(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return '62' + digits.slice(1);
  }
  return digits;
}

export function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhoneDigits(a);
  const nb = normalizePhoneDigits(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  // Match last 9 digits to accommodate international formatting differences
  const tailA = na.slice(-9);
  const tailB = nb.slice(-9);
  return tailA.length >= 8 && tailA === tailB;
}

/**
 * Resolves the live 3-tier journey state for a conversation (`discovery` -> `hotel_view` -> `in_stay`)
 * strictly from persisted `conversations` (`destination_id`, `hotel_id`, `booking_id`).
 */
export async function resolveConciergeState(
  sessionId?: string | null,
  overrides?: {
    destinationId?: number | null;
    hotelId?: number | null;
    bookingId?: number | null;
  }
): Promise<ConciergeConversationContext> {
  const supabase = getSupabaseAdmin();
  type ConvRow = {
    id: number;
    session_id: string;
    destination_id: number | null;
    hotel_id: number | null;
    booking_id: number | null;
    pending_context_switch: PendingContextSwitch | null;
  };
  let convRow: ConvRow | null = null;

  if (sessionId) {
    const { data } = await supabase
      .from('conversations')
      .select('id, session_id, destination_id, hotel_id, booking_id, pending_context_switch')
      .eq('session_id', sessionId)
      .maybeSingle();
    convRow = (data as ConvRow | null) || null;
  }

  let destinationId = overrides?.destinationId ?? convRow?.destination_id ?? null;
  let hotelId = overrides?.hotelId ?? convRow?.hotel_id ?? null;
  const bookingId = overrides?.bookingId ?? convRow?.booking_id ?? null;

  let bookingCode: string | null = null;
  let roomNumber: string | null = null;
  let guestName: string | null = null;
  let verifiedInStay = false;

  if (bookingId) {
    const { data: booking } = await supabase
      .from('guest_bookings')
      .select('id, hotel_id, booking_code, room_number, guest_name, status')
      .eq('id', bookingId)
      .maybeSingle();

    if (booking && booking.status === 'checked_in') {
      verifiedInStay = true;
      hotelId = booking.hotel_id;
      bookingCode = booking.booking_code;
      roomNumber = booking.room_number || String(301 + (booking.id % 40));
      guestName = booking.guest_name;
    }
  }

  let hotelName: string | null = null;
  let hotelSlug: string | null = null;
  if (hotelId) {
    const { data: hotel } = await supabase
      .from('hotels')
      .select('id, name, slug, destination_id')
      .eq('id', hotelId)
      .maybeSingle();
    if (hotel) {
      hotelName = hotel.name;
      hotelSlug = hotel.slug;
      if (!destinationId) {
        destinationId = hotel.destination_id;
      }
    }
  }

  let destinationName: string | null = null;
  let destinationSlug: string | null = null;
  if (destinationId) {
    const { data: dest } = await supabase
      .from('destinations')
      .select('id, name, slug')
      .eq('id', destinationId)
      .maybeSingle();
    if (dest) {
      destinationName = dest.name;
      destinationSlug = dest.slug;
    }
  }

  const tier: ConciergeTier = verifiedInStay
    ? 'in_stay'
    : hotelId
      ? 'hotel_view'
      : 'discovery';

  return {
    conversationId: convRow?.id ?? null,
    sessionId: convRow?.session_id ?? sessionId ?? null,
    tier,
    destinationId,
    destinationName,
    destinationSlug,
    hotelId,
    hotelName,
    hotelSlug,
    bookingId: verifiedInStay ? bookingId : null,
    bookingCode,
    roomNumber,
    guestName,
    pendingContextSwitch: convRow?.pending_context_switch ?? null,
  };
}

/**
 * Tool 1 (Pre-Stay): `searchHotels` — strictly reuses `/search` availability & PDF filter engine,
 * scoped to the active destination when provided.
 */
export async function toolSearchHotels(params: {
  destinationSlug?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  guests?: number;
  maxPrice?: number | null;
  freeCancellation?: boolean;
}) {
  return searchAvailableHotels({
    destinationQuery: params.destinationSlug || null,
    checkIn: params.checkIn,
    checkOut: params.checkOut,
    guests: params.guests || 2,
    maxPrice: params.maxPrice || null,
    freeCancellation: Boolean(params.freeCancellation),
  });
}

/**
 * Tool 2 (Pre-Stay): `checkAvailability` — strictly scoped to `hotelId`.
 */
export async function toolCheckAvailability(params: {
  hotelId: number;
  checkIn?: string | null;
  checkOut?: string | null;
  guests?: number;
}) {
  const supabase = getSupabaseAdmin();
  const { checkIn, checkOut, nights } = normalizeStayDates(params.checkIn, params.checkOut);
  const guests = Math.max(1, Number(params.guests) || 2);

  const [hotelRes, roomsRes, ratesRes, bookingsRes] = await Promise.all([
    supabase.from('hotels').select('id, name, slug, status').eq('id', params.hotelId).maybeSingle(),
    supabase
      .from('rooms')
      .select('*')
      .eq('hotel_id', params.hotelId)
      .eq('is_available', true)
      .gte('capacity', guests)
      .order('price_per_night', { ascending: true }),
    supabase
      .from('room_rates')
      .select('room_id, date, price_override, is_closed, min_stay')
      .eq('hotel_id', params.hotelId)
      .gte('date', checkIn)
      .lt('date', checkOut),
    supabase
      .from('guest_bookings')
      .select('room_id, room_type, check_in_date, check_out_date, status, inventory_decremented')
      .eq('hotel_id', params.hotelId)
      .in('status', [...INVENTORY_HOLDING_STATUSES])
      .lt('check_in_date', checkOut)
      .gt('check_out_date', checkIn),
  ]);

  const hotel = hotelRes.data;
  if (!hotel || hotel.status !== 'active') {
    return { hotel: null, checkIn, checkOut, nightsCount: nights.length, rooms: [] };
  }

  const rooms = (roomsRes.data || [])
    .map((room) =>
      evaluateRoomForStay(
        room,
        (ratesRes.data || []).filter((rt) => rt.room_id === room.id),
        bookingsRes.data || [],
        nights
      )
    )
    .filter((q) => q.available);

  return {
    hotel,
    checkIn,
    checkOut,
    nightsCount: nights.length,
    rooms,
  };
}

/**
 * Tool 3 (Pre-Stay / Hotel View): `getHotelDetail` — strictly scoped to `hotelId`
 * including system-level isolated `DocumentChunk` retrieval.
 */
export async function toolGetHotelDetail(hotelId: number, query = 'hotel overview facilities rooms policy') {
  const supabase = getSupabaseAdmin();
  const [hotelRes, profileRes, roomsRes, servicesRes, knowledgeRes, chunks] = await Promise.all([
    supabase.from('hotels').select('*').eq('id', hotelId).maybeSingle(),
    supabase.from('hotel_profiles').select('*').eq('hotel_id', hotelId).maybeSingle(),
    supabase
      .from('rooms')
      .select('id, name, slug, category, price_per_night, tax_percent, capacity, size_sqm, bed_type, total_units, facilities, description')
      .eq('hotel_id', hotelId)
      .eq('is_available', true)
      .order('price_per_night', { ascending: true }),
    supabase
      .from('services')
      .select('id, category, name, description, price, operating_hours, location')
      .eq('hotel_id', hotelId)
      .eq('is_active', true)
      .order('id', { ascending: true }),
    supabase
      .from('hotel_knowledge')
      .select('category, title, content, content_en, location, operating_hours')
      .eq('hotel_id', hotelId)
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    retrieveHotelChunksScoped(hotelId, query, 4),
  ]);

  const hotel = hotelRes.data;
  if (!hotel) return null;

  const profile = profileRes.data;
  return {
    hotel: {
      id: hotel.id,
      name: hotel.name,
      slug: hotel.slug,
      address: hotel.address,
      contactPhone: hotel.contact_phone,
      description: profile?.description || hotel.description,
      checkInTime: profile?.check_in_time || '14:00',
      checkOutTime: profile?.check_out_time || '12:00',
      cancellationPolicy: profile?.cancellation_policy || null,
      freeCancellation: isFreeCancellationPolicy(profile?.cancellation_policy),
      amenities: Array.isArray(profile?.amenities) ? profile.amenities.map(String) : [],
    },
    rooms: roomsRes.data || [],
    services: servicesRes.data || [],
    knowledge: knowledgeRes.data || [],
    chunks,
  };
}

/**
 * Tool 4 (Pre-Stay): `createBookingLink` — builds a direct booking hold URL for a verified active room.
 */
export async function toolCreateBookingLink(params: {
  hotelId: number;
  roomId?: number | null;
  checkIn?: string | null;
  checkOut?: string | null;
  guests?: number;
}) {
  const avail = await toolCheckAvailability(params);
  if (!avail.hotel || avail.rooms.length === 0) {
    return null;
  }
  const chosenRoom =
    (params.roomId ? avail.rooms.find((r) => r.id === params.roomId) : null) || avail.rooms[0];

  const qs = new URLSearchParams({
    hotel: avail.hotel.slug,
    roomId: String(chosenRoom.id),
    checkIn: avail.checkIn,
    checkOut: avail.checkOut,
    guests: String(params.guests || 2),
  });

  return {
    url: `/book?${qs.toString()}`,
    hotelName: avail.hotel.name,
    hotelSlug: avail.hotel.slug,
    roomId: chosenRoom.id,
    roomName: chosenRoom.name,
    checkIn: avail.checkIn,
    checkOut: avail.checkOut,
    nights: avail.nightsCount,
    totalAmount: chosenRoom.totalAmount,
  };
}

/**
 * In-Stay Verification: matches `bookingCode` + `WhatsApp` number where booking `status === 'checked_in'`,
 * auto-resolves room number, and binds conversation to Tier 3 (`in_stay`).
 */
export async function verifyInStayBooking(params: {
  bookingCode: string;
  whatsapp: string;
  sessionId?: string | null;
  userId?: number | null;
}) {
  const supabase = getSupabaseAdmin();
  const code = params.bookingCode.trim().toUpperCase();
  const whatsapp = params.whatsapp.trim();

  if (!code || !whatsapp) {
    return { ok: false as const, statusCode: 422, error: 'Booking code and WhatsApp number are required.' };
  }

  const { data: booking, error } = await supabase
    .from('guest_bookings')
    .select('*')
    .eq('booking_code', code)
    .maybeSingle();

  if (error) throw error;
  if (!booking) {
    return { ok: false as const, statusCode: 404, error: 'Booking code not found.' };
  }

  if (!phonesMatch(booking.guest_phone, whatsapp)) {
    return {
      ok: false as const,
      statusCode: 403,
      error: 'WhatsApp number does not match the phone registered on this booking.',
    };
  }

  if (booking.status !== 'checked_in') {
    return {
      ok: false as const,
      statusCode: 409,
      error: `Booking ${code} is currently "${booking.status}". In-Stay Concierge services unlock once your booking is checked_in at the hotel.`,
    };
  }

  const nowIso = new Date().toISOString();
  const resolvedRoomNumber = booking.room_number || String(301 + (booking.id % 40));
  if (!booking.room_number) {
    await supabase
      .from('guest_bookings')
      .update({ room_number: resolvedRoomNumber, updated_at: nowIso })
      .eq('id', booking.id);
  }

  const { data: hotel } = await supabase
    .from('hotels')
    .select('id, name, slug, destination_id')
    .eq('id', booking.hotel_id)
    .single();

  let conversationId: number | null = null;
  const effectiveSessionId = params.sessionId || `stay_${code.toLowerCase()}`;

  const { data: existingConv } = await supabase
    .from('conversations')
    .select('id')
    .eq('session_id', effectiveSessionId)
    .maybeSingle();

  if (existingConv) {
    conversationId = existingConv.id;
    await supabase
      .from('conversations')
      .update({
        destination_id: hotel?.destination_id ?? null,
        hotel_id: booking.hotel_id,
        booking_id: booking.id,
        user_id: params.userId ?? booking.user_id ?? null,
        pending_context_switch: null,
        updated_at: nowIso,
      })
      .eq('id', existingConv.id);
  } else {
    const { data: created } = await supabase
      .from('conversations')
      .insert({
        destination_id: hotel?.destination_id ?? null,
        hotel_id: booking.hotel_id,
        booking_id: booking.id,
        user_id: params.userId ?? booking.user_id ?? null,
        session_id: effectiveSessionId,
        title: `My Stay · Room ${resolvedRoomNumber} (${code})`,
        updated_at: nowIso,
      })
      .select('id')
      .single();
    conversationId = created?.id ?? null;
  }

  return {
    ok: true as const,
    sessionId: effectiveSessionId,
    conversationId,
    booking: {
      id: booking.id,
      bookingCode: booking.booking_code,
      guestName: booking.guest_name,
      guestPhone: booking.guest_phone,
      roomType: booking.room_type,
      roomNumber: resolvedRoomNumber,
      checkInDate: String(booking.check_in_date).slice(0, 10),
      checkOutDate: String(booking.check_out_date).slice(0, 10),
      totalAmount: Number(booking.total_amount) || 0,
      status: booking.status,
    },
    hotel: hotel
      ? {
          id: hotel.id,
          name: hotel.name,
          slug: hotel.slug,
          destinationId: hotel.destination_id,
        }
      : null,
  };
}

/**
 * Tool 5 (In-Stay ONLY): `createHousekeepingTask` -> routes to `housekeeping` tab.
 */
export async function toolCreateHousekeepingTask(params: {
  ctx: ConciergeConversationContext;
  requestText: string;
}) {
  if (params.ctx.tier !== 'in_stay' || !params.ctx.hotelId || !params.ctx.bookingId) {
    return { ok: false as const, error: 'In-Stay verification required.' };
  }

  const supabase = getSupabaseAdmin();
  const ticketCode = randomCode('HK');
  const roomNumber = params.ctx.roomNumber || 'Room';
  const nowIso = new Date().toISOString();

  await Promise.all([
    supabase.from('housekeeping_tickets').insert({
      hotel_id: params.ctx.hotelId,
      conversation_id: params.ctx.conversationId,
      ticket_code: ticketCode,
      room_number: roomNumber,
      items: params.requestText,
      status: 'pending',
      updated_at: nowIso,
    }),
    supabase.from('tasks').insert({
      hotel_id: params.ctx.hotelId,
      conversation_id: params.ctx.conversationId,
      task_code: ticketCode,
      department: 'housekeeping',
      title: `Housekeeping · Room ${roomNumber}`,
      description: params.requestText,
      room_number: roomNumber,
      priority: 'normal',
      status: 'pending',
      updated_at: nowIso,
    }),
  ]);

  await notifyHotelDevicesForNewTask({
    hotelId: params.ctx.hotelId,
    taskCode: ticketCode,
    department: 'housekeeping',
    title: `Housekeeping · Room ${roomNumber}`,
    description: params.requestText,
    roomNumber,
    priority: 'normal',
  });

  return { ok: true as const, ticketCode, department: 'housekeeping', roomNumber };
}

/**
 * Tool 6 (In-Stay ONLY): `createSpaBooking` -> strictly matches hotel's active `spa` services
 * and routes directly to the `spa` department tab.
 */
export async function toolCreateSpaBooking(params: {
  ctx: ConciergeConversationContext;
  requestText: string;
  serviceId?: number | null;
}) {
  if (params.ctx.tier !== 'in_stay' || !params.ctx.hotelId || !params.ctx.bookingId) {
    return { ok: false as const, error: 'In-Stay verification required.' };
  }

  const supabase = getSupabaseAdmin();
  const { data: spaServices } = await supabase
    .from('services')
    .select('id, name, price, operating_hours, location')
    .eq('hotel_id', params.ctx.hotelId)
    .eq('category', 'spa')
    .eq('is_active', true)
    .order('id', { ascending: true });

  const lower = params.requestText.toLowerCase();
  const matched =
    (params.serviceId ? (spaServices || []).find((s) => s.id === params.serviceId) : null) ||
    (spaServices || []).find((s) => lower.includes(s.name.toLowerCase().split(' ')[0])) ||
    (spaServices || [])[0] ||
    null;

  const serviceName = matched?.name || 'Hotel Spa Treatment';
  const amount = matched ? Number(matched.price) || 0 : 0;
  const orderCode = randomCode('SPA');
  const roomNumber = params.ctx.roomNumber || 'Room';
  const nowIso = new Date().toISOString();

  await Promise.all([
    supabase.from('room_orders').insert({
      hotel_id: params.ctx.hotelId,
      conversation_id: params.ctx.conversationId,
      order_code: orderCode,
      room_number: roomNumber,
      type: 'spa',
      items_json: { serviceId: matched?.id ?? null, name: serviceName, notes: params.requestText },
      total_amount: amount,
      billed_to_folio: true,
      status: 'confirmed',
      updated_at: nowIso,
    }),
    supabase.from('tasks').insert({
      hotel_id: params.ctx.hotelId,
      conversation_id: params.ctx.conversationId,
      task_code: orderCode,
      department: 'spa',
      title: `Spa Booking: ${serviceName}`,
      description: `${params.requestText} (${formatIDR(amount)} billed to Room ${roomNumber} folio)`,
      room_number: roomNumber,
      priority: 'normal',
      status: 'pending',
      updated_at: nowIso,
    }),
  ]);

  await notifyHotelDevicesForNewTask({
    hotelId: params.ctx.hotelId,
    taskCode: orderCode,
    department: 'spa',
    title: `Spa Booking: ${serviceName}`,
    description: `${params.requestText} (${formatIDR(amount)} billed to Room ${roomNumber} folio)`,
    roomNumber,
    priority: 'normal',
  });

  return {
    ok: true as const,
    orderCode,
    department: 'spa',
    serviceName,
    amount,
    roomNumber,
    operatingHours: matched?.operating_hours || null,
  };
}

/**
 * Tool 7 (In-Stay ONLY): `createFnbOrder` -> strictly matches hotel's active `dining` services
 * and routes directly to the `restaurant` department tab.
 */
export async function toolCreateFnbOrder(params: {
  ctx: ConciergeConversationContext;
  requestText: string;
  serviceId?: number | null;
}) {
  if (params.ctx.tier !== 'in_stay' || !params.ctx.hotelId || !params.ctx.bookingId) {
    return { ok: false as const, error: 'In-Stay verification required.' };
  }

  const supabase = getSupabaseAdmin();
  const { data: diningServices } = await supabase
    .from('services')
    .select('id, name, price, operating_hours')
    .eq('hotel_id', params.ctx.hotelId)
    .eq('category', 'dining')
    .eq('is_active', true)
    .order('id', { ascending: true });

  const lower = params.requestText.toLowerCase();
  const matched =
    (params.serviceId ? (diningServices || []).find((s) => s.id === params.serviceId) : null) ||
    (diningServices || []).find((s) => lower.includes(s.name.toLowerCase().split(' ')[0])) ||
    (diningServices || [])[0] ||
    null;

  const itemName = matched?.name || 'In-Room Dining Order';
  const amount = matched ? Number(matched.price) || 0 : 185000;
  const orderCode = randomCode('FNB');
  const roomNumber = params.ctx.roomNumber || 'Room';
  const nowIso = new Date().toISOString();

  await Promise.all([
    supabase.from('room_orders').insert({
      hotel_id: params.ctx.hotelId,
      conversation_id: params.ctx.conversationId,
      order_code: orderCode,
      room_number: roomNumber,
      type: 'fnb',
      items_json: { serviceId: matched?.id ?? null, name: itemName, notes: params.requestText },
      total_amount: amount,
      billed_to_folio: true,
      status: 'confirmed',
      updated_at: nowIso,
    }),
    supabase.from('tasks').insert({
      hotel_id: params.ctx.hotelId,
      conversation_id: params.ctx.conversationId,
      task_code: orderCode,
      department: 'restaurant',
      title: `Room Service F&B: ${itemName}`,
      description: `${params.requestText} (${formatIDR(amount)} billed to Room ${roomNumber} folio)`,
      room_number: roomNumber,
      priority: 'normal',
      status: 'pending',
      updated_at: nowIso,
    }),
  ]);

  await notifyHotelDevicesForNewTask({
    hotelId: params.ctx.hotelId,
    taskCode: orderCode,
    department: 'restaurant',
    title: `Room Service F&B: ${itemName}`,
    description: `${params.requestText} (${formatIDR(amount)} billed to Room ${roomNumber} folio)`,
    roomNumber,
    priority: 'normal',
  });

  return {
    ok: true as const,
    orderCode,
    department: 'restaurant',
    itemName,
    amount,
    roomNumber,
  };
}

/**
 * Tool 8 (In-Stay ONLY): `getFolio` — calculates live running folio & check-out summary.
 */
export async function toolGetFolio(ctx: ConciergeConversationContext) {
  if (ctx.tier !== 'in_stay' || !ctx.hotelId || !ctx.bookingId) {
    return { ok: false as const, error: 'In-Stay verification required.' };
  }

  const supabase = getSupabaseAdmin();
  const { data: booking } = await supabase
    .from('guest_bookings')
    .select('id, booking_code, room_type, room_number, check_in_date, check_out_date, total_amount, paid_at, status')
    .eq('id', ctx.bookingId)
    .single();

  const orParts: string[] = [];
  if (ctx.conversationId) orParts.push(`conversation_id.eq.${ctx.conversationId}`);
  if (ctx.roomNumber) orParts.push(`room_number.eq.${ctx.roomNumber}`);

  const ordersQuery = supabase
    .from('room_orders')
    .select('id, order_code, type, items_json, total_amount, status, created_at')
    .eq('hotel_id', ctx.hotelId)
    .eq('billed_to_folio', true)
    .order('created_at', { ascending: false });

  const { data: orders } = orParts.length > 0 ? await ordersQuery.or(orParts.join(',')) : { data: [] };

  const folioItems = (orders || []).map((o) => {
    const meta = (o.items_json || {}) as { name?: string };
    return {
      orderCode: o.order_code,
      type: o.type,
      name: meta.name || o.order_code,
      amount: Number(o.total_amount) || 0,
      status: o.status,
      createdAt: o.created_at,
    };
  });

  const incidentalsTotal = folioItems.reduce((sum, i) => sum + i.amount, 0);
  const roomTotal = Number(booking?.total_amount) || 0;
  const roomAlreadyPaid = Boolean(booking?.paid_at);
  const balanceDueAtCheckout = (roomAlreadyPaid ? 0 : roomTotal) + incidentalsTotal;

  return {
    ok: true as const,
    bookingCode: booking?.booking_code || ctx.bookingCode,
    roomNumber: ctx.roomNumber,
    roomType: booking?.room_type || '',
    checkInDate: booking ? String(booking.check_in_date).slice(0, 10) : '',
    checkOutDate: booking ? String(booking.check_out_date).slice(0, 10) : '',
    roomTotal,
    roomAlreadyPaid,
    folioItems,
    incidentalsTotal,
    balanceDueAtCheckout,
  };
}

/**
 * Tool 9: `escalate` — creates high/critical priority task in `complaints` department tab.
 */
export async function toolEscalateToStaff(params: {
  hotelId: number;
  conversationId: number | null;
  roomNumber?: string | null;
  reason: string;
  sentiment: 'emergency' | 'angry' | 'missing_info';
  priority: 'critical' | 'high';
  title: string;
}) {
  const supabase = getSupabaseAdmin();
  const taskCode = randomCode('CMP');
  const nowIso = new Date().toISOString();

  await Promise.all([
    supabase.from('urgent_escalations').insert({
      hotel_id: params.hotelId,
      conversation_id: params.conversationId,
      room_number: params.roomNumber || 'N/A',
      guest_message: params.reason,
      sentiment: params.sentiment,
      priority: params.priority,
      status: 'open',
      updated_at: nowIso,
    }),
    supabase.from('tasks').insert({
      hotel_id: params.hotelId,
      conversation_id: params.conversationId,
      task_code: taskCode,
      department: 'complaints',
      title: params.title,
      description: params.reason,
      room_number: params.roomNumber || null,
      priority: params.priority,
      status: 'pending',
      updated_at: nowIso,
    }),
  ]);

  await notifyHotelDevicesForNewTask({
    hotelId: params.hotelId,
    taskCode,
    department: 'complaints',
    title: params.title,
    description: params.reason,
    roomNumber: params.roomNumber || null,
    priority: params.priority,
  });

  return { taskCode, department: 'complaints', priority: params.priority };
}
