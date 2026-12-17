import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSupabaseAdmin } from '@/lib/supabase';
import { generateTempPassword, requireSuperAdmin } from '@/lib/superadmin';
import { sendPartnerCredentialsEmail } from '@/lib/email';
import { recordAuditLog, TenantIsolationError } from '@/lib/tenant';

const ALLOWED_STATUSES = new Set(['pending', 'onboarding', 'active', 'paused', 'rejected']);

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await context.params;
    const hotelId = Number(id);
    if (!hotelId) {
      return NextResponse.json({ error: 'Invalid hotel ID.' }, { status: 400 });
    }

    const body = await req.json();
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    if (body.action === 'reset_admin_password') {
      const { data: hotel } = await supabase
        .from('hotels')
        .select('id, name')
        .eq('id', hotelId)
        .maybeSingle();

      if (!hotel) {
        return NextResponse.json({ error: 'Hotel not found.' }, { status: 404 });
      }

      const { data: adminUser } = await supabase
        .from('users')
        .select('id, name, email, login_id')
        .eq('hotel_id', hotelId)
        .in('role', ['hotel_admin', 'staff', 'admin'])
        .limit(1)
        .maybeSingle();

      if (!adminUser) {
        return NextResponse.json({ error: 'No hotel admin account found for this hotel.' }, { status: 404 });
      }

      const tempPassword = generateTempPassword();
      const passwordHash = await bcrypt.hash(tempPassword, 10);

      const { error: updErr } = await supabase
        .from('users')
        .update({
          password: passwordHash,
          must_change_password: true,
          updated_at: nowIso,
        })
        .eq('id', adminUser.id);

      if (updErr) throw updErr;

      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
      await sendPartnerCredentialsEmail({
        to: adminUser.email,
        hotelId: hotel.id,
        hotelName: hotel.name,
        picName: adminUser.name,
        loginId: adminUser.login_id || adminUser.email,
        tempPassword,
        loginUrl: `${baseUrl}/login`,
      });

      await recordAuditLog({
        hotelId: hotel.id,
        userId: admin.id,
        action: 'reset_hotel_admin_password',
        entityType: 'users',
        entityId: adminUser.id,
        metadata: { email: adminUser.email, loginId: adminUser.login_id },
      });

      return NextResponse.json({
        status: 'success',
        credentials: {
          email: adminUser.email,
          loginId: adminUser.login_id,
          tempPassword,
        },
      });
    }

    const updatePayload: Record<string, unknown> = { updated_at: nowIso };
    if (body.status !== undefined) {
      const nextStatus = String(body.status);
      if (!ALLOWED_STATUSES.has(nextStatus)) {
        return NextResponse.json({ error: 'Invalid hotel status.' }, { status: 422 });
      }
      updatePayload.status = nextStatus;
    }
    if (body.commissionPercent !== undefined) {
      updatePayload.commission_percent = Number(body.commissionPercent);
    }
    if (body.lat !== undefined) {
      updatePayload.lat = body.lat === '' || body.lat === null ? null : Number(body.lat);
    }
    if (body.lng !== undefined) {
      updatePayload.lng = body.lng === '' || body.lng === null ? null : Number(body.lng);
    }

    const { data: updated, error } = await supabase
      .from('hotels')
      .update(updatePayload)
      .eq('id', hotelId)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    if (!updated) {
      return NextResponse.json({ error: 'Hotel not found.' }, { status: 404 });
    }

    await recordAuditLog({
      hotelId,
      userId: admin.id,
      action: 'update_hotel',
      entityType: 'hotels',
      entityId: hotelId,
      metadata: updatePayload,
    });

    return NextResponse.json({ status: 'success', hotel: updated });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('PATCH /api/superadmin/hotels/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update hotel.' }, { status: 500 });
  }
}
