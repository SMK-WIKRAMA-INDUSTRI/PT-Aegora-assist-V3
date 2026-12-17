import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { requirePrimaryOrStepUp } from '@/lib/device';
import { getSupabaseAdmin } from '@/lib/supabase';
import { recordAuditLog, resolveTenantScope, scopedSelect, TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    await requirePrimaryOrStepUp(user);
    const supabase = getSupabaseAdmin();

    const [hotelRes, profileRes, rooms, rates] = await Promise.all([
      supabase.from('hotels').select('id, name, status, lat, lng, midtrans_merchant_id').eq('id', where.hotelId).single(),
      supabase.from('hotel_profiles').select('*').eq('hotel_id', where.hotelId).maybeSingle(),
      scopedSelect('rooms', user, '*', { orderBy: 'id', ascending: true }),
      scopedSelect('room_rates', user, '*', { orderBy: 'date', ascending: true, limit: 120 }),
    ]);

    return NextResponse.json({
      status: 'success',
      hotel: hotelRes.data,
      profile: profileRes.data,
      rooms,
      rates,
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/partner/inventory error:', err);
    return NextResponse.json({ error: 'Failed to load inventory.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    await requirePrimaryOrStepUp(user);
    const body = await req.json();
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    if (body.action === 'update_hotel_media_coords') {
      if (body.lat !== undefined || body.lng !== undefined) {
        await supabase
          .from('hotels')
          .update({
            lat: body.lat !== null && body.lat !== '' ? Number(body.lat) : null,
            lng: body.lng !== null && body.lng !== '' ? Number(body.lng) : null,
            updated_at: nowIso,
          })
          .eq('id', where.hotelId);
      }
      if (Array.isArray(body.photos)) {
        await supabase.from('hotel_profiles').upsert(
          {
            hotel_id: where.hotelId,
            photos: body.photos,
            updated_at: nowIso,
          },
          { onConflict: 'hotel_id' }
        );
      }
      await recordAuditLog({
        hotelId: where.hotelId,
        userId: user?.id,
        action: 'update_hotel_media_coords',
        entityType: 'hotels',
        entityId: where.hotelId,
      });
      return NextResponse.json({ status: 'success' });
    }

    if (body.action === 'update_room') {
      const roomId = Number(body.roomId);
      if (!roomId) return NextResponse.json({ error: 'roomId required' }, { status: 422 });

      const payload: Record<string, unknown> = { updated_at: nowIso };
      if (body.pricePerNight !== undefined) payload.price_per_night = Number(body.pricePerNight);
      if (body.totalUnits !== undefined) payload.total_units = Number(body.totalUnits);
      if (body.isAvailable !== undefined) payload.is_available = Boolean(body.isAvailable);
      if (Array.isArray(body.photos)) payload.photos = body.photos;

      await supabase.from('rooms').update(payload).eq('id', roomId).eq('hotel_id', where.hotelId);
      return NextResponse.json({ status: 'success' });
    }

    if (body.action === 'upsert_room_rates') {
      const roomId = Number(body.roomId);
      const startDate = String(body.startDate || '').trim();
      const endDate = String(body.endDate || startDate).trim();
      const isClosed = Boolean(body.isClosed);
      const priceOverride =
        body.priceOverride !== undefined && body.priceOverride !== '' && body.priceOverride !== null
          ? Number(body.priceOverride)
          : null;

      if (!roomId || !startDate) {
        return NextResponse.json({ error: 'roomId and startDate are required.' }, { status: 422 });
      }

      // Verify room belongs to this hotel
      const { data: roomCheck } = await supabase
        .from('rooms')
        .select('id')
        .eq('id', roomId)
        .eq('hotel_id', where.hotelId)
        .maybeSingle();

      if (!roomCheck) {
        return NextResponse.json({ error: 'Room not found in this hotel.' }, { status: 404 });
      }

      const start = new Date(`${startDate}T00:00:00Z`);
      const end = new Date(`${endDate}T00:00:00Z`);
      const rows = [];
      for (let d = new Date(start); d <= end && rows.length < 90; d.setUTCDate(d.getUTCDate() + 1)) {
        rows.push({
          hotel_id: where.hotelId,
          room_id: roomId,
          date: d.toISOString().slice(0, 10),
          price_override: priceOverride,
          is_closed: isClosed,
          notes: body.notes ? String(body.notes) : null,
          updated_at: nowIso,
        });
      }

      if (rows.length > 0) {
        const { error: rateErr } = await supabase.from('room_rates').upsert(rows, { onConflict: 'room_id,date' });
        if (rateErr) throw rateErr;
      }

      await recordAuditLog({
        hotelId: where.hotelId,
        userId: user?.id,
        action: 'upsert_room_rates',
        entityType: 'room_rates',
        entityId: roomId,
        metadata: { startDate, endDate, isClosed, priceOverride },
      });

      return NextResponse.json({ status: 'success', daysUpdated: rows.length });
    }

    return NextResponse.json({ error: 'Invalid inventory action.' }, { status: 400 });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('PATCH /api/partner/inventory error:', err);
    return NextResponse.json({ error: 'Failed to update inventory.' }, { status: 500 });
  }
}
