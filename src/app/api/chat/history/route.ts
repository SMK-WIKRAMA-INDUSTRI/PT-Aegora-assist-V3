import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get('session_id');
  if (!sessionId) {
    return NextResponse.json({ status: 'success', data: { messages: [] } });
  }

  const supabase = getSupabaseAdmin();
  const { data: conversation } = await supabase
    .from('conversations')
    .select('id, session_id, title')
    .eq('session_id', sessionId)
    .maybeSingle();

  if (!conversation) {
    return NextResponse.json({ status: 'success', data: { messages: [] } });
  }

  const { data: rawMessages } = await supabase
    .from('messages')
    .select('id, role, content, facility_data, created_at')
    .eq('conversation_id', conversation.id)
    .order('created_at', { ascending: true });

  const messages = (rawMessages || []).map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    facility: m.facility_data,
    time:
      new Date(m.created_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }) + ' WIB',
  }));

  return NextResponse.json({
    status: 'success',
    data: {
      conversation_id: conversation.id,
      session_id: conversation.session_id,
      title: conversation.title,
      messages,
    },
  });
}
