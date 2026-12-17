import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireSuperAdmin } from '@/lib/superadmin';
import { resolvePayoutMode } from '@/lib/midtrans';
import { recordAuditLog, TenantIsolationError } from '@/lib/tenant';

export async function GET(req: Request) {
  try {
    await requireSuperAdmin();
    const url = new URL(req.url);
    const monthFilter = (url.searchParams.get('month') || '').trim();
    const supabase = getSupabaseAdmin();

    const [{ data: hotels }, { data: payments }, { data: bookings }] = await Promise.all([
      supabase
        .from('hotels')
        .select('id, name, slug, commission_percent, midtrans_merchant_id, status')
        .order('id', { ascending: true }),
      supabase.from('payments').select('*').order('created_at', { ascending: false }),
      supabase
        .from('guest_bookings')
        .select(
          'id, hotel_id, booking_code, guest_name, guest_email, guest_phone, room_type, check_in_date, check_out_date, guest_count, total_amount, status, midtrans_order_id, paid_at, created_at'
        )
        .order('created_at', { ascending: false }),
    ]);

    const hotelMap = new Map((hotels || []).map((h) => [h.id, h]));
    const paymentByBookingId = new Map((payments || []).map((p) => [p.booking_id, p]));

    // Build customer-centric financial ledger directly from guest bookings + linked payments
    const allCustomerOrders = (bookings || []).map((b) => {
      const h = hotelMap.get(b.hotel_id);
      const pay = paymentByBookingId.get(b.id);
      const commPct = Number(pay?.commission_percent ?? h?.commission_percent ?? 10);
      const grossAmount = Number(pay?.gross_amount ?? b.total_amount ?? 0);
      const aegoraCommission =
        pay?.aegora_commission !== undefined && pay?.aegora_commission !== null
          ? Number(pay.aegora_commission)
          : Math.round((grossAmount * commPct) / 100);
      const hotelShare =
        pay?.hotel_share !== undefined && pay?.hotel_share !== null
          ? Number(pay.hotel_share)
          : Math.max(0, grossAmount - aegoraCommission);
      const mdrFee = Number(pay?.mdr_fee || 0);

      const inDate = String(b.check_in_date).slice(0, 10);
      const outDate = String(b.check_out_date).slice(0, 10);
      const nights = Math.max(
        1,
        Math.round((new Date(outDate).getTime() - new Date(inDate).getTime()) / 86_400_000) || 1
      );

      const rawPayStatus = pay?.status || (b.paid_at ? 'paid' : b.status === 'cancelled' ? 'cancelled' : 'pending');
      const isPaid =
        rawPayStatus === 'paid' ||
        rawPayStatus === 'settlement' ||
        (!pay && ['confirmed', 'checked_in', 'completed', 'checked_out'].includes(b.status));
      const isRefunded = rawPayStatus === 'refunded';
      const effectiveStatus = isRefunded ? 'refunded' : isPaid ? 'paid' : b.status;

      const refDate = String(pay?.paid_at || b.paid_at || b.created_at || '');

      return {
        id: pay?.id || b.id,
        bookingId: b.id,
        paymentId: pay?.id ?? null,
        hotelId: b.hotel_id,
        hotelName: h?.name || `Hotel #${b.hotel_id}`,
        bookingCode: b.booking_code,
        guestName: b.guest_name,
        guestEmail: b.guest_email || '-',
        guestPhone: b.guest_phone || '-',
        roomType: b.room_type,
        checkInDate: inDate,
        checkOutDate: outDate,
        nights,
        guestCount: Number(b.guest_count) || 2,
        bookingStatus: b.status,
        midtransOrderId: pay?.midtrans_order_id || b.midtrans_order_id || '-',
        method: pay?.method || (b.paid_at ? 'direct_paid' : 'unpaid'),
        grossAmount,
        hotelShare,
        aegoraCommission,
        commissionPercent: commPct,
        mdrFee,
        payoutMode: pay?.payout_mode || resolvePayoutMode(h?.midtrans_merchant_id),
        manualPayoutStatus: pay?.manual_payout_status || null,
        status: effectiveStatus,
        isPaid,
        isRefunded,
        refundAmount: Number(pay?.refund_amount || (isRefunded ? grossAmount : 0)),
        paidAt: pay?.paid_at || b.paid_at || b.created_at,
        refDate,
      };
    });

    const filteredOrders = allCustomerOrders.filter((o) => {
      if (!monthFilter || monthFilter === 'all') return true;
      return o.refDate.startsWith(monthFilter) || o.checkInDate.startsWith(monthFilter);
    });

    const rollups = (hotels || []).map((h) => {
      const hotelOrders = filteredOrders.filter((o) => o.hotelId === h.id);
      const settled = hotelOrders.filter((o) => o.isPaid && !o.isRefunded);
      const refunded = hotelOrders.filter((o) => o.isRefunded);
      const pendingManual = settled.filter(
        (o) => o.payoutMode === 'manual_ledger' && o.manualPayoutStatus !== 'settled'
      );

      return {
        hotelId: h.id,
        hotelName: h.name,
        status: h.status,
        commissionPercent: Number(h.commission_percent) || 10,
        midtransMerchantId: h.midtrans_merchant_id || null,
        payoutMode: resolvePayoutMode(h.midtrans_merchant_id),
        settledCount: settled.length,
        totalGross: settled.reduce((s, o) => s + o.grossAmount, 0),
        totalHotelShare: settled.reduce((s, o) => s + o.hotelShare, 0),
        totalAegoraCommission: settled.reduce((s, o) => s + o.aegoraCommission, 0),
        totalMdrFee: settled.reduce((s, o) => s + o.mdrFee, 0),
        totalRefunded: refunded.reduce((s, o) => s + o.refundAmount, 0),
        pendingManualPayout: pendingManual.reduce((s, o) => s + o.hotelShare, 0),
      };
    });

    const paidOrders = filteredOrders.filter((o) => o.isPaid && !o.isRefunded);
    const summary = {
      totalCustomerOrders: filteredOrders.length,
      paidOrdersCount: paidOrders.length,
      totalGross: paidOrders.reduce((s, o) => s + o.grossAmount, 0),
      totalHotelShare: paidOrders.reduce((s, o) => s + o.hotelShare, 0),
      totalAegoraCommission: paidOrders.reduce((s, o) => s + o.aegoraCommission, 0),
      totalPendingManual: paidOrders
        .filter((o) => o.payoutMode === 'manual_ledger' && o.manualPayoutStatus !== 'settled')
        .reduce((s, o) => s + o.hotelShare, 0),
    };

    return NextResponse.json({
      status: 'success',
      month: monthFilter || 'all',
      summary,
      rollups,
      transactions: filteredOrders.slice(0, 150),
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/superadmin/finance error:', err);
    return NextResponse.json({ error: 'Failed to load finance rollup.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireSuperAdmin();
    const body = (await req.json()) as {
      action?: 'mark_manual_payout_settled' | 'update_merchant_id';
      paymentId?: number;
      hotelId?: number;
      midtransMerchantId?: string;
    };
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    if (body.action === 'mark_manual_payout_settled' && body.paymentId) {
      const { data: pay } = await supabase
        .from('payments')
        .update({
          manual_payout_status: 'settled',
          manual_payout_paid_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', Number(body.paymentId))
        .select('id, hotel_id, hotel_share')
        .single();

      await recordAuditLog({
        hotelId: pay?.hotel_id ?? null,
        userId: admin.id,
        action: 'mark_manual_payout_settled',
        entityType: 'payments',
        entityId: body.paymentId,
        metadata: { hotelShare: pay?.hotel_share },
      });

      return NextResponse.json({ status: 'success' });
    }

    if (body.action === 'update_merchant_id' && body.hotelId) {
      const nextMerchant = body.midtransMerchantId ? String(body.midtransMerchantId).trim() : null;
      await supabase
        .from('hotels')
        .update({ midtrans_merchant_id: nextMerchant, updated_at: nowIso })
        .eq('id', Number(body.hotelId));

      await recordAuditLog({
        hotelId: Number(body.hotelId),
        userId: admin.id,
        action: 'update_midtrans_merchant_id',
        entityType: 'hotels',
        entityId: body.hotelId,
        metadata: { midtransMerchantId: nextMerchant },
      });

      return NextResponse.json({ status: 'success' });
    }

    return NextResponse.json({ error: 'Invalid finance action.' }, { status: 400 });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/superadmin/finance error:', err);
    return NextResponse.json({ error: 'Failed to update finance record.' }, { status: 500 });
  }
}
