import crypto from 'crypto';
import QRCode from 'qrcode';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { getSupabaseAdmin } from './supabase';
import { formatIDR } from './geo';

export interface ReceiptMetadata {
  bookingCode: string;
  hotelId: number;
  hotelName: string;
  hotelAddress: string | null;
  hotelPhone: string | null;
  roomType: string;
  guestName: string;
  guestEmail: string | null;
  guestPhone: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestCount: number;
  nightlyRate: number;
  roomSubtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  paymentMethod: string;
  midtransOrderId: string | null;
  midtransTransactionId: string | null;
  paymentStatusLabel: string;
  cancellationPolicy: string | null;
  refundAmount?: number | null;
  refundReason?: string | null;
  issuedAt: string;
}

export interface ReceiptRecord {
  id: number;
  receipt_number: string;
  booking_id: number;
  hotel_id: number;
  payment_id: number | null;
  type: 'payment' | 'cancellation';
  qr_token: string;
  pdf_url: string | null;
  metadata: ReceiptMetadata;
  email_sent: boolean;
  checked_in_at: string | null;
  checked_in_by_user_id: number | null;
  created_at: string;
}

export function getReceiptQrPayload(receiptNumber: string, qrToken: string): string {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  return `${baseUrl}/admin?scanReceipt=${encodeURIComponent(qrToken)}&receipt=${encodeURIComponent(receiptNumber)}`;
}

export async function generateQrDataUrl(receiptNumber: string, qrToken: string): Promise<string> {
  return QRCode.toDataURL(getReceiptQrPayload(receiptNumber, qrToken), {
    width: 240,
    margin: 1,
    color: {
      dark: '#26231D',
      light: '#FFFBF4',
    },
  });
}

export async function generateQrPngBuffer(receiptNumber: string, qrToken: string): Promise<Buffer> {
  return QRCode.toBuffer(getReceiptQrPayload(receiptNumber, qrToken), {
    type: 'png',
    width: 240,
    margin: 1,
    color: {
      dark: '#26231D',
      light: '#FFFBF4',
    },
  });
}

/**
 * Idempotently creates (or retrieves existing) Receipt for `(bookingId, type)`.
 * Duplicate webhooks will receive the exact same receipt record without duplication.
 */
export async function ensureReceiptForBooking(params: {
  bookingId: number;
  hotelId: number;
  paymentId: number | null;
  type: 'payment' | 'cancellation';
  metadata: ReceiptMetadata;
}): Promise<ReceiptRecord> {
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from('receipts')
    .select('*')
    .eq('booking_id', params.bookingId)
    .eq('type', params.type)
    .maybeSingle();

  if (existing) {
    return existing as ReceiptRecord;
  }

  const prefix = params.type === 'cancellation' ? 'CNL' : 'RCP';
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  const receiptNumber = `${prefix}-${params.metadata.bookingCode.replace('AEG-BKG-', '')}-${rand}`;
  const qrToken = crypto.randomBytes(16).toString('hex');
  const pdfUrl = `/api/receipts/${encodeURIComponent(receiptNumber)}/pdf`;
  const nowIso = new Date().toISOString();

  const { data: inserted, error } = await supabase
    .from('receipts')
    .upsert(
      {
        receipt_number: receiptNumber,
        booking_id: params.bookingId,
        hotel_id: params.hotelId,
        payment_id: params.paymentId,
        type: params.type,
        qr_token: qrToken,
        pdf_url: pdfUrl,
        metadata: params.metadata,
        email_sent: false,
        updated_at: nowIso,
      },
      { onConflict: 'booking_id,type' }
    )
    .select('*')
    .single();

  if (error || !inserted) {
    throw error || new Error('Failed to generate receipt record.');
  }

  return inserted as ReceiptRecord;
}

/**
 * Generates a PDF receipt document buffer containing QR code, booking/guest details,
 * itemized pricing breakdown, Midtrans payment method/ID, status, and cancellation policy.
 */
