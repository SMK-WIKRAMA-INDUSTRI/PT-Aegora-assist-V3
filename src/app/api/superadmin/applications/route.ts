import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireSuperAdmin } from '@/lib/superadmin';
import { TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    await requireSuperAdmin();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('partner_applications')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ status: 'success', applications: data || [] });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/superadmin/applications error:', err);
    return NextResponse.json({ error: 'Failed to load partner applications.' }, { status: 500 });
  }
}
