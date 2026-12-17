import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { provisionHotelAndAdmin, requireSuperAdmin } from '@/lib/superadmin';
import { TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    await requireSuperAdmin();
    const supabase = getSupabaseAdmin();

    const [hotelsRes, usersRes, destsRes] = await Promise.all([
      supabase.from('hotels').select('*').order('id', { ascending: true }),
      supabase
        .from('users')
        .select('id, name, email, login_id, role, hotel_id, must_change_password')
        .in('role', ['hotel_admin', 'staff', 'admin']),
      supabase.from('destinations').select('id, name, slug'),
    ]);

    if (hotelsRes.error) throw hotelsRes.error;
    const destMap = new Map((destsRes.data || []).map((d) => [d.id, d]));
    const adminByHotel = new Map<number, { id: number; name: string; email: string; loginId: string | null; mustChangePassword: boolean }>();
    for (const u of usersRes.data || []) {
      if (u.hotel_id && !adminByHotel.has(u.hotel_id)) {
        adminByHotel.set(u.hotel_id, {
          id: u.id,
          name: u.name,
          email: u.email,
          loginId: u.login_id ?? null,
          mustChangePassword: Boolean(u.must_change_password),
        });
      }
    }

    const hotels = (hotelsRes.data || []).map((h) => ({
      ...h,
      destinationName: destMap.get(h.destination_id)?.name || '-',
      adminUser: adminByHotel.get(h.id) || null,
    }));

    return NextResponse.json({ status: 'success', hotels });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/superadmin/hotels error:', err);
    return NextResponse.json({ error: 'Failed to load hotels.' }, { status: 500 });
  }
}

/**
 * Manual hotel creation bypassing the public application form.
 */
export async function POST(req: Request) {
  try {
    const admin = await requireSuperAdmin();
    const body = await req.json();

    const hotelName = String(body.hotelName || '').trim();
    const destinationId = Number(body.destinationId);
    const picName = String(body.picName || '').trim();
    const contactEmail = String(body.contactEmail || '').trim().toLowerCase();
    const contactPhone = body.contactPhone ? String(body.contactPhone).trim() : null;
    const address = body.address ? String(body.address).trim() : null;
    const commissionPercent = Number(body.commissionPercent ?? 10);
    const lat = body.lat !== undefined && body.lat !== '' ? Number(body.lat) : null;
    const lng = body.lng !== undefined && body.lng !== '' ? Number(body.lng) : null;
    const status = (['pending', 'onboarding', 'active'].includes(body.status) ? body.status : 'onboarding') as
      | 'pending'
      | 'onboarding'
      | 'active';

    if (!hotelName || !destinationId || !picName || !contactEmail) {
      return NextResponse.json(
        { error: 'Hotel name, destination, PIC name, and contact email are required.' },
        { status: 422 }
      );
    }

    const provisioned = await provisionHotelAndAdmin({
      superAdminId: admin.id,
      hotelName,
      destinationId,
      address,
      contactEmail,
      contactPhone,
      picName,
      commissionPercent,
      lat,
      lng,
      status,
    });

    return NextResponse.json(
      {
        status: 'success',
        hotel: provisioned.hotel,
        credentials: provisioned.credentials,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/superadmin/hotels error:', err);
    return NextResponse.json({ error: 'Failed to create hotel.' }, { status: 500 });
  }
}