export async function generateReceiptPdfBuffer(receipt: ReceiptRecord): Promise<Buffer> {
  const meta = receipt.metadata;
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.15, 0.14, 0.11);
  const bronze = rgb(0.49, 0.36, 0.2);
  const muted = rgb(0.38, 0.35, 0.31);
  const border = rgb(0.88, 0.84, 0.77);
  const surface = rgb(1, 0.985, 0.955);
  const successGreen = rgb(0.31, 0.42, 0.23);
  const dangerRed = rgb(0.61, 0.24, 0.18);

  // Page backdrop
  page.drawRectangle({
    x: 0,
    y: 0,
    width: 595.28,
    height: 841.89,
    color: rgb(0.965, 0.937, 0.894),
  });

  // Main Card
  page.drawRectangle({
    x: 34,
    y: 34,
    width: 527.28,
    height: 773.89,
    color: surface,
    borderColor: border,
    borderWidth: 1,
  });

  // Header Banner
  page.drawRectangle({
    x: 34,
    y: 716,
    width: 527.28,
    height: 92,
    color: ink,
  });

  page.drawText('AEGORA HOSPITALITY', {
    x: 56,
    y: 775,
    size: 18,
    font: fontBold,
    color: rgb(1, 0.976, 0.94),
  });
  page.drawText(
    receipt.type === 'cancellation'
      ? 'OFFICIAL CANCELLATION & REFUND RECEIPT'
      : 'OFFICIAL PAYMENT RECEIPT & CHECK-IN PASS',
    {
      x: 56,
      y: 754,
      size: 10,
      font: fontBold,
      color: rgb(0.84, 0.72, 0.55),
    }
  );
  page.drawText(`Receipt #${receipt.receipt_number}`, {
    x: 56,
    y: 734,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.9, 0.87, 0.82),
  });

  // Status Pill in header
  const isCancel = receipt.type === 'cancellation';
  page.drawRectangle({
    x: 428,
    y: 744,
    width: 112,
    height: 28,
    color: isCancel ? dangerRed : successGreen,
  });
  page.drawText(isCancel ? 'CANCELLED' : 'PAID', {
    x: isCancel ? 452 : 470,
    y: 754,
    size: 11,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  // QR Code PNG
  const qrBuffer = await generateQrPngBuffer(receipt.receipt_number, receipt.qr_token);
  const qrImage = await pdfDoc.embedPng(qrBuffer);
  page.drawImage(qrImage, {
    x: 428,
    y: 578,
    width: 112,
    height: 112,
  });
  page.drawText('Scan at Check-In', {
    x: 446,
    y: 564,
    size: 8.5,
    font: fontBold,
    color: muted,
  });
  page.drawText(meta.bookingCode, {
    x: 442,
    y: 551,
    size: 9,
    font: fontBold,
    color: bronze,
  });

  // Booking & Guest Info Column
  let y = 682;
  const drawField = (label: string, value: string) => {
    page.drawText(label.toUpperCase(), { x: 56, y, size: 8, font: fontBold, color: bronze });
    page.drawText(value.slice(0, 58), { x: 56, y: y - 13, size: 10.5, font: fontRegular, color: ink });
    y -= 32;
  };

  drawField('Booking Code', meta.bookingCode);
  drawField('Hotel Property', meta.hotelName);
  drawField('Guest Name', `${meta.guestName} (${meta.guestPhone})`);
  if (meta.guestEmail) {
    drawField('Guest Email', meta.guestEmail);
  }
  drawField('Room & Stay Dates', `${meta.roomType} · ${meta.checkInDate} to ${meta.checkOutDate} (${meta.nights} nights, ${meta.guestCount} guests)`);

  // Horizontal Divider
  y -= 6;
  page.drawLine({
    start: { x: 56, y },
    end: { x: 540, y },
    thickness: 1,
    color: border,
  });

  // Itemized Pricing Breakdown
  y -= 24;
  page.drawText('ITEMIZED PRICING BREAKDOWN', { x: 56, y, size: 9.5, font: fontBold, color: bronze });
  y -= 20;

  const drawPriceRow = (label: string, value: string, bold = false) => {
    const f = bold ? fontBold : fontRegular;
    page.drawText(label, { x: 56, y, size: bold ? 11.5 : 10, font: f, color: ink });
    page.drawText(value, { x: 400, y, size: bold ? 11.5 : 10, font: f, color: ink });
    y -= 20;
  };

  drawPriceRow(
    `Room Rate (${formatIDR(meta.nightlyRate)} x ${meta.nights} night(s))`,
    formatIDR(meta.roomSubtotal)
  );
  drawPriceRow('Taxes & Service Charge', formatIDR(meta.taxAmount));
  drawPriceRow('Payment Gateway Surcharge', 'IDR 0');

  page.drawLine({
    start: { x: 56, y: y + 6 },
    end: { x: 540, y: y + 6 },
    thickness: 1,
    color: border,
  });
  y -= 10;

  drawPriceRow(isCancel ? 'Refund / Settlement Total' : 'Total Paid', formatIDR(meta.totalAmount), true);
  if (isCancel && typeof meta.refundAmount === 'number') {
    drawPriceRow('Refund Issued', formatIDR(meta.refundAmount), true);
  }

  // Payment Metadata Box
  y -= 14;
  page.drawRectangle({
    x: 56,
    y: y - 78,
    width: 484,
    height: 86,
    color: rgb(0.965, 0.945, 0.91),
    borderColor: border,
    borderWidth: 1,
  });

  page.drawText('PAYMENT DETAILS', { x: 70, y: y - 12, size: 8.5, font: fontBold, color: bronze });
  page.drawText(`Method: ${meta.paymentMethod.toUpperCase()} · Status: ${meta.paymentStatusLabel}`, {
    x: 70,
    y: y - 28,
    size: 9.5,
    font: fontBold,
    color: ink,
  });
  page.drawText(`Midtrans Order ID: ${meta.midtransOrderId || '-'}`, {
    x: 70,
    y: y - 44,
    size: 9,
    font: fontRegular,
    color: muted,
  });
  page.drawText(`Midtrans Transaction ID: ${meta.midtransTransactionId || '-'}`, {
    x: 70,
    y: y - 59,
    size: 9,
    font: fontRegular,
    color: muted,
  });

  // Cancellation Policy Section
  const policyY = y - 108;
  page.drawText('CANCELLATION POLICY', { x: 56, y: policyY, size: 8.5, font: fontBold, color: bronze });
  const policyText = (meta.cancellationPolicy || 'Standard hotel cancellation policy applies.').slice(0, 180);
  page.drawText(policyText, {
    x: 56,
    y: policyY - 15,
    size: 9,
    font: fontRegular,
    color: muted,
    maxWidth: 484,
  });

  // Footer
  page.drawText(`Issued by Aegora Assist · ${new Date(meta.issuedAt).toUTCString()}`, {
    x: 56,
    y: 52,
    size: 8,
    font: fontRegular,
    color: muted,
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
