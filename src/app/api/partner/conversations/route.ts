import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { recordAuditLog, resolveTenantScope, TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('conversations')
      .select('id, session_id, title, human_takeover, taken_over_by_device_id, updated_at, messages(id, role, content, created_at)')
      .eq('hotel_id', where.hotelId)
      .order('updated_at', { ascending: false })
      .limit(30);

    if (error) throw error;

    const conversations = (data || []).map((c) => {
      const msgs = Array.isArray(c.messages) ? [...c.messages] : [];
      msgs.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      return {
        id: c.id,
        sessionId: c.session_id,
        title: c.title,
        humanTakeover: Boolean(c.human_takeover),
        takenOverByDeviceId: c.taken_over_by_device_id,
        updatedAt: c.updated_at,
        messages: msgs,
      };
    });

    return NextResponse.json({ status: 'success', conversations });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/partner/conversations error:', err);
    return NextResponse.json({ error: 'Failed to load conversations.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    const deviceId = user?.deviceId ?? null;

    const body = await req.json();
    const conversationId = Number(body.conversationId);
    const action = body.action === 'handback' ? 'handback' : 'takeover';

    if (!conversationId) {
      return NextResponse.json({ error: 'conversationId required.' }, { status: 422 });
    }

    const nowIso = new Date().toISOString();
    const supabase = getSupabaseAdmin();
    const { data: updated, error } = await supabase
      .from('conversations')
      .update({
        human_takeover: action === 'takeover',
        taken_over_by_device_id: action === 'takeover' ? deviceId : null,
        taken_over_at: action === 'takeover' ? nowIso : null,
        updated_at: nowIso,
      })
      .eq('id', conversationId)
      .eq('hotel_id', where.hotelId)
      .select('id, human_takeover')
      .maybeSingle();

    if (error) throw error;
    if (!updated) {
      return NextResponse.json({ error: 'Conversation not found in this hotel.' }, { status: 404 });
    }

    await recordAuditLog({
      hotelId: where.hotelId,
      userId: user?.id,
      deviceId,
      action: action === 'takeover' ? 'chat_human_takeover' : 'chat_handback_to_ai',
      entityType: 'conversations',
      entityId: conversationId,
    });

    return NextResponse.json({ status: 'success', humanTakeover: Boolean(updated.human_takeover) });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('PATCH /api/partner/conversations error:', err);
    return NextResponse.json({ error: 'Failed to update takeover state.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    const deviceId = user?.deviceId ?? null;

    const body = await req.json();
    const conversationId = Number(body.conversationId);
    const content = String(body.content || '').trim();

    if (!conversationId || !content) {
      return NextResponse.json({ error: 'conversationId and content required.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    const { data: conv } = await supabase
      .from('conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('hotel_id', where.hotelId)
      .maybeSingle();

    if (!conv) {
      return NextResponse.json({ error: 'Conversation not found in this hotel.' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const { data: msg, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        role: 'assistant',
        content,
        updated_at: nowIso,
      })
      .select('id, role, content, created_at')
      .single();

    if (error || !msg) throw error || new Error('Failed to send staff reply');

    await supabase
      .from('conversations')
      .update({ human_takeover: true, taken_over_by_device_id: deviceId, updated_at: nowIso })
      .eq('id', conversationId);

    await recordAuditLog({
      hotelId: where.hotelId,
      userId: user?.id,
      deviceId,
      action: 'staff_chat_reply',
      entityType: 'conversations',
      entityId: conversationId,
    });

    return NextResponse.json({ status: 'success', message: msg });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/conversations error:', err);
    return NextResponse.json({ error: 'Failed to send staff message.' }, { status: 500 });
  }
}
