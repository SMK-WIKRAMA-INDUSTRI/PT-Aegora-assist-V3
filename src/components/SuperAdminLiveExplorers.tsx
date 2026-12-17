'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Compass,
  Globe,
  KeyRound,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Wallet,
  AlertTriangle,
  FileCheck2,
  RefreshCw,
} from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { INDONESIA_PROVINCES, inferProvinceForText } from '@/lib/indonesiaRegions';
import type { ExternalDestinationPlace, ExternalHotelPlace } from '@/app/api/external/places/route';

export interface SuperAdminHotelItem {
  id: number;
  destination_id: number;
  destinationName: string;
  name: string;
  slug: string;
  status: string;
  commission_percent: number;
  lat: number | null;
  lng: number | null;
  contact_email: string | null;
  adminUser: {
    id: number;
    name: string;
    email: string;
    loginId: string | null;
    mustChangePassword: boolean;
  } | null;
}

export interface SuperAdminDestItem {
  id: number;
  name: string;
  slug: string;
  country: string;
  category: string;
  description: string | null;
  description_en: string | null;
  image_url: string | null;
  center_lat: number;
  center_lng: number;
}

export interface SuperAdminAuditItem {
  id: number;
  hotel_id: number | null;
  user_id: number | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

/**
 * TAB 2: Province -> City Explorer + Live Real-Time Hotel API + Registered Partner Hotels
 */
export function SuperAdminHotelsExplorer({
  hotels,
  destinations,
  onStatusChange,
  onResetPassword,
  onOpenManualModal,
  onImportedHotel,
}: {
  hotels: SuperAdminHotelItem[];
  destinations: SuperAdminDestItem[];
  onStatusChange: (hotelId: number, status: string) => void;
  onResetPassword: (hotelId: number) => void;
  onOpenManualModal: () => void;
  onImportedHotel: (msg: string) => void;
}) {
  const { isEn } = useLanguage();
  const [selectedProvId, setSelectedProvId] = useState<string>('bali');
  const currentProv = INDONESIA_PROVINCES.find((p) => p.id === selectedProvId) || INDONESIA_PROVINCES[0];
  const [selectedCity, setSelectedCity] = useState<string>(currentProv.cities[0]);
  const [keyword, setKeyword] = useState('');
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveProvider, setLiveProvider] = useState('');
  const [liveHotels, setLiveHotels] = useState<ExternalHotelPlace[]>([]);
  const [importingId, setImportingId] = useState<string | null>(null);

