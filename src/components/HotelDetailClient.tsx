'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  MapPin,
  MessageSquare,
  Sparkles,
  Star,
  Users,
  Utensils,
} from 'lucide-react';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';
import { useLanguage } from './LanguageContext';
import type { RoomStayQuote, SearchHotelCard } from '@/lib/guestSearch';
import { formatIDR } from '@/lib/geo';

const HotelMap = dynamic(() => import('./HotelMap'), {
  ssr: false,
  loading: () => <div className="h-[300px] rounded-[var(--r-md)] bg-[var(--sand)] animate-pulse" />,
});

interface HotelDetailApiResponse {
  checkIn: string;
  checkOut: string;
  nightsCount: number;
  hotel: {
    id: number;
    name: string;
    slug: string;
    address: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    lat: number | null;
    lng: number | null;
    tagline: string | null;
    description: string | null;
    descriptionEn: string | null;
    checkInTime: string;
    checkOutTime: string;
    cancellationPolicy: string | null;
    freeCancellation: boolean;
    amenities: string[];
    photos: string[];
    distanceKm: number | null;
    distanceLabelEn: string;
    distanceLabelId: string;
    averageRating?: number | null;
    reviewCount?: number;
    destination: {
      id: number;
      name: string;
      slug: string;
      country: string;
      centerLat: number;
      centerLng: number;
    } | null;
  };
  rooms: RoomStayQuote[];
  experiences: {
    id: number;
    category: string;
    name: string;
    description: string | null;
    price: number;
    operatingHours: string | null;
    location: string | null;
  }[];
  reviews?: {
    id: number;
    guestName: string;
    rating: number;
    comment: string;
    isVerified: boolean;
    createdAt: string;
  }[];
}

