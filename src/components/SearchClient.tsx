'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Building2,
  Calendar,
  Compass,
  List,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';
import HotelResultCard from './HotelResultCard';
import { useLanguage } from './LanguageContext';
import type { ActiveDestinationSummary, SearchHotelCard } from '@/lib/guestSearch';
import { formatIDR } from '@/lib/geo';

const HotelMap = dynamic(() => import('./HotelMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[460px] lg:h-[calc(100vh-180px)] w-full rounded-[var(--r-md)] bg-[var(--sand)] animate-pulse flex items-center justify-center text-sm text-[var(--text-muted)]">
      Loading map...
    </div>
  ),
});

interface SearchApiResponse {
  checkIn: string;
  checkOut: string;
  nightsCount: number;
  guests: number;
  selectedDestination: {
    id: number;
    name: string;
    slug: string;
    country: string;
    centerLat: number;
    centerLng: number;
  } | null;
  hotels: SearchHotelCard[];
  availableAmenities: string[];
  activeDestinations: ActiveDestinationSummary[];
  alternativeDates: { checkIn: string; checkOut: string }[];
}

export default function SearchClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isEn } = useLanguage();

  const initialDest = searchParams.get('destination') || '';
  const initialIn = searchParams.get('checkIn') || '';
  const initialOut = searchParams.get('checkOut') || '';
  const initialGuests = Number(searchParams.get('guests') || 2);

  const [destinationInput, setDestinationInput] = useState(initialDest);
  const [checkIn, setCheckIn] = useState(initialIn);
  const [checkOut, setCheckOut] = useState(initialOut);
  const [guests, setGuests] = useState(initialGuests > 0 ? initialGuests : 2);

  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [freeCancellationOnly, setFreeCancellationOnly] = useState(false);

  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [highlightedHotelId, setHighlightedHotelId] = useState<number | null>(null);
  const [selectedHotelId, setSelectedHotelId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<SearchApiResponse | null>(null);

  const fetchResults = useCallback(
    async (overrides?: {
      destination?: string;
      checkIn?: string;
      checkOut?: string;
      guests?: number;
      minPrice?: string;
      maxPrice?: string;
      amenities?: string[];
      freeCancellation?: boolean;
    }) => {
      setLoading(true);
      const q = new URLSearchParams();
      const destVal = overrides?.destination !== undefined ? overrides.destination : destinationInput;
      const inVal = overrides?.checkIn !== undefined ? overrides.checkIn : checkIn;
      const outVal = overrides?.checkOut !== undefined ? overrides.checkOut : checkOut;
      const guestVal = overrides?.guests !== undefined ? overrides.guests : guests;
      const minP = overrides?.minPrice !== undefined ? overrides.minPrice : minPrice;
      const maxP = overrides?.maxPrice !== undefined ? overrides.maxPrice : maxPrice;
      const amList = overrides?.amenities !== undefined ? overrides.amenities : selectedAmenities;
      const freeC = overrides?.freeCancellation !== undefined ? overrides.freeCancellation : freeCancellationOnly;

      if (destVal) q.set('destination', destVal);
      if (inVal) q.set('checkIn', inVal);
      if (outVal) q.set('checkOut', outVal);
      if (guestVal) q.set('guests', String(guestVal));
      if (minP) q.set('minPrice', minP);
      if (maxP) q.set('maxPrice', maxP);
      if (amList.length > 0) q.set('amenities', amList.join(','));
      if (freeC) q.set('freeCancellation', 'true');

      try {
        const res = await fetch(`/api/search?${q.toString()}`);
        if (res.ok) {
          const json = (await res.json()) as SearchApiResponse;
          setData(json);
          if (!inVal && json.checkIn) setCheckIn(json.checkIn);
          if (!outVal && json.checkOut) setCheckOut(json.checkOut);
        }
      } finally {
        setLoading(false);
      }
    },
    [destinationInput, checkIn, checkOut, guests, minPrice, maxPrice, selectedAmenities, freeCancellationOnly]
  );

  useEffect(() => {
    let active = true;
    const q = new URLSearchParams();
    const destVal = searchParams.get('destination') || '';
    const inVal = searchParams.get('checkIn') || '';
    const outVal = searchParams.get('checkOut') || '';
    const guestVal = Number(searchParams.get('guests') || 2);
    if (destVal) q.set('destination', destVal);
    if (inVal) q.set('checkIn', inVal);
    if (outVal) q.set('checkOut', outVal);
    if (guestVal) q.set('guests', String(guestVal));

    fetch(`/api/search?${q.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: SearchApiResponse | null) => {
        if (!active || !json) return;
        setData(json);
        if (!inVal && json.checkIn) setCheckIn(json.checkIn);
        if (!outVal && json.checkOut) setCheckOut(json.checkOut);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (destinationInput) params.set('destination', destinationInput);
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    params.set('guests', String(guests));
    router.replace(`/search?${params.toString()}`);
    void fetchResults();
  };

  const toggleAmenity = (amenity: string) => {
    const next = selectedAmenities.includes(amenity)
      ? selectedAmenities.filter((a) => a !== amenity)
      : [...selectedAmenities, amenity];
    setSelectedAmenities(next);
    void fetchResults({ amenities: next });
  };

  const handleSelectMapPin = useCallback((hotelId: number) => {
    setSelectedHotelId(hotelId);
    setHighlightedHotelId(hotelId);
    const el = document.getElementById(`hotel-card-${hotelId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  const hotels = data?.hotels || [];
  const activeDestinations = data?.activeDestinations || [];
  const availableAmenities = data?.availableAmenities || [];

  const mapCenterLat =
    data?.selectedDestination?.centerLat ??
    hotels[0]?.destinationCenterLat ??
    activeDestinations[0]?.centerLat ??
    -8.8291;
  const mapCenterLng =
    data?.selectedDestination?.centerLng ??
    hotels[0]?.destinationCenterLng ??
    activeDestinations[0]?.centerLng ??
    115.0849;
  const mapCenterLabel =
    data?.selectedDestination?.name ??
    hotels[0]?.destinationName ??
    activeDestinations[0]?.name ??
    'Aegora';

  const nightsCount = data?.nightsCount || 2;
  const effectiveCheckIn = data?.checkIn || checkIn;
  const effectiveCheckOut = data?.checkOut || checkOut;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <PublicNavbar activeNav="destinations" />

      <main id="main-content" className="flex-1 max-w-[1376px] w-full mx-auto px-4 md:px-8 xl:px-12 py-8 space-y-6">
        {/* Search Bar Header */}
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-4 md:p-5 shadow-[var(--shadow-soft)] space-y-4">
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4 space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[var(--bronze)]" />
                <span>{isEn ? 'Destination' : 'Destinasi'}</span>
              </label>
              <select
                value={destinationInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setDestinationInput(val);
                  void fetchResults({ destination: val });
                }}
                className="w-full h-11 px-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm font-medium text-[var(--text)]"
              >
                <option value="">{isEn ? 'All Active Destinations' : 'Semua Destinasi Aktif'}</option>
                {activeDestinations.map((d) => (
                  <option key={d.id} value={d.slug}>
                    {d.name} ({d.activeHotelCount} {isEn ? 'hotels' : 'hotel'})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[var(--bronze)]" />
                <span>Check-in</span>
              </label>
              <input
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="w-full h-11 px-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
              />
            </div>

            <div className="md:col-span-3 space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[var(--bronze)]" />
                <span>Check-out</span>
              </label>
              <input
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full h-11 px-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
              />
            </div>

            <div className="md:col-span-2 flex gap-2">
              <div className="w-24 space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[var(--bronze)]" />
                  <span>{isEn ? 'Guests' : 'Tamu'}</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                />
              </div>
              <button
                type="submit"
                className="flex-1 h-11 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 self-end transition"
              >
                <Search className="w-4 h-4" />
                <span>{isEn ? 'Search' : 'Cari'}</span>
              </button>
            </div>
          </form>

          {/* PDF-Powered Filters Row */}
          <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)] inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{isEn ? 'Filters:' : 'Filter:'}</span>
            </span>

            {/* Price Range */}
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                placeholder={isEn ? 'Min IDR' : 'Min IDR'}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                onBlur={() => void fetchResults()}
                className="w-28 h-9 px-3 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-xs text-[var(--text)]"
              />
              <span className="text-xs text-[var(--text-muted)]">-</span>
              <input
                type="number"
                placeholder={isEn ? 'Max IDR' : 'Maks IDR'}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                onBlur={() => void fetchResults()}
                className="w-28 h-9 px-3 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-xs text-[var(--text)]"
              />
            </div>

            {/* Free Cancellation (Approved PDF policy) */}
            <button
              type="button"
              onClick={() => {
                const next = !freeCancellationOnly;
                setFreeCancellationOnly(next);
                void fetchResults({ freeCancellation: next });
              }}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold border transition ${
                freeCancellationOnly
                  ? 'bg-[var(--success)] text-[var(--text-inverse)] border-[var(--success)]'
                  : 'bg-[var(--canvas)] text-[var(--text)] border-[var(--border)] hover:border-[var(--border-strong)]'
              }`}
            >
              {isEn ? 'Free Cancellation' : 'Pembatalan Gratis'}
            </button>

            {/* PDF Amenities Pills */}
            {availableAmenities.map((am) => {
              const active = selectedAmenities.includes(am);
              return (
                <button
                  key={am}
                  type="button"
                  onClick={() => toggleAmenity(am)}
                  className={`h-9 px-3.5 rounded-full text-xs font-medium border transition ${
                    active
                      ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                      : 'bg-[var(--canvas)] text-[var(--text)] border-[var(--border)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {am}
                </button>
              );
            })}

            {(minPrice || maxPrice || freeCancellationOnly || selectedAmenities.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setMinPrice('');
                  setMaxPrice('');
                  setFreeCancellationOnly(false);
                  setSelectedAmenities([]);
                  void fetchResults({
                    minPrice: '',
                    maxPrice: '',
                    freeCancellation: false,
                    amenities: [],
                  });
                }}
                className="h-9 px-3 rounded-full text-xs font-semibold text-[var(--danger)] hover:underline inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isEn ? 'Reset filters' : 'Reset filter'}</span>
              </button>
            )}
          </div>
        </section>

        {/* Results Heading + Mobile List/Map Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl md:text-4xl font-medium text-[var(--text)]">
              {data?.selectedDestination
                ? data.selectedDestination.name
                : isEn
                  ? 'Available Partner Hotels'
                  : 'Hotel Mitra Tersedia'}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              {loading
                ? isEn
                  ? 'Checking live inventory & nightly rates...'
                  : 'Memeriksa ketersediaan kamar & tarif malam...'
                : isEn
                  ? `${hotels.length} active partner hotel(s) · ${effectiveCheckIn} to ${effectiveCheckOut} (${nightsCount} nights, ${guests} guests)`
                  : `${hotels.length} hotel mitra aktif · ${effectiveCheckIn} s/d ${effectiveCheckOut} (${nightsCount} malam, ${guests} tamu)`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/chat?new=1${
                data?.selectedDestination ? `&destinationId=${data.selectedDestination.id}` : ''
              }&prompt=${encodeURIComponent(
                data?.selectedDestination
                  ? isEn
                    ? `Recommend active hotels in ${data.selectedDestination.name}`
                    : `Rekomendasikan hotel aktif di ${data.selectedDestination.name}`
                  : isEn
                    ? 'Help me find a hotel'
                    : 'Bantu saya mencari hotel'
              )}`}
              className="h-10 px-4 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--ink)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-1.5 transition"
            >
              <Compass className="w-3.5 h-3.5 text-[var(--bronze)]" />
              <span>{isEn ? 'Ask AI Concierge' : 'Tanya AI Concierge'}</span>
            </Link>

            <div className="flex lg:hidden items-center bg-[var(--surface)] border border-[var(--border)] p-1 rounded-full">
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className={`h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                mobileView === 'list' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>{isEn ? 'List' : 'Daftar'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileView('map')}
              className={`h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                mobileView === 'map' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>{isEn ? 'Map' : 'Peta'}</span>
            </button>
            </div>
          </div>
        </div>

        {/* Empty State vs Split List + Map */}
        {!loading && hotels.length === 0 ? (
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-8 md:p-12 text-center space-y-6 shadow-[var(--shadow-soft)]">
            <Compass className="w-12 h-12 text-[var(--bronze)] mx-auto" strokeWidth={1.5} />
            <div className="space-y-2 max-w-lg mx-auto">
              <h2 className="font-serif text-3xl font-semibold text-[var(--text)]">
                {isEn ? 'No partner hotels available yet' : 'No partner hotels available yet'}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                {isEn
                  ? 'No active partner hotels matched your selected dates, guest count, or PDF filters. Try alternative dates or explore our active destinations below.'
                  : 'Belum ada hotel mitra aktif yang tersedia untuk tanggal atau filter pilihan Anda. Coba tanggal alternatif atau jelajahi destinasi aktif di bawah.'}
              </p>
            </div>

            {/* Alternative Date Suggestions */}
            {data?.alternativeDates && data.alternativeDates.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                  {isEn ? 'Suggested Alternative Dates' : 'Saran Tanggal Alternatif'}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {data.alternativeDates.map((alt) => (
                    <button
                      key={alt.checkIn}
                      type="button"
                      onClick={() => {
                        setCheckIn(alt.checkIn);
                        setCheckOut(alt.checkOut);
                        void fetchResults({ checkIn: alt.checkIn, checkOut: alt.checkOut });
                      }}
                      className="h-10 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] hover:border-[var(--ink)] text-xs font-semibold text-[var(--text)] transition"
                    >
                      {alt.checkIn} &rarr; {alt.checkOut}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Active Destination Suggestions */}
            {activeDestinations.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                  {isEn ? 'Explore Active Destinations' : 'Jelajahi Destinasi Aktif'}
                </p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  {activeDestinations.map((dest) => (
                    <Link
                      key={dest.id}
                      href={`/destinasi/${encodeURIComponent(dest.slug)}`}
                      className="h-10 px-5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>
                        {dest.name} ({dest.activeHotelCount})
                        {dest.minNightlyRate ? ` · ${formatIDR(dest.minNightlyRate)}` : ''}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Hotel Cards List */}
            <div className={`lg:col-span-7 space-y-4 ${mobileView === 'map' ? 'hidden lg:block' : 'block'}`}>
              {loading ? (
                [1, 2].map((sk) => (
                  <div key={sk} className="h-56 rounded-[var(--r-md)] bg-[var(--sand)] animate-pulse" />
                ))
              ) : (
                hotels.map((hotel) => (
                  <HotelResultCard
                    key={hotel.id}
                    hotel={hotel}
                    checkIn={effectiveCheckIn}
                    checkOut={effectiveCheckOut}
                    nightsCount={nightsCount}
                    guests={guests}
                    isHighlighted={highlightedHotelId === hotel.id || selectedHotelId === hotel.id}
                    onHover={setHighlightedHotelId}
                    onFocusCard={setSelectedHotelId}
                  />
                ))
              )}
            </div>

            {/* Right: Sticky Interactive Leaflet Map */}
            <div className={`lg:col-span-5 lg:sticky lg:top-24 ${mobileView === 'list' ? 'hidden lg:block' : 'block'}`}>
              <HotelMap
                centerLat={mapCenterLat}
                centerLng={mapCenterLng}
                centerLabel={mapCenterLabel}
                hotels={hotels}
                highlightedHotelId={highlightedHotelId}
                selectedHotelId={selectedHotelId}
                onHoverHotel={setHighlightedHotelId}
                onSelectHotel={handleSelectMapPin}
                checkIn={effectiveCheckIn}
                checkOut={effectiveCheckOut}
                guests={guests}
              />
            </div>
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
