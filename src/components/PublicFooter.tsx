'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLanguage } from './LanguageContext';

export default function PublicFooter() {
  const { lang, isEn } = useLanguage();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), locale: lang }),
      });
      const json = await res.json();
      if (res.ok) {
        setFeedback({ ok: true, text: json.message || (isEn ? 'Subscribed!' : 'Berhasil berlangganan!') });
        setEmail('');
      } else {
        setFeedback({ ok: false, text: json.error || (isEn ? 'Subscription failed.' : 'Gagal berlangganan.') });
      }
    } catch {
      setFeedback({ ok: false, text: isEn ? 'Network error.' : 'Kendala jaringan.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="mt-auto bg-[var(--ink)] text-[var(--text-inverse)] pt-16 pb-20 md:pb-12 px-4 md:px-8 xl:px-12">
      <div className="max-w-[1376px] mx-auto space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/15">
          {/* Column 1: Brand + Newsletter */}
          <div className="md:col-span-6 space-y-5">
            <div className="flex items-center gap-3">
              <span className="h-11 w-16 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--bronze-light)]/40 overflow-hidden flex items-center justify-center shrink-0">
                <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
              </span>
              <div>
                <h4 className="font-serif text-2xl font-medium tracking-tight text-[var(--text-inverse)]">
                  Aegora
                </h4>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--bronze-light)] font-semibold">
                  {isEn ? 'Hospitality Platform & AI Concierge' : 'Platform Perhotelan & AI Concierge'}
                </p>
              </div>
            </div>
            <p className="text-sm text-[var(--text-inverse)]/80 leading-relaxed max-w-sm">
              {isEn
                ? 'Book verified partner hotels directly with transparent nightly rates, interactive maps, and a 24/7 hotel AI Concierge.'
                : 'Pesan hotel mitra terkurasi secara langsung dengan harga transparan per malam, peta interaktif, dan AI Concierge hotel 24/7.'}
            </p>

            {/* Newsletter Subscription */}
            <form onSubmit={handleSubscribe} className="max-w-md space-y-2 pt-1">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--bronze-light)]">
                {isEn ? 'Curated Escapes Newsletter' : 'Berlangganan Kabar Destinasi'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isEn ? 'Enter your email address...' : 'Masukkan alamat email Anda...'}
                  className="flex-1 h-11 px-4 rounded-full bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/55 focus:outline-none focus:border-[var(--bronze-light)]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-11 px-5 rounded-full bg-[var(--bronze-light)] hover:opacity-90 disabled:opacity-50 text-[var(--ink)] text-xs font-semibold transition shrink-0"
                >
                  {submitting ? '...' : isEn ? 'Subscribe' : 'Daftar'}
                </button>
              </div>
              {feedback && (
                <p className={`text-xs ${feedback.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{feedback.text}</p>
              )}
            </form>
          </div>

          {/* Column 2: Guest Exploration */}
          <div className="md:col-span-3 space-y-3">
            <h5 className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--bronze-light)]">
              {isEn ? 'Explore & Bookings' : 'Jelajah & Reservasi'}
            </h5>
            <ul className="space-y-2.5 text-sm text-[var(--text-inverse)]/85">
              <li>
                <Link href="/search" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Search Hotels' : 'Cari Hotel'}
                </Link>
              </li>
              <li>
                <Link href="/my-bookings" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'My Bookings' : 'Booking Saya'}
                </Link>
              </li>
              <li>
                <Link href="/chat" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Help & AI Concierge' : 'Bantuan & AI Concierge'}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Portals & Partners */}
          <div className="md:col-span-3 space-y-3">
            <h5 className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--bronze-light)]">
              {isEn ? 'Portals & Partners' : 'Portal & Mitra'}
            </h5>
            <ul className="space-y-2.5 text-sm text-[var(--text-inverse)]/85">
              <li>
                <Link href="/login" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Guest Login' : 'Guest Login'}
                </Link>
              </li>
              <li>
                <Link href="/partner/login" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Hotel Partner Login' : 'Hotel Partner Login'}
                </Link>
              </li>
              <li>
                <Link href="/become-a-partner" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Become a Partner' : 'Daftar Mitra Hotel'}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-inverse)]/65">
          <p>
            &copy; 2026 Aegora Hospitality Platform.{' '}
            {isEn ? 'All rights reserved.' : 'Seluruh hak cipta dilindungi.'}
          </p>
          <p>
            {isEn
              ? 'Curated Partner Hotels · Interactive Map · 24/7 AI Concierge'
              : 'Hotel Mitra Terverifikasi · Peta Interaktif · AI Concierge 24/7'}
          </p>
        </div>
      </div>
    </footer>
  );
}
