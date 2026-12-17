import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';
import { recordAuditLog, resolveTenantScope, TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('hotel_settings')
      .select('value')
      .eq('hotel_id', where.hotelId)
      .eq('key', 'ai_persona')
      .maybeSingle();

    if (error) throw error;

    return NextResponse.json({
      status: 'success',
      aiPersona: data?.value || 'jakarta_business',
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('Partner settings GET error:', err);
    return NextResponse.json({ error: 'Failed to load settings.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);

    const body = await req.json();
    const aiPersona = String(body.aiPersona || '').trim();
    if (!aiPersona) {
      return NextResponse.json({ error: 'aiPersona is required.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('hotel_settings').upsert(
      {
        hotel_id: where.hotelId,
        key: 'ai_persona',
        value: aiPersona,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'hotel_id,key' }
    );

    if (error) throw error;

    await recordAuditLog({
      hotelId: where.hotelId,
      userId: user?.id,
      action: 'update_ai_persona',
      entityType: 'hotel_settings',
      entityId: `${where.hotelId}:ai_persona`,
      metadata: { aiPersona },
    });

    return NextResponse.json({ status: 'success', aiPersona });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('Partner settings PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update settings.' }, { status: 500 });
  }
}