export default function HotelDetailClient({ slug }: { slug: string }) {
  const searchParams = useSearchParams();
  const { isEn } = useLanguage();

  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') || 2));

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [data, setData] = useState<HotelDetailApiResponse | null>(null);
  const [savedInWishlist, setSavedInWishlist] = useState(false);

  useEffect(() => {
    if (!data?.hotel?.id) return;
    fetch('/api/wishlist')
      .then((r) => (r.ok ? r.json() : null))
      .then((w) => {
        if (Array.isArray(w?.savedHotelIds)) {
          setSavedInWishlist(w.savedHotelIds.includes(data.hotel.id));
        }
      })
      .catch(() => {});
  }, [data?.hotel?.id]);

  const handleToggleSave = async () => {
    if (!data?.hotel?.id) return;
    const res = await fetch('/api/wishlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hotelId: data.hotel.id }),
    });
    if (res.ok) {
      const json = await res.json();
      setSavedInWishlist(Boolean(json.saved));
    } else if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  };

  const loadHotel = useCallback(
    async (cIn?: string, cOut?: string) => {
      setLoading(true);
      const q = new URLSearchParams();
      if (cIn ?? checkIn) q.set('checkIn', cIn ?? checkIn);
      if (cOut ?? checkOut) q.set('checkOut', cOut ?? checkOut);

      try {
        const res = await fetch(`/api/hotels/${encodeURIComponent(slug)}?${q.toString()}`);
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        if (res.ok) {
          const json = (await res.json()) as HotelDetailApiResponse;
          setData(json);
          if (!checkIn && json.checkIn) setCheckIn(json.checkIn);
          if (!checkOut && json.checkOut) setCheckOut(json.checkOut);
        }
      } finally {
        setLoading(false);
      }
    },
    [slug, checkIn, checkOut]
  );

  useEffect(() => {
    let active = true;
    const q = new URLSearchParams();
    const cIn = searchParams.get('checkIn');
    const cOut = searchParams.get('checkOut');
    if (cIn) q.set('checkIn', cIn);
    if (cOut) q.set('checkOut', cOut);

    fetch(`/api/hotels/${encodeURIComponent(slug)}?${q.toString()}`)
      .then(async (res) => {
        if (!active) return;
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        if (res.ok) {
          const json = (await res.json()) as HotelDetailApiResponse;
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

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
        <PublicNavbar activeNav="destinations" />
        <main className="flex-1 max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
          <h1 className="font-serif text-4xl font-medium text-[var(--text)]">
            {isEn ? 'Hotel not found or unavailable' : 'Hotel tidak ditemukan atau belum aktif'}
          </h1>
          <Link
            href="/search"
            className="h-12 px-6 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isEn ? 'Back to Search' : 'Kembali ke Pencarian'}</span>
          </Link>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const hotel = data?.hotel;
  const rooms = data?.rooms || [];
  const experiences = data?.experiences || [];
  const nightsCount = data?.nightsCount || 2;
  const effectiveIn = data?.checkIn || checkIn;
  const effectiveOut = data?.checkOut || checkOut;

  const lowestRate =
    rooms.filter((r) => r.available).sort((a, b) => a.avgNightlyRate - b.avgNightlyRate)[0]?.avgNightlyRate ?? 0;

  const mapHotels: SearchHotelCard[] =
    hotel && hotel.destination
      ? [
          {
            id: hotel.id,
            name: hotel.name,
            slug: hotel.slug,
            destinationId: hotel.destination.id,
            destinationSlug: hotel.destination.slug,
            destinationName: hotel.destination.name,
            destinationCountry: hotel.destination.country,
            destinationCenterLat: hotel.destination.centerLat,
            destinationCenterLng: hotel.destination.centerLng,
            lat: hotel.lat,
            lng: hotel.lng,
            distanceKm: hotel.distanceKm,
            distanceLabelEn: hotel.distanceLabelEn,
            distanceLabelId: hotel.distanceLabelId,
            address: hotel.address,
            tagline: hotel.tagline,
            description: hotel.description,
            descriptionEn: hotel.descriptionEn,
            imageUrl: hotel.photos[0] || null,
            photos: hotel.photos,
            checkInTime: hotel.checkInTime,
            checkOutTime: hotel.checkOutTime,
            cancellationPolicy: hotel.cancellationPolicy,
            freeCancellation: hotel.freeCancellation,
            amenities: hotel.amenities,
            lowestNightlyRate: lowestRate,
            lowestTotalAmount: lowestRate * nightsCount,
            availableRoomCount: rooms.filter((r) => r.available).length,
            matchingRooms: rooms.filter((r) => r.available),
          },
        ]
      : [];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <PublicNavbar activeNav="destinations" />

      <main id="main-content" className="flex-1 max-w-[1280px] w-full mx-auto px-4 md:px-8 xl:px-12 py-8 space-y-10">
        {loading && !hotel ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-80 rounded-[var(--r-lg)] bg-[var(--sand)]" />
            <div className="h-56 rounded-[var(--r-md)] bg-[var(--sand)]" />
          </div>
        ) : (
          hotel && (
            <>
              {/* Breadcrumb */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
                <div className="flex items-center gap-2">
                  <Link href="/search" className="hover:text-[var(--text)] font-medium">
                    {isEn ? 'Search Hotels' : 'Cari Hotel'}
                  </Link>
                  {hotel.destination && (
                    <>
                      <span>/</span>
                      <Link
                        href={`/destinasi/${encodeURIComponent(hotel.destination.slug)}`}
                        className="hover:text-[var(--text)] font-medium"
                      >
                        {hotel.destination.name}
                      </Link>
                    </>
                  )}
                  <span>/</span>
                  <span className="text-[var(--text)] font-semibold">{hotel.name}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSave}
                    className={`h-9 px-4 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                      savedInWishlist
                        ? 'bg-[var(--danger)] border-[var(--danger)] text-white'
                        : 'bg-[var(--surface)] border-[var(--border-strong)] text-[var(--text)] hover:border-[var(--ink)]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${savedInWishlist ? 'fill-current' : ''}`} />
                    <span>{savedInWishlist ? (isEn ? 'Saved' : 'Tersimpan') : isEn ? 'Save' : 'Simpan'}</span>
                  </button>
                  <Link
                    href={`/chat?new=1&hotelId=${hotel.id}&prompt=${encodeURIComponent(
                      isEn ? `Tell me about ${hotel.name}` : `Ceritakan tentang ${hotel.name}`
                    )}`}
                    className="h-9 px-4 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-1.5 hover:border-[var(--ink)] transition"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[var(--bronze)]" />
                    <span>{isEn ? 'Ask Hotel AI Concierge' : 'Tanya AI Concierge Hotel'}</span>
                  </Link>
                </div>
              </div>

              {/* Photo Gallery */}
              <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-8 aspect-[16/10] rounded-[var(--r-lg)] overflow-hidden bg-[var(--sand)] shadow-[var(--shadow-soft)]">
                  <img
                    src={
                      hotel.photos[0] ||
                      'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80'
                    }
                    alt={hotel.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="md:col-span-4 grid grid-cols-2 md:grid-cols-1 gap-4">
                  {(hotel.photos.slice(1, 3).length > 0
                    ? hotel.photos.slice(1, 3)
                    : [
                        'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
                        'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=800&q=80',
                      ]
                  ).map((photo, idx) => (
                    <div
                      key={`${photo}-${idx}`}
                      className="aspect-[16/10] md:aspect-auto md:h-full rounded-[var(--r-md)] overflow-hidden bg-[var(--sand)] shadow-[var(--shadow-soft)]"
                    >
                      <img src={photo} alt={`${hotel.name} ${idx + 2}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </section>

              {/* Overview + Location Map */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 space-y-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {hotel.freeCancellation && (
                        <span className="px-3 py-1 rounded-full bg-[var(--success)] text-[var(--text-inverse)] text-[11px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Free Cancellation' : 'Pembatalan Gratis'}</span>
                        </span>
                      )}
                      {hotel.destination && (
                        <span className="px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                          {hotel.destination.name}
                        </span>
                      )}
                      {hotel.averageRating ? (
                        <span className="px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[11px] font-semibold text-[var(--text)] inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 text-[var(--bronze)] fill-current" />
                          <span>
                            {hotel.averageRating.toFixed(1)} · {hotel.reviewCount || 0}{' '}
                            {isEn ? 'verified reviews' : 'ulasan terverifikasi'}
                          </span>
                        </span>
                      ) : null}
                    </div>

                    <h1 className="font-serif text-4xl md:text-5xl font-medium text-[var(--text)] leading-tight">
                      {hotel.name}
                    </h1>

                    {hotel.tagline && (
                      <p className="font-serif italic text-xl text-[var(--bronze)]">{hotel.tagline}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--text-muted)] pt-1">
                      <span className="inline-flex items-center gap-1.5 text-[var(--sea)] font-semibold">
                        <MapPin className="w-4 h-4" strokeWidth={1.75} />
                        {isEn ? hotel.distanceLabelEn : hotel.distanceLabelId}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[var(--bronze)]" />
                        Check-in {hotel.checkInTime} · Check-out {hotel.checkOutTime}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm md:text-base text-[var(--text-muted)] leading-relaxed">
                    {isEn ? hotel.descriptionEn || hotel.description : hotel.description}
                  </p>

                  {hotel.address && (
                    <p className="text-xs text-[var(--text-muted)]">
                      <strong>{isEn ? 'Address:' : 'Alamat:'}</strong> {hotel.address}
                    </p>
                  )}

                  {hotel.cancellationPolicy && (
                    <div className="p-4 rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text)] space-y-1">
                      <p className="font-semibold uppercase tracking-[0.12em] text-[var(--bronze)]">
                        {isEn ? 'Cancellation Policy (PDF Verified)' : 'Kebijakan Pembatalan (Terverifikasi PDF)'}
                      </p>
                      <p className="text-[var(--text-muted)]">{hotel.cancellationPolicy}</p>
                    </div>
                  )}

                  {hotel.amenities.length > 0 && (
                    <div className="space-y-2">
                      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">
                        {isEn ? 'Verified Hotel Amenities' : 'Fasilitas Hotel Terverifikasi'}
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        {hotel.amenities.map((am) => (
                          <span
                            key={am}
                            className="px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--text)]"
                          >
                            {am}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5">
                  {hotel.destination && (
                    <HotelMap
                      centerLat={hotel.destination.centerLat}
                      centerLng={hotel.destination.centerLng}
                      centerLabel={hotel.destination.name}
                      hotels={mapHotels}
                      highlightedHotelId={hotel.id}
                      selectedHotelId={hotel.id}
                      checkIn={effectiveIn}
                      checkOut={effectiveOut}
                      guests={guests}
                      className="h-[320px] w-full"
                    />
                  )}
                </div>
              </section>

              {/* Rooms Selection & Live Availability */}
              <section id="rooms" className="space-y-6 pt-4 border-t border-[var(--border)]">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                      {isEn ? 'SELECT YOUR ROOM' : 'PILIH KAMAR'}
                    </p>
                    <h2 className="font-serif text-3xl md:text-4xl font-medium text-[var(--text)]">
                      {isEn
                        ? `Available Rooms (${nightsCount} night${nightsCount > 1 ? 's' : ''})`
                        : `Kamar Tersedia (${nightsCount} malam)`}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-end gap-2 bg-[var(--surface)] border border-[var(--border)] p-3 rounded-[var(--r-md)]">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-[var(--text-muted)] mb-1">
                        <Calendar className="w-3 h-3 inline mr-1" />
                        Check-in
                      </label>
                      <input
                        type="date"
                        value={checkIn}
                        onChange={(e) => setCheckIn(e.target.value)}
                        className="h-9 px-2.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-[var(--text-muted)] mb-1">
                        Check-out
                      </label>
                      <input
                        type="date"
                        value={checkOut}
                        onChange={(e) => setCheckOut(e.target.value)}
                        className="h-9 px-2.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-[var(--text-muted)] mb-1">
                        <Users className="w-3 h-3 inline mr-1" />
                        {isEn ? 'Guests' : 'Tamu'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={guests}
                        onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                        className="w-16 h-9 px-2.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadHotel()}
                      className="h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
                    >
                      {isEn ? 'Update Dates' : 'Perbarui'}
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {rooms.map((room) => {
                    const capacityOk = room.capacity >= guests;
                    const canBook = room.available && capacityOk;
                    const bookHref = `/book?hotel=${encodeURIComponent(hotel.slug)}&roomId=${room.id}&checkIn=${encodeURIComponent(effectiveIn)}&checkOut=${encodeURIComponent(effectiveOut)}&guests=${guests}`;

                    return (
                      <div
                        key={room.id}
                        className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-soft)] grid grid-cols-1 md:grid-cols-12 gap-5 items-center"
                      >
                        <div className="md:col-span-3 aspect-[4/3] rounded-[var(--r-sm)] overflow-hidden bg-[var(--sand)]">
                          <img
                            src={
                              room.photos[0] ||
                              hotel.photos[0] ||
                              'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80'
                            }
                            alt={room.name}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="md:col-span-6 space-y-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--bronze)] font-semibold uppercase tracking-[0.12em]">
                            <BedDouble className="w-3.5 h-3.5" />
                            <span>
                              {room.bedType} · {room.sizeSqm} m² · Max {room.capacity} {isEn ? 'guests' : 'tamu'}
                            </span>
                          </div>
                          <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">{room.name}</h3>
                          <p className="text-xs text-[var(--text-muted)] leading-relaxed">{room.description}</p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {room.facilities.map((fac) => (
                              <span
                                key={fac}
                                className="px-2.5 py-1 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[11px] font-medium text-[var(--text)]"
                              >
                                {fac}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="md:col-span-3 flex flex-col md:items-end justify-between gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-[var(--border)]">
                          <div className="md:text-right space-y-0.5">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--bronze)]">
                              {room.available
                                ? `${room.minAvailableUnits} ${isEn ? 'unit(s) left' : 'unit tersisa'}`
                                : isEn
                                  ? 'Sold out / closed'
                                  : 'Penuh / ditutup'}
                            </span>
                            <p className="font-serif text-2xl font-semibold text-[var(--text)]">
                              {formatIDR(room.avgNightlyRate)}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {isEn ? `Total excl. tax: ${formatIDR(room.roomSubtotal)}` : `Subtotal (${nightsCount} malam): ${formatIDR(room.roomSubtotal)}`}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              +{room.taxPercent}% {isEn ? 'tax & service' : 'pajak & layanan'}
                            </p>
                          </div>

                          {canBook ? (
                            <Link
                              href={bookHref}
                              className="h-11 px-5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center justify-center gap-2 transition"
                            >
                              <span>{isEn ? 'Reserve (15m Hold)' : 'Pesan (Hold 15 Menit)'}</span>
                              <ArrowRight className="w-4 h-4" />
                            </Link>
                          ) : (
                            <span className="h-11 px-5 rounded-full bg-[var(--sand)] text-[var(--text-muted)] text-xs font-semibold inline-flex items-center justify-center">
                              {!capacityOk
                                ? isEn
                                  ? `Max ${room.capacity} guests`
                                  : `Maks ${room.capacity} tamu`
                                : isEn
                                  ? 'Unavailable for Dates'
                                  : 'Tidak Tersedia'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Relocated Tours, Dining & Experiences Section */}
              {experiences.length > 0 && (
                <section id="hotel-experiences" className="space-y-5 pt-6 border-t border-[var(--border)]">
                  <div className="space-y-1">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)] inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isEn ? 'HOTEL EXPERIENCES, DINING & TOURS' : 'PENGALAMAN HOTEL, KULINER & TUR'}</span>
                    </p>
                    <h2 className="font-serif text-3xl font-medium text-[var(--text)]">
                      {isEn ? `Curated at ${hotel.name}` : `Kurasi Layanan di ${hotel.name}`}
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {experiences.map((exp) => (
                      <div
                        key={exp.id}
                        className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-soft)] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <span className="px-2.5 py-1 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--bronze)] inline-flex items-center gap-1">
                            <Utensils className="w-3 h-3" />
                            <span>{exp.category}</span>
                          </span>
                          <h3 className="font-serif text-xl font-semibold text-[var(--text)]">{exp.name}</h3>
                          {exp.description && (
                            <p className="text-xs text-[var(--text-muted)] leading-relaxed">{exp.description}</p>
                          )}
                        </div>
                        <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                          <span className="font-semibold text-[var(--text)]">
                            {exp.price > 0 ? formatIDR(exp.price) : isEn ? 'Complimentary' : 'Gratis'}
                          </span>
                          <span className="text-[var(--text-muted)]">{exp.operatingHours || exp.location || ''}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Verified Post-Checkout Guest Reviews */}
              <section id="verified-reviews" className="space-y-5 pt-6 border-t border-[var(--border)]">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)] inline-flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{isEn ? 'VERIFIED POST-CHECKOUT REVIEWS' : 'ULASAN TAMU TERVERIFIKASI'}</span>
                    </p>
                    <h2 className="font-serif text-3xl font-medium text-[var(--text)]">
                      {hotel.averageRating
                        ? `${hotel.averageRating.toFixed(1)} / 5.0 · ${hotel.reviewCount || 0} ${isEn ? 'Reviews' : 'Ulasan'}`
                        : isEn
                          ? 'Guest Reviews'
                          : 'Ulasan Tamu'}
                    </h2>
                  </div>
                  <Link
                    href="/my-bookings"
                    className="h-10 px-4 rounded-full border border-[var(--border-strong)] hover:border-[var(--ink)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <span>{isEn ? 'Completed a stay? Write a review' : 'Sudah check-out? Tulis ulasan'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {(data?.reviews || []).length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">
                    {isEn
                      ? 'Verified guest reviews will appear here after guests complete their stay.'
                      : 'Ulasan terverifikasi akan tampil di sini setelah tamu menyelesaikan masa menginap.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(data?.reviews || []).map((rev) => (
                      <div
                        key={rev.id}
                        className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-soft)] space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-sm text-[var(--text)]">{rev.guestName}</p>
                            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--success)] font-medium">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{isEn ? 'Verified Post-Checkout Stay' : 'Tamu Terverifikasi'}</span>
                            </span>
                          </div>
                          <div className="inline-flex items-center gap-0.5 text-[var(--bronze)]">
                            {[1, 2, 3, 4, 5].map((st) => (
                              <Star
                                key={st}
                                className={`w-3.5 h-3.5 ${st <= rev.rating ? 'fill-current' : 'opacity-25'}`}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
