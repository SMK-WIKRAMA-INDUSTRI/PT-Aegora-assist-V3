import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getSessionUser } from '@/lib/auth';
import {
  ACTIVE_HOTEL_COOKIE,
  getManagedHotelsForUser,
  resolveActivePartnerHotelId,
} from '@/lib/multiProperty';
import { TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const [{ group, properties }, activeHotelId] = await Promise.all([
      getManagedHotelsForUser(user),
      resolveActivePartnerHotelId(user),
    ]);

    return NextResponse.json({
      status: 'success',
      activeHotelId,
      group,
      properties,
      multiPropertyEnabled: properties.length > 1,
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/partner/properties error:', err);
    return NextResponse.json({ error: 'Failed to load managed properties.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const body = (await req.json()) as { hotelId?: number };
    const targetHotelId = Number(body.hotelId || 0);
    if (!targetHotelId) {
      return NextResponse.json({ error: 'hotelId is required.' }, { status: 422 });
    }

    const validatedHotelId = await resolveActivePartnerHotelId(user, targetHotelId);
    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_HOTEL_COOKIE, String(validatedHotelId), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });

    return NextResponse.json({
      status: 'success',
      activeHotelId: validatedHotelId,
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/properties error:', err);
    return NextResponse.json({ error: 'Failed to switch active property.' }, { status: 500 });
  }
}
