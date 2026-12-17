import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireSuperAdmin } from '@/lib/superadmin';
import { TenantIsolationError } from '@/lib/tenant';

export async function GET(req: Request) {
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(req.url);
    const hotelIdParam = searchParams.get('hotelId');

    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (hotelIdParam && Number(hotelIdParam) > 0) {
      query = query.eq('hotel_id', Number(hotelIdParam));
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({ status: 'success', logs: data || [] });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/superadmin/audit-logs error:', err);
    return NextResponse.json({ error: 'Failed to load audit logs.' }, { status: 500 });
  }
}
