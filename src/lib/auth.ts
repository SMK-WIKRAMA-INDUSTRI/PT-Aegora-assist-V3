import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { getSupabaseAdmin } from './supabase';

export const COOKIE_NAME = 'aegora_session';

function getSecretKey() {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set in production.');
    }
    return new TextEncoder().encode('aegora-assist-dev-secret-jwt-key');
  }
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: number;
  email: string;
  role: string;
  name: string;
  hotelId?: number | null;
  loginId?: string | null;
  mustChangePassword?: boolean;
  deviceId?: number | null;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.userId !== 'number' || typeof payload.email !== 'string') {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      role: String(payload.role || 'guest'),
      name: String(payload.name || ''),
      hotelId: typeof payload.hotelId === 'number' ? payload.hotelId : null,
      loginId: typeof payload.loginId === 'string' ? payload.loginId : null,
      mustChangePassword: Boolean(payload.mustChangePassword),
      deviceId: typeof payload.deviceId === 'number' ? payload.deviceId : null,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  try {
    const supabase = getSupabaseAdmin();
    const { data: user, error } = await supabase
      .from('users')
      .select('id, name, email, login_id, role, hotel_id, must_change_password, phone, created_at')
      .eq('id', payload.userId)
      .maybeSingle();

    if (error || !user) return null;

    let deviceInfo: { id: number; name: string; department: string; isPrimary: boolean } | null = null;
    if (payload.deviceId) {
      const { data: dev } = await supabase
        .from('devices')
        .select('id, name, department, is_primary, is_approved, revoked_at')
        .eq('id', payload.deviceId)
        .eq('user_id', user.id)
        .maybeSingle();

      // Immediate logout if device was revoked or unapproved
      if (!dev || !dev.is_approved || dev.revoked_at) {
        return null;
      }

      deviceInfo = {
        id: dev.id,
        name: dev.name,
        department: dev.department,
        isPrimary: Boolean(dev.is_primary),
      };

      await supabase
        .from('devices')
        .update({ last_active_at: new Date().toISOString() })
        .eq('id', dev.id);
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      loginId: user.login_id ?? null,
      role: user.role,
      hotelId: user.hotel_id ?? null,
      mustChangePassword: Boolean(user.must_change_password),
      deviceId: deviceInfo?.id ?? null,
      device: deviceInfo,
      phone: user.phone,
      createdAt: new Date(user.created_at),
    };
  } catch {
    return null;
  }
}

export function isStaffRole(role?: string | null, email?: string | null): boolean {
  return (
    role === 'superadmin' ||
    role === 'hotel_admin' ||
    role === 'staff' ||
    role === 'admin' ||
    Boolean(email && email.includes('admin@'))
  );
}
