import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { hasValidStepUp } from '@/lib/device';
import { resolveTenantScope, scopedSelect, TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);

    const devices = await scopedSelect<{
      id: number;
      name: string;
      department: string;
      is_primary: boolean;
      is_approved: boolean;
      last_active_at: string;
      revoked_at: string | null;
      created_at: string;
    }>(
      'devices',
      user,
      'id, name, department, is_primary, is_approved, last_active_at, revoked_at, created_at',
      { orderBy: 'created_at', ascending: true }
    );

    const currentDevice = user?.device ?? null;
    const stepUpActive =
      currentDevice && where.hotelId ? await hasValidStepUp(currentDevice.id, where.hotelId) : false;

    return NextResponse.json({
      status: 'success',
      currentDevice,
      sensitiveUnlocked: Boolean(currentDevice?.isPrimary || stepUpActive || user?.role === 'superadmin'),
      devices: devices.map((d) => ({
        id: d.id,
        name: d.name,
        department: d.department,
        isPrimary: Boolean(d.is_primary),
        isApproved: Boolean(d.is_approved),
        lastActiveAt: d.last_active_at,
        revokedAt: d.revoked_at,
      })),
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/partner/devices error:', err);
    return NextResponse.json({ error: 'Failed to load devices.' }, { status: 500 });
  }
}
