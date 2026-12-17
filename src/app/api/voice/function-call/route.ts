import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';
import { getBookingsForUser } from '@/lib/bookings';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rateLimit';
import { resolveConversationContext } from '@/lib/tenant';

function randCode(prefix: string) {
  return `${prefix}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
}

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit(req, 'voice:function-call', 20, 60_000);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.resetAt);
    }

    const body = await req.json();
    const name = String(body.name || '');
    const args = (body.arguments || {}) as Record<string, string>;
    const sessionId = body.session_id ? String(body.session_id) : null;

    switch (name) {
      case 'open_booking_form': {
        const user = await getSessionUser();
        const existing = user ? await getBookingsForUser(user, { excludeCancelled: true }) : [];
        const message =
          existing.length > 0
            ? `Tamu tercatat sudah memiliki reservasi (${existing.map((b) => `${b.roomType} kode ${b.bookingCode}`).join(', ')}). Formulir dengan konfirmasi pemesanan ulang telah dibuka di layar tamu; tanyakan konfirmasi apakah tamu yakin ingin memesan kamar lagi.`
            : 'Formulir reservasi kamar interaktif telah dibuka di layar tamu.';
        return NextResponse.json({
          status: 'success',
          result: {
            opened: true,
            ui_action: 'open_booking_modal',
            has_existing_bookings: existing.length > 0,
            room_type: args.room_type || null,
            message,
          },
        });
      }

      case 'check_booking': {
        const code = String(args.booking_code || '').trim().toUpperCase();
        const supabase = getSupabaseAdmin();
        const { data: booking } = await supabase
          .from('guest_bookings')
          .select('booking_code, guest_name, room_type, check_in_date, check_out_date, status')
          .eq('booking_code', code)
          .maybeSingle();

        if (!booking) {
          return NextResponse.json({
            status: 'success',
            result: { found: false, message: `Kode booking ${code} tidak ditemukan.` },
          });
        }
        return NextResponse.json({
          status: 'success',
          result: {
            found: true,
            booking_code: booking.booking_code,
            guest_name: booking.guest_name,
            room_type: booking.room_type,
            check_in_date: new Date(booking.check_in_date).toLocaleDateString('id-ID'),
            check_out_date: new Date(booking.check_out_date).toLocaleDateString('id-ID'),
            status: booking.status,
          },
        });
      }

      case 'create_housekeeping_ticket': {
        const { conversationId, hotelId } = await resolveConversationContext(sessionId);
        const ticketCode = randCode('HK');
        const supabase = getSupabaseAdmin();
        const { data: ticket, error } = await supabase
          .from('housekeeping_tickets')
          .insert({
            hotel_id: hotelId,
            conversation_id: conversationId,
            ticket_code: ticketCode,
            room_number: String(args.room_number || ''),
            items: String(args.items || ''),
            status: 'pending',
            updated_at: new Date().toISOString(),
          })
          .select('ticket_code, room_number, items, status')
          .single();
        await supabase.from('tasks').insert({
          hotel_id: hotelId,
          conversation_id: conversationId,
          task_code: ticketCode,
          department: 'housekeeping',
          title: 'Voice Housekeeping Request',
          description: String(args.items || ''),
          room_number: String(args.room_number || ''),
          priority: 'normal',
          status: 'pending',
          updated_at: new Date().toISOString(),
        });

        if (error || !ticket) throw error || new Error('Insert ticket gagal');
        return NextResponse.json({
          status: 'success',
          result: {
            created: true,
            ticket_code: ticket.ticket_code,
            room_number: ticket.room_number,
            items: ticket.items,
            status: ticket.status,
          },
        });
      }

      case 'create_room_order': {
        return NextResponse.json(
          {
            status: 'forbidden',
            result: {
              created: false,
              error:
                'Pembuatan pesanan folio dari chat/voice publik dinonaktifkan hingga verifikasi check-in tamu tersedia. Silakan hubungi Front Desk atau staf hotel.',
            },
          },
          { status: 403 }
        );
      }

      default:
        return NextResponse.json(
          { status: 'error', result: { error: `Fungsi ${name} tidak dikenali.` } },
          { status: 400 }
        );
    }
  } catch (err) {
    console.error('Voice function call error:', err);
    return NextResponse.json({ status: 'error', result: { error: 'Server error' } }, { status: 500 });
  }
}
