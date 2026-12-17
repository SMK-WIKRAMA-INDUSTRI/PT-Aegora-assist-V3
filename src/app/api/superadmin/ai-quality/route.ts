import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/superadmin';
import { computeSuperAdminAiQualityAndAlerts } from '@/lib/analytics';
import { getSupabaseAdmin } from '@/lib/supabase';
import { TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    await requireSuperAdmin();
    const data = await computeSuperAdminAiQualityAndAlerts();
    return NextResponse.json({ status: 'success', ...data });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/superadmin/ai-quality error:', err);
    return NextResponse.json({ error: 'Failed to load AI Quality insights.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await requireSuperAdmin();
    const body = (await req.json()) as { id?: number; resolved?: boolean };
    const id = Number(body.id || 0);
    if (!id) {
      return NextResponse.json({ error: 'Event id is required.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    await supabase
      .from('ai_quality_events')
      .update({ resolved: body.resolved !== false })
      .eq('id', id);

    return NextResponse.json({ status: 'success', id, resolved: body.resolved !== false });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('PATCH /api/superadmin/ai-quality error:', err);
    return NextResponse.json({ error: 'Failed to update AI quality event.' }, { status: 500 });
  }
}
