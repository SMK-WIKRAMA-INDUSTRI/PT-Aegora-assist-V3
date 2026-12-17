import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { resolveActivePartnerHotelId } from '@/lib/multiProperty';
import { computeHotelAnalytics } from '@/lib/analytics';
import { TenantIsolationError } from '@/lib/tenant';

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    const url = new URL(req.url);
    const requestedHotelId = Number(url.searchParams.get('hotelId') || 0) || null;
    const hotelId = await resolveActivePartnerHotelId(user, requestedHotelId);

    const report = await computeHotelAnalytics(hotelId);
    if (!report) {
      return NextResponse.json({ error: 'Hotel not found.' }, { status: 404 });
    }

    return NextResponse.json({ status: 'success', report });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/partner/analytics error:', err);
    return NextResponse.json({ error: 'Failed to generate hotel analytics report.' }, { status: 500 });
  }
}
