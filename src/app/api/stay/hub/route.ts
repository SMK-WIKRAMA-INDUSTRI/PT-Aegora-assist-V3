import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';
import { resolveConciergeState, toolGetFolio } from '@/lib/conciergeTools';

/**
 * Loads the "My Stay" (Menginap Saya) hub data for a verified checked-in guest:
 * hotel active services (spa/dining), live running folio, task status tracker, and chat messages.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const sessionIdParam = url.searchParams.get('sessionId');
    const bookingCodeParam = url.searchParams.get('bookingCode')?.trim().toUpperCase();
    const supabase = getSupabaseAdmin();

    let sessionId = sessionIdParam;
    let bookingId: number | null = null;

    if (bookingCodeParam) {
      const { data: bRow } = await supabase
        .from('guest_bookings')
        .select('id, status')
        .eq('booking_code', bookingCodeParam)
        .eq('status', 'checked_in')
        .maybeSingle();
      if (bRow) {
        bookingId = bRow.id;
        sessionId = sessionId || `stay_${bookingCodeParam.toLowerCase()}`;
      }
    } else if (!sessionId) {
      const user = await getSessionUser();
      if (user) {
        const { data: activeStay } = await supabase
          .from('guest_bookings')
          .select('id, booking_code')
          .or(`user_id.eq.${user.id},guest_email.ilike.${user.email.toLowerCase()}`)
          .eq('status', 'checked_in')
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (activeStay) {
          bookingId = activeStay.id;
          sessionId = `stay_${activeStay.booking_code.toLowerCase()}`;
        }
      }
    }

    const ctx = await resolveConciergeState(sessionId, { bookingId });
    if (ctx.tier !== 'in_stay' || !ctx.hotelId || !ctx.bookingId) {
      return NextResponse.json({
        status: 'success',
        verified: false,
      });
    }

    const [folio, servicesRes, tasksRes, msgsRes] = await Promise.all([
      toolGetFolio(ctx),
      supabase
        .from('services')
        .select('id, category, name, description, price, operating_hours, location')
        .eq('hotel_id', ctx.hotelId)
        .eq('is_active', true)
        .order('id', { ascending: true }),
      ctx.conversationId
        ? supabase
            .from('tasks')
            .select('id, task_code, department, title, description, room_number, priority, status, created_at, updated_at')
            .eq('hotel_id', ctx.hotelId)
            .eq('conversation_id', ctx.conversationId)
            .order('created_at', { ascending: false })
            .limit(30)
        : Promise.resolve({ data: [] }),
      ctx.conversationId
        ? supabase
            .from('messages')
            .select('id, role, content, created_at')
            .eq('conversation_id', ctx.conversationId)
            .order('id', { ascending: true })
            .limit(40)
        : Promise.resolve({ data: [] }),
    ]);

    return NextResponse.json({
      status: 'success',
      verified: true,
      sessionId: ctx.sessionId,
      context: {
        tier: ctx.tier,
        hotelId: ctx.hotelId,
        hotelName: ctx.hotelName,
        hotelSlug: ctx.hotelSlug,
        bookingId: ctx.bookingId,
        bookingCode: ctx.bookingCode,
        roomNumber: ctx.roomNumber,
        guestName: ctx.guestName,
      },
      folio: folio.ok ? folio : null,
      services: (servicesRes.data || []).map((s) => ({
        id: s.id,
        category: s.category,
        name: s.name,
        description: s.description,
        price: Number(s.price) || 0,
        operatingHours: s.operating_hours,
        location: s.location,
      })),
      tasks: tasksRes.data || [],
      messages: msgsRes.data || [],
    });
  } catch (err) {
    console.error('GET /api/stay/hub error:', err);
    return NextResponse.json({ error: 'Failed to load My Stay hub.' }, { status: 500 });
  }
}
