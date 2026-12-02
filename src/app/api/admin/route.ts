import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser, isStaffRole } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isStaffRole(user.role, user.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [tickets, orders, bookings, escalations, personaSetting] = await Promise.all([
    prisma.housekeepingTicket.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.roomOrder.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.guestBooking.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.urgentEscalation.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.hotelSetting.findUnique({ where: { key: 'ai_persona' } }),
  ]);

  return NextResponse.json({
    status: 'success',
    data: {
      tickets,
      orders,
      bookings,
      escalations,
      aiPersona: personaSetting?.value || 'jakarta_business',
    },
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isStaffRole(user.role, user.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const { action, id, status, aiPersona } = body;

  if (action === 'update_persona' && aiPersona) {
    await prisma.hotelSetting.upsert({
      where: { key: 'ai_persona' },
      update: { value: String(aiPersona) },
      create: { key: 'ai_persona', value: String(aiPersona) },
    });
    return NextResponse.json({ status: 'success' });
  }

  if (action === 'update_ticket' && id && status) {
    await prisma.housekeepingTicket.update({ where: { id: Number(id) }, data: { status: String(status) } });
    return NextResponse.json({ status: 'success' });
  }

  if (action === 'update_escalation' && id && status) {
    await prisma.urgentEscalation.update({ where: { id: Number(id) }, data: { status: String(status) } });
    return NextResponse.json({ status: 'success' });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
