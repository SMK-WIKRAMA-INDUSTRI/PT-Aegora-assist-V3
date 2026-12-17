import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireSuperAdmin } from '@/lib/superadmin';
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
    const reason = String(body.reason || '').trim();
    if (!reason) {
      return NextResponse.json({ error: 'Rejection reason is required.' }, { status: 422 });
    }

    const nowIso = new Date().toISOString();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('partner_applications')
      .update({
        status: 'rejected',
        rejection_reason: reason,
        reviewed_by_user_id: admin.id,
        reviewed_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', appId)
      .select('id, status')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    }

    await recordAuditLog({
      userId: admin.id,
      action: 'reject_partner_application',
      entityType: 'partner_applications',
      entityId: appId,
      metadata: { reason },
    });

    return NextResponse.json({ status: 'success', application: data });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/superadmin/applications/[id]/reject error:', err);
    return NextResponse.json({ error: 'Failed to reject application.' }, { status: 500 });
  }
}
