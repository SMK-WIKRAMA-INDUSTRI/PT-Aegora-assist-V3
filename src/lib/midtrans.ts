import crypto from 'crypto';
import { getMidtransConfig } from './env';
import { getSupabaseAdmin } from './supabase';
import { expireStalePendingBookings } from './bookingExpiry';
import { isFreeCancellationPolicy } from './guestSearch';
import { formatIDR } from './geo';
import { ensureReceiptForBooking, type ReceiptMetadata, type ReceiptRecord } from './receipts';
import { sendBookingReceiptEmail } from './email';

export type PayoutMode = 'midtrans_split' | 'manual_ledger';

export interface SplitBreakdown {
  grossAmount: number;
  commissionPercent: number;
  aegoraCommission: number;
  hotelShare: number;
  mdrFee: number;
}

export function resolvePayoutMode(midtransMerchantId?: string | null): PayoutMode {
  const id = (midtransMerchantId || '').trim();
  if (!id || /pending|unassigned|none/i.test(id)) {
    return 'manual_ledger';
  }
  return 'midtrans_split';
}

export function estimateMdrFee(grossAmount: number, method: string): number {
  const m = method.toLowerCase();
  if (m.includes('qris')) return Math.round(grossAmount * 0.007);
  if (m.includes('bank') || m.includes('va') || m.includes('echannel')) return 4000;
  if (m.includes('credit_card') || m.includes('card')) return Math.round(grossAmount * 0.029) + 2000;
  if (m.includes('gopay') || m.includes('shopeepay') || m.includes('ewallet')) {
    return Math.round(grossAmount * 0.02);
  }
  return Math.round(grossAmount * 0.007);
}

export function calculateSplitAmounts(
  grossAmount: number,
  commissionPercent: number,
  method = 'qris'
): SplitBreakdown {
  const gross = Math.max(0, Math.round(Number(grossAmount) || 0));
  const pct = Math.max(0, Number(commissionPercent) || 10);
  const aegoraCommission = Math.round((gross * pct) / 100);
  const hotelShare = Math.max(0, gross - aegoraCommission);
  const mdrFee = estimateMdrFee(gross, method);

  return {
    grossAmount: gross,
    commissionPercent: pct,
    aegoraCommission,
    hotelShare,
    mdrFee,
  };
}

export function computeMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  serverKey?: string;
}): string {
  const cfg = getMidtransConfig();
  const secret = (params.serverKey ?? cfg.serverKey) || 'aegora-sandbox-webhook-secret';
  return crypto
    .createHash('sha512')
    .update(`${params.orderId}${params.statusCode}${params.grossAmount}${secret}`)
    .digest('hex');
}

export function verifyMidtransWebhookSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}): boolean {
  const expected = computeMidtransSignature(params);
  const provided = (params.signatureKey || '').trim().toLowerCase();
  if (expected.length !== provided.length || !provided) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(provided, 'utf8'));
}

async function fetchHotelCancellationPolicy(hotelId: number): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  const [{ data: doc }, { data: profile }] = await Promise.all([
    supabase
      .from('hotel_documents')
      .select('extracted_summary')
      .eq('hotel_id', hotelId)
      .eq('status', 'approved')
      .eq('is_live', true)
      .maybeSingle(),
    supabase
      .from('hotel_profiles')
      .select('cancellation_policy')
      .eq('hotel_id', hotelId)
      .maybeSingle(),
  ]);

  const docSummary = (doc?.extracted_summary || {}) as { cancellationPolicy?: string };
  return docSummary.cancellationPolicy || profile?.cancellation_policy || null;
}

/**
 * Initiates a Midtrans Snap checkout session with `transaction_split_settings` (or fallback ledger)
 * and zero payment gateway surcharge added to the guest's `gross_amount`.
 */
