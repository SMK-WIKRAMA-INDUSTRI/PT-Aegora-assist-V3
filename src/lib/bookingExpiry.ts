import { getSupabaseAdmin } from './supabase';

export const BOOKING_HOLD_MINUTES = 15;
export const INVENTORY_HOLDING_STATUSES = [
  'pending_payment',
  'pending_hotel_contact',
  'confirmed',
  'checked_in',
] as const;

export interface ExpireBookingsResult {
  expiredCount: number;
  expiredCodes: string[];
  checkedAt: string;
}

/**
 * Expires unpaid `pending_payment` bookings whose `payment_expires_at` timestamp has passed,
 * transitioning them to `expired` so held room inventory is automatically released.
 */
export async function expireStalePendingBookings(): Promise<ExpireBookingsResult> {
  const checkedAt = new Date().toISOString();
  const supabase = getSupabaseAdmin();

  const { data: staleRows, error: selectErr } = await supabase
    .from('guest_bookings')
    .select('id, hotel_id, booking_code')
    .eq('status', 'pending_payment')
    .not('payment_expires_at', 'is', null)
    .lte('payment_expires_at', checkedAt);

  if (selectErr) {
    console.error('expireStalePendingBookings select error:', selectErr.message);
    return { expiredCount: 0, expiredCodes: [], checkedAt };
  }

  if (!staleRows || staleRows.length === 0) {
    return { expiredCount: 0, expiredCodes: [], checkedAt };
  }

  const ids = staleRows.map((row) => row.id);
  const { error: updateErr } = await supabase
    .from('guest_bookings')
    .update({ status: 'expired', updated_at: checkedAt })
    .in('id', ids)
    .eq('status', 'pending_payment');

  if (updateErr) {
    console.error('expireStalePendingBookings update error:', updateErr.message);
    return { expiredCount: 0, expiredCodes: [], checkedAt };
  }

  // Record audit trail for released inventory holds
  await supabase.from('audit_logs').insert(
    staleRows.map((row) => ({
      hotel_id: row.hotel_id,
      action: 'booking_hold_expired',
      entity_type: 'guest_bookings',
      entity_id: String(row.id),
      metadata: { bookingCode: row.booking_code, expiredAt: checkedAt },
    }))
  );

  return {
    expiredCount: staleRows.length,
    expiredCodes: staleRows.map((r) => r.booking_code),
    checkedAt,
  };
}
