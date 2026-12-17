import { NextResponse } from 'next/server';
import {
  resolveConciergeState,
  toolCreateFnbOrder,
  toolCreateHousekeepingTask,
  toolCreateSpaBooking,
  toolEscalateToStaff,
} from '@/lib/conciergeTools';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      sessionId?: string;
      bookingId?: number;
      action?: 'housekeeping' | 'spa' | 'fnb' | 'escalate';
      requestText?: string;
      serviceId?: number;
    };

    const ctx = await resolveConciergeState(body.sessionId || null, {
      bookingId: body.bookingId || null,
    });

    if (ctx.tier !== 'in_stay' || !ctx.hotelId || !ctx.bookingId) {
      return NextResponse.json(
        { error: 'In-Stay verification required (booking must be checked_in).' },
        { status: 403 }
      );
    }

    const requestText = String(body.requestText || '').trim();
    if (!requestText) {
      return NextResponse.json({ error: 'Request details are required.' }, { status: 422 });
    }

    if (body.action === 'housekeeping') {
      const res = await toolCreateHousekeepingTask({ ctx, requestText });
      return NextResponse.json({ status: 'success', ...res });
    }

    if (body.action === 'spa') {
      const res = await toolCreateSpaBooking({
        ctx,
        requestText,
        serviceId: body.serviceId || null,
      });
      return NextResponse.json({ status: 'success', ...res });
    }

    if (body.action === 'fnb') {
      const res = await toolCreateFnbOrder({
        ctx,
        requestText,
        serviceId: body.serviceId || null,
      });
      return NextResponse.json({ status: 'success', ...res });
    }

    if (body.action === 'escalate') {
      const res = await toolEscalateToStaff({
        hotelId: ctx.hotelId,
        conversationId: ctx.conversationId,
        roomNumber: ctx.roomNumber,
        reason: requestText,
        sentiment: 'angry',
        priority: 'high',
        title: `In-Stay Escalation · Room ${ctx.roomNumber}`,
      });
      return NextResponse.json({ status: 'success', ...res });
    }

    return NextResponse.json({ error: 'Invalid stay action.' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/stay/action error:', err);
    return NextResponse.json({ error: 'Failed to process stay request.' }, { status: 500 });
  }
}