export async function createMidtransSnapCheckout(bookingCode: string) {
  await expireStalePendingBookings();
  const supabase = getSupabaseAdmin();
  const cfg = getMidtransConfig();

  const { data: booking, error } = await supabase
    .from('guest_bookings')
    .select('*')
    .eq('booking_code', bookingCode.trim().toUpperCase())
    .maybeSingle();

  if (error) throw error;
  if (!booking) {
    throw new Error('Booking not found.');
  }
  if (booking.status !== 'pending_payment') {
    throw new Error(`Booking is currently "${booking.status}" and cannot accept new payment.`);
  }
  if (booking.payment_expires_at && new Date(booking.payment_expires_at).getTime() <= Date.now()) {
    await supabase
      .from('guest_bookings')
      .update({ status: 'expired', updated_at: new Date().toISOString() })
      .eq('id', booking.id);
    throw new Error('15-minute payment hold has expired. Please create a new reservation.');
  }

  const { data: hotel, error: hotelErr } = await supabase
    .from('hotels')
    .select('id, name, commission_percent, midtrans_merchant_id, contact_email')
    .eq('id', booking.hotel_id)
    .single();

  if (hotelErr || !hotel) {
    throw new Error('Hotel record not found.');
  }

  const grossAmount = Math.round(Number(booking.total_amount) || 0);
  if (grossAmount <= 0) {
    throw new Error('Booking total amount must be greater than zero.');
  }

  const commissionPercent = Number(hotel.commission_percent) || 10;
  const split = calculateSplitAmounts(grossAmount, commissionPercent, 'qris');
  let payoutMode: PayoutMode = resolvePayoutMode(hotel.midtrans_merchant_id);

  const midtransOrderId =
    booking.midtrans_order_id ||
    `AEG-ORD-${booking.booking_code.replace('AEG-BKG-', '')}-${Date.now().toString().slice(-5)}`;

  const splitSettings =
    payoutMode === 'midtrans_split' && hotel.midtrans_merchant_id
      ? [
          {
            merchant_id: hotel.midtrans_merchant_id,
            gross_amount_split: split.hotelShare,
          },
          {
            merchant_id: cfg.aegoraMerchantId,
            gross_amount_split: split.aegoraCommission,
          },
        ]
      : null;

  const snapPayloadBase: Record<string, unknown> = {
    transaction_details: {
      order_id: midtransOrderId,
      gross_amount: grossAmount,
    },
    credit_card: {
      secure: true,
    },
    enabled_payments: [
      'other_qris',
      'gopay',
      'shopeepay',
      'bca_va',
      'bni_va',
      'bri_va',
      'permata_va',
      'echannel',
      'credit_card',
    ],
    item_details: [
      {
        id: `ROOM-${booking.room_id || booking.id}`,
        price: Math.round(Number(booking.room_subtotal) || grossAmount),
        quantity: 1,
        name: `${hotel.name.slice(0, 22)} - ${booking.room_type.slice(0, 22)}`,
      },
      ...(Number(booking.tax_amount) > 0
        ? [
            {
              id: 'TAX-SVC',
              price: Math.round(Number(booking.tax_amount)),
              quantity: 1,
              name: 'Taxes & Service (Zero Gateway Surcharge)',
            },
          ]
        : []),
    ],
    customer_details: {
      first_name: booking.guest_name,
      email: booking.guest_email || hotel.contact_email || 'guest@aegora.com',
      phone: booking.guest_phone,
    },
  };

  if (splitSettings) {
    snapPayloadBase.transaction_split_settings = splitSettings;
  }

  let snapToken = '';
  let redirectUrl = '';
  let sandboxSimulator = true;

  if (cfg.serverKey) {
    const authHeader = `Basic ${Buffer.from(`${cfg.serverKey}:`).toString('base64')}`;
    const snapUrl = `${cfg.snapApiBase}/transactions`;

    let snapRes = await fetch(snapUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify(snapPayloadBase),
    });

    // If Midtrans sandbox merchant isn't enabled for transaction_split_settings yet, retry without it and track in manual ledger
    if (!snapRes.ok && snapPayloadBase.transaction_split_settings) {
      const errText = await snapRes.text();
      console.warn('Midtrans split settings rejected by sandbox account, falling back to manual ledger:', errText);
      const fallbackPayload = { ...snapPayloadBase };
      delete fallbackPayload.transaction_split_settings;
      payoutMode = 'manual_ledger';
      snapRes = await fetch(snapUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify(fallbackPayload),
      });
    }

    if (!snapRes.ok) {
      const errText = await snapRes.text();
      throw new Error(`Midtrans Snap API error (${snapRes.status}): ${errText}`);
    }

    const snapJson = (await snapRes.json()) as { token: string; redirect_url: string };
    snapToken = snapJson.token;
    redirectUrl = snapJson.redirect_url;
    sandboxSimulator = false;
  } else {
    snapToken = `SBX-SNAP-${midtransOrderId}`;
    redirectUrl = `/book?code=${encodeURIComponent(booking.booking_code)}&sandboxOrder=${encodeURIComponent(midtransOrderId)}`;
    sandboxSimulator = true;
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from('guest_bookings')
    .update({
      midtrans_order_id: midtransOrderId,
      midtrans_snap_token: snapToken,
      midtrans_redirect_url: redirectUrl,
      updated_at: nowIso,
    })
    .eq('id', booking.id);

  await supabase.from('payments').upsert(
    {
      booking_id: booking.id,
      hotel_id: hotel.id,
      midtrans_order_id: midtransOrderId,
      method: 'pending_selection',
      gross_amount: split.grossAmount,
      hotel_share: split.hotelShare,
      aegora_commission: split.aegoraCommission,
      mdr_fee: split.mdrFee,
      commission_percent: split.commissionPercent,
      payout_mode: payoutMode,
      manual_payout_status: payoutMode === 'manual_ledger' ? 'pending_payout' : null,
      status: 'pending',
      split_payload: splitSettings || {
        mode: 'manual_ledger',
        hotelShare: split.hotelShare,
        aegoraCommission: split.aegoraCommission,
      },
      updated_at: nowIso,
    },
    { onConflict: 'midtrans_order_id' }
  );

  return {
    bookingCode: booking.booking_code,
    midtransOrderId,
    snapToken,
    redirectUrl,
    clientKey: cfg.clientKey,
    snapJsUrl: cfg.snapJsUrl,
    isProduction: cfg.isProduction,
    sandboxSimulator,
    payoutMode,
    splitPreview: split,
    transactionSplitSettings: splitSettings,
  };
}

