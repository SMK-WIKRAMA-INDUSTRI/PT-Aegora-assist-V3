import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import { getSupabaseAdmin } from './supabase';
import { TenantIsolationError } from './tenant';

export const DEVICE_COOKIE_NAME = 'aegora_device';
export const STEP_UP_COOKIE_NAME = 'aegora_stepup';

export const DEPARTMENT_TABS = [
  'overview',
  'bookings',
  'housekeeping',
  'spa',
  'restaurant',
  'complaints',
  'guest_chat',
] as const;

export type DepartmentTab = (typeof DEPARTMENT_TABS)[number];

export function generateDeviceToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function generateSixDigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function getStepUpSecret() {
  const secret = (process.env.JWT_SECRET || 'aegora-assist-dev-secret-jwt-key').trim();
  return new TextEncoder().encode(secret);
}

export async function setDeviceCookie(deviceToken: string) {
  const cookieStore = await cookies();
  cookieStore.set(DEVICE_COOKIE_NAME, deviceToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function setStepUpCookie(deviceId: number, hotelId: number) {
  const token = await new SignJWT({ deviceId, hotelId, scope: 'sensitive_menu' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30m')
    .sign(getStepUpSecret());

  const cookieStore = await cookies();
  cookieStore.set(STEP_UP_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 30,
  });
}

export async function hasValidStepUp(deviceId: number, hotelId: number): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(STEP_UP_COOKIE_NAME)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getStepUpSecret());
    return payload.deviceId === deviceId && payload.hotelId === hotelId && payload.scope === 'sensitive_menu';
  } catch {
    return false;
  }
}

/**
 * Pure policy check for Sensitive Menu Guard (PDF Context, Rooms & Rates, Finance, Devices, Refund Approvals).
 */
export function isSensitiveMenuAllowed(params: {
  role: string;
  isPrimaryDevice: boolean;
  hasStepUp: boolean;
}): boolean {
  if (params.role === 'superadmin') return true;
  return params.isPrimaryDevice || params.hasStepUp;
}

/**
 * Enforces Primary Device or Step-Up Verification for sensitive partner routes.
 */
export async function requirePrimaryOrStepUp(user: {
  id: number;
  role: string;
  hotelId?: number | null;
  deviceId?: number | null;
  device?: { id: number; isPrimary: boolean } | null;
} | null) {
  if (!user) {
    throw new TenantIsolationError('Unauthorized', 401);
  }
  if (user.role === 'superadmin') return;

  const isPrimary = Boolean(user.device?.isPrimary);
  const deviceId = user.device?.id ?? user.deviceId ?? 0;
  const hotelId = user.hotelId ?? 0;
  const stepUpOk = deviceId && hotelId ? await hasValidStepUp(deviceId, hotelId) : false;

  if (!isSensitiveMenuAllowed({ role: user.role, isPrimaryDevice: isPrimary, hasStepUp: stepUpOk })) {
    throw new TenantIsolationError(
      'Sensitive menu access requires Primary Device or step-up verification code.',
      403
    );
  }
}

/**
 * Determines whether a device should chime for a newly arrived task.
 * - `complaints` alerts ALL devices regardless of department.
 * - Other departments only alert devices assigned to that department (or `overview`).
 */
export function shouldPlayTaskChime(deviceDepartment: string, taskDepartment: string): boolean {
  if (taskDepartment === 'complaints') return true;
  if (deviceDepartment === 'overview') return true;
  return deviceDepartment === taskDepartment;
}

/**
 * Registers the first Primary Device for a hotel admin if none exists yet.
 */
export async function ensureInitialPrimaryDevice(params: {
  hotelId: number;
  userId: number;
  existingToken?: string | null;
}) {
  const supabase = getSupabaseAdmin();
  const { count } = await supabase
    .from('devices')
    .select('*', { count: 'exact', head: true })
    .eq('hotel_id', params.hotelId)
    .eq('is_approved', true)
    .is('revoked_at', null);

  if ((count || 0) > 0) return null;

  const token = params.existingToken || generateDeviceToken();
  const nowIso = new Date().toISOString();
  const { data: dev, error } = await supabase
    .from('devices')
    .insert({
      hotel_id: params.hotelId,
      user_id: params.userId,
      device_token: token,
      name: 'Primary Front Desk Device',
      department: 'overview',
      is_primary: true,
      is_approved: true,
      last_active_at: nowIso,
      updated_at: nowIso,
    })
    .select('id, device_token, name, department, is_primary')
    .single();

  if (error || !dev) return null;
  await setDeviceCookie(token);
  return dev;
}
