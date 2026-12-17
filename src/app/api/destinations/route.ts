import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('destinations')
      .select('id, name, slug, country, category, center_lat, center_lng')
      .order('name', { ascending: true });

    if (error) throw error;

    return NextResponse.json({
      status: 'success',
      destinations: (data || []).map((d) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        country: d.country,
        category: d.category,
        centerLat: d.center_lat,
        centerLng: d.center_lng,
      })),
    });
  } catch (err) {
    console.error('GET /api/destinations error:', err);
    return NextResponse.json({ error: 'Failed to load destinations.' }, { status: 500 });
  }
}
