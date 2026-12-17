'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Heart, MapPin, Star } from 'lucide-react';
import type { SearchHotelCard } from '@/lib/guestSearch';
import { formatIDR } from '@/lib/geo';
import { useLanguage } from './LanguageContext';

interface HotelResultCardProps {
  hotel: SearchHotelCard;
  checkIn: string;
  checkOut: string;
  nightsCount: number;
  guests: number;
  isHighlighted: boolean;
  initialSaved?: boolean;
  onHover: (hotelId: number | null) => void;
  onFocusCard?: (hotelId: number) => void;
}

export default function HotelResultCard({
  hotel,
  checkIn,
  checkOut,
  nightsCount,
  guests,
  isHighlighted,
  initialSaved = false,
  onHover,
  onFocusCard,
}: HotelResultCardProps) {
  const { isEn } = useLanguage();
  const [saved, setSaved] = useState(initialSaved);
  const [saving, setSaving] = useState(false);

  const toggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hotelId: hotel.id }),
      });
      if (res.ok) {
        const json = await res.json();
        setSaved(Boolean(json.saved));
      } else if (res.status === 401 && typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    } finally {
      setSaving(false);
    }
  };

  const detailParams = new URLSearchParams({
    checkIn,
    checkOut,
    guests: String(guests),
  });

  return (
    <article
      id={`hotel-card-${hotel.id}`}
      onMouseEnter={() => onHover(hotel.id)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onFocusCard?.(hotel.id)}
      className={`bg-[var(--surface)] rounded-[var(--r-md)] p-4 shadow-[var(--shadow-soft)] transition duration-200 grid grid-cols-1 sm:grid-cols-12 gap-4 border ${
        isHighlighted
          ? 'border-[var(--bronze)] ring-2 ring-[var(--bronze)]/45 shadow-[var(--shadow-float)]'
          : 'border-[var(--border)] hover:border-[var(--border-strong)]'
      }`}
    >
      {/* Photo */}
      <div className="sm:col-span-5 relative aspect-[4/3] sm:aspect-auto sm:min-h-[200px] rounded-[var(--r-sm)] overflow-hidden bg-[var(--sand)]">
        <img
          src={
            hotel.imageUrl ||
            'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=900&q=80'
          }
          alt={hotel.name}
          className="w-full h-full object-cover transition duration-300 hover:scale-[1.03]"
        />
        {hotel.freeCancellation && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[var(--success)] text-[var(--text-inverse)] text-[10px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1 shadow-xs">
            <CheckCircle2 className="w-3 h-3" strokeWidth={2} />
            <span>{isEn ? 'Free Cancellation' : 'Pembatalan Gratis'}</span>
          </span>
        )}
        <button
          type="button"
          onClick={toggleWishlist}
          disabled={saving}
          aria-label={saved ? (isEn ? 'Remove from wishlist' : 'Hapus dari wishlist') : isEn ? 'Save to wishlist' : 'Simpan ke wishlist'}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center border shadow-xs transition ${
            saved
              ? 'bg-[var(--danger)] border-[var(--danger)] text-white'
              : 'bg-[var(--surface)]/90 border-[var(--border)] text-[var(--text)] hover:border-[var(--ink)]'
          }`}
        >
          <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} strokeWidth={1.75} />
        </button>
      </div>

      {/* Info & Select Room */}
      <div className="sm:col-span-7 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
              {hotel.destinationName}
            </span>
            <div className="flex items-center gap-2.5">
              {hotel.averageRating ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[var(--text)] font-semibold">
                  <Star className="w-3 h-3 text-[var(--bronze)] fill-current" />
                  <span>{hotel.averageRating.toFixed(1)}</span>
                  <span className="text-[var(--text-muted)] font-normal">({hotel.reviewCount || 0})</span>
                </span>
              ) : null}
              {hotel.checkInTime && hotel.checkOutTime && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {hotel.checkInTime} / {hotel.checkOutTime}
                </span>
              )}
            </div>
          </div>

          <h3 className="font-serif text-[24px] leading-tight font-semibold text-[var(--text)]">
            {hotel.name}
          </h3>

          <p className="text-xs font-medium text-[var(--sea)] inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span>{isEn ? hotel.distanceLabelEn : hotel.distanceLabelId}</span>
          </p>

          <p className="text-xs text-[var(--text-muted)] line-clamp-2">
            {isEn ? hotel.descriptionEn || hotel.description : hotel.description}
          </p>

          {hotel.amenities.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {hotel.amenities.slice(0, 4).map((am) => (
                <span
                  key={am}
                  className="px-2.5 py-1 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[11px] font-medium text-[var(--text)]"
                >
                  {am}
                </span>
              ))}
              {hotel.amenities.length > 4 && (
                <span className="px-2 py-1 text-[11px] text-[var(--text-muted)]">
                  +{hotel.amenities.length - 4}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="block text-[11px] text-[var(--text-muted)]">
              {isEn
                ? `Lowest available rate (${nightsCount} night${nightsCount > 1 ? 's' : ''})`
                : `Tarif terendah tersedia (${nightsCount} malam)`}
            </span>
            <p className="font-serif text-2xl font-semibold text-[var(--text)] leading-none mt-0.5">
              {formatIDR(hotel.lowestNightlyRate)}{' '}
              <span className="font-sans text-xs font-normal text-[var(--text-muted)]">
                / {isEn ? 'night' : 'malam'}
              </span>
            </p>
            <span className="block text-[11px] text-[var(--text-muted)] mt-1">
              {hotel.availableRoomCount} {isEn ? 'room type(s) open' : 'tipe kamar tersedia'}
            </span>
          </div>

          <Link
            href={`/hotels/${encodeURIComponent(hotel.slug)}?${detailParams.toString()}`}
            className="h-11 px-5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition shrink-0"
          >
            <span>{isEn ? 'Select Room' : 'Pilih Kamar'}</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    </article>
  );
}
