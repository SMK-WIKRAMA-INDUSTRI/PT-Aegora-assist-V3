import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser } from '@/lib/auth';
import { getBookingsForUser } from '@/lib/bookings';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  resolveConciergeState,
  toolCheckAvailability,
  toolCreateBookingLink,
  toolCreateFnbOrder,
  toolCreateHousekeepingTask,
  toolCreateSpaBooking,
  toolEscalateToStaff,
  toolGetFolio,
  toolGetHotelDetail,
  toolSearchHotels,
  verifyInStayBooking,
} from '@/lib/conciergeTools';

/**
 * Unified Voice Agent Function-Call Endpoint.
 * Shares the exact same tool definitions, strict hotelId isolation, and verified in-stay
 * guardrails as the Text & WhatsApp AI Concierge (`conciergeTools.ts`).
 */
export async function POST(req: Request) {
  try {
    const rate = checkRateLimit(req, 'voice:function-call', 30, 60_000);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.resetAt);
    }

    const body = await req.json();
    const name = String(body.name || '');
    const args = (body.arguments || {}) as Record<string, unknown>;
    const sessionId = body.session_id ? String(body.session_id) : null;
    const contextOverrides = {
      destinationId: Number(body.destination_id) > 0 ? Number(body.destination_id) : null,
      hotelId: Number(body.hotel_id) > 0 ? Number(body.hotel_id) : null,
      bookingId: Number(body.booking_id) > 0 ? Number(body.booking_id) : null,
    };

    const ctx = await resolveConciergeState(sessionId, contextOverrides);

    switch (name) {
      // -----------------------------------------------------------------------
      // PRE-STAY DISCOVERY TOOLS (Shared with Chat & WhatsApp Concierge)
      // -----------------------------------------------------------------------
      case 'searchHotels': {
        const res = await toolSearchHotels({
          destinationSlug: args.destination_slug ? String(args.destination_slug) : ctx.destinationSlug,
          checkIn: args.check_in ? String(args.check_in) : null,
          checkOut: args.check_out ? String(args.check_out) : null,
          guests: Number(args.guests) || 2,
          freeCancellation: Boolean(args.free_cancellation),
        });
        return NextResponse.json({
          status: 'success',
          result: {
            destination: res.selectedDestination?.name || ctx.destinationName || 'All Active Destinations',
            hotels: res.hotels.map((h) => ({
              id: h.id,
              name: h.name,
              slug: h.slug,
              distance: h.distanceLabelEn,
              lowestNightlyRate: h.lowestNightlyRate,
              freeCancellation: h.freeCancellation,
            })),
          },
        });
      }

      case 'checkAvailability': {
        const targetHotelId = ctx.hotelId || (Number(args.hotel_id) > 0 ? Number(args.hotel_id) : null);
        if (!targetHotelId) {
          return NextResponse.json({
            status: 'error',
            result: { error: 'No active hotel selected. Ask the guest to select a hotel first.' },
          });
        }
        const avail = await toolCheckAvailability({
          hotelId: targetHotelId,
          checkIn: args.check_in ? String(args.check_in) : null,
          checkOut: args.check_out ? String(args.check_out) : null,
          guests: Number(args.guests) || 2,
        });
        return NextResponse.json({
          status: 'success',
          result: {
            hotelName: avail.hotel?.name,
            checkIn: avail.checkIn,
            checkOut: avail.checkOut,
            rooms: avail.rooms.map((r) => ({
              id: r.id,
              name: r.name,
              avgNightlyRate: r.avgNightlyRate,
              totalAmount: r.totalAmount,
              availableUnits: r.minAvailableUnits,
            })),
          },
        });
      }

      case 'getHotelDetail': {
        const targetHotelId = ctx.hotelId || (Number(args.hotel_id) > 0 ? Number(args.hotel_id) : null);
        if (!targetHotelId) {
          return NextResponse.json({ status: 'error', result: { error: 'Hotel context required.' } });
        }
        const detail = await toolGetHotelDetail(targetHotelId, String(args.query || ''));
        return NextResponse.json({ status: 'success', result: detail });
      }

      case 'createBookingLink': {
        const targetHotelId = ctx.hotelId || (Number(args.hotel_id) > 0 ? Number(args.hotel_id) : null);
        if (!targetHotelId) {
          return NextResponse.json({ status: 'error', result: { error: 'Hotel context required.' } });
        }
        const link = await toolCreateBookingLink({
          hotelId: targetHotelId,
          checkIn: args.check_in ? String(args.check_in) : null,
          checkOut: args.check_out ? String(args.check_out) : null,
          guests: Number(args.guests) || 2,
        });
        return NextResponse.json({ status: 'success', result: link });
      }

      case 'verifyInStay': {
        const verifyRes = await verifyInStayBooking({
          bookingCode: String(args.booking_code || ''),
          whatsapp: String(args.whatsapp || ''),
          sessionId,
        });
        if (!verifyRes.ok) {
          return NextResponse.json(
            { status: 'forbidden', result: { verified: false, error: verifyRes.error } },
            { status: verifyRes.statusCode }
          );
        }
        return NextResponse.json({ status: 'success', result: { verified: true, ...verifyRes } });
      }

      // -----------------------------------------------------------------------
      // VERIFIED IN-STAY TOOLS (Strict Verification Guardrail: `tier === 'in_stay'`)
      // -----------------------------------------------------------------------
      case 'createHousekeepingTask':
      case 'create_housekeeping_ticket': {
        if (ctx.tier !== 'in_stay') {
          return NextResponse.json(
            {
              status: 'forbidden',
              result: {
                created: false,
                source: 'unverified_folio_rejected',
                error:
                  'Housekeeping dispatch requires verified checked-in guest status (Booking Code + WhatsApp). Please verify via My Stay or provide your booking code and WhatsApp number.',
              },
            },
            { status: 403 }
          );
        }
        const res = await toolCreateHousekeepingTask({
          ctx,
          requestText: String(args.items || args.request || 'Voice housekeeping request'),
        });
        if (!res.ok) {
          return NextResponse.json({ status: 'forbidden', result: res }, { status: 403 });
        }
        return NextResponse.json({
          status: 'success',
          result: { created: true, ...res },
        });
      }

      case 'createSpaBooking': {
        if (ctx.tier !== 'in_stay') {
          return NextResponse.json(
            {
              status: 'forbidden',
              result: {
                created: false,
                source: 'unverified_folio_rejected',
                error: 'Spa folio bookings require verified checked-in guest status.',
              },
            },
            { status: 403 }
          );
        }
        const res = await toolCreateSpaBooking({
          ctx,
          requestText: String(args.request || args.treatment || 'Spa booking'),
          serviceId: Number(args.service_id) > 0 ? Number(args.service_id) : null,
        });
        if (!res.ok) {
          return NextResponse.json({ status: 'error', result: res }, { status: 400 });
        }
        return NextResponse.json({ status: 'success', result: { created: true, ...res } });
      }

      case 'createFnbOrder':
      case 'create_room_order': {
        if (ctx.tier !== 'in_stay') {
          return NextResponse.json(
            {
              status: 'forbidden',
              result: {
                created: false,
                source: 'unverified_folio_rejected',
                error:
                  'Room service folio orders require verified checked-in guest status (Booking Code + WhatsApp).',
              },
            },
            { status: 403 }
          );
        }
        const res = await toolCreateFnbOrder({
          ctx,
          requestText: String(args.items || args.request || 'Room service order'),
          serviceId: Number(args.service_id) > 0 ? Number(args.service_id) : null,
        });
        if (!res.ok) {
          return NextResponse.json({ status: 'error', result: res }, { status: 400 });
        }
        return NextResponse.json({ status: 'success', result: { created: true, ...res } });
      }

      case 'getFolio': {
        if (ctx.tier !== 'in_stay') {
          return NextResponse.json(
            {
              status: 'forbidden',
              result: {
                ok: false,
                source: 'unverified_folio_rejected',
                error: 'Live running folio access requires verified checked-in guest status.',
              },
            },
            { status: 403 }
          );
        }
        const folio = await toolGetFolio(ctx);
        return NextResponse.json({ status: 'success', result: folio });
      }

      case 'escalate': {
        const targetHotelId = ctx.hotelId || 1;
        const rawSent = String(args.sentiment || 'angry');
        const sentiment: 'emergency' | 'angry' | 'missing_info' =
          rawSent === 'emergency' || rawSent === 'missing_info' ? rawSent : 'angry';
        const esc = await toolEscalateToStaff({
          hotelId: targetHotelId,
          conversationId: ctx.conversationId,
          roomNumber: ctx.roomNumber,
          reason: String(args.reason || 'Voice escalation requested by guest'),
          sentiment,
          priority: args.priority === 'critical' ? 'critical' : 'high',
          title: String(args.title || 'Voice Concierge Escalation'),
        });
        return NextResponse.json({ status: 'success', result: { escalated: true, ...esc } });
      }

      // -----------------------------------------------------------------------
      // LEGACY VOICE COMPATIBILITY HANDLERS
      // -----------------------------------------------------------------------
      case 'open_booking_form': {
        const user = await getSessionUser();
        const existing = user ? await getBookingsForUser(user, { excludeCancelled: true }) : [];
        const message =
          existing.length > 0
            ? `Tamu tercatat sudah memiliki reservasi (${existing.map((b) => `${b.roomType} kode ${b.bookingCode}`).join(', ')}). Formulir telah dibuka.`
            : 'Formulir reservasi kamar interaktif telah dibuka di layar tamu.';
        return NextResponse.json({
          status: 'success',
          result: {
            opened: true,
            ui_action: 'open_booking_modal',
            has_existing_bookings: existing.length > 0,
            room_type: args.room_type ? String(args.room_type) : null,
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
