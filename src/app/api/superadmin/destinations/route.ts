import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireSuperAdmin, slugify } from '@/lib/superadmin';
import { recordAuditLog, TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    await requireSuperAdmin();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from('destinations').select('*').order('id', { ascending: true });
    if (error) throw error;
    return NextResponse.json({ status: 'success', destinations: data || [] });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/superadmin/destinations error:', err);
    return NextResponse.json({ error: 'Failed to load destinations.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireSuperAdmin();
    const body = await req.json();
    const name = String(body.name || '').trim();
    const slug = slugify(String(body.slug || name));
    const country = String(body.country || 'Indonesia').trim();
    const category = String(body.category || 'Coastal Cliffs').trim();
    const centerLat = Number(body.centerLat);
    const centerLng = Number(body.centerLng);

    if (!name || Number.isNaN(centerLat) || Number.isNaN(centerLng)) {
      return NextResponse.json({ error: 'Name, centerLat, and centerLng are required.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('destinations')
      .insert({
        name,
        slug,
        country,
        category,
        description: body.description ? String(body.description) : null,
        description_en: body.descriptionEn ? String(body.descriptionEn) : null,
        image_url: body.imageUrl ? String(body.imageUrl) : null,
        center_lat: centerLat,
        center_lng: centerLng,
        updated_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error || !data) throw error || new Error('Insert destination failed');

    await recordAuditLog({
      userId: admin.id,
      action: 'create_destination',
      entityType: 'destinations',
      entityId: data.id,
      metadata: { name, slug },
    });

    return NextResponse.json({ status: 'success', destination: data }, { status: 201 });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/superadmin/destinations error:', err);
    return NextResponse.json({ error: 'Failed to create destination.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const admin = await requireSuperAdmin();
    const body = await req.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: 'Destination id is required.' }, { status: 422 });
    }

    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) payload.name = String(body.name).trim();
    if (body.slug !== undefined) payload.slug = slugify(String(body.slug));
    if (body.country !== undefined) payload.country = String(body.country).trim();
    if (body.category !== undefined) payload.category = String(body.category).trim();
    if (body.description !== undefined) payload.description = body.description ? String(body.description) : null;
    if (body.descriptionEn !== undefined) payload.description_en = body.descriptionEn ? String(body.descriptionEn) : null;
    if (body.imageUrl !== undefined) payload.image_url = body.imageUrl ? String(body.imageUrl) : null;
    if (body.centerLat !== undefined) payload.center_lat = Number(body.centerLat);
    if (body.centerLng !== undefined) payload.center_lng = Number(body.centerLng);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('destinations')
      .update(payload)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Destination not found.' }, { status: 404 });

    await recordAuditLog({
      userId: admin.id,
      action: 'update_destination',
      entityType: 'destinations',
      entityId: id,
      metadata: payload,
    });

    return NextResponse.json({ status: 'success', destination: data });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('PATCH /api/superadmin/destinations error:', err);
    return NextResponse.json({ error: 'Failed to update destination.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const admin = await requireSuperAdmin();
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ error: 'Destination id is required.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('destinations').delete().eq('id', id);
    if (error) throw error;

    await recordAuditLog({
      userId: admin.id,
      action: 'delete_destination',
      entityType: 'destinations',
      entityId: id,
    });

    return NextResponse.json({ status: 'success' });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('DELETE /api/superadmin/destinations error:', err);
    return NextResponse.json({ error: 'Failed to delete destination (check if hotels reference it).' }, { status: 500 });
  }
}
