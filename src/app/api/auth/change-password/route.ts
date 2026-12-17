import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser, isStaffRole, setSessionCookie } from '@/lib/auth';
import { ensureInitialPrimaryDevice } from '@/lib/device';
import { recordAuditLog } from '@/lib/tenant';

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const currentPassword = String(body.current_password || '');
    const newPassword = String(body.new_password || '');
    const confirmPassword = String(body.confirm_password || '');

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json({ error: 'Semua kolom kata sandi wajib diisi.' }, { status: 422 });
    }
    if (newPassword.length < 8) {
      return NextResponse.json({ error: 'Kata sandi baru minimal 8 karakter.' }, { status: 422 });
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: 'Konfirmasi kata sandi baru tidak cocok.' }, { status: 422 });
    }
    if (newPassword === currentPassword) {
      return NextResponse.json(
        { error: 'Kata sandi baru harus berbeda dari kata sandi sementara.' },
        { status: 422 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: userRow, error: findErr } = await supabase
      .from('users')
      .select('id, name, email, login_id, role, hotel_id, password')
      .eq('id', sessionUser.id)
      .single();

    if (findErr || !userRow) {
      return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
    }

    const valid = await bcrypt.compare(currentPassword, userRow.password);
    if (!valid) {
      return NextResponse.json({ error: 'Kata sandi saat ini tidak sesuai.' }, { status: 401 });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    const { error: updateErr } = await supabase
      .from('users')
      .update({
        password: newHash,
        must_change_password: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userRow.id);

    if (updateErr) throw updateErr;

    let deviceId: number | null = sessionUser.deviceId ?? null;
    if (userRow.role !== 'superadmin' && isStaffRole(userRow.role, userRow.email) && userRow.hotel_id) {
      const primaryDev = await ensureInitialPrimaryDevice({
        hotelId: userRow.hotel_id,
        userId: userRow.id,
      });
      if (primaryDev) deviceId = primaryDev.id;
    }

    await setSessionCookie({
      userId: userRow.id,
      email: userRow.email,
      role: userRow.role,
      name: userRow.name,
      hotelId: userRow.hotel_id ?? null,
      loginId: userRow.login_id ?? null,
      mustChangePassword: false,
      deviceId,
    });

    await recordAuditLog({
      hotelId: userRow.hotel_id ?? null,
      userId: userRow.id,
      deviceId,
      action: 'forced_password_reset_completed',
      entityType: 'users',
      entityId: userRow.id,
    });

    const redirectTo =
      userRow.role === 'superadmin'
        ? '/superadmin'
        : isStaffRole(userRow.role, userRow.email)
          ? '/admin'
          : '/';

    return NextResponse.json({ status: 'success', redirectTo });
  } catch (err) {
    console.error('Change password error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui kata sandi.' }, { status: 500 });
  }
}