/**
 * Idempotently settles a booking from a verified Midtrans webhook notification.
 * Strictly transitions `pending_payment` -> `confirmed`, decrements room stock once,
 * records the `Payment` split, creates a PDF + QR `Receipt`, and notifies hotel `Bookings` tab.
 */
export async function settleBookingFromWebhook(payload: {
  order_id: string;
  transaction_status: string;
  fraud_status?: string;
  status_code?: string;
  gross_amount?: string;
  payment_type?: string;
  transaction_id?: string;
  [key: string]: unknown;
}) {
  const supabase = getSupabaseAdmin();
  const orderId = String(payload.order_id || '').trim();
  const txStatus = String(payload.transaction_status || '').toLowerCase();
  const fraudStatus = String(payload.fraud_status || '').toLowerCase();
  const paymentMethod = String(payload.payment_type || 'qris');
  const midtransTransactionId = payload.transaction_id ? String(payload.transaction_id) : `TX-${orderId}`;

  const { data: booking, error: bErr } = await supabase
    .from('guest_bookings')
    .select('*')
    .eq('midtrans_order_id', orderId)
    .maybeSingle();

  if (bErr) throw bErr;
  if (!booking) {
    return { ok: false, statusCode: 404, error: `No booking found for midtransOrderId=${orderId}` };
  }

  // Handle non-settlement terminal statuses (expire / cancel / deny)
  if (['expire', 'cancel', 'deny'].includes(txStatus)) {
    const nowIso = new Date().toISOString();
    if (booking.status === 'pending_payment') {
      await supabase
        .from('guest_bookings')
        .update({
          status: txStatus === 'expire' ? 'expired' : 'cancelled',
          updated_at: nowIso,
        })
        .eq('id', booking.id);
      await supabase
        .from('payments')
        .update({
          status: txStatus === 'expire' ? 'expired' : 'cancelled',
          webhook_payload: payload,
          updated_at: nowIso,
        })
        .eq('midtrans_order_id', orderId);
    }
    return { ok: true, idempotent: false, bookingStatus: txStatus === 'expire' ? 'expired' : 'cancelled' };
  }

  const isSettled = txStatus === 'settlement' || (txStatus === 'capture' && fraudStatus !== 'challenge');
  if (!isSettled) {
    // Pending / challenge: store webhook payload cleanly without settling
    await supabase
      .from('payments')
      .update({
        method: paymentMethod,
        midtrans_transaction_id: midtransTransactionId,
        webhook_payload: payload,
        updated_at: new Date().toISOString(),
      })
      .eq('midtrans_order_id', orderId);
    return { ok: true, idempotent: false, bookingStatus: booking.status, transactionStatus: txStatus };
  }

  // IDEMPOTENCY CHECK: already confirmed & settled -> return existing payment/receipt without mutating stock again
  const { data: existingPayment } = await supabase
    .from('payments')
    .select('*')
    .eq('midtrans_order_id', orderId)
    .maybeSingle();

  if (booking.status === 'confirmed' && existingPayment?.status === 'settlement') {
    const { data: existingReceipt } = await supabase
      .from('receipts')
      .select('*')
      .eq('booking_id', booking.id)
      .eq('type', 'payment')
      .maybeSingle();

    return {
      ok: true,
      idempotent: true,
      bookingStatus: 'confirmed',
      payment: existingPayment,
      receipt: existingReceipt,
    };
  }

  // STRICT TRANSITION GUARD: must be `pending_payment`
  if (booking.status !== 'pending_payment') {
    return {
      ok: false,
      statusCode: 409,
      error: `Booking ${booking.booking_code} is "${booking.status}", expected "pending_payment".`,
    };
  }

  const [{ data: hotel }, cancellationPolicy] = await Promise.all([
    supabase
      .from('hotels')
      .select('id, name, address, contact_phone, commission_percent, midtrans_merchant_id')
      .eq('id', booking.hotel_id)
      .single(),
    fetchHotelCancellationPolicy(booking.hotel_id),
  ]);

  if (!hotel) {
    throw new Error('Hotel not found.');
  }

  const nowIso = new Date().toISOString();
  const gross = Number(payload.gross_amount) > 0 ? Number(payload.gross_amount) : Number(booking.total_amount);
  const split = calculateSplitAmounts(gross, Number(hotel.commission_percent) || 10, paymentMethod);
  const payoutMode: PayoutMode = resolvePayoutMode(hotel.midtrans_merchant_id);

  // 1. Transition booking pending_payment -> confirmed (atomic conditional guard)
  const { data: updatedBooking, error: updErr } = await supabase
    .from('guest_bookings')
    .update({
      status: 'confirmed',
      paid_at: nowIso,
      inventory_decremented: true,
      updated_at: nowIso,
    })
    .eq('id', booking.id)
    .eq('status', 'pending_payment')
    .select('*')
    .maybeSingle();

  if (updErr) throw updErr;
  if (!updatedBooking) {
    // Concurrent duplicate webhook beat us to the update — return idempotently
    const { data: receipt } = await supabase
      .from('receipts')
      .select('*')
      .eq('booking_id', booking.id)
      .eq('type', 'payment')
      .maybeSingle();
    return { ok: true, idempotent: true, bookingStatus: 'confirmed', receipt };
  }

  // 2. Decrement room inventory exactly once
  if (booking.room_id && !booking.inventory_decremented) {
    const { data: room } = await supabase
      .from('rooms')
      .select('id, total_units')
      .eq('id', booking.room_id)
      .maybeSingle();

    if (room && Number(room.total_units) > 0) {
      await supabase
        .from('rooms')
        .update({ total_units: Number(room.total_units) - 1, updated_at: nowIso })
        .eq('id', room.id);
    }
  }

  // 3. Record split transaction in Payment table
  const { data: paymentRow, error: payErr } = await supabase
    .from('payments')
    .upsert(
      {
        booking_id: booking.id,
        hotel_id: hotel.id,
        midtrans_order_id: orderId,
        midtrans_transaction_id: midtransTransactionId,
        method: paymentMethod,
        gross_amount: split.grossAmount,
        hotel_share: split.hotelShare,
        aegora_commission: split.aegoraCommission,
        mdr_fee: split.mdrFee,
        commission_percent: split.commissionPercent,
        payout_mode: payoutMode,
        manual_payout_status: payoutMode === 'manual_ledger' ? 'pending_payout' : null,
        status: 'settlement',
        webhook_payload: payload,
        paid_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'midtrans_order_id' }
    )
    .select('*')
    .single();

  if (payErr || !paymentRow) throw payErr || new Error('Failed to record payment');

  // 4. Generate Server-Side PDF Receipt + Scannable QR Code (idempotent)
  const receiptMeta: ReceiptMetadata = {
    bookingCode: booking.booking_code,
    hotelId: hotel.id,
    hotelName: hotel.name,
    hotelAddress: hotel.address ?? null,
    hotelPhone: hotel.contact_phone ?? null,
    roomType: booking.room_type,
    guestName: booking.guest_name,
    guestEmail: booking.guest_email ?? null,
    guestPhone: booking.guest_phone,
    checkInDate: String(booking.check_in_date).slice(0, 10),
    checkOutDate: String(booking.check_out_date).slice(0, 10),
    nights: Number(booking.nights) || 1,
    guestCount: Number(booking.guest_count) || 2,
    nightlyRate: Number(booking.nightly_rate) || 0,
    roomSubtotal: Number(booking.room_subtotal) || 0,
    taxAmount: Number(booking.tax_amount) || 0,
    totalAmount: split.grossAmount,
    currency: booking.currency || 'IDR',
    paymentMethod,
    midtransOrderId: orderId,
    midtransTransactionId,
    paymentStatusLabel: 'Paid',
    cancellationPolicy,
    issuedAt: nowIso,
  };

  const receipt = await ensureReceiptForBooking({
    bookingId: booking.id,
    hotelId: hotel.id,
    paymentId: paymentRow.id,
    type: 'payment',
    metadata: receiptMeta,
  });

  // 5. Notify hotel's Bookings dashboard tab & audit trail
  const notifyCode = `BKG-${booking.booking_code.replace('AEG-BKG-', '')}`;
  await supabase.from('tasks').upsert(
    {
      hotel_id: hotel.id,
      task_code: notifyCode,
      department: 'bookings',
      title: `Paid Booking: ${booking.booking_code} (${booking.guest_name})`,
      description: `${booking.room_type} · ${String(booking.check_in_date).slice(0, 10)} to ${String(booking.check_out_date).slice(0, 10)} · ${formatIDR(split.grossAmount)} (${paymentMethod.toUpperCase()})`,
      priority: 'normal',
      status: 'pending',
      updated_at: nowIso,
    },
    { onConflict: 'task_code' }
  );

  await supabase.from('audit_logs').insert({
    hotel_id: hotel.id,
    action: 'payment_settled_split',
    entity_type: 'payments',
    entity_id: String(paymentRow.id),
    metadata: {
      bookingCode: booking.booking_code,
      midtransOrderId: orderId,
      method: paymentMethod,
      grossAmount: split.grossAmount,
      hotelShare: split.hotelShare,
      aegoraCommission: split.aegoraCommission,
      payoutMode,
      receiptNumber: receipt.receipt_number,
    },
  });

  // 6. Send Email Receipt
  if (booking.guest_email && !receipt.email_sent) {
    const emailRes = await sendBookingReceiptEmail({
      to: booking.guest_email,
      hotelId: hotel.id,
      hotelName: hotel.name,
      guestName: booking.guest_name,
      bookingCode: booking.booking_code,
      receiptNumber: receipt.receipt_number,
      receiptPdfUrl: receipt.pdf_url || `/api/receipts/${receipt.receipt_number}/pdf`,
      totalFormatted: formatIDR(split.grossAmount),
      type: 'payment',
    });
    if (emailRes.delivered || emailRes.provider === 'console_fallback') {
      await supabase
        .from('receipts')
        .update({ email_sent: true, updated_at: new Date().toISOString() })
        .eq('id', receipt.id);
    }
  }

  return {
    ok: true,
    idempotent: false,
    bookingStatus: 'confirmed',
    payment: paymentRow,
    receipt,
  };
}