  const fetchLiveHotels = async (provName: string, cityName: string, q = '') => {
    setLiveLoading(true);
    try {
      const params = new URLSearchParams({
        type: 'hotels',
        province: provName,
        city: cityName,
      });
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/external/places?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setLiveProvider(json.provider || 'openstreetmap_live');
        setLiveHotels(Array.isArray(json.hotels) ? json.hotels : []);
      }
    } finally {
      setLiveLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      type: 'hotels',
      province: currentProv.name,
      city: selectedCity,
    });
    fetch(`/api/external/places?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json) return;
        setLiveProvider(json.provider || 'openstreetmap_live');
        setLiveHotels(Array.isArray(json.hotels) ? json.hotels : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentProv.name, selectedCity]);

  // Group registered Aegora partner hotels by Province -> City
  const groupedPartnerHotels = useMemo(() => {
    const provMap = new Map<string, Map<string, SuperAdminHotelItem[]>>();
    for (const h of hotels) {
      const { province, city } = inferProvinceForText(`${h.destinationName} ${h.name}`);
      if (!provMap.has(province)) provMap.set(province, new Map());
      const cityMap = provMap.get(province)!;
      if (!cityMap.has(city)) cityMap.set(city, []);
      cityMap.get(city)!.push(h);
    }
    return Array.from(provMap.entries()).map(([province, cityMap]) => ({
      province,
      cities: Array.from(cityMap.entries()).map(([city, items]) => ({ city, items })),
    }));
  }, [hotels]);

  const handleImportExternalHotel = async (place: ExternalHotelPlace) => {
    setImportingId(place.externalId);
    try {
      // Find or create matching destination first
      let destId =
        destinations.find(
          (d) =>
            d.name.toLowerCase().includes(place.city.toLowerCase()) ||
            d.name.toLowerCase().includes(place.province.toLowerCase())
        )?.id || null;

      if (!destId) {
        const destSlug = `${place.city}-${place.province}`
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        const dRes = await fetch('/api/superadmin/destinations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: `${place.city}, ${place.province}`,
            slug: destSlug,
            country: place.country,
            description: `Destinasi pilihan di ${place.city}, ${place.province}.`,
            centerLat: place.lat,
            centerLng: place.lng,
          }),
        });
        if (dRes.ok) {
          const dJson = await dRes.json();
          destId = dJson.destination?.id || destinations[0]?.id || 1;
        }
      }

      const emailSlug = place.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.|\.$/g, '')
        .slice(0, 24);
      const res = await fetch('/api/superadmin/hotels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hotelName: place.name,
          destinationId: destId || destinations[0]?.id || 1,
          picName: `Manager ${place.name}`,
          email: `partner.${emailSlug}.${Date.now().toString(36).slice(-3)}@aegora.partner`,
          phone: place.phone || '+6281200000000',
          address: place.address,
          commissionPercent: 10,
          lat: place.lat,
          lng: place.lng,
        }),
      });
      if (res.ok) {
        onImportedHotel(
          isEn
            ? `Imported "${place.name}" (${place.city}, ${place.province}) into Aegora!`
            : `Berhasil mengimpor "${place.name}" (${place.city}, ${place.province}) ke database hotel Aegora!`
        );
      }
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Province -> City Hotel Explorer */}
      <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)] inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              <span>
                {liveProvider === 'google_places'
                  ? 'GOOGLE PLACES LIVE API'
                  : 'LIVE REAL-WORLD HOTEL API (PROVINSI → KOTA)'}
              </span>
            </p>
            <h2 className="font-serif text-2xl md:text-3xl font-medium text-[var(--text)]">
              {isEn ? 'Explore Real Hotels by Province & City' : 'Jelajah Hotel Asli per Provinsi & Kota'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenManualModal}
            className="h-10 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5 self-start"
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Add Hotel Manually' : 'Tambah Hotel Manual'}</span>
          </button>
        </div>

        {/* Step 1: Province Pills */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            1. {isEn ? 'Select Province' : 'Pilih Provinsi'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {INDONESIA_PROVINCES.map((prov) => {
              const active = prov.id === selectedProvId;
              return (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => {
                    setSelectedProvId(prov.id);
                    setSelectedCity(prov.cities[0]);
                  }}
                  className={`h-9 px-3.5 rounded-full text-xs font-semibold border transition ${
                    active
                      ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                      : 'bg-[var(--canvas)] text-[var(--text)] border-[var(--border)] hover:border-[var(--ink)]'
                  }`}
                >
                  {prov.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Cities inside selected Province */}
        <div className="space-y-2 pt-2 border-t border-[var(--border)]/70">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            2. {isEn ? `Cities in ${currentProv.name}` : `Kota / Wilayah di ${currentProv.name}`}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {currentProv.cities.map((city) => {
              const active = city === selectedCity;
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => setSelectedCity(city)}
                  className={`h-8 px-3.5 rounded-full text-xs font-medium border transition ${
                    active
                      ? 'bg-[var(--bronze)] text-white border-[var(--bronze)]'
                      : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--bronze)]'
                  }`}
                >
                  {city}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search inside selected city */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchLiveHotels(currentProv.name, selectedCity, keyword);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={
                isEn
                  ? `Filter real hotels in ${selectedCity}, ${currentProv.name}...`
                  : `Cari nama hotel asli di ${selectedCity}, ${currentProv.name}...`
              }
              className="w-full h-11 pl-10 pr-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs text-[var(--text)]"
            />
          </div>
          <button
            type="submit"
            disabled={liveLoading}
            className="h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            {liveLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>{isEn ? 'Search Live Hotels' : 'Cari Hotel Live'}</span>
          </button>
        </form>

        {/* Live API Results Grid */}
        {liveLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-32 rounded-[var(--r-md)] bg-[var(--sand)] animate-pulse" />
            ))}
          </div>
        ) : liveHotels.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-4">
            {isEn
              ? `No external hotel entries returned for ${selectedCity}. Try another city or click Search Live Hotels.`
              : `Belum ada hasil hotel eksternal untuk ${selectedCity}. Coba kota lain atau klik Cari Hotel Live.`}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {liveHotels.map((item) => {
              const alreadyRegistered = hotels.some(
                (h) => h.name.toLowerCase() === item.name.toLowerCase()
              );
              return (
                <div
                  key={item.externalId}
                  className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] flex flex-col justify-between gap-3 hover:border-[var(--bronze)] transition"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border)] font-semibold uppercase text-[var(--bronze)]">
                        {item.city} · {item.province}
                      </span>
                      {item.rating && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--text)]">
                          <Star className="w-3 h-3 text-[var(--bronze)] fill-current" />
                          {item.rating}
                        </span>
                      )}
                    </div>
                    <h4 className="font-serif text-lg font-semibold text-[var(--text)] leading-snug">
                      {item.name}
                    </h4>
                    <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 flex items-start gap-1">
                      <MapPin className="w-3 h-3 shrink-0 mt-0.5 text-[var(--bronze)]" />
                      <span>{item.address}</span>
                    </p>
                    <p className="text-[10px] font-mono text-[var(--text-muted)]">
                      GPS: {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[var(--border)]/60 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-[var(--text-muted)] uppercase">
                      {item.source === 'google_places' ? 'Google Places' : 'OSM Live'}
                    </span>
                    {alreadyRegistered ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--success)]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Terdaftar</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={importingId === item.externalId}
                        onClick={() => handleImportExternalHotel(item)}
                        className="h-8 px-3 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] disabled:opacity-50 text-[var(--text-inverse)] text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>
                          {importingId === item.externalId
                            ? '...'
                            : isEn
                              ? 'Import to Aegora'
                              : 'Impor ke Aegora'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Registered Aegora Partner Hotels Grouped by Province -> City */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
              {isEn ? 'REGISTERED PARTNER PROPERTIES' : 'HOTEL MITRA TERDAFTAR DI AEGORA'}
            </p>
            <h3 className="font-serif text-2xl font-medium text-[var(--text)]">
              {isEn ? 'Grouped by Province & City' : 'Dikelompokkan per Provinsi & Kota'} ({hotels.length})
            </h3>
          </div>
        </div>

        <div className="space-y-5">
          {groupedPartnerHotels.map((grp) => (
            <div
              key={grp.province}
              className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-5 shadow-[var(--shadow-soft)] space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <h4 className="font-serif text-xl font-semibold text-[var(--text)] flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[var(--bronze)]" />
                  <span>{grp.province}</span>
                </h4>
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-xs font-semibold">
                  {grp.cities.reduce((sum, c) => sum + c.items.length, 0)} hotel
                </span>
              </div>

              {grp.cities.map((c) => (
                <div key={c.city} className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{c.city}</span>
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {c.items.map((h) => (
                      <div
                        key={h.id}
                        className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                              ID #{h.id} · {h.destinationName}
                            </p>
                            <h5 className="font-serif text-xl font-semibold text-[var(--text)]">{h.name}</h5>
                            <p className="text-xs text-[var(--text-muted)]">
                              Komisi {h.commission_percent}% · Admin: {h.adminUser?.loginId || '-'}
                            </p>
                          </div>
                          <select
                            value={h.status}
                            onChange={(e) => onStatusChange(h.id, e.target.value)}
                            className="h-9 px-3 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] text-xs font-semibold"
                          >
                            <option value="active">active</option>
                            <option value="pending_setup">pending_setup</option>
                            <option value="suspended">suspended</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]/60 text-xs">
                          <span className="text-[var(--text-muted)] truncate">{h.contact_email || '-'}</span>
                          <button
                            type="button"
                            onClick={() => onResetPassword(h.id)}
                            className="h-8 px-3 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[var(--bronze)]" />
                            <span>{isEn ? 'Reset Password' : 'Reset Sandi'}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/**
 * TAB 3: Real-Time Destinations Explorer (Google Places / Live Geo + Wikipedia API)
 */
export function SuperAdminDestinationsExplorer({
  destinations,
  onEdit,
  onDelete,
  onOpenNewModal,
  onImportedDestination,
}: {
  destinations: SuperAdminDestItem[];
  onEdit: (d: SuperAdminDestItem) => void;
  onDelete: (id: number) => void;
  onOpenNewModal: () => void;
  onImportedDestination: (msg: string) => void;
}) {
  const { isEn } = useLanguage();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [provider, setProvider] = useState('');
  const [results, setResults] = useState<ExternalDestinationPlace[]>([]);
  const [importingId, setImportingId] = useState<string | null>(null);

  const handleSearch = async (e?: React.FormEvent, preset?: string) => {
    if (e) e.preventDefault();
    const target = (preset ?? query).trim();
    if (!target) return;
    setQuery(target);
    setSearching(true);
    try {
      const res = await fetch(`/api/external/places?type=destinations&q=${encodeURIComponent(target)}`);
      if (res.ok) {
        const json = await res.json();
        setProvider(json.provider || '');
        setResults(Array.isArray(json.results) ? json.results : []);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleImport = async (place: ExternalDestinationPlace) => {
    setImportingId(place.externalId);
    try {
      const res = await fetch('/api/superadmin/destinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: place.name,
          slug: place.slug,
          country: place.country,
          description: place.description,
          imageUrl: place.imageUrl || '',
          centerLat: place.lat,
          centerLng: place.lng,
        }),
      });
      if (res.ok) {
        onImportedDestination(
          isEn
            ? `Destination "${place.name}" imported live into Aegora!`
            : `Destinasi "${place.name}" berhasil ditambahkan dari API real-time!`
        );
      }
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Real-Time Destination Search */}
      <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)] inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              <span>
                {provider === 'google_places'
                  ? 'GOOGLE PLACES REAL-TIME API'
                  : 'REAL-TIME DESTINATION API (GOOGLE PLACES / LIVE GEO & WIKI)'}
              </span>
            </p>
            <h2 className="font-serif text-2xl md:text-3xl font-medium text-[var(--text)]">
              {isEn ? 'Search & Import Live Destinations' : 'Cari & Tambah Destinasi Real-Time dari API'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenNewModal}
            className="h-10 px-4 rounded-full border border-[var(--border-strong)] hover:border-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5 self-start"
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Manual Form' : 'Input Manual'}</span>
          </button>
        </div>

        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEn
                  ? 'Type any destination (e.g., Labuan Bajo, Ubud Bali, Bandung, Kyoto)...'
                  : 'Ketik destinasi wisata (misal: Labuan Bajo, Ubud Bali, Bandung, Yogyakarta, Lombok)...'
              }
              className="w-full h-11 pl-10 pr-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs text-[var(--text)]"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{isEn ? 'Fetch Live Data' : 'Cari Destinasi Live'}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[var(--text-muted)] mr-1">{isEn ? 'Quick search:' : 'Coba cepat:'}</span>
          {['Labuan Bajo', 'Ubud Bali', 'Bandung', 'Yogyakarta', 'Lombok', 'Danau Toba'].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => void handleSearch(undefined, preset)}
              className="px-3 py-1 rounded-full bg-[var(--canvas)] border border-[var(--border)] hover:border-[var(--bronze)] text-[11px] font-medium"
            >
              {preset}
            </button>
          ))}
        </div>

        {results.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {results.map((item) => {
              const exists = destinations.some((d) => d.slug === item.slug || d.name.toLowerCase() === item.name.toLowerCase());
              return (
                <div
                  key={item.externalId}
                  className="rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="h-32 bg-[var(--sand)] relative overflow-hidden">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)] text-xs">
                          <Compass className="w-6 h-6 text-[var(--bronze)]" />
                        </div>
                      )}
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[var(--ink)]/80 text-white text-[10px] font-semibold">
                        {item.country}
                      </span>
                    </div>
                    <div className="p-4 space-y-1.5">
                      <h4 className="font-serif text-lg font-semibold text-[var(--text)]">{item.name}</h4>
                      <p className="text-[11px] text-[var(--text-muted)] line-clamp-3 leading-relaxed">
                        {item.description}
                      </p>
                      <p className="text-[10px] font-mono text-[var(--text-muted)]">
                        Lat/Lng: {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                      </p>
                    </div>
                  </div>
                  <div className="p-4 pt-0">
                    {exists ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--success)]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Sudah di Aegora</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={importingId === item.externalId}
                        onClick={() => handleImport(item)}
                        className="w-full h-9 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold"
                      >
                        {importingId === item.externalId
                          ? 'Menyimpan...'
                          : isEn
                            ? '+ Add to Destinations'
                            : '+ Tambah ke Destinasi'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Aegora Destinations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {destinations.map((d) => (
          <div
            key={d.id}
            className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] overflow-hidden shadow-[var(--shadow-soft)] flex flex-col justify-between"
          >
            <div>
              <div className="h-36 bg-[var(--sand)] relative overflow-hidden">
                <img
                  src={
                    d.image_url ||
                    'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80'
                  }
                  alt={d.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[var(--surface)]/90 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                  {d.country}
                </span>
              </div>
              <div className="p-4 space-y-1.5">
                <h3 className="font-serif text-xl font-semibold text-[var(--text)]">{d.name}</h3>
                <p className="text-xs text-[var(--text-muted)] line-clamp-2">{d.description || '-'}</p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  /{d.slug} · {Number(d.center_lat).toFixed(4)}, {Number(d.center_lng).toFixed(4)}
                </p>
              </div>
            </div>
            <div className="px-4 pb-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => onEdit(d)}
                className="h-9 px-3.5 rounded-full border border-[var(--border-strong)] hover:border-[var(--ink)] text-xs font-semibold"
              >
                {isEn ? 'Edit' : 'Ubah'}
              </button>
              <button
                type="button"
                onClick={() => onDelete(d.id)}
                className="w-9 h-9 rounded-full border border-[var(--danger)]/40 text-[var(--danger)] flex items-center justify-center hover:bg-[var(--danger)]/10"
                aria-label="Hapus destinasi"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * TAB 6: User-Friendly Activity Audit Timeline
 */
export function SuperAdminAuditTimeline({
  auditLogs,
  hotels,
  hotelFilter,
  onHotelFilterChange,
}: {
  auditLogs: SuperAdminAuditItem[];
  hotels: SuperAdminHotelItem[];
  hotelFilter: string;
  onHotelFilterChange: (val: string) => void;
}) {
  const { isEn } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'partner' | 'finance' | 'ai' | 'pms'>('all');

  const hotelNameById = useMemo(() => new Map(hotels.map((h) => [h.id, h.name])), [hotels]);

  const humanizeLog = (log: SuperAdminAuditItem) => {
    const meta = (log.metadata || {}) as Record<string, unknown>;
    const hotelLabel = log.hotel_id ? hotelNameById.get(log.hotel_id) || `Hotel #${log.hotel_id}` : 'Platform Aegora';
    const act = log.action.toLowerCase();

    if (act.includes('payment') || act.includes('payout') || act.includes('refund') || act.includes('merchant')) {
      const isRefund = act.includes('refund');
      const amt = Number(meta.grossAmount || meta.refundAmount || meta.hotelShare || 0);
      return {
        category: 'finance' as const,
        badge: isRefund ? 'Refund' : 'Keuangan',
        color: isRefund ? 'bg-[var(--danger)]/12 text-[var(--danger)]' : 'bg-[var(--success)]/12 text-[var(--success)]',
        icon: Wallet,
        title: isRefund
          ? isEn ? 'Guest Refund Processed' : 'Pengembalian Dana (Refund) Diproses'
          : act.includes('manual')
            ? isEn ? 'Manual Hotel Payout Settled' : 'Payout Manual ke Hotel Diselesaikan'
            : isEn ? 'Customer Payment Settled' : 'Pembayaran Customer Berhasil Lunas',
        detail: amt
          ? `${hotelLabel} · Nominal Rp ${amt.toLocaleString('id-ID')}${meta.method ? ` (${String(meta.method).toUpperCase()})` : ''}`
          : `${hotelLabel} · Transaksi ${log.entity_id || '-'}`,
      };
    }

    if (act.includes('pdf') || act.includes('ai_quality')) {
      return {
        category: 'ai' as const,
        badge: 'AI & PDF',
        color: 'bg-[var(--bronze)]/15 text-[var(--bronze)]',
        icon: FileCheck2,
        title: act.includes('pdf_gap')
          ? isEn ? 'AI PDF Gap Marked Resolved' : 'Celah Pertanyaan AI Ditandai Selesai'
          : isEn ? 'Hotel PDF Guide Activated Live' : 'Dokumen PDF Hotel Diaktifkan ke AI',
        detail: `${hotelLabel}${meta.fileName ? ` · ${String(meta.fileName)}` : meta.topic ? ` · Topik: ${String(meta.topic)}` : ''}`,
      };
    }

    if (act.includes('pms') || act.includes('ota')) {
      return {
        category: 'pms' as const,
        badge: 'PMS / OTA',
        color: 'bg-sky-500/15 text-sky-700',
        icon: RefreshCw,
        title: isEn ? 'OTA Double-Booking Prevented' : 'Proteksi Double-Booking OTA Aktif',
        detail: `${hotelLabel} · Channel ${String(meta.channel || 'OTA')} (${String(log.entity_id || '-')})`,
      };
    }

    if (act.includes('commission') || act.includes('group') || act.includes('partner') || act.includes('hotel')) {
      return {
        category: 'partner' as const,
        badge: 'Mitra Hotel',
        color: 'bg-[var(--ink)]/10 text-[var(--ink)]',
        icon: ShieldCheck,
        title: act.includes('commission')
          ? isEn ? 'Hotel Commission Rate Updated' : 'Persentase Komisi Hotel Diperbarui'
          : act.includes('group')
            ? isEn ? 'Corporate Multi-Property Group Created' : 'Grup Korporasi Multi-Properti Dibuat'
            : act.includes('approved')
              ? isEn ? 'Partner Hotel Application Approved' : 'Pengajuan Mitra Hotel Disetujui'
              : isEn ? 'Partner Management Update' : 'Pembaruan Pengelolaan Mitra',
        detail: act.includes('commission')
          ? `${hotelLabel} · Komisi diubah dari ${meta.previousPercent ?? '-'}% menjadi ${meta.newPercent ?? '-'}%`
          : meta.groupName
            ? `Grup "${String(meta.groupName)}" ditautkan ke ${hotelLabel}`
            : `${hotelLabel}${meta.commissionPercent ? ` · Komisi ${meta.commissionPercent}%` : ''}`,
      };
    }

    return {
      category: 'partner' as const,
      badge: 'Sistem',
      color: 'bg-[var(--sand)] text-[var(--text)]',
      icon: AlertTriangle,
      title: log.action.replace(/[._]/g, ' '),
      detail: `${hotelLabel} · ${log.entity_type} #${log.entity_id || '-'}`,
    };
  };

  const enriched = auditLogs
    .map((log) => ({ log, view: humanizeLog(log) }))
    .filter(({ view }) => (categoryFilter === 'all' ? true : view.category === categoryFilter))
    .filter(({ view, log }) => {
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return `${view.title} ${view.detail} ${view.badge} ${log.action}`.toLowerCase().includes(q);
    });

  return (
    <div className="space-y-5">
      {/* Friendly Filter Bar */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-4 shadow-[var(--shadow-soft)] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: isEn ? 'All Activity' : 'Semua Aktivitas' },
              { id: 'partner', label: isEn ? 'Partners' : 'Mitra' },
              { id: 'finance', label: isEn ? 'Finance' : 'Keuangan' },
              { id: 'ai', label: 'AI & PDF' },
              { id: 'pms', label: 'PMS / OTA' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryFilter(c.id)}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold border transition ${
                categoryFilter === c.id
                  ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                  : 'bg-[var(--canvas)] text-[var(--text)] border-[var(--border)]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isEn ? 'Search activity...' : 'Cari aktivitas...'}
              className="h-9 pl-8 pr-3 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs w-48"
            />
          </div>
          <select
            value={hotelFilter}
            onChange={(e) => onHotelFilterChange(e.target.value)}
            className="h-9 px-3 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs font-medium"
          >
            <option value="">{isEn ? 'All Hotels & Platform' : 'Semua Hotel & Platform'}</option>
            {hotels.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Friendly Timeline Cards */}
      <div className="space-y-2.5">
        {enriched.length === 0 ? (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-10 text-center text-sm text-[var(--text-muted)]">
            {isEn ? 'No matching activity records found.' : 'Belum ada catatan aktivitas yang cocok dengan filter.'}
          </div>
        ) : (
          enriched.map(({ log, view }) => {
            const Icon = view.icon;
            return (
              <div
                key={log.id}
                className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4 shadow-[var(--shadow-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[var(--bronze)]/60 transition"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${view.color}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${view.color}`}>
                        {view.badge}
                      </span>
                      <h4 className="text-sm font-semibold text-[var(--text)]">{view.title}</h4>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">{view.detail}</p>
                  </div>
                </div>
                <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap self-end sm:self-center">
                  {new Date(log.created_at).toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
