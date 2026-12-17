import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { requirePrimaryOrStepUp } from '@/lib/device';
import { getSupabaseAdmin } from '@/lib/supabase';
import type { ExtractedHotelSummary } from '@/lib/rag';
import { slugify } from '@/lib/superadmin';
import { recordAuditLog, resolveTenantScope, TenantIsolationError } from '@/lib/tenant';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    await requirePrimaryOrStepUp(user);
    const { id } = await context.params;
    const docId = Number(id);
    if (!docId) {
      return NextResponse.json({ error: 'Invalid document ID.' }, { status: 400 });
    }

    const body = (await req.json()) as { summary?: ExtractedHotelSummary };
    const supabase = getSupabaseAdmin();

    const { data: doc, error: findErr } = await supabase
      .from('hotel_documents')
      .select('*')
      .eq('id', docId)
      .eq('hotel_id', where.hotelId)
      .maybeSingle();

    if (findErr) throw findErr;
    if (!doc) {
      return NextResponse.json({ error: 'Document not found in this hotel.' }, { status: 404 });
    }

    const summary = (body.summary || doc.extracted_summary || {}) as ExtractedHotelSummary;
    const nowIso = new Date().toISOString();

    // 1. Commit HotelProfile
    await supabase.from('hotel_profiles').upsert(
      {
        hotel_id: where.hotelId,
        tagline: summary.tagline || null,
        description: summary.description || null,
        check_in_time: summary.checkInTime || null,
        check_out_time: summary.checkOutTime || null,
        cancellation_policy: summary.cancellationPolicy || null,
        amenities: summary.amenities || [],
        updated_at: nowIso,
      },
      { onConflict: 'hotel_id' }
    );

    // 2. Commit Rooms (upsert by slug scoped to hotelId)
    if (Array.isArray(summary.rooms)) {
      for (const r of summary.rooms) {
        if (!r.name?.trim()) continue;
        const roomSlug = `h${where.hotelId}-${slugify(r.name)}`;
        await supabase.from('rooms').upsert(
          {
            hotel_id: where.hotelId,
            name: r.name.trim(),
            slug: roomSlug,
            category: r.category || 'deluxe',
            price_per_night: Number(r.pricePerNight) || 1000000,
            capacity: Number(r.capacity) || 2,
            total_units: Number(r.totalUnits) || 5,
            size_sqm: Number(r.sizeSqm) || 32,
            bed_type: r.bedType || '1 King Bed',
            description: r.description || null,
            is_available: true,
            updated_at: nowIso,
          },
          { onConflict: 'slug' }
        );
      }
    }

    // 3. Commit Services (replace active extracted services for this hotel)
    if (Array.isArray(summary.services)) {
      await supabase.from('services').delete().eq('hotel_id', where.hotelId);
      const serviceRows = summary.services
        .filter((s) => s.name?.trim())
        .map((s) => ({
          hotel_id: where.hotelId,
          category: s.category || 'facility',
          name: s.name.trim(),
          description: s.description || null,
          price: Number(s.price) || 0,
          operating_hours: s.operatingHours || null,
          is_active: true,
          updated_at: nowIso,
        }));
      if (serviceRows.length > 0) {
        await supabase.from('services').insert(serviceRows);
      }
    }

    // 4. Demote previous live versions and promote this version
    await supabase
      .from('hotel_documents')
      .update({ is_live: false, updated_at: nowIso })
      .eq('hotel_id', where.hotelId)
      .eq('is_live', true);

    await supabase
      .from('hotel_documents')
      .update({
        status: 'approved',
        is_live: true,
        extracted_summary: summary,
        missing_fields: [],
        approved_by_user_id: user?.id ?? null,
        approved_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', docId)
      .eq('hotel_id', where.hotelId);

    // 5. Auto-transition hotel status to 'active' if midtransMerchantId is populated
    const { data: hotel } = await supabase
      .from('hotels')
      .select('id, status, midtrans_merchant_id')
      .eq('id', where.hotelId)
      .single();

    let nextHotelStatus = hotel?.status || 'onboarding';
    if (hotel && hotel.midtrans_merchant_id && hotel.status !== 'paused' && hotel.status !== 'rejected') {
      nextHotelStatus = 'active';
      await supabase
        .from('hotels')
        .update({ status: 'active', updated_at: nowIso })
        .eq('id', where.hotelId);
    }

    await recordAuditLog({
      hotelId: where.hotelId,
      userId: user?.id,
      action: 'approve_hotel_pdf',
      entityType: 'hotel_documents',
      entityId: docId,
      metadata: {
        version: doc.version,
        roomsCommitted: summary.rooms?.length || 0,
        servicesCommitted: summary.services?.length || 0,
        hotelStatus: nextHotelStatus,
      },
    });

    return NextResponse.json({
      status: 'success',
      hotelStatus: nextHotelStatus,
      autoActivated: nextHotelStatus === 'active',
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/documents/[id]/approve error:', err);
    return NextResponse.json({ error: 'Failed to approve document.' }, { status: 500 });
  }
}
