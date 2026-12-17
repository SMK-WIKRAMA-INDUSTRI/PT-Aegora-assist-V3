import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ authenticated: false, savedHotelIds: [], hotels: [] });
    }

    const supabase = getSupabaseAdmin();
    const { data: savedRows, error } = await supabase
      .from('saved_hotels')
      .select('hotel_id, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const ids = (savedRows || []).map((r) => r.hotel_id);
    if (ids.length === 0) {
      return NextResponse.json({ authenticated: true, savedHotelIds: [], hotels: [] });
    }

    const { data: hotels } = await supabase
      .from('hotels')
      .select('id, name, slug, image_url, address, destination_id, destinations(name, slug)')
      .in('id', ids)
      .eq('status', 'active');

    return NextResponse.json({
      authenticated: true,
      savedHotelIds: ids,
      hotels: (hotels || []).map((h) => {
        const dest = Array.isArray(h.destinations) ? h.destinations[0] : h.destinations;
        return {
          id: h.id,
          name: h.name,
          slug: h.slug,
          imageUrl: h.image_url,
          address: h.address,
          destinationName: (dest as { name?: string } | null)?.name || '',
          destinationSlug: (dest as { slug?: string } | null)?.slug || '',
        };
      }),
    });
  } catch (err) {
    console.error('GET /api/wishlist error:', err);
    return NextResponse.json({ error: 'Failed to load saved hotels.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Please sign in to save hotels to your wishlist.' }, { status: 401 });
    }

    const body = (await req.json()) as { hotelId?: number };
    const hotelId = Number(body.hotelId || 0);
    if (!hotelId) {
      return NextResponse.json({ error: 'hotelId is required.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from('saved_hotels')
      .select('id')
      .eq('user_id', user.id)
      .eq('hotel_id', hotelId)
      .maybeSingle();

    let saved = false;
    if (existing) {
      await supabase.from('saved_hotels').delete().eq('id', existing.id);
      saved = false;
    } else {
      await supabase.from('saved_hotels').insert({
        user_id: user.id,
        hotel_id: hotelId,
      });
      saved = true;
    }

    const { data: updated } = await supabase
      .from('saved_hotels')
      .select('hotel_id')
      .eq('user_id', user.id);

    return NextResponse.json({
      status: 'success',
      saved,
      hotelId,
      savedHotelIds: (updated || []).map((r) => r.hotel_id),
    });
  } catch (err) {
    console.error('POST /api/wishlist error:', err);
    return NextResponse.json({ error: 'Failed to update wishlist.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = new URL(req.url);
    const hotelId = Number(url.searchParams.get('hotelId') || 0);
    if (!hotelId) {
      return NextResponse.json({ error: 'hotelId is required.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    await supabase
      .from('saved_hotels')
      .delete()
      .eq('user_id', user.id)
      .eq('hotel_id', hotelId);

    return NextResponse.json({ status: 'success', saved: false, hotelId });
  } catch (err) {
    console.error('DELETE /api/wishlist error:', err);
    return NextResponse.json({ error: 'Failed to remove saved hotel.' }, { status: 500 });
  }
}
