import { NextResponse } from 'next/server';
import { getSessionUser, isStaffRole } from '@/lib/auth';

function goneResponse() {
  return NextResponse.json(
    {
      error:
        'Endpoint /api/admin has been retired. Use RESTful /api/partner/bookings, /api/partner/tasks, /api/partner/orders, and /api/partner/settings.',
    },
    { status: 410 }
  );
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isStaffRole(user.role, user.email)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  return goneResponse();
}

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isStaffRole(user.role, user.email)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  return goneResponse();
}
