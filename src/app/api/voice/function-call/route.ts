import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function randCode(prefix: string) {
  return `${prefix}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || '');
    const args = (body.arguments || {}) as Record<string, string>;
    const sessionId = body.session_id ? String(body.session_id) : null;

    switch (name) {
      case 'open_booking_form':
        return NextResponse.json({
          status: 'success',
          result: {
            opened: true,
            ui_action: 'open_booking_modal',
            room_type: args.room_type || null,
            message: 'Formulir reservasi kamar interaktif telah dibuka di layar tamu.',
          },
        });

      case 'check_booking': {
        const code = String(args.booking_code || '').trim().toUpperCase();
        const booking = await prisma.guestBooking.findUnique({ where: { bookingCode: code } });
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
            booking_code: booking.bookingCode,
            guest_name: booking.guestName,
            room_type: booking.roomType,
            check_in_date: booking.checkInDate.toLocaleDateString('id-ID'),
            check_out_date: booking.checkOutDate.toLocaleDateString('id-ID'),
            status: booking.status,
          },
        });
      }

      case 'create_housekeeping_ticket': {
        const ticket = await prisma.housekeepingTicket.create({
          data: {
            ticketCode: randCode('HK'),
            sessionId,
            roomNumber: String(args.room_number || ''),
            items: String(args.items || ''),
            status: 'pending',
          },
        });
        return NextResponse.json({
          status: 'success',
          result: {
            created: true,
            ticket_code: ticket.ticketCode,
            room_number: ticket.roomNumber,
            items: ticket.items,
            status: ticket.status,
          },
        });
      }

      case 'create_room_order': {
        const type = args.type === 'spa' ? 'spa' : 'fnb';
        const order = await prisma.roomOrder.create({
          data: {
            orderCode: randCode('ORD'),
            sessionId,
            roomNumber: String(args.room_number || ''),
            type,
            itemsJson: { summary: String(args.items || '') },
            totalAmount: 0,
            billedToFolio: true,
            status: 'confirmed',
          },
        });
        return NextResponse.json({
          status: 'success',
          result: {
            created: true,
            order_code: order.orderCode,
            room_number: order.roomNumber,
            type: order.type,
            items: args.items || '',
            billed_to_folio: true,
            status: order.status,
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
