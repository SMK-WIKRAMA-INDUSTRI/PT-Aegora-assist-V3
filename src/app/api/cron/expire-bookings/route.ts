import { NextResponse } from 'next/server';
import { expireStalePendingBookings } from '@/lib/bookingExpiry';

async function handleExpire(req: Request) {
  try {
    const cronSecret = (process.env.CRON_SECRET || '').trim();
    if (cronSecret) {
      const auth = req.headers.get('authorization') || '';
      if (auth !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: 'Unauthorized cron invocation.' }, { status: 401 });
      }
    }

    const result = await expireStalePendingBookings();
    return NextResponse.json({
      status: 'success',
      ...result,
    });
  } catch (err) {
    console.error('Cron expire-bookings error:', err);
    return NextResponse.json({ error: 'Failed to expire unpaid bookings.' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return handleExpire(req);
}

export async function POST(req: Request) {
  return handleExpire(req);
}
