import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { provisionHotelAndAdmin, requireSuperAdmin, slugify } from '@/lib/superadmin';
import { recordAuditLog, TenantIsolationError } from '@/lib/tenant';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await context.params;
    const appId = Number(id);
    if (!appId) {
      return NextResponse.json({ error: 'Invalid application ID.' }, { status: 400 });
    }

    const body = await req.json();
    const commissionPercent = Number(body.commissionPercent ?? 10);
    const lat = body.lat !== undefined && body.lat !== '' ? Number(body.lat) : null;
    const lng = body.lng !== undefined && body.lng !== '' ? Number(body.lng) : null;

    const supabase = getSupabaseAdmin();
    const { data: appRow, error: findErr } = await supabase
      .from('partner_applications')
      .select('*')
      .eq('id', appId)
      .maybeSingle();

    if (findErr) throw findErr;
    if (!appRow) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    }
    if (appRow.status !== 'pending') {
      return NextResponse.json({ error: `Application is already ${appRow.status}.` }, { status: 409 });
    }

    let destinationId: number | null = Number(body.destinationId) || appRow.destination_id || null;
    if (!destinationId) {
      // Auto-create destination if applicant entered a custom destination name
      const destSlug = slugify(appRow.destination_name);
      const { data: existingDest } = await supabase
        .from('destinations')
        .select('id')
        .eq('slug', destSlug)
        .maybeSingle();

      if (existingDest) {
        destinationId = existingDest.id;
      } else {
        const { data: newDest, error: destErr } = await supabase
          .from('destinations')
          .insert({
            name: appRow.destination_name,
            slug: destSlug,
            country: 'Indonesia',
            category: 'Coastal Cliffs',
            center_lat: lat ?? -8.65,
            center_lng: lng ?? 115.2167,
            updated_at: new Date().toISOString(),
          })
          .select('id')
          .single();
        if (destErr || !newDest) throw destErr || new Error('Failed to create destination');
        destinationId = newDest.id;
      }
    }

    const provisioned = await provisionHotelAndAdmin({
      superAdminId: admin.id,
      hotelName: appRow.hotel_name,
      destinationId: destinationId as number,
      address: appRow.address,
      contactEmail: appRow.email,
      contactPhone: appRow.whatsapp,
      picName: appRow.pic_name,
      commissionPercent,
      lat,
      lng,
      status: 'onboarding',
    });

    const nowIso = new Date().toISOString();
    await supabase
      .from('partner_applications')
      .update({
        status: 'approved',
        hotel_id: provisioned.hotel.id,
        reviewed_by_user_id: admin.id,
        reviewed_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', appId);

    await recordAuditLog({
      hotelId: provisioned.hotel.id,
      userId: admin.id,
      action: 'approve_partner_application',
      entityType: 'partner_applications',
      entityId: appId,
      metadata: { commissionPercent, lat, lng },
    });

    return NextResponse.json({
      status: 'success',
      hotel: provisioned.hotel,
      credentials: provisioned.credentials,
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/superadmin/applications/[id]/approve error:', err);
    return NextResponse.json({ error: 'Failed to approve application.' }, { status: 500 });
  }
}
