'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useLanguage } from './LanguageContext';

export default function PublicFooter() {
  const { isEn } = useLanguage();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer className="mt-auto bg-[var(--ink)] text-[var(--text-inverse)] pt-16 pb-24 md:pb-12 px-4 md:px-8 xl:px-12">
      <div className="max-w-[1376px] mx-auto space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/15">
          {/* Column 1: Brand + Description */}
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <span className="h-11 w-16 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--bronze-light)]/40 overflow-hidden flex items-center justify-center shrink-0">
                <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
              </span>
              <div>
                <h4 className="font-serif text-2xl font-medium tracking-tight text-[var(--text-inverse)]">
                  Aegora
                </h4>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--bronze-light)] font-semibold">
                  {isEn ? 'Coastal Sanctuary & Concierge' : 'Suaka Pesisir & Concierge'}
                </p>
              </div>
            </div>
            <p className="text-sm text-[var(--text-inverse)]/80 leading-relaxed max-w-sm">
              {isEn
                ? 'Curated coastal escapes, serene ocean-cliff suites, and a 24/7 personal AI Concierge accompanying every moment of your stay.'
                : 'Kurasi perjalanan pesisir terbaik, suite tebing laut yang tenang, serta layanan AI Concierge pribadi 24/7 yang menemani setiap momen menginap Anda.'}
            </p>
          </div>

          {/* Column 2: Explore */}
          <div className="md:col-span-2 space-y-3">
            <h5 className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--bronze-light)]">
              {isEn ? 'Explore' : 'Jelajah'}
            </h5>
            <ul className="space-y-2.5 text-sm text-[var(--text-inverse)]/85">
              <li>
                <Link href="/#destinations" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Destinations' : 'Destinasi'}
                </Link>
              </li>
              <li>
                <Link href="/#tours" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Curated Tours' : 'Tur & Suite'}
                </Link>
              </li>
              <li>
                <Link href="/#experiences" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Experiences' : 'Pengalaman'}
                </Link>
              </li>
              <li>
                <Link href="/chat" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'AI Concierge Live' : 'AI Concierge Langsung'}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Company */}
          <div className="md:col-span-2 space-y-3">
            <h5 className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--bronze-light)]">
              {isEn ? 'Company' : 'Perusahaan'}
            </h5>
            <ul className="space-y-2.5 text-sm text-[var(--text-inverse)]/85">
              <li>
                <Link href="/#about" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'About Aegora' : 'Tentang Aegora'}
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'My Bookings' : 'Booking Saya'}
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Guest & Staff Portal' : 'Portal Tamu & Staf'}
                </Link>
              </li>
              <li>
                <Link href="/#contact" className="hover:text-[var(--bronze-light)] transition">
                  {isEn ? 'Contact Us' : 'Hubungi Kami'}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Newsletter */}
          <div className="md:col-span-4 space-y-3">
            <h5 className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--bronze-light)]">
              {isEn ? 'Newsletter' : 'Buletin'}
            </h5>
            <p className="text-sm text-[var(--text-inverse)]/80 leading-relaxed">
              {isEn
                ? 'Receive private invitations to new coastal sanctuaries and golden-hour seasonal offers.'
                : 'Dapatkan undangan privat untuk destinasi pesisir baru dan penawaran musim senja keemasan.'}
            </p>
            {subscribed ? (
              <div className="rounded-[var(--r-md)] bg-white/10 border border-[var(--bronze-light)]/40 px-4 py-3 text-sm text-[var(--bronze-light)] inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span>
                  {isEn
                    ? 'Thank you, you are subscribed to the Aegora journal.'
                    : 'Terima kasih, Anda telah terdaftar di buletin Aegora.'}
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex items-center gap-2">
                <label htmlFor="footer-newsletter" className="sr-only">
                  {isEn ? 'Newsletter email address' : 'Alamat email buletin'}
                </label>
                <input
                  id="footer-newsletter"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isEn ? 'Your email address' : 'Alamat email Anda'}
                  className="flex-1 h-12 px-4 rounded-full bg-white/10 border border-white/25 text-sm text-[var(--text-inverse)] placeholder:text-[var(--text-inverse)]/55"
                />
                <button
                  type="submit"
                  aria-label={isEn ? 'Subscribe newsletter' : 'Langganan buletin'}
                  className="w-12 h-12 rounded-full bg-[var(--bronze-light)] text-[var(--ink)] hover:opacity-90 flex items-center justify-center shrink-0 transition"
                >
                  <ArrowRight className="w-5 h-5" strokeWidth={1.5} />
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-inverse)]/65">
          <p>
            &copy; 2026 Aegora Hospitality &amp; Journeys.{' '}
            {isEn ? 'All rights reserved.' : 'Seluruh hak cipta dilindungi.'}
          </p>
          <p>
            {isEn
              ? 'Golden Hour Coastal Collection · 24/7 AI Concierge'
              : 'Koleksi Pesisir Senja Keemasan · Layanan AI Concierge 24/7'}
          </p>
        </div>
      </div>
    </footer>
  );
}
