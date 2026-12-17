import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getActiveDestinations } from '@/lib/guestSearch';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const includeAll = url.searchParams.get('all') === '1';

    if (includeAll) {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('destinations')
        .select('id, name, slug, country, category, description, description_en, image_url, center_lat, center_lng')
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
          description: d.description ?? null,
          descriptionEn: d.description_en ?? null,
          imageUrl: d.image_url ?? null,
          centerLat: Number(d.center_lat),
          centerLng: Number(d.center_lng),
        })),
      });
    }

    const activeDestinations = await getActiveDestinations();
    return NextResponse.json({
      status: 'success',
      destinations: activeDestinations,
    });
  } catch (err) {
    console.error('GET /api/destinations error:', err);
    return NextResponse.json({ error: 'Failed to load destinations.' }, { status: 500 });
  }
}
