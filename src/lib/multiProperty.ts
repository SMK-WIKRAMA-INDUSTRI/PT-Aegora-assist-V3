import { cookies } from 'next/headers';
import { getSupabaseAdmin } from './supabase';
import { isStaffRole } from './auth';
import { TenantIsolationError, type TenantUser } from './tenant';

export const ACTIVE_HOTEL_COOKIE = 'aegora_active_hotel';

export interface ManagedPropertySummary {
  id: number;
  name: string;
  slug: string;
  status: string;
  groupId: number | null;
  destinationName: string;
}

/**
 * Returns every property a partner/corporate owner is authorized to manage:
 * - Their primary assigned `user.hotelId`
 * - All hotels belonging to any `hotel_groups` where they are owner or member
 * - All hotels if `role === 'superadmin'`
 */
export async function getManagedHotelsForUser(user: TenantUser | null): Promise<{
  group: { id: number; name: string; slug: string } | null;
  properties: ManagedPropertySummary[];
}> {
  if (!user || !isStaffRole(user.role, user.email)) {
    throw new TenantIsolationError('Forbidden', 403);
  }

  const supabase = getSupabaseAdmin();

  if (user.role === 'superadmin') {
    const { data: allHotels } = await supabase
      .from('hotels')
      .select('id, name, slug, status, group_id, destinations(name)')
      .order('id', { ascending: true });
    return {
      group: null,
      properties: (allHotels || []).map((h) => {
        const dest = Array.isArray(h.destinations) ? h.destinations[0] : h.destinations;
        return {
          id: h.id,
          name: h.name,
          slug: h.slug,
          status: h.status,
          groupId: h.group_id ?? null,
          destinationName: (dest as { name?: string } | null)?.name || '',
        };
      }),
    };
  }

  const [ownedRes, memberRes] = await Promise.all([
    supabase.from('hotel_groups').select('id, name, slug').eq('owner_user_id', user.id),
    supabase.from('hotel_group_members').select('group_id, hotel_groups(id, name, slug)').eq('user_id', user.id),
  ]);

  const groupIds = new Set<number>();
  let primaryGroup: { id: number; name: string; slug: string } | null = null;

  for (const g of ownedRes.data || []) {
    groupIds.add(g.id);
    if (!primaryGroup) primaryGroup = g;
  }
  for (const m of memberRes.data || []) {
    groupIds.add(m.group_id);
    const gObj = Array.isArray(m.hotel_groups) ? m.hotel_groups[0] : m.hotel_groups;
    if (!primaryGroup && gObj) {
      primaryGroup = gObj as { id: number; name: string; slug: string };
    }
  }

  const filterParts: string[] = [];
  if (user.hotelId) filterParts.push(`id.eq.${user.hotelId}`);
  if (groupIds.size > 0) filterParts.push(`group_id.in.(${Array.from(groupIds).join(',')})`);

  if (filterParts.length === 0) {
    return { group: primaryGroup, properties: [] };
  }

  const { data: hotels } = await supabase
    .from('hotels')
    .select('id, name, slug, status, group_id, destinations(name)')
    .or(filterParts.join(','))
    .order('id', { ascending: true });

  return {
    group: primaryGroup,
    properties: (hotels || []).map((h) => {
      const dest = Array.isArray(h.destinations) ? h.destinations[0] : h.destinations;
      return {
        id: h.id,
        name: h.name,
        slug: h.slug,
        status: h.status,
        groupId: h.group_id ?? null,
        destinationName: (dest as { name?: string } | null)?.name || '',
      };
    }),
  };
}

/**
 * Resolves the active partner hotel ID, validating strict multi-property group authorization.
 */
export async function resolveActivePartnerHotelId(
  user: TenantUser | null,
  requestedHotelId?: number | null
): Promise<number> {
  if (!user) {
    throw new TenantIsolationError('Unauthorized', 401);
  }
  const { properties } = await getManagedHotelsForUser(user);
  if (properties.length === 0) {
    throw new TenantIsolationError('Partner account has no assigned properties.', 403);
  }

  const allowedIds = new Set(properties.map((p) => p.id));

  if (requestedHotelId && Number.isInteger(requestedHotelId)) {
    if (!allowedIds.has(requestedHotelId)) {
      throw new TenantIsolationError('Cross-tenant access denied: property not in your managed group.', 403);
    }
    return requestedHotelId;
  }

  try {
    const cookieStore = await cookies();
    const cookieHotelId = Number(cookieStore.get(ACTIVE_HOTEL_COOKIE)?.value || 0);
    if (cookieHotelId && allowedIds.has(cookieHotelId)) {
      return cookieHotelId;
    }
  } catch {
    // cookies() unavailable in non-request contexts
  }

  if (user.hotelId && allowedIds.has(user.hotelId)) {
    return user.hotelId;
  }

  return properties[0].id;
}
