'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Mail,
  QrCode,
  Share2,
  ShieldCheck,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';
import { useLanguage } from './LanguageContext';
import { useAuth } from './AuthContext';
import type { RoomStayQuote } from '@/lib/guestSearch';
import type { SerializedBooking } from '@/lib/bookings';
import { formatIDR } from '@/lib/geo';

interface ReceiptUiData {
  receipt_number: string;
  type: 'payment' | 'cancellation';
  qr_token: string;
  pdf_url: string;
  qrDataUrl: string;
  metadata?: {
    paymentMethod?: string;
    midtransOrderId?: string;
    midtransTransactionId?: string;
    refundAmount?: number;
    cancellationPolicy?: string;
  };
}

interface SnapCheckoutData {
  midtransOrderId: string;
  snapToken: string;
  redirectUrl: string;
  clientKey: string;
  snapJsUrl: string;
  sandboxSimulator: boolean;
  payoutMode: 'midtrans_split' | 'manual_ledger';
  splitPreview: {
    grossAmount: number;
    commissionPercent: number;
    aegoraCommission: number;
    hotelShare: number;
    mdrFee: number;
  };
}

function useCountdown(expiresAtIso: string | null) {
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    if (!expiresAtIso) return 0;
    return Math.max(0, Math.floor((new Date(expiresAtIso).getTime() - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!expiresAtIso) return;
    const update = () => {
      const diff = Math.max(0, Math.floor((new Date(expiresAtIso).getTime() - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [expiresAtIso]);

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');
  return { remainingSec, formatted: `${mins}:${secs}`, expired: remainingSec === 0 };
}

export default function BookingClient() {
  const searchParams = useSearchParams();
  const { isEn } = useLanguage();
  const { user } = useAuth();

  const hotelSlug = searchParams.get('hotel') || '';
  const roomIdParam = Number(searchParams.get('roomId') || 0);
  const checkInParam = searchParams.get('checkIn') || '';
  const checkOutParam = searchParams.get('checkOut') || '';
  const guestsParam = Number(searchParams.get('guests') || 2);
  const codeParam = searchParams.get('code') || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [hotelInfo, setHotelInfo] = useState<{
    id: number;
    name: string;
    slug: string;
    address: string | null;
    cancellationPolicy: string | null;
    photos: string[];
    destinationName: string | null;
  } | null>(null);
  const [quote, setQuote] = useState<RoomStayQuote | null>(null);
  const [effectiveIn, setEffectiveIn] = useState(checkInParam);
  const [effectiveOut, setEffectiveOut] = useState(checkOutParam);

  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');

  const [createdBooking, setCreatedBooking] = useState<SerializedBooking | null>(null);
  const [snapCheckout, setSnapCheckout] = useState<SnapCheckoutData | null>(null);
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptUiData | null>(null);
  const [emailingReceipt, setEmailingReceipt] = useState(false);

  const countdown = useCountdown(createdBooking?.paymentExpiresAt || null);
  const effectiveGuestName = guestName || user?.name || '';
  const effectiveGuestEmail = guestEmail || user?.email || '';

  const loadReceipt = useCallback(async (bookingCode: string) => {
    try {
      const res = await fetch(`/api/receipts/${encodeURIComponent(bookingCode)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.receipt) {
          setReceipt(json.receipt);
        }
      }
    } catch {
      // Receipt not yet generated
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      setError('');
      try {
        if (codeParam) {
          const res = await fetch(`/api/bookings?code=${encodeURIComponent(codeParam)}`);
          const json = await res.json();
          if (!res.ok || !json.booking) {
            if (active) setError(json.error || 'Booking not found.');
            return;
          }
          if (active) {
            setCreatedBooking(json.booking);
            if (json.booking.status === 'confirmed' || json.booking.status === 'cancelled') {
              void loadReceipt(json.booking.bookingCode);
            }
          }
          return;
        }

        if (!hotelSlug || !roomIdParam) {
          if (active) setError(isEn ? 'Missing hotel or room selection.' : 'Hotel atau kamar belum dipilih.');
          return;
        }

        const q = new URLSearchParams();
        if (checkInParam) q.set('checkIn', checkInParam);
        if (checkOutParam) q.set('checkOut', checkOutParam);
        const res = await fetch(`/api/hotels/${encodeURIComponent(hotelSlug)}?${q.toString()}`);
        const json = await res.json();
        if (!res.ok) {
          if (active) setError(json.error || 'Failed to load room quote.');
          return;
        }

        const selectedRoom = (json.rooms as RoomStayQuote[]).find((r) => r.id === roomIdParam) || null;
        if (!selectedRoom) {
          if (active) setError(isEn ? 'Selected room was not found.' : 'Tipe kamar tidak ditemukan.');
          return;
        }

        if (active) {
          setHotelInfo({
            id: json.hotel.id,
            name: json.hotel.name,
            slug: json.hotel.slug,
            address: json.hotel.address,
            cancellationPolicy: json.hotel.cancellationPolicy,
            photos: json.hotel.photos || [],
            destinationName: json.hotel.destination?.name || null,
          });
          setQuote(selectedRoom);
          setEffectiveIn(json.checkIn);
          setEffectiveOut(json.checkOut);
        }
      } catch {
        if (active) setError(isEn ? 'Network error loading booking.' : 'Kendala jaringan memuat reservasi.');
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [hotelSlug, roomIdParam, checkInParam, checkOutParam, codeParam, isEn, loadReceipt]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotelInfo || !quote) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hotelId: hotelInfo.id,
          roomId: quote.id,
          checkIn: effectiveIn,
          checkOut: effectiveOut,
          guestCount: guestsParam,
          guestName: effectiveGuestName,
          guestEmail: effectiveGuestEmail,
          guestPhone,
          specialRequests,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || (isEn ? 'Failed to place room hold.' : 'Gagal membuat hold reservasi.'));
        return;
      }
      setCreatedBooking(json.booking);
    } catch {
      setError(isEn ? 'Network error creating booking.' : 'Kendala jaringan membuat reservasi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInitMidtransSnap = async () => {
    if (!createdBooking) return;
    setPaying(true);
    setError('');
    try {
      const res = await fetch('/api/payments/snap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingCode: createdBooking.bookingCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to launch Midtrans payment.');
        return;
      }
      setSnapCheckout(data);

      // If real Sandbox client key is configured, attempt loading Midtrans Snap popup
      if (!data.sandboxSimulator && data.clientKey && data.snapJsUrl && typeof window !== 'undefined') {
        const win = window as unknown as {
          snap?: {
            pay: (
              token: string,
              cbs: { onSuccess: () => void; onPending: () => void; onError: () => void }
            ) => void;
          };
        };
        const launchSnap = () => {
          win.snap?.pay(data.snapToken, {
            onSuccess: () => {
              void loadBookingStatusAndReceipt(createdBooking.bookingCode);
            },
            onPending: () => {
              setBanner(isEn ? 'Payment pending in Midtrans.' : 'Menunggu penyelesaian pembayaran di Midtrans.');
            },
            onError: () => {
              setError(isEn ? 'Midtrans payment failed or cancelled.' : 'Pembayaran Midtrans dibatalkan atau gagal.');
            },
          });
        };

        if (win.snap) {
          launchSnap();
        } else {
          const script = document.createElement('script');
          script.src = data.snapJsUrl;
          script.setAttribute('data-client-key', data.clientKey);
          script.onload = launchSnap;
          document.body.appendChild(script);
        }
      }
    } finally {
      setPaying(false);
    }
  };

  const loadBookingStatusAndReceipt = async (bookingCode: string) => {
    const res = await fetch(`/api/bookings?code=${encodeURIComponent(bookingCode)}`);
    if (res.ok) {
      const json = await res.json();
      if (json.booking) setCreatedBooking(json.booking);
    }
    await loadReceipt(bookingCode);
  };

  const handleSandboxPay = async (method: 'qris' | 'bca_va' | 'gopay' | 'credit_card') => {
    if (!createdBooking) return;
    setPaying(true);
    setError('');
    try {
      const res = await fetch('/api/payments/sandbox-settle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingCode: createdBooking.bookingCode,
          midtransOrderId: snapCheckout?.midtransOrderId,
          method,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Sandbox settlement failed.');
        return;
      }
      setSnapCheckout(null);
      setBanner(
        isEn
          ? `Payment settled via Midtrans Sandbox (${method.toUpperCase()})! Official PDF receipt generated & emailed.`
          : `Pembayaran berhasil via Midtrans Sandbox (${method.toUpperCase()})! Kwitansi PDF resmi telah dibuat & dikirim ke email.`
      );
      await loadBookingStatusAndReceipt(createdBooking.bookingCode);
    } finally {
      setPaying(false);
    }
  };

  const handleCancelAndRefund = async () => {
    if (!createdBooking) return;
    const res = await fetch(`/api/bookings/${encodeURIComponent(createdBooking.bookingCode)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel', reason: 'Guest requested cancellation' }),
    });
    const json = await res.json();
    if (res.ok) {
      setBanner(
        json.refundAmount > 0
          ? isEn
            ? `Booking cancelled. Refund of ${formatIDR(json.refundAmount)} processed & cancellation receipt issued.`
            : `Reservasi dibatalkan. Refund ${formatIDR(json.refundAmount)} diproses & kwitansi pembatalan diterbitkan.`
          : isEn
            ? 'Booking hold released and cancellation receipt issued.'
            : 'Hold reservasi dibatalkan dan kwitansi pembatalan diterbitkan.'
      );
      await loadBookingStatusAndReceipt(createdBooking.bookingCode);
    }
  };

  const handleEmailReceipt = async () => {
    if (!receipt) return;
    setEmailingReceipt(true);
    try {
      const res = await fetch(`/api/receipts/${encodeURIComponent(receipt.receipt_number)}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: createdBooking?.guestEmail }),
      });
      if (res.ok) {
        setBanner(isEn ? 'Receipt sent to your email.' : 'Kwitansi berhasil dikirim ulang ke email Anda.');
      }
    } finally {
      setEmailingReceipt(false);
    }
  };

  const whatsappShareUrl =
    createdBooking && receipt
      ? `https://wa.me/?text=${encodeURIComponent(
          `Aegora Booking ${createdBooking.bookingCode} (${createdBooking.hotelName || 'Hotel'})\nReceipt: ${receipt.receipt_number}\nPDF: ${typeof window !== 'undefined' ? window.location.origin : ''}${receipt.pdf_url}`
        )}`
      : '#';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <PublicNavbar activeNav="bookings" />

      <main id="main-content" className="flex-1 max-w-5xl w-full mx-auto px-4 md:px-8 py-10 space-y-6">
        {banner && (
          <div className="p-4 rounded-[var(--r-md)] bg-[var(--success)]/10 border border-[var(--success)]/30 text-sm text-[var(--success)] font-medium">
            {banner}
          </div>
        )}
        {error && (
          <div className="p-4 rounded-[var(--r-md)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-sm text-[var(--danger)] flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="h-96 rounded-[var(--r-lg)] bg-[var(--sand)] animate-pulse" />
        ) : createdBooking ? (
          <div className="space-y-6">
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 md:p-10 shadow-[var(--shadow-float)] space-y-6 aegora-fade-in-up">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[var(--border)]">
                <div className="space-y-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-[0.14em] ${
                      createdBooking.status === 'pending_payment' && !countdown.expired
                        ? 'bg-[var(--bronze)] text-[var(--text-inverse)]'
                        : createdBooking.status === 'confirmed'
                          ? 'bg-[var(--success)] text-[var(--text-inverse)]'
                          : 'bg-[var(--danger)] text-[var(--text-inverse)]'
                    }`}
                  >
                    {createdBooking.status === 'pending_payment' ? (
                      <Clock className="w-3.5 h-3.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {countdown.expired && createdBooking.status === 'pending_payment'
                        ? isEn
                          ? 'Hold Expired'
                          : 'Hold Kedaluwarsa'
                        : createdBooking.statusLabel}
                    </span>
                  </span>
                  <h1 className="font-serif text-3xl md:text-4xl font-medium text-[var(--text)]">
                    {createdBooking.bookingCode}
                  </h1>
                  <p className="text-sm text-[var(--text-muted)]">
                    {createdBooking.hotelName || 'Partner Hotel'} · {createdBooking.roomType}
                  </p>
                </div>

                {createdBooking.status === 'pending_payment' && createdBooking.paymentExpiresAt && (
                  <div className="bg-[var(--canvas)] border border-[var(--bronze)]/40 rounded-[var(--r-md)] px-5 py-3.5 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">
                      {isEn ? '15-Minute Inventory Hold' : 'Batas Hold Inventori 15 Menit'}
                    </p>
                    <p className="font-serif text-3xl font-semibold text-[var(--text)]">
                      {countdown.expired ? '00:00' : countdown.formatted}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {countdown.expired
                        ? isEn
                          ? 'Unpaid hold expired — inventory released'
                          : 'Waktu habis — kamar otomatis dilepas kembali'
                        : isEn
                          ? 'Complete payment before timer ends'
                          : 'Selesaikan pembayaran sebelum waktu habis'}
                    </p>
                  </div>
                )}
              </div>

              {/* Stay & Itemized Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div className="space-y-2">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">
                    {isEn ? 'Stay & Guest Details' : 'Detail Tamu & Menginap'}
                  </h2>
                  <p>
                    <strong>{isEn ? 'Guest:' : 'Tamu:'}</strong> {createdBooking.guestName}
                  </p>
                  <p>
                    <strong>Email:</strong> {createdBooking.guestEmail}
                  </p>
                  <p>
                    <strong>{isEn ? 'Phone:' : 'Telepon:'}</strong> {createdBooking.guestPhone}
                  </p>
                  <p>
                    <strong>Check-in:</strong> {createdBooking.checkInFormatted}
                  </p>
                  <p>
                    <strong>Check-out:</strong> {createdBooking.checkOutFormatted} ({createdBooking.nights}{' '}
                    {isEn ? 'nights' : 'malam'})
                  </p>
                </div>

                <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-[var(--r-md)] p-5 space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">
                    {isEn ? 'Itemized Pricing Breakdown' : 'Rincian Harga'}
                  </h2>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">
                      {formatIDR(createdBooking.nightlyRate)} &times; {createdBooking.nights}{' '}
                      {isEn ? 'night(s)' : 'malam'}
                    </span>
                    <span className="font-medium">{formatIDR(createdBooking.roomSubtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">{isEn ? 'Taxes & service fee' : 'Pajak & layanan'}</span>
                    <span className="font-medium">{formatIDR(createdBooking.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">
                      {isEn ? 'Payment Gateway Surcharge' : 'Biaya Tambahan Gateway'}
                    </span>
                    <span className="font-semibold text-[var(--success)]">IDR 0</span>
                  </div>
                  <div className="pt-2 border-t border-[var(--border)] flex justify-between font-serif text-xl font-semibold text-[var(--text)]">
                    <span>Total</span>
                    <span>{formatIDR(createdBooking.totalAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Midtrans Snap & Sandbox Checkout Section */}
              {createdBooking.status === 'pending_payment' && !countdown.expired && (
                <div className="pt-4 border-t border-[var(--border)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                        MIDTRANS SNAP PAYMENT · SANDBOX
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {isEn
                          ? 'Dynamic QRIS, Virtual Accounts (BCA/BNI/BRI/Mandiri), E-Wallets & Cards with 0% gateway surcharge.'
                          : 'Dynamic QRIS, Virtual Account, E-Wallet & Kartu Kredit tanpa biaya tambahan untuk tamu.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={paying}
                      onClick={handleInitMidtransSnap}
                      className="h-12 px-7 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2 shadow-[var(--shadow-soft)] disabled:opacity-60"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>
                        {paying
                          ? isEn
                            ? 'Initializing Snap...'
                            : 'Memuat Pembayaran...'
                          : isEn
                            ? 'Pay Now via Midtrans Snap'
                            : 'Bayar Sekarang (Midtrans Snap)'}
                      </span>
                    </button>
                  </div>

                  {snapCheckout && snapCheckout.sandboxSimulator && (
                    <div className="bg-[var(--canvas)] border border-[var(--bronze)]/40 rounded-[var(--r-md)] p-5 space-y-4 aegora-fade-in-up">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                            Midtrans Sandbox Payment Channels · Order #{snapCheckout.midtransOrderId}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {isEn
                              ? `Split Mode: ${snapCheckout.payoutMode} · Hotel Share: ${formatIDR(snapCheckout.splitPreview.hotelShare)} / Aegora Commission (${snapCheckout.splitPreview.commissionPercent}%): ${formatIDR(snapCheckout.splitPreview.aegoraCommission)}`
                              : `Mode Split: ${snapCheckout.payoutMode} · Bagian Hotel: ${formatIDR(snapCheckout.splitPreview.hotelShare)} / Komisi Aegora (${snapCheckout.splitPreview.commissionPercent}%): ${formatIDR(snapCheckout.splitPreview.aegoraCommission)}`}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[var(--surface)] border text-[11px] font-mono">
                          {snapCheckout.snapToken}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <button
                          type="button"
                          disabled={paying}
                          onClick={() => handleSandboxPay('qris')}
                          className="p-3.5 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--ink)] text-left space-y-1 transition"
                        >
                          <QrCode className="w-4 h-4 text-[var(--bronze)]" />
                          <p className="text-xs font-bold text-[var(--text)]">Dynamic QRIS</p>
                          <p className="text-[11px] text-[var(--text-muted)]">Instant Sandbox Pay</p>
                        </button>
                        <button
                          type="button"
                          disabled={paying}
                          onClick={() => handleSandboxPay('bca_va')}
                          className="p-3.5 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--ink)] text-left space-y-1 transition"
                        >
                          <ShieldCheck className="w-4 h-4 text-[var(--bronze)]" />
                          <p className="text-xs font-bold text-[var(--text)]">Virtual Account</p>
                          <p className="text-[11px] text-[var(--text-muted)]">BCA / BNI / Mandiri</p>
                        </button>
                        <button
                          type="button"
                          disabled={paying}
                          onClick={() => handleSandboxPay('gopay')}
                          className="p-3.5 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--ink)] text-left space-y-1 transition"
                        >
                          <Smartphone className="w-4 h-4 text-[var(--bronze)]" />
                          <p className="text-xs font-bold text-[var(--text)]">E-Wallet</p>
                          <p className="text-[11px] text-[var(--text-muted)]">GoPay / ShopeePay</p>
                        </button>
                        <button
                          type="button"
                          disabled={paying}
                          onClick={() => handleSandboxPay('credit_card')}
                          className="p-3.5 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--ink)] text-left space-y-1 transition"
                        >
                          <Wallet className="w-4 h-4 text-[var(--bronze)]" />
                          <p className="text-xs font-bold text-[var(--text)]">Credit Card</p>
                          <p className="text-[11px] text-[var(--text-muted)]">Visa / Mastercard 3DS</p>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Server-Side PDF Receipt + Scannable QR Card */}
              {receipt && (
                <div className="pt-5 border-t border-[var(--border)] bg-[var(--canvas)] rounded-[var(--r-md)] p-5 flex flex-col sm:flex-row items-center justify-between gap-5">
                  <div className="flex items-center gap-4">
                    {receipt.qrDataUrl && (
                      <img
                        src={receipt.qrDataUrl}
                        alt={`QR Pass ${receipt.receipt_number}`}
                        className="w-24 h-24 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface)] p-1 shrink-0"
                      />
                    )}
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">
                        {receipt.type === 'cancellation'
                          ? isEn
                            ? 'OFFICIAL CANCELLATION RECEIPT'
                            : 'KWITANSI PEMBATALAN RESMI'
                          : isEn
                            ? 'OFFICIAL PAYMENT RECEIPT & CHECK-IN QR'
                            : 'KWITANSI PEMBAYARAN & QR CHECK-IN'}
                      </p>
                      <h3 className="font-serif text-xl font-semibold text-[var(--text)]">
                        {receipt.receipt_number}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        {receipt.metadata?.paymentMethod?.toUpperCase() || 'MIDTRANS'} · Order{' '}
                        {receipt.metadata?.midtransOrderId || '-'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={receipt.pdf_url}
                      download
                      className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Download PDF' : 'Unduh PDF'}</span>
                    </a>
                    <button
                      type="button"
                      disabled={emailingReceipt}
                      onClick={handleEmailReceipt}
                      className="h-10 px-4 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5 text-[var(--bronze)]" />
                      <span>{emailingReceipt ? '...' : isEn ? 'Email' : 'Email'}</span>
                    </button>
                    <a
                      href={whatsappShareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="h-10 px-4 rounded-full border border-[var(--success)] text-[var(--success)] bg-[var(--surface)] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </div>
              )}

              {/* Bottom Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border)]">
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/my-bookings"
                    className="h-11 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2"
                  >
                    <span>{isEn ? 'Go to My Bookings' : 'Lihat Booking Saya'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  {((createdBooking.status === 'pending_payment' && !countdown.expired) ||
                    createdBooking.status === 'confirmed') && (
                    <button
                      type="button"
                      onClick={handleCancelAndRefund}
                      className="h-11 px-5 rounded-full border border-[var(--danger)] text-[var(--danger)] hover:bg-[var(--danger)]/10 text-xs font-semibold transition"
                    >
                      {createdBooking.status === 'confirmed'
                        ? isEn
                          ? 'Cancel & Process Refund'
                          : 'Batalkan & Proses Refund'
                        : isEn
                          ? 'Release Hold / Cancel'
                          : 'Batalkan Hold'}
                    </button>
                  )}
                </div>

                <Link href="/search" className="text-xs font-semibold text-[var(--bronze)] hover:underline">
                  &larr; {isEn ? 'Search other hotels' : 'Cari hotel lainnya'}
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <Link
                href={hotelSlug ? `/hotels/${encodeURIComponent(hotelSlug)}` : '/search'}
                className="text-xs font-semibold text-[var(--bronze)] hover:underline inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Back to Hotel Details' : 'Kembali ke Detail Hotel'}</span>
              </Link>
            </div>

            {hotelInfo && quote && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <form
                  onSubmit={handleSubmit}
                  className="lg:col-span-7 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 md:p-8 shadow-[var(--shadow-soft)] space-y-5"
                >
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--bronze)]">
                      {isEn ? 'GUEST RESERVATION' : 'FORMULIR RESERVASI TAMU'}
                    </p>
                    <h1 className="font-serif text-3xl font-medium text-[var(--text)]">
                      {isEn ? 'Complete Guest Details' : 'Lengkapi Data Tamu'}
                    </h1>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      {isEn
                        ? 'Submitting reserves this room unit with status pending_payment and opens Midtrans Snap checkout.'
                        : 'Mengirim formulir mengunci kamar selama 15 menit lalu membuka pembayaran Midtrans Snap.'}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1.5">
                        {isEn ? 'Full Guest Name' : 'Nama Lengkap Tamu'} *
                      </label>
                      <input
                        type="text"
                        required
                        value={effectiveGuestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder={isEn ? 'e.g. Hendra Wijaya' : 'Contoh: Hendra Wijaya'}
                        className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1.5">
                          Email *
                        </label>
                        <input
                          type="email"
                          required
                          value={effectiveGuestEmail}
                          onChange={(e) => setGuestEmail(e.target.value)}
                          placeholder="tamu@aegora.com"
                          className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1.5">
                          {isEn ? 'WhatsApp / Phone' : 'WhatsApp / Telepon'} *
                        </label>
                        <input
                          type="tel"
                          required
                          value={guestPhone}
                          onChange={(e) => setGuestPhone(e.target.value)}
                          placeholder="+62 812-3456-7890"
                          className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1.5">
                        {isEn ? 'Special Requests (Optional)' : 'Permintaan Khusus (Opsional)'}
                      </label>
                      <textarea
                        rows={3}
                        value={specialRequests}
                        onChange={(e) => setSpecialRequests(e.target.value)}
                        placeholder={
                          isEn
                            ? 'High floor, airport transfer, early check-in...'
                            : 'Lantai atas, jemput bandara, check-in lebih awal...'
                        }
                        className="w-full p-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !quote.available}
                    className="w-full h-12 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {submitting
                        ? isEn
                          ? 'Placing 15-Minute Hold...'
                          : 'Mengunci Kamar 15 Menit...'
                        : isEn
                          ? 'Reserve & Proceed to Payment'
                          : 'Pesan & Lanjut ke Pembayaran'}
                    </span>
                  </button>
                </form>

                <aside className="lg:col-span-5 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-5">
                  <div className="flex items-start gap-3 pb-4 border-b border-[var(--border)]">
                    <img
                      src={
                        quote.photos[0] ||
                        hotelInfo.photos[0] ||
                        'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=400&q=80'
                      }
                      alt={quote.name}
                      className="w-20 h-20 rounded-[var(--r-sm)] object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                        {hotelInfo.destinationName}
                      </p>
                      <h2 className="font-serif text-xl font-semibold text-[var(--text)] leading-snug">
                        {hotelInfo.name}
                      </h2>
                      <p className="text-xs font-medium text-[var(--text-muted)]">{quote.name}</p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-[var(--text)]">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                        <Calendar className="w-3.5 h-3.5 text-[var(--bronze)]" />
                        <span>Check-in &rarr; Check-out</span>
                      </span>
                      <span className="font-semibold">
                        {effectiveIn} &rarr; {effectiveOut}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                        <Users className="w-3.5 h-3.5 text-[var(--bronze)]" />
                        <span>{isEn ? 'Guests' : 'Tamu'}</span>
                      </span>
                      <span className="font-semibold">
                        {guestsParam} {isEn ? 'Guests' : 'Tamu'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[var(--border)] space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">
                        {formatIDR(quote.avgNightlyRate)} &times; {quote.nights}{' '}
                        {isEn ? 'night(s)' : 'malam'}
                      </span>
                      <span className="font-medium">{formatIDR(quote.roomSubtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">
                        {isEn ? `Taxes & service (${quote.taxPercent}%)` : `Pajak & layanan (${quote.taxPercent}%)`}
                      </span>
                      <span className="font-medium">{formatIDR(quote.taxAmount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">{isEn ? 'Gateway Surcharge' : 'Biaya Gateway'}</span>
                      <span className="font-semibold text-[var(--success)]">IDR 0</span>
                    </div>
                    <div className="pt-3 border-t border-[var(--border)] flex justify-between font-serif text-2xl font-semibold text-[var(--text)]">
                      <span>Total</span>
                      <span>{formatIDR(quote.totalAmount)}</span>
                    </div>
                  </div>

                  {hotelInfo.cancellationPolicy && (
                    <p className="text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border)]">
                      {hotelInfo.cancellationPolicy}
                    </p>
                  )}
                </aside>
              </div>
            )}
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
