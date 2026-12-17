'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  Calendar,
  Compass,
  MapPin,
  MessageSquare,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';
import { useLanguage } from './LanguageContext';
import type { ActiveDestinationSummary } from '@/lib/guestSearch';
import { formatIDR } from '@/lib/geo';

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

export default function HomeClient() {
  const router = useRouter();
  const { isEn } = useLanguage();

  const [todayStr, setTodayStr] = useState('');
  const [destinations, setDestinations] = useState<ActiveDestinationSummary[]>([]);
  const [loadingDestinations, setLoadingDestinations] = useState(true);

  const [activePopover, setActivePopover] = useState<'dest' | 'dates' | 'travelers' | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [searchDestText, setSearchDestText] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [travelers, setTravelers] = useState(2);

  useEffect(() => {
    let active = true;
    fetch('/api/destinations')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const now = new Date();
        const tStr = formatLocalDate(now);
        setTodayStr(tStr);
        setCheckIn((prev) => prev || formatLocalDate(addDays(now, 1)));
        setCheckOut((prev) => prev || formatLocalDate(addDays(now, 3)));
        if (Array.isArray(data?.destinations)) {
          setDestinations(data.destinations);
        }
      })
      .finally(() => {
        if (active) setLoadingDestinations(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const minCheckOutStr = checkIn
    ? formatLocalDate(addDays(new Date(`${checkIn}T00:00:00`), 1))
    : '';

  const buildSearchUrl = (destOverride?: string) => {
    const params = new URLSearchParams();
    const destVal = destOverride !== undefined ? destOverride : selectedSlug || searchDestText.trim();
    if (destVal) params.set('destination', destVal);
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    params.set('guests', String(travelers));
    return `/search?${params.toString()}`;
  };

  const handleSearchHotels = () => {
    setActivePopover(null);
    router.push(buildSearchUrl());
  };

  const normalizedQuery = searchDestText.trim().toLowerCase();
  const destinationSuggestions = destinations.filter((d) => {
    if (!normalizedQuery) return true;
    return [d.name, d.country, d.category].join(' ').toLowerCase().includes(normalizedQuery);
  });

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      {/* Hero Container */}
      <div className="bg-sand-textured xl:p-8 md:p-4 p-0">
        <div className="relative max-w-[1376px] mx-auto xl:min-h-[720px] md:rounded-[var(--r-lg)] rounded-none overflow-hidden shadow-[var(--shadow-float)] flex flex-col justify-between bg-[var(--ink)]">
          <img
            src="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1800&q=85"
            alt={
              isEn
                ? 'Coastal cliff sanctuary hotel overlooking calm horizon at golden hour'
                : 'Hotel resor tebing pesisir menghadap laut tenang saat golden hour'
            }
            className="absolute inset-0 w-full h-full object-cover object-center"
          />

          <div
            aria-hidden="true"
            className="hidden md:block absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(246,239,228,.95) 0%, rgba(246,239,228,.76) 42%, rgba(246,239,228,.16) 68%, transparent 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="md:hidden absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(246,239,228,.88) 0%, rgba(246,239,228,.65) 45%, rgba(246,239,228,.96) 100%)',
            }}
          />

          {/* Embedded Header Navigation */}
          <PublicNavbar
            embedded
            activeNav="home"
            onSelectDestination={(slug) => {
              router.push(`/destinasi/${encodeURIComponent(slug)}`);
            }}
          />

          {/* Hero Platform Copy & Single Primary CTA */}
          <div
            id="main-content"
            className="relative z-20 max-w-[1280px] w-full mx-auto px-4 md:px-8 xl:px-12 pt-8 md:pt-12 pb-6 flex flex-col lg:flex-row lg:items-start justify-between gap-8"
          >
            <div className="space-y-6 max-w-xl">
              <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                {isEn
                  ? 'VERIFIED HOTELS — LIVE AVAILABILITY — AI CONCIERGE'
                  : 'HOTEL MITRA TERVERIFIKASI — KETERSEDIAAN NYATA — AI CONCIERGE'}
              </p>

              <h1 className="font-serif font-medium text-[44px] md:text-[56px] xl:text-[68px] leading-[1.02] tracking-tight text-[var(--text)]">
                {isEn ? (
                  <>
                    Every Stay,
                    <br />
                    Thoughtfully <span className="italic text-[var(--bronze)]">Connected</span>
                  </>
                ) : (
                  <>
                    Temukan Hotel,
                    <br />
                    Pesan dengan <span className="italic text-[var(--bronze)]">Tenang</span>
                  </>
                )}
              </h1>

              <p className="text-base md:text-lg leading-[1.6] text-[var(--text)] max-w-[440px]">
                {isEn
                  ? 'Search active partner hotels with live nightly inventory, transparent distance from city centers, and 15-minute instant room holds.'
                  : 'Cari hotel mitra aktif dengan ketersediaan kamar real-time, jarak pasti dari pusat destinasi, dan penguncian kamar 15 menit.'}
              </p>

              {/* Single Primary CTA */}
              <div className="pt-1">
                <Link
                  href={buildSearchUrl()}
                  className="h-12 px-7 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2.5 shadow-[var(--shadow-soft)] transition"
                >
                  <Search className="w-4 h-4" strokeWidth={1.75} />
                  <span>{isEn ? 'Search hotels' : 'Cari hotel'}</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
              </div>
            </div>

            <div className="hidden xl:block glass-panel rounded-[var(--r-md)] px-5 py-4 shadow-[var(--shadow-soft)] self-start">
              <div className="border-l-2 border-[var(--bronze)] pl-4 space-y-1 text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--text)] leading-snug">
                {isEn ? (
                  <>
                    <p>TRANSPARENT RATES</p>
                    <p>LIVE INVENTORY</p>
                    <p className="text-[var(--bronze)]">INTERACTIVE MAP</p>
                    <p>15-MIN ROOM HOLD</p>
                  </>
                ) : (
                  <>
                    <p>TARIF TRANSPARAN</p>
                    <p>INVENTORI NYATA</p>
                    <p className="text-[var(--bronze)]">PETA INTERAKTIF</p>
                    <p>HOLD KAMAR 15 MENIT</p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Dynamic DB Search Bar + Active Destination Preview Cards */}
          <div className="relative z-30 max-w-[1280px] w-full mx-auto px-4 md:px-8 xl:px-12 pb-6 md:pb-8 space-y-5">
            <div id="home-search-bar" className="relative">
              <div className="glass-panel rounded-[var(--r-lg)] xl:rounded-full xl:h-20 p-3 xl:pl-5 xl:pr-3 shadow-[var(--shadow-float)] grid grid-cols-1 md:grid-cols-2 xl:flex items-center gap-2 xl:gap-1 overflow-hidden">
                {/* Field 1: Dynamic Destination Selector */}
                <div
                  onClick={() => {
                    setActivePopover('dest');
                    document.getElementById('hero-destination-input')?.focus();
                  }}
                  className="flex-1 min-w-0 text-left px-3 py-2 rounded-full hover:bg-[var(--surface)]/70 transition flex items-center gap-3 cursor-text"
                >
                  <MapPin className="w-5 h-5 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="hero-destination-input"
                      className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] cursor-text"
                    >
                      {isEn ? 'Destination' : 'Destinasi'}
                    </label>
                    <input
                      id="hero-destination-input"
                      type="text"
                      value={searchDestText}
                      onFocus={() => setActivePopover('dest')}
                      onChange={(e) => {
                        setSearchDestText(e.target.value);
                        setSelectedSlug('');
                        setActivePopover('dest');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchHotels();
                        } else if (e.key === 'Escape') {
                          setActivePopover(null);
                        }
                      }}
                      placeholder={isEn ? 'Select destination...' : 'Pilih destinasi...'}
                      autoComplete="off"
                      className="w-full bg-transparent text-sm font-semibold text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none truncate"
                    />
                  </div>
                  {(searchDestText || selectedSlug) && (
                    <button
                      type="button"
                      aria-label={isEn ? 'Clear destination' : 'Hapus destinasi'}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSearchDestText('');
                        setSelectedSlug('');
                      }}
                      className="w-6 h-6 rounded-full hover:bg-[var(--sand)]/60 flex items-center justify-center text-[var(--text-muted)] shrink-0 transition"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>

                <span className="hidden xl:block w-px h-8 bg-[var(--border)] mx-1" aria-hidden="true" />

                {/* Field 2: Dates */}
                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'dates' ? null : 'dates'))}
                  className="flex-1 min-w-0 text-left px-3 py-2 rounded-full hover:bg-[var(--surface)]/70 transition flex items-center gap-3"
                >
                  <Calendar className="w-5 h-5 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      {isEn ? 'Check-in / Out' : 'Check-in / Out'}
                    </span>
                    <span className="block text-sm font-semibold text-[var(--text)] truncate">
                      {checkIn && checkOut ? `${checkIn.slice(5)} -> ${checkOut.slice(5)}` : isEn ? 'Add dates' : 'Pilih tanggal'}
                    </span>
                  </div>
                </button>

                <span className="hidden xl:block w-px h-8 bg-[var(--border)] mx-1" aria-hidden="true" />

                {/* Field 3: Guests */}
                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'travelers' ? null : 'travelers'))}
                  className="flex-1 min-w-0 text-left px-3 py-2 rounded-full hover:bg-[var(--surface)]/70 transition flex items-center gap-3"
                >
                  <Users className="w-5 h-5 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      {isEn ? 'Guests' : 'Tamu'}
                    </span>
                    <span className="block text-sm font-semibold text-[var(--text)] truncate">
                      {travelers} {isEn ? 'Guests' : 'Tamu'}
                    </span>
                  </div>
                </button>

                {/* Primary Search Submit Button */}
                <button
                  type="button"
                  onClick={handleSearchHotels}
                  className="md:col-span-2 xl:ml-2 h-14 px-7 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition shrink-0 shadow-[var(--shadow-soft)]"
                >
                  <Search className="w-4 h-4" strokeWidth={1.5} />
                  <span>{isEn ? 'Search hotels' : 'Cari hotel'}</span>
                </button>
              </div>

              {/* Popover */}
              {activePopover && (
                <div className="absolute left-0 right-0 md:left-4 md:right-auto md:w-[440px] bottom-full mb-3 z-50 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-float)] space-y-3 aegora-fade-in-up">
                  <div className="flex items-center justify-between">
                    <p className="font-serif text-xl font-semibold text-[var(--text)]">
                      {activePopover === 'dest'
                        ? isEn
                          ? 'Active Destinations'
                          : 'Destinasi Aktif'
                        : activePopover === 'dates'
                          ? isEn
                            ? 'Stay Dates'
                            : 'Tanggal Menginap'
                          : isEn
                            ? 'Number of Guests'
                            : 'Jumlah Tamu'}
                    </p>
                    <button
                      type="button"
                      aria-label={isEn ? 'Close popover' : 'Tutup'}
                      onClick={() => setActivePopover(null)}
                      className="w-9 h-9 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text)]"
                    >
                      <X className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>

                  {activePopover === 'dest' && (
                    <div className="grid grid-cols-1 gap-1.5 max-h-64 overflow-y-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSlug('');
                          setSearchDestText('');
                          setActivePopover(null);
                        }}
                        className={`text-left px-4 py-2.5 rounded-[var(--r-sm)] text-sm font-medium transition ${
                          selectedSlug === '' && searchDestText === ''
                            ? 'bg-[var(--ink)] text-[var(--text-inverse)]'
                            : 'hover:bg-[var(--sand)]/50 text-[var(--text)]'
                        }`}
                      >
                        {isEn ? 'All Active Destinations' : 'Semua Destinasi Aktif'}
                      </button>

                      {destinationSuggestions.length === 0 ? (
                        <p className="px-4 py-3 text-sm text-[var(--text-muted)]">
                          {loadingDestinations
                            ? isEn
                              ? 'Loading destinations...'
                              : 'Memuat destinasi...'
                            : isEn
                              ? 'No destinations with active hotels match your search.'
                              : 'Belum ada destinasi dengan hotel aktif yang cocok.'}
                        </p>
                      ) : (
                        destinationSuggestions.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              setSelectedSlug(d.slug);
                              setSearchDestText(d.name);
                              setActivePopover(null);
                            }}
                            className={`text-left px-4 py-2.5 rounded-[var(--r-sm)] text-sm font-medium transition flex items-center justify-between gap-2 ${
                              selectedSlug === d.slug
                                ? 'bg-[var(--ink)] text-[var(--text-inverse)]'
                                : 'hover:bg-[var(--sand)]/50 text-[var(--text)]'
                            }`}
                          >
                            <span>{d.name}</span>
                            <span className="text-xs opacity-75">
                              {d.activeHotelCount} {isEn ? 'hotels' : 'hotel'}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}

                  {activePopover === 'dates' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="hero-checkin" className="block text-xs font-semibold text-[var(--text)] mb-1">
                          Check-in
                        </label>
                        <input
                          id="hero-checkin"
                          type="date"
                          min={todayStr}
                          value={checkIn}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            if (!nextVal || nextVal < todayStr) {
                              setCheckIn(todayStr);
                              return;
                            }
                            setCheckIn(nextVal);
                            const nextMinOut = formatLocalDate(addDays(new Date(`${nextVal}T00:00:00`), 1));
                            if (!checkOut || checkOut <= nextVal) {
                              setCheckOut(nextMinOut);
                            }
                          }}
                          className="w-full h-[52px] px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                        />
                      </div>
                      <div>
                        <label htmlFor="hero-checkout" className="block text-xs font-semibold text-[var(--text)] mb-1">
                          Check-out
                        </label>
                        <input
                          id="hero-checkout"
                          type="date"
                          min={minCheckOutStr}
                          value={checkOut}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            if (!nextVal || nextVal < minCheckOutStr) {
                              setCheckOut(minCheckOutStr);
                              return;
                            }
                            setCheckOut(nextVal);
                          }}
                          className="w-full h-[52px] px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                        />
                      </div>
                    </div>
                  )}

                  {activePopover === 'travelers' && (
                    <div className="flex items-center justify-between py-2">
                      <span className="text-sm font-medium text-[var(--text)]">
                        {isEn ? 'Adults & Guests' : 'Dewasa & Tamu'}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          aria-label={isEn ? 'Decrease guests' : 'Kurangi tamu'}
                          onClick={() => setTravelers((t) => Math.max(1, t - 1))}
                          className="w-11 h-11 rounded-full border border-[var(--border-strong)] flex items-center justify-center text-[var(--text)]"
                        >
                          <Minus className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                        <span className="font-serif text-2xl font-semibold text-[var(--text)] min-w-[2ch] text-center">
                          {travelers}
                        </span>
                        <button
                          type="button"
                          aria-label={isEn ? 'Increase guests' : 'Tambah tamu'}
                          onClick={() => setTravelers((t) => Math.min(10, t + 1))}
                          className="w-11 h-11 rounded-full border border-[var(--border-strong)] flex items-center justify-center text-[var(--text)]"
                        >
                          <Plus className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Dynamic Active Destination Quick Cards (DB-backed) */}
            {destinations.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
                {destinations.slice(0, 2).map((dest) => (
                  <Link
                    key={dest.id}
                    href={`/destinasi/${encodeURIComponent(dest.slug)}?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}&guests=${travelers}`}
                    className="bg-[var(--surface)] rounded-[var(--r-md)] p-3.5 shadow-[var(--shadow-soft)] aegora-card-hover flex flex-col justify-between gap-3"
                  >
                    <div className="relative h-44 w-full rounded-[var(--r-sm)] overflow-hidden">
                      <img
                        src={
                          dest.imageUrl ||
                          'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80'
                        }
                        alt={dest.name}
                        className="w-full h-full object-cover transition duration-300 hover:scale-[1.03]"
                      />
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[var(--surface)]/92 text-[var(--text)] text-[10px] font-semibold uppercase tracking-[0.18em]">
                        {dest.activeHotelCount} {isEn ? 'ACTIVE HOTELS' : 'HOTEL AKTIF'}
                      </span>
                    </div>

                    <div className="px-1 flex items-end justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          {dest.country}
                          {dest.minNightlyRate ? ` · ${isEn ? 'From' : 'Mulai'} ${formatIDR(dest.minNightlyRate)}` : ''}
                        </p>
                        <h3 className="font-serif text-[24px] leading-tight font-semibold text-[var(--text)]">
                          {dest.name}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                          {isEn ? dest.descriptionEn || dest.description : dest.description}
                        </p>
                      </div>

                      <span className="w-11 h-11 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] flex items-center justify-center shrink-0">
                        <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1">
        {/* Dynamic Partner Destinations Grid */}
        <section id="destinations" className="scroll-mt-24 py-14 xl:py-20 px-4 md:px-8 xl:px-12">
          <div className="max-w-[1280px] mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                  {isEn ? 'DESTINATIONS WITH ACTIVE HOTELS' : 'DESTINASI DENGAN HOTEL AKTIF'}
                </p>
                <h2 className="font-serif font-medium text-[30px] md:text-[40px] leading-[1.15] text-[var(--text)]">
                  {isEn ? (
                    <>
                      Curated destinations <span className="italic text-[var(--bronze)]">ready to book</span>
                    </>
                  ) : (
                    <>
                      Destinasi kurasi <span className="italic text-[var(--bronze)]">siap dipesan</span>
                    </>
                  )}
                </h2>
              </div>
              <Link
                href="/search"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink)] hover:text-[var(--bronze)] transition"
              >
                <span>{isEn ? 'View All Partner Hotels' : 'Lihat Semua Hotel Mitra'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>

            {loadingDestinations ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2].map((skeleton) => (
                  <div key={skeleton} className="h-72 rounded-[var(--r-md)] bg-[var(--sand)] animate-pulse" />
                ))}
              </div>
            ) : destinations.length === 0 ? (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-12 text-center space-y-4">
                <Compass className="w-10 h-10 text-[var(--bronze)] mx-auto" strokeWidth={1.5} />
                <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                  {isEn ? 'No partner hotels available yet' : 'Belum ada hotel mitra aktif saat ini'}
                </h3>
                <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
                  {isEn
                    ? 'Partner properties are onboarding now. Check back soon or apply to list your hotel.'
                    : 'Properti mitra sedang dalam proses verifikasi. Cek kembali nanti atau daftarkan hotel Anda.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {destinations.map((dest) => (
                  <article
                    key={dest.id}
                    className="bg-[var(--surface)] rounded-[var(--r-md)] p-3.5 shadow-[var(--shadow-soft)] aegora-card-hover flex flex-col justify-between gap-3"
                  >
                    <div className="relative aspect-[4/3] rounded-[var(--r-sm)] overflow-hidden">
                      <img
                        src={
                          dest.imageUrl ||
                          'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80'
                        }
                        alt={dest.name}
                        className="w-full h-full object-cover transition duration-300 hover:scale-[1.03]"
                      />
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[var(--surface)]/92 text-[var(--text)] text-[10px] font-semibold uppercase tracking-[0.16em]">
                        {dest.activeHotelCount} {isEn ? 'Hotels Available' : 'Hotel Tersedia'}
                      </span>
                    </div>

                    <div className="px-1.5 pb-1.5 space-y-2 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-[var(--text-muted)]">{dest.country}</p>
                        <h3 className="font-serif text-[24px] leading-snug font-semibold text-[var(--text)]">
                          {dest.name}
                        </h3>
                        <p className="text-sm text-[var(--text-muted)] line-clamp-2">
                          {isEn ? dest.descriptionEn || dest.description : dest.description}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-3">
                        <div>
                          <span className="block text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                            {isEn ? 'Starting from' : 'Mulai dari'}
                          </span>
                          <span className="text-sm font-semibold text-[var(--text)]">
                            {dest.minNightlyRate ? `${formatIDR(dest.minNightlyRate)} / ${isEn ? 'night' : 'malam'}` : '-'}
                          </span>
                        </div>
                        <Link
                          href={`/destinasi/${encodeURIComponent(dest.slug)}?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}&guests=${travelers}`}
                          aria-label={isEn ? `View hotels in ${dest.name}` : `Lihat hotel di ${dest.name}`}
                          className="h-11 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5 transition shrink-0"
                        >
                          <span>{isEn ? 'View Hotels' : 'Lihat Hotel'}</span>
                          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Platform Architecture Value Band (Replaces static Tours & Experiences marketing blocks) */}
        <section className="py-14 xl:py-20 bg-[var(--sand)] px-4 md:px-8 xl:px-12">
          <div className="max-w-[1280px] mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: ShieldCheck,
                title: isEn ? 'PDF-Verified Hotel Facts' : 'Fakta Hotel Terverifikasi PDF',
                desc: isEn
                  ? 'Every property amenities list, check-in hour, and cancellation policy is verified from partner fact sheets.'
                  : 'Seluruh fasilitas properti, jam check-in, dan kebijakan pembatalan terverifikasi langsung dari dokumen mitra.',
              },
              {
                icon: MapPin,
                title: isEn ? 'Exact Map Distances' : 'Jarak Peta yang Presisi',
                desc: isEn
                  ? 'Compare partner hotels side-by-side on OpenStreetMap with calculated distance from each destination center.'
                  : 'Bandingkan lokasi hotel mitra di peta interaktif lengkap dengan jarak pasti menuju pusat destinasi.',
              },
              {
                icon: Building2,
                title: isEn ? '15-Minute Instant Room Hold' : 'Kunci Kamar Instan 15 Menit',
                desc: isEn
                  ? 'Lock your selected nightly rate across all stay dates for 15 minutes while completing payment details.'
                  : 'Kunci kamar dan tarif malam pilihan Anda selama 15 menit penuh sambil menyelesaikan detail pemesanan.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-[var(--surface)] rounded-[var(--r-md)] p-6 shadow-[var(--shadow-soft)] space-y-3"
                >
                  <span className="w-12 h-12 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[var(--bronze)] flex items-center justify-center">
                    <Icon className="w-5 h-5" strokeWidth={1.5} />
                  </span>
                  <h3 className="font-serif text-[24px] font-semibold text-[var(--text)] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Concierge & Partner Callout Band */}
        <section className="py-14 xl:py-20 px-4 md:px-8 xl:px-12">
          <div className="max-w-[1280px] mx-auto bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-8 md:p-12 shadow-[var(--shadow-soft)] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                {isEn ? 'HELP & PARTNER NETWORK' : 'BANTUAN & JARINGAN MITRA'}
              </p>
              <h2 className="font-serif text-3xl md:text-4xl font-medium text-[var(--text)]">
                {isEn
                  ? 'Need stay assistance or listing your hotel?'
                  : 'Butuh bantuan menginap atau mendaftarkan hotel?'}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                {isEn
                  ? 'Access 24/7 AI Concierge support, inspect your active bookings in My Bookings, or join Aegora as a hotel partner.'
                  : 'Gunakan AI Concierge 24/7, cek status reservasi di Booking Saya, atau daftarkan properti Anda menjadi mitra Aegora.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/chat"
                className="h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2 transition"
              >
                <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
                <span>{isEn ? 'Help & AI Concierge' : 'Bantuan & AI Concierge'}</span>
              </Link>
              <Link
                href="/become-a-partner"
                className="h-12 px-6 rounded-full border border-[var(--ink)] text-[var(--text)] hover:bg-[var(--sand)]/40 text-sm font-semibold inline-flex items-center transition"
              >
                {isEn ? 'Become a Partner' : 'Daftar Mitra Hotel'}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
