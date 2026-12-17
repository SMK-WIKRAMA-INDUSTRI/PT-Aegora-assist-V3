import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { DEPARTMENT_TABS, requirePrimaryOrStepUp } from '@/lib/device';
import { recordAuditLog, resolveTenantScope, TenantIsolationError } from '@/lib/tenant';

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    await requirePrimaryOrStepUp(user);

    const { id } = await context.params;
    const targetId = Number(id);
    if (!targetId) {
      return NextResponse.json({ error: 'Invalid device ID.' }, { status: 400 });
    }

    const body = await req.json();
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    if (body.action === 'revoke') {
      const { data: target } = await supabase
        .from('devices')
        .select('id, is_primary')
        .eq('id', targetId)
        .eq('hotel_id', where.hotelId)
        .maybeSingle();

      if (!target) {
        return NextResponse.json({ error: 'Device not found.' }, { status: 404 });
      }
      if (target.is_primary) {
        return NextResponse.json({ error: 'Cannot revoke the Primary Device directly.' }, { status: 400 });
      }

      await supabase
        .from('devices')
        .update({ revoked_at: nowIso, updated_at: nowIso })
        .eq('id', targetId)
        .eq('hotel_id', where.hotelId);

      await recordAuditLog({
        hotelId: where.hotelId,
        userId: user?.id,
        deviceId: user?.deviceId ?? null,
        action: 'revoke_device',
        entityType: 'devices',
        entityId: targetId,
      });

      return NextResponse.json({ status: 'success' });
    }

    const payload: Record<string, unknown> = { updated_at: nowIso };
    if (body.name !== undefined) payload.name = String(body.name).trim();
    if (body.department !== undefined) {
      const dept = String(body.department).trim();
      if ((DEPARTMENT_TABS as readonly string[]).includes(dept)) {
        payload.department = dept;
      }
    }

    const { data: updated, error } = await supabase
      .from('devices')
      .update(payload)
      .eq('id', targetId)
      .eq('hotel_id', where.hotelId)
      .select('id, name, department')
      .maybeSingle();

    if (error) throw error;
    if (!updated) {
      return NextResponse.json({ error: 'Device not found.' }, { status: 404 });
    }

    await recordAuditLog({
      hotelId: where.hotelId,
      userId: user?.id,
      deviceId: user?.deviceId ?? null,
      action: 'update_device',
      entityType: 'devices',
      entityId: targetId,
      metadata: payload,
    });

    return NextResponse.json({ status: 'success', device: updated });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message, code: 'PRIMARY_DEVICE_REQUIRED' }, { status: err.statusCode });
    }
    console.error('PATCH /api/partner/devices/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update device.' }, { status: 500 });
  }
}
