import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { generateChatResponse } from '@/lib/netraChat';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const message = String(body.message || '').trim();
    const locale = body.locale === 'en' ? 'en' : 'id';
    const sessionId = String(body.session_id || `aegora_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

    if (!message) {
      return NextResponse.json({ error: 'Pesan tidak boleh kosong.' }, { status: 422 });
    }

    const user = await getSessionUser();

    let conversation = await prisma.conversation.findUnique({ where: { sessionId } });
    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          sessionId,
          title: message.slice(0, 40),
          userId: user?.id ?? null,
        },
      });
    } else if (user && !conversation.userId) {
      conversation = await prisma.conversation.update({
        where: { id: conversation.id },
        data: { userId: user.id },
      });
    }

    const userMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'user',
        content: message,
      },
    });

    const recentMessages = await prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { id: 'desc' },
      take: 12,
    });
    const history = recentMessages.reverse().map((m) => ({ role: m.role, content: m.content }));

    const aiResult = await generateChatResponse(message, history, locale, sessionId);

    const assistantMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'assistant',
        content: aiResult.content,
        facilityData: (aiResult.facility as object) ?? undefined,
      },
    });

    const formatTime = (d: Date) =>
      d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';

    return NextResponse.json({
      status: 'success',
      data: {
        conversation_id: conversation.id,
        session_id: conversation.sessionId,
        locale,
        user_message: {
          id: userMessage.id,
          role: 'user',
          content: userMessage.content,
          time: formatTime(userMessage.createdAt),
        },
        assistant_message: {
          id: assistantMessage.id,
          role: 'assistant',
          content: assistantMessage.content,
          facility: assistantMessage.facilityData,
          special_action: aiResult.special_action,
          time: formatTime(assistantMessage.createdAt),
          source: aiResult.source,
        },
      },
    });
  } catch (err) {
    console.error('Chat send error:', err);
    return NextResponse.json({ error: 'Gagal memproses pesan.' }, { status: 500 });
  }
}
