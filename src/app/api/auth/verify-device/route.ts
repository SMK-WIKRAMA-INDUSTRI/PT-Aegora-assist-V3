import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getSupabaseAdmin } from '@/lib/supabase';
import { isStaffRole, setSessionCookie } from '@/lib/auth';
import { DEVICE_COOKIE_NAME, DEPARTMENT_TABS } from '@/lib/device';
import { recordAuditLog } from '@/lib/tenant';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const pendingDeviceId = Number(body.pendingDeviceId);
    const code = String(body.code || '').trim();
    const deviceName = String(body.deviceName || '').trim();
    const department = String(body.department || 'overview').trim();

    if (!pendingDeviceId || !code || !deviceName) {
      return NextResponse.json(
        { error: 'Kode verifikasi dan nama perangkat wajib diisi.' },
        { status: 422 }
      );
    }

    const validDept = (DEPARTMENT_TABS as readonly string[]).includes(department) ? department : 'overview';
    const cookieStore = await cookies();
    const deviceToken = cookieStore.get(DEVICE_COOKIE_NAME)?.value;

    const supabase = getSupabaseAdmin();
    const { data: dev, error: findErr } = await supabase
      .from('devices')
      .select('id, hotel_id, user_id, device_token, verification_code, verification_expires_at, revoked_at')
      .eq('id', pendingDeviceId)
      .maybeSingle();

    if (findErr) throw findErr;
    if (!dev || dev.revoked_at || (deviceToken && dev.device_token !== deviceToken)) {
      return NextResponse.json({ error: 'Sesi perangkat tidak ditemukan.' }, { status: 404 });
    }

    if (!dev.verification_code || dev.verification_code !== code) {
      return NextResponse.json({ error: 'Kode verifikasi tidak valid.' }, { status: 401 });
    }

    if (dev.verification_expires_at && new Date(dev.verification_expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: 'Kode verifikasi telah kedaluwarsa.' }, { status: 401 });
    }

    const nowIso = new Date().toISOString();
    await supabase
      .from('devices')
      .update({
        name: deviceName,
        department: validDept,
        is_approved: true,
        verification_code: null,
        verification_expires_at: null,
        last_active_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', dev.id);

    const { data: user } = await supabase
      .from('users')
      .select('id, name, email, login_id, role, hotel_id')
      .eq('id', dev.user_id)
      .single();

    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      hotelId: user.hotel_id ?? null,
      loginId: user.login_id ?? null,
      mustChangePassword: false,
      deviceId: dev.id,
    });

    await recordAuditLog({
      hotelId: dev.hotel_id,
      userId: user.id,
      deviceId: dev.id,
      action: 'approve_new_device',
      entityType: 'devices',
      entityId: dev.id,
      metadata: { deviceName, department: validDept },
    });

    return NextResponse.json({
      status: 'success',
      redirectTo: isStaffRole(user.role, user.email) ? '/admin' : '/',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        hotelId: user.hotel_id ?? null,
        deviceId: dev.id,
      },
    });
  } catch (err) {
    console.error('Verify device error:', err);
    return NextResponse.json({ error: 'Gagal memverifikasi perangkat.' }, { status: 500 });
  }
}
