import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getSessionUser } from './auth';
import { getSupabaseAdmin } from './supabase';
import { sendPartnerCredentialsEmail } from './email';
import { recordAuditLog, TenantIsolationError } from './tenant';

export async function requireSuperAdmin() {
  const user = await getSessionUser();
  if (!user) {
    throw new TenantIsolationError('Unauthorized', 401);
  }
  if (user.role !== 'superadmin') {
    throw new TenantIsolationError('Forbidden: Superadmin access required.', 403);
  }
  return user;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

export function generateLoginId(): string {
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AEG-HTL-${code}`;
}

export function generateTempPassword(): string {
  return `Aegora!${crypto.randomBytes(4).toString('hex')}`;
}

export async function provisionHotelAndAdmin(params: {
  superAdminId: number;
  hotelName: string;
  destinationId: number;
  address?: string | null;
  contactEmail: string;
  contactPhone?: string | null;
  picName: string;
  commissionPercent: number;
  lat?: number | null;
  lng?: number | null;
  status?: 'onboarding' | 'active' | 'pending';
}) {
  const supabase = getSupabaseAdmin();
  const nowIso = new Date().toISOString();
  const baseSlug = slugify(params.hotelName);
  const uniqueSlug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

  const { data: hotel, error: hotelErr } = await supabase
    .from('hotels')
    .insert({
      destination_id: params.destinationId,
      name: params.hotelName.trim(),
      slug: uniqueSlug,
      status: params.status || 'onboarding',
      commission_percent: params.commissionPercent,
      lat: params.lat ?? null,
      lng: params.lng ?? null,
      contact_email: params.contactEmail.trim().toLowerCase(),
      contact_phone: params.contactPhone ? params.contactPhone.trim() : null,
      address: params.address ? params.address.trim() : null,
      updated_at: nowIso,
    })
    .select('id, name, slug, status, commission_percent, destination_id')
    .single();

  if (hotelErr || !hotel) {
    throw hotelErr || new Error('Failed to create hotel record');
  }

  // Initialize default per-hotel settings
  await supabase.from('hotel_settings').upsert(
    [
      { hotel_id: hotel.id, key: 'hotel_name', value: hotel.name, updated_at: nowIso },
      { hotel_id: hotel.id, key: 'ai_persona', value: 'jakarta_business', updated_at: nowIso },
      { hotel_id: hotel.id, key: 'proactive_upsell', value: '1', updated_at: nowIso },
    ],
    { onConflict: 'hotel_id,key' }
  );

  const loginId = generateLoginId();
  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 10);
  const normalizedEmail = params.contactEmail.trim().toLowerCase();

  // Check if a user with this email already exists; if not, create hotel_admin
  const { data: existingUser } = await supabase
    .from('users')
    .select('id')
    .eq('email', normalizedEmail)
    .maybeSingle();

  let adminUser: { id: number; email: string; login_id: string | null } | null = null;
  if (existingUser) {
    const { data: updatedUser, error: updErr } = await supabase
      .from('users')
      .update({
        name: params.picName.trim(),
        login_id: loginId,
        role: 'hotel_admin',
        hotel_id: hotel.id,
        must_change_password: true,
        password: passwordHash,
        phone: params.contactPhone ? params.contactPhone.trim() : null,
        updated_at: nowIso,
      })
      .eq('id', existingUser.id)
      .select('id, email, login_id')
      .single();
    if (updErr || !updatedUser) throw updErr || new Error('Failed to update admin user');
    adminUser = updatedUser;
  } else {
    const { data: createdUser, error: usrErr } = await supabase
      .from('users')
      .insert({
        name: params.picName.trim(),
        email: normalizedEmail,
        login_id: loginId,
        role: 'hotel_admin',
        hotel_id: hotel.id,
        must_change_password: true,
        password: passwordHash,
        phone: params.contactPhone ? params.contactPhone.trim() : null,
        updated_at: nowIso,
      })
      .select('id, email, login_id')
      .single();
    if (usrErr || !createdUser) throw usrErr || new Error('Failed to create admin user');
    adminUser = createdUser;
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  await sendPartnerCredentialsEmail({
    to: normalizedEmail,
    hotelId: hotel.id,
    hotelName: hotel.name,
    picName: params.picName,
    loginId,
    tempPassword,
    loginUrl: `${baseUrl}/login`,
  });

  await recordAuditLog({
    hotelId: hotel.id,
    userId: params.superAdminId,
    action: 'provision_hotel_and_admin',
    entityType: 'hotels',
    entityId: hotel.id,
    metadata: {
      hotelName: hotel.name,
      loginId,
      adminUserId: adminUser.id,
      commissionPercent: params.commissionPercent,
    },
  });

  return {
    hotel,
    credentials: {
      loginId,
      email: normalizedEmail,
      tempPassword,
      adminUserId: adminUser.id,
    },
  };
}
