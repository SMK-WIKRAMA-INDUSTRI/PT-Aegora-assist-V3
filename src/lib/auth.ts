import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { getSupabaseAdmin } from './supabase';

const COOKIE_NAME = 'aegora_session';

function getSecretKey() {
  const secret = process.env.JWT_SECRET || 'aegora-assist-super-secret-jwt-key-2026';
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: number;
  email: string;
  role: string;
  name: string;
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
      role: String(payload.role || 'user'),
      name: String(payload.name || ''),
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
      .select('id, name, email, role, phone, created_at')
      .eq('id', payload.userId)
      .maybeSingle();

    if (error || !user) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      createdAt: new Date(user.created_at),
    };
  } catch {
    return null;
  }
}

export function isStaffRole(role?: string | null, email?: string | null): boolean {
  return role === 'staff' || role === 'admin' || Boolean(email && email.includes('admin@'));
}
