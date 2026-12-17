import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/superadmin';
import { getSupabaseAdmin } from '@/lib/supabase';
import { TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    await requireSuperAdmin();
    const supabase = getSupabaseAdmin();

    const [groupsRes, hotelsRes, adminsRes] = await Promise.all([
      supabase.from('hotel_groups').select('*').order('id', { ascending: true }),
      supabase.from('hotels').select('id, name, slug, group_id, status').order('id', { ascending: true }),
      supabase.from('users').select('id, name, email, role, hotel_id').in('role', ['hotel_admin', 'superadmin']),
    ]);

    const hotels = hotelsRes.data || [];
    const groups = (groupsRes.data || []).map((g) => ({
      ...g,
      hotels: hotels.filter((h) => h.group_id === g.id),
    }));

    return NextResponse.json({
      status: 'success',
      groups,
      hotels,
      partnerAdmins: adminsRes.data || [],
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/superadmin/groups error:', err);
    return NextResponse.json({ error: 'Failed to load hotel groups.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requireSuperAdmin();
    const body = (await req.json()) as {
      name?: string;
      ownerUserId?: number;
      contactEmail?: string;
      hotelIds?: number[];
    };

    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ error: 'Group name is required.' }, { status: 422 });
    }

    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .concat('-', Date.now().toString(36).slice(-4));

    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    const { data: grp, error } = await supabase
      .from('hotel_groups')
      .insert({
        name,
        slug,
        owner_user_id: body.ownerUserId || null,
        contact_email: body.contactEmail?.trim() || null,
        updated_at: nowIso,
      })
      .select('*')
      .single();

    if (error || !grp) throw error || new Error('Failed to create group');

    if (body.ownerUserId) {
      await supabase.from('hotel_group_members').upsert(
        { group_id: grp.id, user_id: body.ownerUserId, role: 'owner' },
        { onConflict: 'group_id,user_id' }
      );
    }

    if (Array.isArray(body.hotelIds) && body.hotelIds.length > 0) {
      await supabase.from('hotels').update({ group_id: grp.id, updated_at: nowIso }).in('id', body.hotelIds);
    }

    return NextResponse.json({ status: 'success', group: grp }, { status: 201 });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/superadmin/groups error:', err);
    return NextResponse.json({ error: 'Failed to create corporate group.' }, { status: 500 });
  }
}
