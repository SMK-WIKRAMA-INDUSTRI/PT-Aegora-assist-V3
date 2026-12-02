import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      session_id,
      guest_name,
      guest_phone,
      guest_email,
      room_type,
      check_in_date,
      check_out_date,
      guest_count,
      special_requests,
    } = body;

    if (!guest_name || !guest_phone || !room_type || !check_in_date || !check_out_date) {
      return NextResponse.json({ error: 'Mohon lengkapi data reservasi.' }, { status: 422 });
    }

    const bookingCode = 'AEG-BKG-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const booking = await prisma.guestBooking.create({
      data: {
        bookingCode,
        sessionId: session_id ? String(session_id) : null,
        guestName: String(guest_name),
        guestPhone: String(guest_phone),
        guestEmail: guest_email ? String(guest_email) : null,
        roomType: String(room_type),
        checkInDate: new Date(check_in_date),
        checkOutDate: new Date(check_out_date),
        guestCount: Number(guest_count) || 2,
        specialRequests: special_requests ? String(special_requests) : null,
        status: 'pending_hotel_contact',
      },
    });

    if (session_id) {
      const conversation = await prisma.conversation.findUnique({ where: { sessionId: String(session_id) } });
      if (conversation) {
        await prisma.message.create({
          data: {
            conversationId: conversation.id,
            role: 'assistant',
            content: `**Formulir Booking Berhasil Terkirim!**\n\nKode Booking Resmi Anda: \`${bookingCode}\`\nNama Tamu: **${booking.guestName}**\nTipe Kamar: **${booking.roomType}**\n\n*Pihak Hotel Aegora akan segera menghubungi WhatsApp Anda (${booking.guestPhone}) untuk konfirmasi.*`,
          },
        });
      }
    }

    return NextResponse.json({
      status: 'success',
      data: {
        booking_code: booking.bookingCode,
        guest_name: booking.guestName,
        room_type: booking.roomType,
        check_in: booking.checkInDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
        check_out: booking.checkOutDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
        phone: booking.guestPhone,
      },
    });
  } catch (err) {
    console.error('Booking error:', err);
    return NextResponse.json({ error: 'Gagal memproses reservasi.' }, { status: 500 });
  }
}
