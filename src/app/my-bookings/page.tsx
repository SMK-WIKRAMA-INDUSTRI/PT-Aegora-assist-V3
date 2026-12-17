'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  MessageSquare,
  Search,
  Share2,
  Sparkles,
  Star,
  Utensils,
} from 'lucide-react';
import PublicNavbar from '@/components/PublicNavbar';
import PublicFooter from '@/components/PublicFooter';
import { useLanguage } from '@/components/LanguageContext';
import type { BookingCategory, SerializedBooking } from '@/lib/bookings';
import { formatIDR } from '@/lib/geo';

interface BookingReceiptSummary {
  receiptNumber: string;
  type: string;
  pdfUrl: string;
  qrToken: string;
  checkedInAt: string | null;
}

interface BookingPaymentSummary {
  id: number;
  method: string;
  status: string;
  grossAmount: number;
  hotelShare: number;
  aegoraCommission: number;
  payoutMode: string;
  paidAt: string | null;
  refundedAt: string | null;
  refundAmount: number | null;
}

interface EnrichedBooking extends SerializedBooking {
  payment?: BookingPaymentSummary | null;
  receipts?: BookingReceiptSummary[];
}

interface HotelExperienceItem {
  id: number;
  category: string;
  name: string;
  description: string | null;
  price: number;
  operatingHours: string | null;
  location: string | null;
}

