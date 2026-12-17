import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { getSupabaseAdmin } from '@/lib/supabase';
import { isStaffRole, setSessionCookie } from '@/lib/auth';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  DEVICE_COOKIE_NAME,
  ensureInitialPrimaryDevice,
  generateDeviceToken,
  generateSixDigitCode,
  setDeviceCookie,
} from '@/lib/device';
import { sendDeviceVerificationCodeEmail } from '@/lib/email';

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit(req, 'auth:login', 10, 60_000);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.resetAt);
    }

    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email / Login ID dan password wajib diisi.' }, { status: 422 });
    }

    const identifier = String(email).trim();
    const supabase = getSupabaseAdmin();
    const query = supabase
      .from('users')
      .select('id, name, email, login_id, role, hotel_id, must_change_password, password');

    const { data: user, error } = identifier.includes('@')
      ? await query.eq('email', identifier.toLowerCase()).maybeSingle()
      : await query.eq('login_id', identifier.toUpperCase()).maybeSingle();

    if (error) throw error;
    if (!user || !(await bcrypt.compare(String(password), user.password))) {
      return NextResponse.json(
        { error: 'Kombinasi email / Login ID dan password yang Anda masukkan tidak sesuai.' },
        { status: 401 }
      );
    }

    let boundDeviceId: number | null = null;
    const isPartnerStaff = user.role !== 'superadmin' && isStaffRole(user.role, user.email) && user.hotel_id;

    if (isPartnerStaff && !user.must_change_password) {
      const cookieStore = await cookies();
      const existingToken = cookieStore.get(DEVICE_COOKIE_NAME)?.value || null;

      if (existingToken) {
        const { data: matchedDev } = await supabase
          .from('devices')
          .select('id, is_approved, revoked_at')
          .eq('device_token', existingToken)
          .eq('hotel_id', user.hotel_id)
          .maybeSingle();

        if (matchedDev && matchedDev.is_approved && !matchedDev.revoked_at) {
          boundDeviceId = matchedDev.id;
        }
      }

      if (!boundDeviceId) {
        const initialPrimary = await ensureInitialPrimaryDevice({
          hotelId: user.hotel_id,
          userId: user.id,
          existingToken,
        });

        if (initialPrimary) {
          boundDeviceId = initialPrimary.id;
        } else {
          // Unrecognized device: create pending device and send 6-digit verification code
          const newToken = generateDeviceToken();
          const code = generateSixDigitCode();
          const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();

          const { data: hotel } = await supabase
            .from('hotels')
            .select('id, name, contact_email')
            .eq('id', user.hotel_id)
            .single();

          const { data: pendingDev, error: devErr } = await supabase
            .from('devices')
            .insert({
              hotel_id: user.hotel_id,
              user_id: user.id,
              device_token: newToken,
              name: 'Pending Device',
              department: 'overview',
              is_primary: false,
              is_approved: false,
              verification_code: code,
              verification_expires_at: expiresAt,
              updated_at: new Date().toISOString(),
            })
            .select('id')
            .single();

          if (devErr || !pendingDev) throw devErr || new Error('Failed to create pending device');
          await setDeviceCookie(newToken);

          const contactEmail = hotel?.contact_email || user.email;
          await sendDeviceVerificationCodeEmail({
            to: contactEmail,
            hotelId: user.hotel_id,
            hotelName: hotel?.name || `Hotel #${user.hotel_id}`,
            code,
            purpose: 'new_device',
          });

          const masked = contactEmail.replace(/(^.{2}).*(@.*$)/, '$1***$2');
          return NextResponse.json(
            {
              status: 'device_verification_required',
              pendingDeviceId: pendingDev.id,
              maskedContact: masked,
            },
            { status: 202 }
          );
        }
      }
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      hotelId: user.hotel_id ?? null,
      loginId: user.login_id ?? null,
      mustChangePassword: Boolean(user.must_change_password),
      deviceId: boundDeviceId,
    });

    const redirectTo = user.must_change_password
      ? '/change-password'
      : user.role === 'superadmin'
        ? '/superadmin'
        : isStaffRole(user.role, user.email)
          ? '/admin'
          : '/';

    return NextResponse.json({
      status: 'success',
      redirectTo,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        hotelId: user.hotel_id ?? null,
        mustChangePassword: Boolean(user.must_change_password),
        deviceId: boundDeviceId,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan saat memproses login.' }, { status: 500 });
  }
}
