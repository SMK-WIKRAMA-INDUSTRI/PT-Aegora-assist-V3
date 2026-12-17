import { getSupabaseAdmin } from './supabase';
import { isStaffRole } from './auth';

export interface TenantUser {
  id: number;
  email: string;
  role: string;
  hotelId: number | null;
}

export class TenantIsolationError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 403) {
    super(message);
    this.name = 'TenantIsolationError';
    this.statusCode = statusCode;
  }
}

/**
 * Resolves the strict tenant scope (`where: { hotelId }`) for partner/admin queries.
 * - `hotel_admin` (and legacy `staff`/`admin`) are strictly locked to `user.hotelId`.
 * - `superadmin` may optionally target a specific `overrideHotelId` if provided.
 */
export function resolveTenantScope(
  user: TenantUser | null,
  overrideHotelId?: number | null
): { where: { hotelId: number }; isSuperAdmin: boolean } {
  if (!user) {
    throw new TenantIsolationError('Unauthorized', 401);
  }
  if (!isStaffRole(user.role, user.email)) {
    throw new TenantIsolationError('Forbidden', 403);
  }

  const isSuperAdmin = user.role === 'superadmin';
  if (isSuperAdmin && overrideHotelId && Number.isInteger(overrideHotelId) && overrideHotelId > 0) {
    return { where: { hotelId: overrideHotelId }, isSuperAdmin: true };
  }

  if (!user.hotelId || !Number.isInteger(user.hotelId) || user.hotelId <= 0) {
    throw new TenantIsolationError('Partner account is not assigned to a hotel.', 403);
  }

  return { where: { hotelId: user.hotelId }, isSuperAdmin };
}

/**
 * Mandatory tenant-isolated SELECT helper for partner/admin tables.
 * Always enforces `.eq('hotel_id', where.hotelId)`.
 */
export async function scopedSelect<T = Record<string, unknown>>(
  table: string,
  user: TenantUser | null,
  columns: string,
  options?: {
    orderBy?: string;
    ascending?: boolean;
    limit?: number;
    overrideHotelId?: number | null;
  }
): Promise<T[]> {
  const { where } = resolveTenantScope(user, options?.overrideHotelId);
  const supabase = getSupabaseAdmin();

  let query = supabase.from(table).select(columns).eq('hotel_id', where.hotelId);
  if (options?.orderBy) {
    query = query.order(options.orderBy, { ascending: options.ascending ?? false });
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return (data || []) as T[];
}

/**
 * Mandatory tenant-isolated UPDATE-by-ID helper for partner/admin tables.
 * Always enforces `.eq('id', id).eq('hotel_id', where.hotelId)` so Hotel #1
 * can never mutate records belonging to Hotel #2.
 */
export async function scopedUpdateById(
  table: string,
  user: TenantUser | null,
  id: number,
  payload: Record<string, unknown>,
  overrideHotelId?: number | null
): Promise<boolean> {
  const { where } = resolveTenantScope(user, overrideHotelId);
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from(table)
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('hotel_id', where.hotelId)
    .select('id')
    .maybeSingle();

  if (error) {
    throw error;
  }
  return Boolean(data);
}

/**
 * Mandatory tenant-isolated INSERT helper for partner/admin tables.
 * Always injects `hotel_id: where.hotelId`.
 */
export async function scopedInsert<T = Record<string, unknown>>(
  table: string,
  user: TenantUser | null,
  payload: Record<string, unknown>,
  selectColumns = '*',
  overrideHotelId?: number | null
): Promise<T> {
  const { where } = resolveTenantScope(user, overrideHotelId);
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from(table)
    .insert({
      ...payload,
      hotel_id: where.hotelId,
      updated_at: new Date().toISOString(),
    })
    .select(selectColumns)
    .single();

  if (error || !data) {
    throw error || new Error(`Failed to insert into ${table}`);
  }
  return data as T;
}

/**
 * Resolves `conversationId` and `hotelId` from a `sessionId` for FK integrity.
 */
export async function resolveConversationContext(
  sessionId?: string | null,
  fallbackHotelId = 1
): Promise<{ conversationId: number | null; hotelId: number }> {
  if (!sessionId) {
    return { conversationId: null, hotelId: fallbackHotelId };
  }

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('conversations')
    .select('id, hotel_id')
    .eq('session_id', sessionId)
    .maybeSingle();

  return {
    conversationId: data?.id ?? null,
    hotelId: data?.hotel_id ?? fallbackHotelId,
  };
}

/**
 * Writes an audit trail entry for sensitive partner/superadmin actions.
 */
export async function recordAuditLog(params: {
  hotelId?: number | null;
  userId?: number | null;
  deviceId?: number | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
}) {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from('audit_logs').insert({
      hotel_id: params.hotelId ?? null,
      user_id: params.userId ?? null,
      device_id: params.deviceId ?? null,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
      metadata: params.metadata ?? null,
      ip_address: params.ipAddress ?? null,
    });
  } catch (err) {
    console.error('AuditLog insert error:', err);
  }
}