function HoldTimerBadge({ expiresAt }: { expiresAt: string }) {
  const [leftSec, setLeftSec] = useState(() =>
    Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000))
  );

  useEffect(() => {
    const id = setInterval(() => {
      setLeftSec(Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  const mins = String(Math.floor(leftSec / 60)).padStart(2, '0');
  const secs = String(leftSec % 60).padStart(2, '0');
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bronze)]/15 text-[var(--bronze)] text-xs font-semibold">
      <Clock className="w-3.5 h-3.5" />
      <span>{leftSec > 0 ? `${mins}:${secs}` : 'Expired'}</span>
    </span>
  );
}

export default function MyBookingsPage() {
  const { isEn } = useLanguage();

  const [activeTab, setActiveTab] = useState<BookingCategory>('upcoming');
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [bookings, setBookings] = useState<EnrichedBooking[]>([]);
  const [experiencesByHotel, setExperiencesByHotel] = useState<Record<number, HotelExperienceItem[]>>({});
  const [banner, setBanner] = useState('');

  const [lookupCode, setLookupCode] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [reviewBookingCode, setReviewBookingCode] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [submittedReviews, setSubmittedReviews] = useState<Record<string, boolean>>({});

  const handleSubmitReview = async (bookingCode: string, guestEmail?: string | null) => {
    if (!reviewComment.trim()) return;
    setReviewSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingCode,
          rating: reviewRating,
          comment: reviewComment.trim(),
          guestEmail: guestEmail || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setSubmittedReviews((prev) => ({ ...prev, [bookingCode]: true }));
        setReviewBookingCode(null);
        setReviewComment('');
        setBanner(
          isEn
            ? `Thank you! Your verified ${reviewRating}-star review for ${bookingCode} is now live.`
            : `Terima kasih! Ulasan terverifikasi ${reviewRating} bintang untuk ${bookingCode} kini tampil di halaman hotel.`
        );
      } else {
        setBanner(json.error || 'Gagal mengirim ulasan.');
      }
    } finally {
      setReviewSubmitting(false);
    }
  };

  const loadBookings = useCallback(async () => {
    const res = await fetch('/api/bookings');
    if (res.ok) {
      const json = await res.json();
      setAuthenticated(Boolean(json.authenticated));
      setBookings(json.bookings || []);
      setExperiencesByHotel(json.experiencesByHotel || {});
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/bookings')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        setAuthenticated(Boolean(json.authenticated));
        setBookings(json.bookings || []);
        setExperiencesByHotel(json.experiencesByHotel || {});
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLookupByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setLookupError('');
    const res = await fetch(`/api/bookings?code=${encodeURIComponent(lookupCode.trim())}`);
    const json = await res.json();
    if (!res.ok || !json.booking) {
      setLookupError(json.error || (isEn ? 'Booking code not found.' : 'Kode booking tidak ditemukan.'));
      return;
    }
    setBookings((prev) => {
      const exists = prev.some((b) => b.bookingCode === json.booking.bookingCode);
      return exists ? prev.map((b) => (b.bookingCode === json.booking.bookingCode ? json.booking : b)) : [json.booking, ...prev];
    });
    setActiveTab(json.booking.category || 'upcoming');
  };

  const handleCancelBooking = async (bookingCode: string) => {
    const res = await fetch(`/api/bookings/${encodeURIComponent(bookingCode)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel', reason: 'Cancelled by guest from My Bookings' }),
    });
    const json = await res.json();
    if (res.ok) {
      setBanner(
        json.refundAmount > 0
          ? isEn
            ? `Booking ${bookingCode} cancelled. Refund of ${formatIDR(json.refundAmount)} & cancellation receipt issued.`
            : `Reservasi ${bookingCode} dibatalkan. Refund ${formatIDR(json.refundAmount)} & kwitansi pembatalan diterbitkan.`
          : isEn
            ? `Booking ${bookingCode} cancelled.`
            : `Reservasi ${bookingCode} dibatalkan.`
      );
      await loadBookings();
    }
  };

  const tabs: { key: BookingCategory; label: string }[] = [
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'in_stay', label: 'In-Stay' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
  ];

  const countFor = (key: BookingCategory) => bookings.filter((b) => b.category === key).length;
  const visibleBookings = bookings.filter((b) => b.category === activeTab);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <PublicNavbar activeNav="bookings" />

      <main id="main-content" className="flex-1 max-w-[1280px] w-full mx-auto px-4 md:px-8 xl:px-12 py-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
              {isEn ? 'MY BOOKINGS & MY STAY' : 'BOOKING & MENGINAP SAYA'}
            </p>
            <h1 className="font-serif text-4xl md:text-5xl font-medium text-[var(--text)]">
              {isEn ? 'My Bookings' : 'Booking Saya'}
            </h1>
          </div>

          <form onSubmit={handleLookupByCode} className="flex items-center gap-2">
            <input
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder={isEn ? 'Lookup code: AEG-BKG-...' : 'Cari kode: AEG-BKG-...'}
              className="h-11 px-4 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] text-xs font-medium"
            />
            <button
              type="submit"
              className="h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{isEn ? 'Track' : 'Cek'}</span>
            </button>
          </form>
        </div>

        {banner && (
          <div className="p-4 rounded-[var(--r-md)] bg-[var(--success)]/10 border border-[var(--success)]/30 text-sm text-[var(--success)] font-medium">
            {banner}
          </div>
        )}
        {lookupError && <p className="text-xs text-[var(--danger)] font-medium">{lookupError}</p>}

        {!authenticated && bookings.length === 0 && !loading && (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-[var(--shadow-soft)]">
            <p className="text-sm text-[var(--text-muted)]">
              {isEn
                ? 'Sign in with your guest account to view all your reservations automatically, or enter a booking code above.'
                : 'Masuk ke akun tamu Anda untuk melihat semua reservasi otomatis, atau masukkan kode booking di atas.'}
            </p>
            <Link
              href="/login"
              className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <span>{isEn ? 'Guest Login' : 'Masuk Tamu'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-4">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`h-11 px-5 rounded-full text-xs font-semibold border transition inline-flex items-center gap-2 ${
                  active
                    ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                    : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] ${
                    active ? 'bg-white/20 text-[var(--text-inverse)]' : 'bg-[var(--canvas)] text-[var(--text-muted)]'
                  }`}
                >
                  {countFor(tab.key)}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((sk) => (
              <div key={sk} className="h-44 rounded-[var(--r-md)] bg-[var(--sand)] animate-pulse" />
            ))}
          </div>
        ) : visibleBookings.length === 0 ? (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-10 text-center space-y-4 shadow-[var(--shadow-soft)]">
            <CalendarDays className="w-10 h-10 text-[var(--bronze)] mx-auto" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl font-semibold text-[var(--text)]">
              {isEn ? `No ${activeTab.replace('_', '-')} bookings` : `Belum ada reservasi di kategori ${activeTab}`}
            </h2>
            <Link
              href="/search"
              className="h-11 px-6 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2"
            >
              <span>{isEn ? 'Search hotels' : 'Cari hotel'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {visibleBookings.map((booking) => {
              const hotelExperiences = experiencesByHotel[booking.hotelId] || [];
              const primaryReceipt = booking.receipts?.[0] || null;
              const waUrl = primaryReceipt
                ? `https://wa.me/?text=${encodeURIComponent(
                    `Aegora Booking ${booking.bookingCode} (${booking.hotelName || 'Hotel'}) - Receipt: ${primaryReceipt.receiptNumber} - ${typeof window !== 'undefined' ? window.location.origin : ''}${primaryReceipt.pdfUrl}`
                  )}`
                : '#';

              return (
                <div
                  key={booking.id}
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 md:p-6 shadow-[var(--shadow-soft)] space-y-4"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--bronze)]">
                          {booking.bookingCode}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[11px] font-semibold text-[var(--text)] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-[var(--bronze)]" />
                          <span>{booking.statusLabel}</span>
                        </span>
                        {booking.payment && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[var(--success)]/15 text-[var(--success)] text-[11px] font-semibold uppercase">
                            {booking.payment.status} · {booking.payment.method}
                          </span>
                        )}
                        {booking.status === 'pending_payment' && booking.paymentExpiresAt && (
                          <HoldTimerBadge expiresAt={booking.paymentExpiresAt} />
                        )}
                      </div>

                      <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                        {booking.hotelName || 'Aegora Partner Hotel'} — {booking.roomType}
                      </h3>

                      <p className="text-xs text-[var(--text-muted)]">
                        {booking.checkInFormatted} &rarr; {booking.checkOutFormatted} ({booking.nights}{' '}
                        {isEn ? 'nights' : 'malam'}) · {booking.guestCount} {isEn ? 'guests' : 'tamu'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 md:text-right">
                      {booking.totalAmount > 0 && (
                        <div className="mr-2">
                          <span className="block text-[11px] text-[var(--text-muted)]">Total</span>
                          <span className="font-serif text-2xl font-semibold text-[var(--text)]">
                            {formatIDR(booking.totalAmount)}
                          </span>
                        </div>
                      )}

                      {booking.status === 'pending_payment' && (
                        <Link
                          href={`/book?code=${encodeURIComponent(booking.bookingCode)}`}
                          className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Pay Now' : 'Bayar Sekarang'}</span>
                        </Link>
                      )}

                      {primaryReceipt && (
                        <>
                          <a
                            href={primaryReceipt.pdfUrl}
                            download
                            className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Receipt PDF' : 'Unduh PDF'}</span>
                          </a>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="h-10 px-3.5 rounded-full border border-[var(--success)] text-[var(--success)] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>WA</span>
                          </a>
                        </>
                      )}

                      {(booking.status === 'pending_payment' || booking.status === 'confirmed') && (
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(booking.bookingCode)}
                          className="h-10 px-4 rounded-full border border-[var(--danger)] text-[var(--danger)] text-xs font-semibold"
                        >
                          {booking.status === 'confirmed'
                            ? isEn
                              ? 'Cancel & Refund'
                              : 'Batal & Refund'
                            : isEn
                              ? 'Cancel'
                              : 'Batalkan'}
                        </button>
                      )}

                      {booking.category === 'in_stay' && (
                        <Link
                          href={`/my-stay?code=${encodeURIComponent(booking.bookingCode)}`}
                          className="h-10 px-4 rounded-full bg-[var(--bronze)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Open My Stay Hub' : 'Buka Menginap Saya'}</span>
                        </Link>
                      )}

                      {booking.category === 'completed' && !submittedReviews[booking.bookingCode] && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewBookingCode(reviewBookingCode === booking.bookingCode ? null : booking.bookingCode);
                            setReviewRating(5);
                            setReviewComment('');
                          }}
                          className="h-10 px-4 rounded-full bg-[var(--bronze)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                          <span>{isEn ? 'Write Verified Review' : 'Tulis Ulasan'}</span>
                        </button>
                      )}

                      {(booking.category === 'in_stay' || booking.category === 'upcoming') && (
                        <Link
                          href={`/chat?new=1&hotelId=${booking.hotelId}&prompt=${encodeURIComponent(
                            isEn
                              ? `Hi concierge, I have booking ${booking.bookingCode} at ${booking.hotelName || 'the hotel'}.`
                              : `Halo concierge, saya memiliki booking ${booking.bookingCode} di ${booking.hotelName || 'hotel'}.`
                          )}`}
                          className="h-10 px-4 rounded-full border border-[var(--border-strong)] hover:border-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--text)]"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[var(--bronze)]" />
                          <span>{isEn ? 'My Stay Concierge' : 'Concierge Menginap'}</span>
                        </Link>
                      )}
                    </div>
                  </div>

                  {reviewBookingCode === booking.bookingCode && (
                    <div className="pt-4 border-t border-[var(--border)] space-y-3 bg-[var(--canvas)]/60 p-4 rounded-[var(--r-sm)]">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-[var(--text)]">
                          {isEn ? 'Rate your stay (1–5 stars)' : 'Beri penilaian menginap Anda (1–5 bintang)'}
                        </p>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setReviewRating(st)}
                              className="p-1 text-[var(--bronze)]"
                              aria-label={`${st} star`}
                            >
                              <Star className={`w-5 h-5 ${st <= reviewRating ? 'fill-current' : 'opacity-30'}`} />
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Share your experience with rooms, facilities, and AI concierge...'
                            : 'Bagikan pengalaman Anda mengenai kamar, fasilitas, dan layanan concierge...'
                        }
                        className="w-full p-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-xs text-[var(--text)]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setReviewBookingCode(null)}
                          className="h-9 px-4 rounded-full border border-[var(--border-strong)] text-xs font-semibold"
                        >
                          {isEn ? 'Cancel' : 'Batal'}
                        </button>
                        <button
                          type="button"
                          disabled={reviewSubmitting || reviewComment.trim().length < 6}
                          onClick={() => handleSubmitReview(booking.bookingCode, booking.guestEmail)}
                          className="h-9 px-5 rounded-full bg-[var(--ink)] disabled:opacity-50 text-[var(--text-inverse)] text-xs font-semibold"
                        >
                          {reviewSubmitting
                            ? isEn
                              ? 'Submitting...'
                              : 'Mengirim...'
                            : isEn
                              ? 'Publish Verified Review'
                              : 'Kirim Ulasan'}
                        </button>
                      </div>
                    </div>
                  )}

                  {hotelExperiences.length > 0 &&
                    (booking.category === 'in_stay' || booking.category === 'upcoming') && (
                      <div className="pt-4 border-t border-[var(--border)] space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--bronze)] inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {isEn
                              ? 'My Stay Experiences & Services'
                              : 'Pengalaman & Layanan Selama Menginap'}
                          </span>
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {hotelExperiences.map((exp) => (
                            <div
                              key={exp.id}
                              className="p-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] space-y-1 text-xs"
                            >
                              <p className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                                <Utensils className="w-3.5 h-3.5 text-[var(--bronze)] shrink-0" />
                                <span>{exp.name}</span>
                              </p>
                              <p className="text-[var(--text-muted)] line-clamp-2">{exp.description}</p>
                              <p className="font-semibold text-[var(--bronze)]">
                                {exp.price > 0 ? formatIDR(exp.price) : isEn ? 'Complimentary' : 'Gratis'}
                                {exp.operatingHours ? ` · ${exp.operatingHours}` : ''}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
