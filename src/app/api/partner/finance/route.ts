import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { requirePrimaryOrStepUp } from '@/lib/device';
import { getSupabaseAdmin } from '@/lib/supabase';
import { resolvePayoutMode } from '@/lib/midtrans';
import { resolveTenantScope, TenantIsolationError } from '@/lib/tenant';

export async function GET() {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    await requirePrimaryOrStepUp(user);
    const supabase = getSupabaseAdmin();

    const [{ data: hotel }, { data: payments }, { data: bookings }] = await Promise.all([
      supabase
        .from('hotels')
        .select('id, name, commission_percent, midtrans_merchant_id')
        .eq('id', where.hotelId)
        .single(),
      supabase
        .from('payments')
        .select('*')
        .eq('hotel_id', where.hotelId)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('guest_bookings')
        .select('id, booking_code, guest_name, room_type, check_in_date, check_out_date')
        .eq('hotel_id', where.hotelId),
    ]);

    const bookingMap = new Map((bookings || []).map((b) => [b.id, b]));
    const rows = (payments || []).map((p) => {
      const b = bookingMap.get(p.booking_id);
      return {
        id: p.id,
        bookingCode: b?.booking_code || '-',
        guestName: b?.guest_name || '-',
        roomType: b?.room_type || '-',
        midtransOrderId: p.midtrans_order_id,
        method: p.method,
        grossAmount: Number(p.gross_amount) || 0,
        hotelShare: Number(p.hotel_share) || 0,
        aegoraCommission: Number(p.aegora_commission) || 0,
        mdrFee: Number(p.mdr_fee) || 0,
        commissionPercent: Number(p.commission_percent) || 10,
        payoutMode: p.payout_mode,
        manualPayoutStatus: p.manual_payout_status,
        manualPayoutPaidAt: p.manual_payout_paid_at,
        status: p.status,
        paidAt: p.paid_at,
        refundedAt: p.refunded_at,
        refundAmount: p.refund_amount != null ? Number(p.refund_amount) : 0,
      };
    });

    const settled = rows.filter((r) => r.status === 'settlement');
    const refunded = rows.filter((r) => r.status === 'refunded');
    const pendingManual = settled.filter(
      (r) => r.payoutMode === 'manual_ledger' && r.manualPayoutStatus !== 'settled'
    );

    return NextResponse.json({
      status: 'success',
      hotel: {
        id: hotel?.id,
        name: hotel?.name,
        commissionPercent: Number(hotel?.commission_percent) || 10,
        midtransMerchantId: hotel?.midtrans_merchant_id || null,
        payoutMode: resolvePayoutMode(hotel?.midtrans_merchant_id),
      },
      summary: {
        totalGross: settled.reduce((s, r) => s + r.grossAmount, 0),
        totalNetPayout: settled.reduce((s, r) => s + r.hotelShare, 0),
        totalCommission: settled.reduce((s, r) => s + r.aegoraCommission, 0),
        totalMdrFee: settled.reduce((s, r) => s + r.mdrFee, 0),
        totalRefunded: refunded.reduce((s, r) => s + r.refundAmount, 0),
        pendingManualPayout: pendingManual.reduce((s, r) => s + r.hotelShare, 0),
        settledCount: settled.length,
      },
      transactions: rows,
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/partner/finance error:', err);
    return NextResponse.json({ error: 'Failed to load partner finance ledger.' }, { status: 500 });
  }
}
