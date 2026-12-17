import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { processInboundOtaSync } from '@/lib/pms';

/**
 * Inbound PMS / Channel Manager Webhook Endpoint
 * Authenticates via `x-pms-webhook-secret` matching `pms_connections.webhook_secret`,
 * then atomically locks or releases OTA inventory to prevent OTA double-bookings.
 */
export async function POST(req: Request) {
  try {
    const secret = req.headers.get('x-pms-webhook-secret')?.trim() || '';
    const body = (await req.json()) as {
      propertyExternalId?: string;
      channelName?: string;
      externalReservationId?: string;
      roomId?: number;
      checkInDate?: string;
      checkOutDate?: string;
      unitsBlocked?: number;
      action?: 'block' | 'release';
    };

    if (!secret) {
      return NextResponse.json({ error: 'Missing x-pms-webhook-secret header.' }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    const { data: conn } = await supabase
      .from('pms_connections')
      .select('id, hotel_id, is_active, webhook_secret, property_external_id')
      .eq('webhook_secret', secret)
      .maybeSingle();

    if (!conn || !conn.is_active) {
      return NextResponse.json({ error: 'Invalid or inactive PMS webhook secret.' }, { status: 403 });
    }

    if (
      body.propertyExternalId &&
      body.propertyExternalId !== conn.property_external_id
    ) {
      return NextResponse.json({ error: 'propertyExternalId mismatch.' }, { status: 403 });
    }

    if (!body.externalReservationId || !body.roomId || !body.checkInDate || !body.checkOutDate) {
      return NextResponse.json(
        { error: 'externalReservationId, roomId, checkInDate, and checkOutDate are required.' },
        { status: 422 }
      );
    }

    const res = await processInboundOtaSync({
      hotelId: conn.hotel_id,
      connectionId: conn.id,
      channelName: String(body.channelName || 'ota_channel'),
      externalReservationId: String(body.externalReservationId),
      roomId: Number(body.roomId),
      checkInDate: String(body.checkInDate),
      checkOutDate: String(body.checkOutDate),
      unitsBlocked: Number(body.unitsBlocked || 1),
      action: body.action === 'release' ? 'release' : 'block',
      rawPayload: body as unknown as Record<string, unknown>,
    });

    if (!res.ok) {
      return NextResponse.json(
        { status: res.conflict ? 'conflict_prevented' : 'error', error: res.error, logId: res.logId ?? null },
        { status: res.conflict ? 409 : 400 }
      );
    }

    return NextResponse.json({ ...res, syncStatus: res.status, status: 'success' });
  } catch (err) {
    console.error('POST /api/webhooks/pms error:', err);
    return NextResponse.json({ error: 'PMS webhook processing failed.' }, { status: 500 });
  }
}
