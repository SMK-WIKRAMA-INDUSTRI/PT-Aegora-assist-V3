'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Building2, Calendar, Compass, List, Map as MapIcon, MapPin, Users } from 'lucide-react';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';
import HotelResultCard from './HotelResultCard';
import { useLanguage } from './LanguageContext';
import type { ActiveDestinationSummary, SearchHotelCard } from '@/lib/guestSearch';
import { formatIDR } from '@/lib/geo';

const HotelMap = dynamic(() => import('./HotelMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[460px] lg:h-[580px] w-full rounded-[var(--r-md)] bg-[var(--sand)] animate-pulse flex items-center justify-center text-sm text-[var(--text-muted)]">
      Loading map...
    </div>
  ),
});

interface DestinationApiResponse {
  destination: {
    id: number;
    name: string;
    slug: string;
    country: string;
    category: string;
    description: string | null;
    descriptionEn: string | null;
    imageUrl: string | null;
    centerLat: number;
    centerLng: number;
  };
  activeHotelCount: number;
  checkIn: string;
  checkOut: string;
  nightsCount: number;
  guests: number;
  hotels: SearchHotelCard[];
  activeDestinations: ActiveDestinationSummary[];
  alternativeDates: { checkIn: string; checkOut: string }[];
}

export default function DestinationLandingClient({ slug }: { slug: string }) {
  const searchParams = useSearchParams();
  const { isEn } = useLanguage();

  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') || 2));

  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [highlightedHotelId, setHighlightedHotelId] = useState<number | null>(null);
  const [selectedHotelId, setSelectedHotelId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [data, setData] = useState<DestinationApiResponse | null>(null);

  const loadDestination = useCallback(
    async (cIn?: string, cOut?: string, gCount?: number) => {
      setLoading(true);
      const q = new URLSearchParams();
      if (cIn ?? checkIn) q.set('checkIn', cIn ?? checkIn);
      if (cOut ?? checkOut) q.set('checkOut', cOut ?? checkOut);
      q.set('guests', String(gCount ?? guests));

      try {
        const res = await fetch(`/api/destinations/${encodeURIComponent(slug)}?${q.toString()}`);
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        if (res.ok) {
          const json = (await res.json()) as DestinationApiResponse;
          setData(json);
          if (!checkIn && json.checkIn) setCheckIn(json.checkIn);
          if (!checkOut && json.checkOut) setCheckOut(json.checkOut);
        }
      } finally {
        setLoading(false);
      }
    },
    [slug, checkIn, checkOut, guests]
  );

  useEffect(() => {
    let active = true;
    const q = new URLSearchParams();
    const cIn = searchParams.get('checkIn');
    const cOut = searchParams.get('checkOut');
    const gCount = Number(searchParams.get('guests') || 2);
    if (cIn) q.set('checkIn', cIn);
    if (cOut) q.set('checkOut', cOut);
    q.set('guests', String(gCount));

    fetch(`/api/destinations/${encodeURIComponent(slug)}?${q.toString()}`)
      .then(async (res) => {
        if (!active) return;
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        if (res.ok) {
          const json = (await res.json()) as DestinationApiResponse;
          if (!active) return;
          setData(json);
          if (!cIn && json.checkIn) setCheckIn(json.checkIn);
          if (!cOut && json.checkOut) setCheckOut(json.checkOut);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const handleSelectMapPin = useCallback((hotelId: number) => {
    setSelectedHotelId(hotelId);
    setHighlightedHotelId(hotelId);
    document.getElementById(`hotel-card-${hotelId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
        <PublicNavbar activeNav="destinations" />
        <main className="flex-1 max-w-2xl mx-auto px-4 py-20 text-center space-y-5">
          <Compass className="w-12 h-12 text-[var(--bronze)] mx-auto" />
          <h1 className="font-serif text-4xl font-medium text-[var(--text)]">
            {isEn ? 'Destination not found' : 'Destinasi tidak ditemukan'}
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            {isEn
              ? 'We could not locate this destination. Explore all active destinations below.'
              : 'Destinasi ini tidak ditemukan. Jelajahi destinasi mitra aktif lainnya.'}
          </p>
          <Link
            href="/search"
            className="h-12 px-6 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2"
          >
            <span>{isEn ? 'Search Hotels' : 'Cari Hotel'}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const dest = data?.destination;
  const hotels = data?.hotels || [];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <PublicNavbar activeNav="destinations" />

      <main id="main-content" className="flex-1">
        {/* Destination Hero Banner */}
        <section className="bg-sand-textured px-4 md:px-8 xl:px-12 py-8">
          <div className="max-w-[1280px] mx-auto relative rounded-[var(--r-lg)] overflow-hidden shadow-[var(--shadow-float)] min-h-[280px] md:min-h-[340px] flex items-end bg-[var(--ink)]">
            {dest?.imageUrl && (
              <img
                src={dest.imageUrl}
                alt={dest.name}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(38,35,29,0.18) 0%, rgba(38,35,29,0.85) 100%)',
              }}
            />
            <div className="relative z-10 w-full p-6 md:p-10 text-[var(--text-inverse)] flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-3 py-1 rounded-full bg-[var(--surface)]/95 text-[var(--ink)] text-xs font-semibold uppercase tracking-[0.14em]">
                    {dest?.country || '...'}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-[var(--bronze)] text-[var(--text-inverse)] text-xs font-semibold uppercase tracking-[0.14em]">
                    {data?.activeHotelCount ?? 0} {isEn ? 'Active Partner Hotels' : 'Hotel Mitra Aktif'}
                  </span>
                </div>
                <h1 className="font-serif text-4xl md:text-5xl font-medium leading-tight">
                  {dest?.name || slug}
                </h1>
                <p className="text-sm md:text-base text-[var(--text-inverse)]/85 leading-relaxed">
                  {isEn ? dest?.descriptionEn || dest?.description : dest?.description}
                </p>
              </div>

              <Link
                href={`/search?destination=${encodeURIComponent(slug)}&checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}&guests=${guests}`}
                className="h-11 px-5 rounded-full bg-[var(--surface)] text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-2 shrink-0 shadow-md"
              >
                <span>{isEn ? 'Open Full Filters' : 'Buka Filter Lengkap'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Dates Bar + Hotel Listings & Interactive Map */}
        <section className="max-w-[1280px] mx-auto px-4 md:px-8 xl:px-12 py-8 space-y-6">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4 flex flex-wrap items-end justify-between gap-4 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">
                  <Calendar className="w-3.5 h-3.5 inline mr-1 text-[var(--bronze)]" />
                  Check-in
                </label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="h-10 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs font-medium"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">
                  <Calendar className="w-3.5 h-3.5 inline mr-1 text-[var(--bronze)]" />
                  Check-out
                </label>
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="h-10 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs font-medium"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">
                  <Users className="w-3.5 h-3.5 inline mr-1 text-[var(--bronze)]" />
                  {isEn ? 'Guests' : 'Tamu'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="w-20 h-10 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs font-medium"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadDestination()}
                className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
              >
                {isEn ? 'Check Availability' : 'Cek Ketersediaan'}
              </button>
            </div>

            <div className="flex lg:hidden items-center bg-[var(--canvas)] border border-[var(--border)] p-1 rounded-full">
              <button
                type="button"
                onClick={() => setMobileView('list')}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                  mobileView === 'list' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>{isEn ? 'List' : 'Daftar'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileView('map')}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                  mobileView === 'map' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>{isEn ? 'Map' : 'Peta'}</span>
              </button>
            </div>
          </div>

          {!loading && hotels.length === 0 ? (
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-10 text-center space-y-5 shadow-[var(--shadow-soft)]">
              <MapPin className="w-10 h-10 text-[var(--bronze)] mx-auto" />
              <div className="space-y-2 max-w-md mx-auto">
                <h2 className="font-serif text-3xl font-semibold text-[var(--text)]">
                  No partner hotels available yet
                </h2>
                <p className="text-sm text-[var(--text-muted)]">
                  {isEn
                    ? 'There are currently no active partner hotels with rooms open for these dates in this destination.'
                    : 'Belum ada hotel mitra aktif dengan kamar tersedia pada tanggal pilihan di destinasi ini.'}
                </p>
              </div>
              {data?.alternativeDates && (
                <div className="flex flex-wrap justify-center gap-2">
                  {data.alternativeDates.map((alt) => (
                    <button
                      key={alt.checkIn}
                      type="button"
                      onClick={() => {
                        setCheckIn(alt.checkIn);
                        setCheckOut(alt.checkOut);
                        void loadDestination(alt.checkIn, alt.checkOut, guests);
                      }}
                      className="h-9 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs font-semibold"
                    >
                      {alt.checkIn} &rarr; {alt.checkOut}
                    </button>
                  ))}
                </div>
              )}
              {data?.activeDestinations && data.activeDestinations.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {data.activeDestinations.map((altDest) => (
                    <Link
                      key={altDest.id}
                      href={`/destinasi/${encodeURIComponent(altDest.slug)}`}
                      className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>
                        {altDest.name} ({altDest.activeHotelCount})
                        {altDest.minNightlyRate ? ` · ${formatIDR(altDest.minNightlyRate)}` : ''}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className={`lg:col-span-7 space-y-4 ${mobileView === 'map' ? 'hidden lg:block' : 'block'}`}>
                {loading
                  ? [1, 2].map((sk) => (
                      <div key={sk} className="h-52 rounded-[var(--r-md)] bg-[var(--sand)] animate-pulse" />
                    ))
                  : hotels.map((hotel) => (
                      <HotelResultCard
                        key={hotel.id}
                        hotel={hotel}
                        checkIn={data?.checkIn || checkIn}
                        checkOut={data?.checkOut || checkOut}
                        nightsCount={data?.nightsCount || 2}
                        guests={guests}
                        isHighlighted={highlightedHotelId === hotel.id || selectedHotelId === hotel.id}
                        onHover={setHighlightedHotelId}
                        onFocusCard={setSelectedHotelId}
                      />
                    ))}
              </div>

              <div className={`lg:col-span-5 lg:sticky lg:top-24 ${mobileView === 'list' ? 'hidden lg:block' : 'block'}`}>
                {dest && (
                  <HotelMap
                    centerLat={dest.centerLat}
                    centerLng={dest.centerLng}
                    centerLabel={dest.name}
                    hotels={hotels}
                    highlightedHotelId={highlightedHotelId}
                    selectedHotelId={selectedHotelId}
                    onHoverHotel={setHighlightedHotelId}
                    onSelectHotel={handleSelectMapPin}
                    checkIn={data?.checkIn || checkIn}
                    checkOut={data?.checkOut || checkOut}
                    guests={guests}
                    className="h-[460px] lg:h-[580px] w-full"
                  />
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