/**
 * Policy-compliant cancellation & Midtrans refund:
 * processes Midtrans refund (when settled & refundable), sets status `cancelled`,
 * restores room inventory (+1 if previously decremented), and issues a Cancellation Receipt.
 */
export async function processCancellationAndRefund(params: {
  bookingCode: string;
  reason?: string;
  forceRefund?: boolean;
}) {
  const supabase = getSupabaseAdmin();
  const cfg = getMidtransConfig();
  const code = params.bookingCode.trim().toUpperCase();

  const { data: booking, error } = await supabase
    .from('guest_bookings')
    .select('*')
    .eq('booking_code', code)
    .maybeSingle();

  if (error) throw error;
  if (!booking) throw new Error('Booking not found.');

  if (booking.status === 'cancelled' || booking.status === 'expired') {
    const { data: existingCancelReceipt } = await supabase
      .from('receipts')
      .select('*')
      .eq('booking_id', booking.id)
      .eq('type', 'cancellation')
      .maybeSingle();
    return {
      alreadyCancelled: true,
      bookingStatus: booking.status,
      refundAmount: 0,
      receipt: existingCancelReceipt as ReceiptRecord | null,
    };
  }

  const [{ data: hotel }, { data: payment }, cancellationPolicy] = await Promise.all([
    supabase
      .from('hotels')
      .select('id, name, address, contact_phone')
      .eq('id', booking.hotel_id)
      .single(),
    booking.midtrans_order_id
      ? supabase
          .from('payments')
          .select('*')
          .eq('midtrans_order_id', booking.midtrans_order_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    fetchHotelCancellationPolicy(booking.hotel_id),
  ]);

  const nowIso = new Date().toISOString();
  const freeEligible = isFreeCancellationPolicy(cancellationPolicy) || Boolean(params.forceRefund);
  let refundAmount = 0;

  // If paid & settled, process Midtrans refund when eligible
  if (payment && payment.status === 'settlement') {
    refundAmount = freeEligible ? Number(payment.gross_amount) : 0;

    if (refundAmount > 0 && cfg.serverKey && !String(payment.midtrans_order_id).startsWith('SBX-')) {
      try {
        const authHeader = `Basic ${Buffer.from(`${cfg.serverKey}:`).toString('base64')}`;
        await fetch(`${cfg.coreApiBase}/${encodeURIComponent(payment.midtrans_order_id)}/refund`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: authHeader,
          },
          body: JSON.stringify({
            refund_key: `RF-${code}-${Date.now()}`,
            amount: Math.round(refundAmount),
            reason: params.reason || 'Guest policy-compliant cancellation',
          }),
        });
      } catch (refundErr) {
        console.warn('Midtrans Sandbox refund API warning (continuing ledger update):', refundErr);
      }
    }

    await supabase
      .from('payments')
      .update({
        status: refundAmount > 0 ? 'refunded' : 'cancelled',
        refunded_at: refundAmount > 0 ? nowIso : null,
        refund_amount: refundAmount,
        refund_reason:
          params.reason ||
          (refundAmount > 0 ? 'Policy-compliant full refund' : 'Cancelled under non-refundable policy'),
        updated_at: nowIso,
      })
      .eq('id', payment.id);
  } else if (payment && payment.status === 'pending') {
    await supabase
      .from('payments')
      .update({ status: 'cancelled', updated_at: nowIso })
      .eq('id', payment.id);
  }

  // Restore room stock if settled booking previously decremented rooms.total_units
  if (booking.room_id && booking.inventory_decremented) {
    const { data: room } = await supabase
      .from('rooms')
      .select('id, total_units')
      .eq('id', booking.room_id)
      .maybeSingle();

    if (room) {
      await supabase
        .from('rooms')
        .update({ total_units: Number(room.total_units) + 1, updated_at: nowIso })
        .eq('id', room.id);
    }
  }

  await supabase
    .from('guest_bookings')
    .update({
      status: 'cancelled',
      inventory_decremented: false,
      updated_at: nowIso,
    })
    .eq('id', booking.id);

  // Issue Cancellation Receipt
  const cancelReceipt = await ensureReceiptForBooking({
    bookingId: booking.id,
    hotelId: booking.hotel_id,
    paymentId: payment?.id ?? null,
    type: 'cancellation',
    metadata: {
      bookingCode: booking.booking_code,
      hotelId: booking.hotel_id,
      hotelName: hotel?.name || 'Aegora Partner Hotel',
      hotelAddress: hotel?.address ?? null,
      hotelPhone: hotel?.contact_phone ?? null,
      roomType: booking.room_type,
      guestName: booking.guest_name,
      guestEmail: booking.guest_email ?? null,
      guestPhone: booking.guest_phone,
      checkInDate: String(booking.check_in_date).slice(0, 10),
      checkOutDate: String(booking.check_out_date).slice(0, 10),
      nights: Number(booking.nights) || 1,
      guestCount: Number(booking.guest_count) || 2,
      nightlyRate: Number(booking.nightly_rate) || 0,
      roomSubtotal: Number(booking.room_subtotal) || 0,
      taxAmount: Number(booking.tax_amount) || 0,
      totalAmount: Number(booking.total_amount) || 0,
      currency: booking.currency || 'IDR',
      paymentMethod: payment?.method || 'unpaid_hold',
      midtransOrderId: booking.midtrans_order_id ?? null,
      midtransTransactionId: payment?.midtrans_transaction_id ?? null,
      paymentStatusLabel: refundAmount > 0 ? 'Cancelled & Refunded' : 'Cancelled',
      cancellationPolicy,
      refundAmount,
      refundReason: params.reason || null,
      issuedAt: nowIso,
    },
  });

  await supabase.from('audit_logs').insert({
    hotel_id: booking.hotel_id,
    action: 'booking_cancelled_refunded',
    entity_type: 'guest_bookings',
    entity_id: String(booking.id),
    metadata: {
      bookingCode: booking.booking_code,
      refundAmount,
      freeEligible,
      receiptNumber: cancelReceipt.receipt_number,
    },
  });

  if (booking.guest_email) {
    await sendBookingReceiptEmail({
      to: booking.guest_email,
      hotelId: booking.hotel_id,
      hotelName: hotel?.name || 'Aegora Partner Hotel',
      guestName: booking.guest_name,
      bookingCode: booking.booking_code,
      receiptNumber: cancelReceipt.receipt_number,
      receiptPdfUrl: cancelReceipt.pdf_url || `/api/receipts/${cancelReceipt.receipt_number}/pdf`,
      totalFormatted: formatIDR(refundAmount),
      type: 'cancellation',
    });
  }

  return {
    alreadyCancelled: false,
    bookingStatus: 'cancelled',
    freeEligible,
    refundAmount,
    receipt: cancelReceipt,
  };
}
