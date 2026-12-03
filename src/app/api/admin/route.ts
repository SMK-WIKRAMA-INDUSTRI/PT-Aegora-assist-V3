import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser, isStaffRole } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isStaffRole(user.role, user.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const supabase = getSupabaseAdmin();
  const [ticketsRes, ordersRes, bookingsRes, escalationsRes, personaRes] = await Promise.all([
    supabase
      .from('housekeeping_tickets')
      .select('id, ticket_code, room_number, items, status, created_at')
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('room_orders')
      .select('id, order_code, room_number, type, status, created_at')
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('guest_bookings')
      .select('id, booking_code, guest_name, room_type, status, created_at')
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('urgent_escalations')
      .select('id, room_number, guest_message, priority, status, created_at')
      .order('created_at', { ascending: false })
      .limit(30),
    supabase.from('hotel_settings').select('value').eq('key', 'ai_persona').maybeSingle(),
  ]);

  const tickets = (ticketsRes.data || []).map((t) => ({
    id: t.id,
    ticketCode: t.ticket_code,
    roomNumber: t.room_number,
    items: t.items,
    status: t.status,
  }));

  const orders = (ordersRes.data || []).map((o) => ({
    id: o.id,
    orderCode: o.order_code,
    roomNumber: o.room_number,
    type: o.type,
    status: o.status,
  }));

  const bookings = (bookingsRes.data || []).map((b) => ({
    id: b.id,
    bookingCode: b.booking_code,
    guestName: b.guest_name,
    roomType: b.room_type,
    status: b.status,
  }));

  const escalations = (escalationsRes.data || []).map((e) => ({
    id: e.id,
    roomNumber: e.room_number,
    guestMessage: e.guest_message,
    priority: e.priority,
    status: e.status,
  }));

  return NextResponse.json({
    status: 'success',
    data: {
      tickets,
      orders,
      bookings,
      escalations,
      aiPersona: personaRes.data?.value || 'jakarta_business',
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
  const supabase = getSupabaseAdmin();
  const nowIso = new Date().toISOString();

  if (action === 'update_persona' && aiPersona) {
    await supabase
      .from('hotel_settings')
      .upsert({ key: 'ai_persona', value: String(aiPersona), updated_at: nowIso }, { onConflict: 'key' });
    return NextResponse.json({ status: 'success' });
  }

  if (action === 'update_ticket' && id && status) {
    await supabase
      .from('housekeeping_tickets')
      .update({ status: String(status), updated_at: nowIso })
      .eq('id', Number(id));
    return NextResponse.json({ status: 'success' });
  }

  if (action === 'update_escalation' && id && status) {
    await supabase
      .from('urgent_escalations')
      .update({ status: String(status), updated_at: nowIso })
      .eq('id', Number(id));
    return NextResponse.json({ status: 'success' });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
