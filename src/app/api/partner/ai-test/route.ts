import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryHotelRag } from '@/lib/rag';
import { resolveTenantScope, TenantIsolationError } from '@/lib/tenant';

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);

    const body = await req.json();
    const query = String(body.query || '').trim();
    const locale = body.locale === 'en' ? 'en' : 'id';
    if (!query) {
      return NextResponse.json({ error: 'Query is required.' }, { status: 422 });
    }

    const result = await queryHotelRag(where.hotelId, query, locale);
    return NextResponse.json({ status: 'success', ...result });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/ai-test error:', err);
    return NextResponse.json({ error: 'Failed to run AI test.' }, { status: 500 });
  }
}
