import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { generateChatResponse } from '@/lib/netraChat';
import { sendWhatsAppTextMessage } from '@/lib/notifications';

/**
 * Meta WhatsApp Business Cloud API Webhook Verification (GET)
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN || 'aegora-whatsapp-verify-token';
  if (mode === 'subscribe' && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json(
    {
      status: 'ready',
      channel: 'whatsapp_business_api',
      message: 'WhatsApp Business AI Concierge webhook endpoint is active.',
    },
    { status: 200 }
  );
}

/**
 * Meta WhatsApp Business Cloud API Incoming Guest Message Handler (POST)
 * Backed by the exact same multi-tier AI Concierge (`generateChatResponse`) and
 * verified in-stay guardrails (`bookingCode` + sender WhatsApp number).
 */
export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as {
      // Standard Meta Cloud API shape
      entry?: {
        changes?: {
          value?: {
            metadata?: { phone_number_id?: string };
            messages?: {
              id?: string;
              from?: string;
              type?: string;
              text?: { body?: string };
            }[];
          };
        }[];
      }[];
      // Direct sandbox / simulator shape
      from?: string;
      text?: string;
      hotelId?: number;
      destinationId?: number;
      locale?: 'id' | 'en';
    };

    const metaMsg = payload.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    const phoneNumberId = payload.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id || null;

    const fromPhone = String(metaMsg?.from || payload.from || '').trim();
    const rawText = String(metaMsg?.text?.body || payload.text || '').trim();
    const locale = payload.locale === 'en' ? 'en' : 'id';

    if (!fromPhone || !rawText) {
      return NextResponse.json({ status: 'ignored', reason: 'No text message in payload.' }, { status: 200 });
    }

    const digits = fromPhone.replace(/\D/g, '');
    const sessionId = `wa_${digits}`;
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    // Optional hotel lookup from WhatsApp phone_number_id
    let resolvedHotelId = payload.hotelId || null;
    let resolvedDestId = payload.destinationId || null;
    if (!resolvedHotelId && phoneNumberId) {
      const { data: hMatch } = await supabase
        .from('hotels')
        .select('id, destination_id')
        .eq('whatsapp_phone_number_id', phoneNumberId)
        .maybeSingle();
      if (hMatch) {
        resolvedHotelId = hMatch.id;
        resolvedDestId = hMatch.destination_id;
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

    let { data: conversation } = await supabase
      .from('conversations')
      .select('id, session_id, destination_id, hotel_id, booking_id, human_takeover')
      .eq('session_id', sessionId)
      .maybeSingle();

    if (!conversation) {
      const { data: created, error: convErr } = await supabase
        .from('conversations')
        .insert({
          session_id: sessionId,
          destination_id: resolvedDestId,
          hotel_id: resolvedHotelId,
          title: `WhatsApp · +${digits}`,
          updated_at: nowIso,
        })
        .select('id, session_id, destination_id, hotel_id, booking_id, human_takeover')
        .single();
      if (convErr || !created) throw convErr || new Error('Failed to create WhatsApp conversation');
      conversation = created;
    }

    await supabase.from('messages').insert({
      conversation_id: conversation.id,
      role: 'user',
      content: rawText,
      updated_at: nowIso,
    });

    const { data: recentMsgs } = await supabase
      .from('messages')
      .select('role, content')
      .eq('conversation_id', conversation.id)
      .order('id', { ascending: false })
      .limit(12);

    const history = [...(recentMsgs || [])].reverse().map((m) => ({ role: m.role, content: m.content }));

    // If the WhatsApp sender supplies a booking code (AEG-BKG-...) without repeating their phone,
    // append the verified WhatsApp sender number so inline verification runs the exact same rules.
    const hasBookingCode = /\bAEG-BKG-[A-Z0-9]+\b/i.test(rawText);
    const hasPhoneInText = /(?:\+?62|0)\d[\d\s-]{7,14}/.test(rawText);
    const effectiveMessage = hasBookingCode && !hasPhoneInText ? `${rawText} +${digits}` : rawText;

    const aiResult = await generateChatResponse(effectiveMessage, history, locale, sessionId, [], {
      destinationId: conversation.destination_id ?? resolvedDestId,
      hotelId: conversation.hotel_id ?? resolvedHotelId,
      bookingId: conversation.booking_id ?? null,
    });

    await supabase.from('messages').insert({
      conversation_id: conversation.id,
      role: 'assistant',
      content: aiResult.content,
      facility_data: aiResult.facility ?? null,
      updated_at: new Date().toISOString(),
    });

    await supabase
      .from('conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', conversation.id);

    const delivery = await sendWhatsAppTextMessage({
      to: digits,
      body: aiResult.content,
      phoneNumberId,
    });

    return NextResponse.json({
      status: 'success',
      channel: 'whatsapp',
      sessionId,
      from: `+${digits}`,
      reply: aiResult.content,
      source: aiResult.source,
      tool_called: aiResult.tool_called ?? null,
      context: aiResult.context ?? null,
      delivery,
    });
  } catch (err) {
    console.error('POST /api/webhooks/whatsapp error:', err);
    return NextResponse.json({ error: 'Failed to process WhatsApp message.' }, { status: 500 });
  }
}
