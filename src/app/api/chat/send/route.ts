import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';
import { generateChatResponse } from '@/lib/netraChat';
import { getBookingsForUser, serializeBooking } from '@/lib/bookings';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rateLimit';

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit(req, 'chat:send', 30, 60_000);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.resetAt);
    }

    const body = await req.json();
    const message = String(body.message || '').trim();
    const locale = body.locale === 'en' ? 'en' : 'id';
    const sessionId = String(body.session_id || `aegora_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

    const reqDestId = Number(body.destination_id) > 0 ? Number(body.destination_id) : null;
    const reqHotelId = Number(body.hotel_id) > 0 ? Number(body.hotel_id) : null;
    const reqBookingId = Number(body.booking_id) > 0 ? Number(body.booking_id) : null;

    if (!message) {
      return NextResponse.json({ error: 'Pesan tidak boleh kosong.' }, { status: 422 });
    }

    const user = await getSessionUser();
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    const { data: existingConv, error: convFindErr } = await supabase
      .from('conversations')
      .select('id, user_id, destination_id, hotel_id, booking_id, session_id, title, human_takeover')
      .eq('session_id', sessionId)
      .maybeSingle();

    if (convFindErr) throw convFindErr;

    let conversation = existingConv;

    if (!conversation) {
      let resolvedDestId = reqDestId;
      let resolvedHotelId = reqHotelId;
      let resolvedBookingId: number | null = null;

      if (reqBookingId) {
        const { data: bRow } = await supabase
          .from('guest_bookings')
          .select('id, hotel_id, status')
          .eq('id', reqBookingId)
          .maybeSingle();
        if (bRow && bRow.status === 'checked_in') {
          resolvedBookingId = bRow.id;
          resolvedHotelId = bRow.hotel_id;
        }
      }

      if (resolvedHotelId && !resolvedDestId) {
        const { data: hRow } = await supabase
          .from('hotels')
          .select('destination_id')
          .eq('id', resolvedHotelId)
          .maybeSingle();
        resolvedDestId = hRow?.destination_id ?? null;
      }

      const { data: createdConv, error: convCreateErr } = await supabase
        .from('conversations')
        .insert({
          destination_id: resolvedDestId,
          hotel_id: resolvedHotelId,
          booking_id: resolvedBookingId,
          session_id: sessionId,
          title: message.slice(0, 40),
          user_id: user?.id ?? null,
          updated_at: nowIso,
        })
        .select('id, user_id, destination_id, hotel_id, booking_id, session_id, title, human_takeover')
        .single();
      if (convCreateErr || !createdConv) throw convCreateErr || new Error('Gagal membuat percakapan');
      conversation = createdConv;
    } else if (user && !conversation.user_id) {
      const { data: updatedConv } = await supabase
        .from('conversations')
        .update({ user_id: user.id, updated_at: nowIso })
        .eq('id', conversation.id)
        .select('id, user_id, destination_id, hotel_id, booking_id, session_id, title, human_takeover')
        .single();
      if (updatedConv) conversation = updatedConv;
    }

    const { data: userMessage, error: userMsgErr } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversation.id,
        role: 'user',
        content: message,
        updated_at: nowIso,
      })
      .select('id, content, created_at')
      .single();

    if (userMsgErr || !userMessage) throw userMsgErr || new Error('Gagal menyimpan pesan user');

    if (conversation.human_takeover) {
      await supabase.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversation.id);
      const formatTime = (d: Date) =>
        d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';
      return NextResponse.json({
        status: 'success',
        data: {
          conversation_id: conversation.id,
          session_id: conversation.session_id,
          locale,
          human_takeover: true,
          user_message: {
            id: userMessage.id,
            role: 'user',
            content: userMessage.content,
            time: formatTime(new Date(userMessage.created_at)),
          },
          assistant_message: {
            id: `human_${Date.now()}`,
            role: 'assistant',
            content:
              locale === 'en'
                ? 'Your message has been delivered to our hotel staff on duty. A team member will reply shortly.'
                : 'Pesan Anda telah diteruskan langsung ke staf hotel yang bertugas. Tim kami akan segera membalas.',
            facility: null,
            special_action: { type: 'human_takeover_active' },
            time: formatTime(new Date()),
            source: 'human_staff',
          },
        },
      });
    }

    const { data: recentMessages } = await supabase
      .from('messages')
      .select('role, content')
      .eq('conversation_id', conversation.id)
      .order('id', { ascending: false })
      .limit(12);

    const history = [...(recentMessages || [])].reverse().map((m) => ({ role: m.role, content: m.content }));

    const existingBookings = user
      ? (await getBookingsForUser(user, { excludeCancelled: true })).map((b) => serializeBooking(b, locale))
      : [];

    const aiResult = await generateChatResponse(message, history, locale, sessionId, existingBookings);

    const { data: assistantMessage, error: aiMsgErr } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversation.id,
        role: 'assistant',
        content: aiResult.content,
        facility_data: aiResult.facility ?? null,
        updated_at: new Date().toISOString(),
      })
      .select('id, content, facility_data, created_at')
      .single();

    if (aiMsgErr || !assistantMessage) throw aiMsgErr || new Error('Gagal menyimpan pesan AI');

    await supabase
      .from('conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', conversation.id);

    const formatTime = (d: Date) =>
      d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';

    return NextResponse.json({
      status: 'success',
      data: {
        conversation_id: conversation.id,
        session_id: conversation.session_id,
        locale,
        context: aiResult.context ?? null,
        tool_called: aiResult.tool_called ?? null,
        user_message: {
          id: userMessage.id,
          role: 'user',
          content: userMessage.content,
          time: formatTime(new Date(userMessage.created_at)),
        },
        assistant_message: {
          id: assistantMessage.id,
          role: 'assistant',
          content: assistantMessage.content,
          facility: assistantMessage.facility_data,
          special_action: aiResult.special_action,
          time: formatTime(new Date(assistantMessage.created_at)),
          source: aiResult.source,
        },
      },
    });
  } catch (err) {
    console.error('Chat send error:', err);
    return NextResponse.json({ error: 'Gagal memproses pesan.' }, { status: 500 });
  }
}
