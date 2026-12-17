import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { requirePrimaryOrStepUp } from '@/lib/device';
import {
  recordAuditLog,
  resolveTenantScope,
  scopedInsert,
  scopedSelect,
  TenantIsolationError,
} from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    await requirePrimaryOrStepUp(user);
    const rows = await scopedSelect<{
      id: number;
      order_code: string;
      room_number: string | null;
      type: string;
      status: string;
    }>('room_orders', user, 'id, order_code, room_number, type, status, created_at', {
      orderBy: 'created_at',
      ascending: false,
      limit: 50,
    });

    const orders = rows.map((o) => ({
      id: o.id,
      orderCode: o.order_code,
      roomNumber: o.room_number,
      type: o.type,
      status: o.status,
    }));

    return NextResponse.json({ status: 'success', orders });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('Partner orders GET error:', err);
    return NextResponse.json({ error: 'Failed to load orders.' }, { status: 500 });
  }
}

/**
 * Folio order creation is restricted exclusively to authenticated staff/admin routes
 * until guest check-in verification is implemented.
 */
export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    await requirePrimaryOrStepUp(user);

    const body = await req.json();
    const roomNumber = String(body.room_number || '').trim();
    const type = body.type === 'spa' ? 'spa' : 'fnb';
    const items = body.items_json ?? { summary: String(body.summary || '') };
    const totalAmount = Number(body.total_amount) || 0;

    if (!roomNumber) {
      return NextResponse.json({ error: 'Room number is required for folio orders.' }, { status: 422 });
    }

    const orderCode = 'ORD-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const order = await scopedInsert<{
      id: number;
      order_code: string;
      room_number: string | null;
      type: string;
      status: string;
    }>(
      'room_orders',
      user,
      {
        order_code: orderCode,
        room_number: roomNumber,
        type,
        items_json: items,
        total_amount: totalAmount,
        billed_to_folio: true,
        status: 'confirmed',
      },
      'id, order_code, room_number, type, status'
    );

    await recordAuditLog({
      hotelId: where.hotelId,
      userId: user?.id,
      action: 'create_folio_order',
      entityType: 'room_orders',
      entityId: order.id,
      metadata: { orderCode, roomNumber, type, totalAmount },
    });

    return NextResponse.json({
      status: 'success',
      order: {
        id: order.id,
        orderCode: order.order_code,
        roomNumber: order.room_number,
        type: order.type,
        status: order.status,
      },
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('Partner orders POST error:', err);
    return NextResponse.json({ error: 'Failed to create folio order.' }, { status: 500 });
  }
}
