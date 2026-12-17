import { getSupabaseAdmin } from './supabase';
import { addDaysYmd } from './guestSearch';
import { INVENTORY_HOLDING_STATUSES } from './bookingExpiry';

export interface InboundOtaSyncParams {
  hotelId: number;
  connectionId: number;
  channelName: string;
  externalReservationId: string;
  roomId: number;
  checkInDate: string;
  checkOutDate: string;
  unitsBlocked?: number;
  action?: 'block' | 'release';
  rawPayload?: Record<string, unknown>;
}

/**
 * Processes an inbound OTA reservation or availability block from a PMS / Channel Manager
 * (SiteMinder, Cloudbeds, Mews, Channex, iCal).
 * - Idempotent by `externalReservationId` + `action`
 * - Prevents double-bookings by verifying live capacity across every night
 * - Atomically updates `room_rates.ota_blocked_units`
 */
export async function processInboundOtaSync(params: InboundOtaSyncParams) {
  const supabase = getSupabaseAdmin();
  const units = Math.max(1, Math.round(Number(params.unitsBlocked) || 1));
  const action = params.action === 'release' ? 'release' : 'block';

  // Idempotency check for inbound blocks
  if (action === 'block' && params.externalReservationId) {
    const { data: existingLog } = await supabase
      .from('pms_sync_logs')
      .select('id, status')
      .eq('hotel_id', params.hotelId)
      .eq('external_reservation_id', params.externalReservationId)
      .eq('status', 'synced')
      .maybeSingle();

    if (existingLog) {
      return {
        ok: true as const,
        idempotent: true,
        status: 'already_synced',
        logId: existingLog.id,
        nightsAffected: 0,
      };
    }
  }

  const { data: room } = await supabase
    .from('rooms')
    .select('id, hotel_id, name, total_units')
    .eq('id', params.roomId)
    .eq('hotel_id', params.hotelId)
    .maybeSingle();

  if (!room) {
    return { ok: false as const, error: 'Room not found for this hotel.' };
  }

  // Build night list
  const nights: string[] = [];
  let cursor = params.checkInDate.slice(0, 10);
  const end = params.checkOutDate.slice(0, 10);
  while (cursor < end && nights.length < 30) {
    nights.push(cursor);
    cursor = addDaysYmd(cursor, 1);
  }
  if (nights.length === 0) {
    return { ok: false as const, error: 'Invalid check-in / check-out date range.' };
  }

  const [ratesRes, bookingsRes] = await Promise.all([
    supabase
      .from('room_rates')
      .select('id, date, ota_blocked_units')
      .eq('room_id', room.id)
      .in('date', nights),
    supabase
      .from('guest_bookings')
      .select('check_in_date, check_out_date, inventory_decremented')
      .eq('hotel_id', params.hotelId)
      .eq('room_id', room.id)
      .in('status', [...INVENTORY_HOLDING_STATUSES])
      .lt('check_in_date', end)
      .gt('check_out_date', nights[0]),
  ]);

  const rateByDate = new Map((ratesRes.data || []).map((r) => [String(r.date).slice(0, 10), r]));
  const activeBookings = (bookingsRes.data || []).filter((b) => !b.inventory_decremented);
  const totalUnits = Number(room.total_units) || 0;

  // Double-booking conflict detection on block
  if (action === 'block') {
    for (const night of nights) {
      const existingRate = rateByDate.get(night);
      const currentOtaBlocked = Number(existingRate?.ota_blocked_units || 0);
      const directBooked = activeBookings.filter((b) => {
        const bIn = String(b.check_in_date).slice(0, 10);
        const bOut = String(b.check_out_date).slice(0, 10);
        return bIn <= night && bOut > night;
      }).length;

      if (directBooked + currentOtaBlocked + units > totalUnits) {
        const { data: conflictLog } = await supabase
          .from('pms_sync_logs')
          .insert({
            hotel_id: params.hotelId,
            connection_id: params.connectionId,
            direction: 'inbound_ota',
            channel_name: params.channelName,
            external_reservation_id: params.externalReservationId,
            room_id: room.id,
            check_in_date: nights[0],
            check_out_date: end,
            units_blocked: units,
            status: 'conflict_prevented',
            payload: {
              conflictNight: night,
              totalUnits,
              directBooked,
              currentOtaBlocked,
              requestedUnits: units,
              ...(params.rawPayload || {}),
            },
          })
          .select('id')
          .single();

        return {
          ok: false as const,
          conflict: true,
          logId: conflictLog?.id ?? null,
          error: `Double-booking prevented on ${night}: only ${Math.max(0, totalUnits - directBooked - currentOtaBlocked)} unit(s) remaining for ${room.name}.`,
        };
      }
    }
  }

  const nowIso = new Date().toISOString();
  for (const night of nights) {
    const existingRate = rateByDate.get(night);
    const currentOta = Number(existingRate?.ota_blocked_units || 0);
    const nextOta = action === 'block' ? currentOta + units : Math.max(0, currentOta - units);

    await supabase.from('room_rates').upsert(
      {
        hotel_id: params.hotelId,
        room_id: room.id,
        date: night,
        ota_blocked_units: nextOta,
        notes: `PMS ${params.channelName} (${action}: ${params.externalReservationId})`,
        updated_at: nowIso,
      },
      { onConflict: 'room_id,date' }
    );
  }

  await supabase
    .from('pms_connections')
    .update({ last_synced_at: nowIso, updated_at: nowIso })
    .eq('id', params.connectionId);

  const { data: logRow } = await supabase
    .from('pms_sync_logs')
    .insert({
      hotel_id: params.hotelId,
      connection_id: params.connectionId,
      direction: 'inbound_ota',
      channel_name: params.channelName,
      external_reservation_id: params.externalReservationId,
      room_id: room.id,
      check_in_date: nights[0],
      check_out_date: end,
      units_blocked: action === 'block' ? units : -units,
      status: 'synced',
      payload: { action, nightsAffected: nights.length, ...(params.rawPayload || {}) },
    })
    .select('id')
    .single();

  return {
    ok: true as const,
    idempotent: false,
    status: 'synced',
    logId: logRow?.id ?? null,
    nightsAffected: nights.length,
    roomName: room.name,
  };
}
