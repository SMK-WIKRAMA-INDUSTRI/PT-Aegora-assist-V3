import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { resolveActivePartnerHotelId } from '@/lib/multiProperty';
import { processInboundOtaSync } from '@/lib/pms';
import { addDaysYmd, todayYmd } from '@/lib/guestSearch';
import { TenantIsolationError } from '@/lib/tenant';

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    const url = new URL(req.url);
    const requestedHotelId = Number(url.searchParams.get('hotelId') || 0) || null;
    const hotelId = await resolveActivePartnerHotelId(user, requestedHotelId);

    const supabase = getSupabaseAdmin();
    const [connRes, logsRes, roomsRes] = await Promise.all([
      supabase.from('pms_connections').select('*').eq('hotel_id', hotelId).maybeSingle(),
      supabase
        .from('pms_sync_logs')
        .select('*')
        .eq('hotel_id', hotelId)
        .order('created_at', { ascending: false })
        .limit(25),
      supabase
        .from('rooms')
        .select('id, name, total_units')
        .eq('hotel_id', hotelId)
        .order('id', { ascending: true }),
    ]);

    return NextResponse.json({
      status: 'success',
      hotelId,
      connection: connRes.data || null,
      logs: logsRes.data || [],
      rooms: roomsRes.data || [],
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/partner/pms error:', err);
    return NextResponse.json({ error: 'Failed to load PMS configuration.' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getSessionUser();
    const body = (await req.json()) as {
      hotelId?: number;
      provider?: string;
      propertyExternalId?: string;
      apiEndpoint?: string;
      syncMode?: string;
      isActive?: boolean;
    };
    const hotelId = await resolveActivePartnerHotelId(user, body.hotelId || null);

    const provider = String(body.provider || 'siteminder').trim().toLowerCase();
    const propertyExternalId = String(body.propertyExternalId || `AEG-PMS-${hotelId}`).trim();
    const syncMode = String(body.syncMode || 'two_way').trim();

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from('pms_connections')
      .select('id, webhook_secret')
      .eq('hotel_id', hotelId)
      .maybeSingle();

    const webhookSecret = existing?.webhook_secret || `pms_${crypto.randomBytes(16).toString('hex')}`;
    const nowIso = new Date().toISOString();

    const { data: saved, error } = await supabase
      .from('pms_connections')
      .upsert(
        {
          hotel_id: hotelId,
          provider,
          property_external_id: propertyExternalId,
          api_endpoint: body.apiEndpoint?.trim() || null,
          webhook_secret: webhookSecret,
          sync_mode: syncMode,
          is_active: body.isActive !== false,
          updated_at: nowIso,
        },
        { onConflict: 'hotel_id' }
      )
      .select('*')
      .single();

    if (error) throw error;
    return NextResponse.json({ status: 'success', connection: saved });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('PUT /api/partner/pms error:', err);
    return NextResponse.json({ error: 'Failed to save PMS connection.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const body = (await req.json()) as {
      hotelId?: number;
      mode?: 'outbound_push' | 'simulate_ota_block';
      channelName?: string;
      roomId?: number;
      checkInDate?: string;
      checkOutDate?: string;
      unitsBlocked?: number;
    };
    const hotelId = await resolveActivePartnerHotelId(user, body.hotelId || null);
    const supabase = getSupabaseAdmin();

    const { data: conn } = await supabase
      .from('pms_connections')
      .select('*')
      .eq('hotel_id', hotelId)
      .maybeSingle();

    if (!conn) {
      return NextResponse.json(
        { error: 'Please configure and save a PMS / Channel Manager connection first.' },
        { status: 400 }
      );
    }

    if (body.mode === 'simulate_ota_block') {
      const { data: firstRoom } = await supabase
        .from('rooms')
        .select('id')
        .eq('hotel_id', hotelId)
        .order('id', { ascending: true })
        .limit(1)
        .maybeSingle();
      const targetRoomId = Number(body.roomId || firstRoom?.id || 0);
      const checkInDate = body.checkInDate || addDaysYmd(todayYmd(), 5);
      const checkOutDate = body.checkOutDate || addDaysYmd(checkInDate, 2);

      const res = await processInboundOtaSync({
        hotelId,
        connectionId: conn.id,
        channelName: body.channelName || 'booking_com',
        externalReservationId: `OTA-${Date.now().toString(36).toUpperCase()}`,
        roomId: targetRoomId,
        checkInDate,
        checkOutDate,
        unitsBlocked: Number(body.unitsBlocked || 1),
        action: 'block',
      });

      if (!res.ok) {
        return NextResponse.json({ error: res.error, conflict: Boolean(res.conflict) }, { status: 409 });
      }
      return NextResponse.json({ ...res, syncStatus: res.status, status: 'success' });
    }

    // Default: Outbound inventory push snapshot
    const nowIso = new Date().toISOString();
    const { data: rooms } = await supabase
      .from('rooms')
      .select('id, name, total_units, price_per_night')
      .eq('hotel_id', hotelId);

    await supabase
      .from('pms_connections')
      .update({ last_synced_at: nowIso, updated_at: nowIso })
      .eq('id', conn.id);

    await supabase.from('pms_sync_logs').insert({
      hotel_id: hotelId,
      connection_id: conn.id,
      direction: 'outbound_push',
      channel_name: conn.provider,
      external_reservation_id: `PUSH-${Date.now().toString(36).toUpperCase()}`,
      units_blocked: 0,
      status: 'synced',
      payload: {
        pushedRoomsCount: (rooms || []).length,
        endpoint: conn.api_endpoint || 'sandbox_pms_gateway',
        syncedAt: nowIso,
      },
    });

    return NextResponse.json({
      status: 'success',
      pushedRoomsCount: (rooms || []).length,
      syncedAt: nowIso,
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/pms error:', err);
    return NextResponse.json({ error: 'Failed to run PMS sync.' }, { status: 500 });
  }
}
