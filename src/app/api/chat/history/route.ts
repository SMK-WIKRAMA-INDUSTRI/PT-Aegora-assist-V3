import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get('session_id');
  if (!sessionId) {
    return NextResponse.json({ status: 'success', data: { messages: [] } });
  }

  const conversation = await prisma.conversation.findUnique({
    where: { sessionId },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });

  if (!conversation) {
    return NextResponse.json({ status: 'success', data: { messages: [] } });
  }

  const messages = conversation.messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    facility: m.facilityData,
    time: m.createdAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB',
  }));

  return NextResponse.json({
    status: 'success',
    data: {
      conversation_id: conversation.id,
      session_id: conversation.sessionId,
      title: conversation.title,
      messages,
    },
  });
}
