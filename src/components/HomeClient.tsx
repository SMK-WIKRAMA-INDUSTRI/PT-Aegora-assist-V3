'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Compass,
  Globe2,
  Heart,
  MapPin,
  MessageSquare,
  Minus,
  Play,
  Plus,
  Search,
  Sparkles,
  Star,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';
import { useWishlist } from './WishlistContext';
import { useLanguage } from './LanguageContext';

interface Destination {
  id: string;
  name: string;
  country: string;
  category: 'Coastal Cliffs' | 'Island Villas' | 'Heritage';
  rating: string;
  reviewsId: string;
  reviewsEn: string;
  price: string;
  priceTier: 'essential' | 'signature' | 'luxury';
  durationId: string;
  durationEn: string;
  descriptionId: string;
  descriptionEn: string;
  image: string;
  highlightsId: string[];
  highlightsEn: string[];
}

const DESTINATIONS: Destination[] = [
  {
    id: 'santorini',
    name: 'Santorini, Greece',
    country: 'Aegean Sea',
    category: 'Coastal Cliffs',
    rating: '4.9',
    reviewsId: '1,2 rb ulasan',
    reviewsEn: '1.2K reviews',
    price: 'IDR 2.450.000',
    priceTier: 'luxury',
    durationId: '4 Malam',
    durationEn: '4 Nights',
    descriptionId:
      'Tebing kapur putih menghadap kaldera biru keemasan dengan kolam infinity pribadi dan sarapan teras senja.',
    descriptionEn:
      'Whitewashed limestone cliffs overlooking the golden caldera with a private infinity pool and sunset terrace dining.',
    image: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1000&q=80',
    highlightsId: ['Kolam Infinity Tebing Privat', 'Santap Senja Kaldera', 'AI Concierge Aegora 24/7'],
    highlightsEn: ['Private Cliff Infinity Pool', 'Sunset Caldera Dining', '24/7 Aegora Concierge'],
  },
  {
    id: 'uluwatu',
    name: 'Uluwatu, Bali',
    country: 'Indonesia',
    category: 'Coastal Cliffs',
    rating: '4.9',
    reviewsId: '980 ulasan',
    reviewsEn: '980 reviews',
    price: 'IDR 1.850.000',
    priceTier: 'signature',
    durationId: '3 Malam',
    durationEn: '3 Nights',
    descriptionId:
      'Sanctuary batu kapur di atas Samudra Hindia dengan akses pantai tersembunyi dan spa holistik Nusantara.',
    descriptionEn:
      'Limestone cliff sanctuary perched above the Indian Ocean with hidden cove access and holistic Balinese spa.',
    image: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80',
    highlightsId: ['Suite Tebing Samudra', 'Royal Balinese Spa', 'Folio Dining The Verandah'],
    highlightsEn: ['Ocean Cliff Suite', 'Royal Balinese Spa', 'Folio Dining The Verandah'],
  },
  {
    id: 'amalfi',
    name: 'Amalfi Coast, Italy',
    country: 'Tyrrhenian Coast',
    category: 'Heritage',
    rating: '4.8',
    reviewsId: '840 ulasan',
    reviewsEn: '840 reviews',
    price: 'IDR 2.950.000',
    priceTier: 'luxury',
    durationId: '5 Malam',
    durationEn: '5 Nights',
    descriptionId:
      'Kebun lemon bertingkat, arsitektur klasik pesisir, dan pelayaran privat menyusuri teluk Ravello hingga Positano.',
    descriptionEn:
      'Terraced lemon groves, timeless coastal architecture, and private wooden boat voyages from Ravello to Positano.',
    image: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1000&q=80',
    highlightsId: ['Sewa Perahu Kayu Privat', 'Teras Kebun Lemon', 'Kurasi Sommelier'],
    highlightsEn: ['Private Wooden Boat Charter', 'Lemon Grove Terrace', 'Sommelier Pairing'],
  },
  {
    id: 'raja-ampat',
    name: 'Raja Ampat, Papua',
    country: 'Indonesia',
    category: 'Island Villas',
    rating: '5.0',
    reviewsId: '610 ulasan',
    reviewsEn: '610 reviews',
    price: 'IDR 1.250.000',
    priceTier: 'essential',
    durationId: '4 Malam',
    durationEn: '4 Nights',
    descriptionId:
      'Vila kayu di atas laguna sebening kristal dengan terumbu karang terjaga dan langit senja keemasan tanpa batas.',
    descriptionEn:
      'Overwater timber villas above crystal lagoons with pristine coral reefs and endless golden-hour horizons.',
    image: 'https://images.unsplash.com/photo-1540202404-a2f29016b523?auto=format&fit=crop&w=1000&q=80',
    highlightsId: ['Vila Atas Air', 'Pemandu Snorkeling Privat', 'Antar-Jemput Bandara Laut'],
    highlightsEn: ['Overwater Bungalow', 'Private Snorkel Guide', 'Airport Sea Transfer'],
  },
];

const CURATED_TOURS = [
  {
    id: 'tide-suite',
    titleId: 'Tide Suite & Suaka Pesisir',
    titleEn: 'Tide Suite & Coastal Sanctuary',
    subtitleId: 'Executive Club Suite · 3 Malam · Folio All-Inclusive',
    subtitleEn: 'Executive Club Suite · 3 Nights · Folio All-Inclusive',
    durationId: '3 Hari / 2 Malam',
    durationEn: '3 Days / 2 Nights',
    priceId: 'IDR 2.450.000++ / malam',
    priceEn: 'IDR 2,450,000++ / night',
    descriptionId:
      'Suite menghadap laut dengan akses Club Lounge lantai 21, bathtub marmer hangat, dan layanan personal concierge 24 jam.',
    descriptionEn:
      'Ocean-facing suite with 21st-floor Club Lounge access, warm marble soaking tub, and 24-hour personal concierge.',
    image: 'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=900&q=80',
    promptId: 'Saya ingin memesan Executive Club Suite (Tide Suite & Suaka Pesisir)',
    promptEn: 'I would like to book the Executive Club Suite (Tide Suite & Coastal Sanctuary)',
  },
  {
    id: 'deluxe-horizon',
    titleId: 'Pelarian Horizon Keemasan Deluxe',
    titleEn: 'Golden Horizon Deluxe Escape',
    subtitleId: 'Deluxe King / Twin Room · 2 Malam · Sarapan The Verandah',
    subtitleEn: 'Deluxe King / Twin Room · 2 Nights · The Verandah Breakfast',
    durationId: '2 Hari / 1 Malam',
    durationEn: '2 Days / 1 Night',
    priceId: 'IDR 1.250.000++ / malam',
    priceEn: 'IDR 1,250,000++ / night',
    descriptionId:
      'Kamar 36 m² bernuansa batu krem hangat, tempat tidur King Koil, walk-in rain shower, serta check-out ekspres.',
    descriptionEn:
      'Warm cream-stone 36 m² sanctuary with King Koil bedding, walk-in rain shower, and effortless express check-out.',
    image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80',
    promptId: 'Saya ingin memesan Deluxe King Room (Pelarian Horizon Keemasan)',
    promptEn: 'I would like to book the Deluxe King Room (Golden Horizon Deluxe Escape)',
  },
  {
    id: 'cliff-wellness',
    titleId: 'Retret Kebugaran Aegea & Nusantara',
    titleEn: 'Aegean & Nusantara Wellness Retreat',
    subtitleId: 'Aegora Spa Lantai 5 · Cabana Kolam Privat · Transfer Bandara',
    subtitleEn: '5th Floor Aegora Spa · Private Pool Cabana · Airport Transfer',
    durationId: '4 Hari / 3 Malam',
    durationEn: '4 Days / 3 Nights',
    priceId: 'IDR 3.150.000++ / paket',
    priceEn: 'IDR 3,150,000++ / package',
    descriptionId:
      'Gabungan terapi Royal Balinese Massage 90 menit, Afternoon High Tea di Sky Lounge, dan penjemputan sedan privat.',
    descriptionEn:
      'Combines a 90-minute Royal Balinese Massage, Afternoon High Tea at the Sky Lounge, and private sedan transfer.',
    image: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80',
    promptId: 'Saya ingin memesan paket Retret Kebugaran dan Aegora Spa',
    promptEn: 'I would like to book the Wellness Retreat package and Aegora Spa',
  },
];

const STORIES = [
  {
    quoteId:
      '“Bangun di atas tebing dengan cahaya senja keemasan dan memesan sarapan cukup lewat chat concierge membuat perjalanan kami terasa begitu tenang.”',
    quoteEn:
      '“Waking above the cliffs at golden hour and ordering breakfast effortlessly through concierge chat made our journey feel completely serene.”',
    name: 'Clara & Julian Vance',
    tripId: 'Suaka Tebing Santorini',
    tripEn: 'Santorini Cliff Sanctuary',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
  },
  {
    quoteId:
      '“Semua kebutuhan kamar—dari handuk tambahan hingga reservasi spa sore—terproses dalam hitungan detik langsung masuk folio.”',
    quoteEn:
      '“Every room request—from extra towels to evening spa bookings—was handled in seconds and billed straight to our folio.”',
    name: 'Bpk. Hendra Wijaya',
    tripId: 'Executive Suite Uluwatu',
    tripEn: 'Uluwatu Executive Suite',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
  },
  {
    quoteId:
      '“Arsitektur bernuansa batu hangat, pelayanan penuh empati, dan pemandangan laut yang membuat waktu seakan melambat.”',
    quoteEn:
      '“Warm limestone architecture, deeply thoughtful service, and ocean views that make time slow right down.”',
    name: 'Nadia Kusuma',
    tripId: 'Tur Kurasi Amalfi & Raja Ampat',
    tripEn: 'Amalfi & Raja Ampat Curated Tour',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
  },
];

export default function HomeClient() {
  const { isSaved, toggleSave } = useWishlist();
  const { isEn } = useLanguage();

  const [activePopover, setActivePopover] = useState<'dest' | 'dates' | 'travelers' | 'budget' | null>(null);
  const [searchDest, setSearchDest] = useState('');
  const [checkIn, setCheckIn] = useState('2026-12-12');
  const [checkOut, setCheckOut] = useState('2026-12-15');
  const [travelers, setTravelers] = useState(2);
  const [budget, setBudget] = useState<'any' | 'essential' | 'signature' | 'luxury'>('any');

  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Coastal Cliffs' | 'Island Villas' | 'Heritage'>('All');
  const [activeDestination, setActiveDestination] = useState<Destination | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState<'guide' | 'stories' | null>(null);
  const [storyIndex, setStoryIndex] = useState(0);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSearchJourneys = () => {
    setActivePopover(null);
    if (searchDest) {
      const match = DESTINATIONS.find((d) => d.name.toLowerCase().includes(searchDest.toLowerCase()));
      if (match) setSelectedCategory(match.category);
    }
    scrollToSection('destinations');
  };

  const filteredDestinations = DESTINATIONS.filter((d) => {
    const catOk = selectedCategory === 'All' || d.category === selectedCategory;
    const budgetOk = budget === 'any' || d.priceTier === budget;
    const destOk = !searchDest || d.name.toLowerCase().includes(searchDest.toLowerCase());
    return catOk && budgetOk && destOk;
  });

  const categoryLabels: Record<'All' | 'Coastal Cliffs' | 'Island Villas' | 'Heritage', string> = {
    All: isEn ? 'All' : 'Semua',
    'Coastal Cliffs': isEn ? 'Coastal Cliffs' : 'Tebing Pesisir',
    'Island Villas': isEn ? 'Island Villas' : 'Vila Pulau',
    Heritage: isEn ? 'Heritage' : 'Klasik & Budaya',
  };

  const destLabel = searchDest || (isEn ? 'Where to go?' : 'Mau ke mana?');
  const budgetLabel =
    budget === 'essential'
      ? isEn
        ? 'Essential'
        : 'Esensial'
      : budget === 'signature'
        ? 'Signature'
        : budget === 'luxury'
          ? isEn
            ? 'Ultra-Luxury'
            : 'Mewah Eksklusif'
          : isEn
            ? 'Any budget'
            : 'Semua anggaran';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      {/* Outer Sand Frame Container (Section 4.2) */}
      <div className="bg-sand-textured xl:p-8 md:p-4 p-0">
        <div
          className="relative max-w-[1376px] mx-auto xl:min-h-[760px] md:rounded-[var(--r-lg)] rounded-none overflow-hidden shadow-[var(--shadow-float)] flex flex-col justify-between bg-[var(--ink)]"
        >
          {/* Full-bleed Golden Hour Coastal Cliff Photo */}
          <img
            src="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1800&q=85"
            alt={
              isEn
                ? 'Coastal cliff resort during golden hour overlooking calm ocean'
                : 'Resor tebing pesisir saat golden hour menghadap laut tenang'
            }
            className="absolute inset-0 w-full h-full object-cover object-center"
          />

          {/* Left & Bottom Scrim per DESIGN.md 4.3 */}
          <div
            aria-hidden="true"
            className="hidden md:block absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(246,239,228,.94) 0%, rgba(246,239,228,.72) 38%, rgba(246,239,228,.12) 66%, transparent 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="md:hidden absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(246,239,228,.82) 0%, rgba(246,239,228,.55) 45%, rgba(246,239,228,.95) 100%)',
            }}
          />

          {/* Embedded Header inside Hero Frame */}
          <PublicNavbar
            embedded
            activeNav="home"
            onSearchClick={() => {
              scrollToSection('home-search-bar');
              setActivePopover('dest');
            }}
          />

          {/* Hero Middle Content */}
          <div
            id="main-content"
            className="relative z-20 max-w-[1280px] w-full mx-auto px-4 md:px-8 xl:px-12 pt-8 md:pt-10 pb-6 flex flex-col lg:flex-row lg:items-start justify-between gap-8"
          >
            {/* Left Copy Block */}
            <div className="space-y-6 max-w-xl">
              <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                {isEn
                  ? 'TRAVEL — EXPLORE — EXPERIENCE — BELONG'
                  : 'JELAJAH — EKSPLORASI — PENGALAMAN — PULANG'}
              </p>

              <h1 className="font-serif font-medium text-[44px] md:text-[56px] xl:text-[72px] leading-[1.0] tracking-tight text-[var(--text)]">
                {isEn ? (
                  <>
                    Discover Journeys
                    <br />
                    <span className="italic text-[var(--bronze)]">Beyond</span> Ordinary
                  </>
                ) : (
                  <>
                    Temukan Perjalanan
                    <br />
                    <span className="italic text-[var(--bronze)]">Melampaui</span> Biasa
                  </>
                )}
              </h1>

              <p className="text-base md:text-lg leading-[1.6] text-[var(--text)] max-w-[420px]">
                {isEn
                  ? "Curated travel experiences to the world's most extraordinary coastal destinations. More than trips, we craft stays assisted 24/7 by Aegora Concierge."
                  : 'Pengalaman menginap kuratorial di destinasi pesisir paling memukau. Lebih dari sekadar liburan, setiap momen didampingi 24/7 oleh Aegora Concierge.'}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => scrollToSection('destinations')}
                  className="h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2.5 shadow-[var(--shadow-soft)] transition"
                >
                  <span>{isEn ? 'Explore Destinations' : 'Jelajahi Destinasi'}</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>

                <button
                  type="button"
                  onClick={() => setVideoModalOpen('guide')}
                  className="inline-flex items-center gap-3 text-sm font-semibold text-[var(--text)] hover:text-[var(--bronze)] transition group"
                >
                  <span className="w-12 h-12 rounded-full bg-[var(--surface)]/95 border border-[var(--ink)]/30 group-hover:border-[var(--ink)] flex items-center justify-center shadow-xs transition">
                    <Play className="w-4 h-4 fill-current ml-0.5" strokeWidth={1.5} />
                  </span>
                  <span>{isEn ? 'Watch Guide' : 'Tonton Panduan'}</span>
                </button>
              </div>
            </div>

            {/* Top-Right Tagline (Desktop >= 1200px only, Section 4.3) */}
            <div className="hidden xl:block glass-panel rounded-[var(--r-md)] px-5 py-4 shadow-[var(--shadow-soft)] self-start">
              <div className="border-l-2 border-[var(--bronze)] pl-4 space-y-1 text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--text)] leading-snug">
                {isEn ? (
                  <>
                    <p>EXTRAORDINARY</p>
                    <p>DESTINATIONS</p>
                    <p className="text-[var(--bronze)]">MEANINGFUL</p>
                    <p>EXPERIENCES</p>
                  </>
                ) : (
                  <>
                    <p>DESTINASI</p>
                    <p>ISTIMEWA</p>
                    <p className="text-[var(--bronze)]">PENGALAMAN</p>
                    <p>BERMAKNA</p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Search Bar + Bottom 3 Cards Wrapper */}
          <div className="relative z-30 max-w-[1280px] w-full mx-auto px-4 md:px-8 xl:px-12 pb-6 md:pb-8 space-y-5">
            {/* Glass Search Bar (Section 4.4) */}
            <div id="home-search-bar" className="relative">
              <div className="glass-panel rounded-[var(--r-lg)] xl:rounded-full xl:h-20 p-3 xl:pl-5 xl:pr-3 shadow-[var(--shadow-float)] grid grid-cols-1 md:grid-cols-2 xl:flex items-center gap-2 xl:gap-1 overflow-hidden">
                {/* Field 1: Destinations */}
                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'dest' ? null : 'dest'))}
                  className="flex-1 min-w-0 text-left px-3 py-2 rounded-full hover:bg-[var(--surface)]/70 transition flex items-center gap-3"
                >
                  <MapPin className="w-5 h-5 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      {isEn ? 'Destinations' : 'Destinasi'}
                    </span>
                    <span className="block text-sm font-semibold text-[var(--text)] truncate">{destLabel}</span>
                  </div>
                </button>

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
                      {isEn ? 'Dates' : 'Tanggal'}
                    </span>
                    <span className="block text-sm font-semibold text-[var(--text)] truncate">
                      {checkIn && checkOut
                        ? `${checkIn.slice(5)} → ${checkOut.slice(5)}`
                        : isEn
                          ? 'Add dates'
                          : 'Pilih tanggal'}
                    </span>
                  </div>
                </button>

                <span className="hidden xl:block w-px h-8 bg-[var(--border)] mx-1" aria-hidden="true" />

                {/* Field 3: Travelers */}
                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'travelers' ? null : 'travelers'))}
                  className="flex-1 min-w-0 text-left px-3 py-2 rounded-full hover:bg-[var(--surface)]/70 transition flex items-center gap-3"
                >
                  <Users className="w-5 h-5 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      {isEn ? 'Travelers' : 'Tamu'}
                    </span>
                    <span className="block text-sm font-semibold text-[var(--text)] truncate">
                      {travelers} {isEn ? 'Travelers' : 'Tamu'}
                    </span>
                  </div>
                </button>

                <span className="hidden xl:block w-px h-8 bg-[var(--border)] mx-1" aria-hidden="true" />

                {/* Field 4: Budget */}
                <button
                  type="button"
                  onClick={() => setActivePopover((p) => (p === 'budget' ? null : 'budget'))}
                  className="flex-1 min-w-0 text-left px-3 py-2 rounded-full hover:bg-[var(--surface)]/70 transition flex items-center gap-3"
                >
                  <Wallet className="w-5 h-5 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      {isEn ? 'Budget' : 'Anggaran'}
                    </span>
                    <span className="block text-sm font-semibold text-[var(--text)] truncate">{budgetLabel}</span>
                  </div>
                </button>

                {/* Primary Search Button (56px pill ink) */}
                <button
                  type="button"
                  onClick={handleSearchJourneys}
                  className="md:col-span-2 xl:ml-2 h-14 px-7 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition shrink-0 shadow-[var(--shadow-soft)]"
                >
                  <Search className="w-4 h-4" strokeWidth={1.5} />
                  <span>{isEn ? 'Search Journeys' : 'Cari Perjalanan'}</span>
                </button>
              </div>

              {/* Search Popover */}
              {activePopover && (
                <div className="absolute left-0 right-0 md:left-4 md:right-auto md:w-[440px] bottom-full mb-3 z-50 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-float)] space-y-3 aegora-fade-in-up">
                  <div className="flex items-center justify-between">
                    <p className="font-serif text-xl font-semibold text-[var(--text)]">
                      {activePopover === 'dest'
                        ? isEn
                          ? 'Choose Destination'
                          : 'Pilih Destinasi'
                        : activePopover === 'dates'
                          ? isEn
                            ? 'Travel Dates'
                            : 'Tanggal Perjalanan'
                          : activePopover === 'travelers'
                            ? isEn
                              ? 'Number of Travelers'
                              : 'Jumlah Tamu'
                            : isEn
                              ? 'Budget Preference'
                              : 'Preferensi Anggaran'}
                    </p>
                    <button
                      type="button"
                      aria-label={isEn ? 'Close popover' : 'Tutup popover'}
                      onClick={() => setActivePopover(null)}
                      className="w-9 h-9 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text)]"
                    >
                      <X className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>

                  {activePopover === 'dest' && (
                    <div className="grid grid-cols-1 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchDest('');
                          setActivePopover(null);
                        }}
                        className={`text-left px-4 py-2.5 rounded-[var(--r-sm)] text-sm font-medium transition ${
                          searchDest === ''
                            ? 'bg-[var(--ink)] text-[var(--text-inverse)]'
                            : 'hover:bg-[var(--sand)]/50 text-[var(--text)]'
                        }`}
                      >
                        {isEn ? 'All Destinations' : 'Semua Destinasi'}
                      </button>
                      {DESTINATIONS.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setSearchDest(d.name);
                            setActivePopover(null);
                          }}
                          className={`text-left px-4 py-2.5 rounded-[var(--r-sm)] text-sm font-medium transition ${
                            searchDest === d.name
                              ? 'bg-[var(--ink)] text-[var(--text-inverse)]'
                              : 'hover:bg-[var(--sand)]/50 text-[var(--text)]'
                          }`}
                        >
                          {d.name}
                        </button>
                      ))}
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
                          value={checkIn}
                          onChange={(e) => setCheckIn(e.target.value)}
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
                          value={checkOut}
                          onChange={(e) => setCheckOut(e.target.value)}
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

                  {activePopover === 'budget' && (
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { key: 'any', label: isEn ? 'Any budget' : 'Semua anggaran' },
                        { key: 'essential', label: isEn ? 'Essential (< 1.5M)' : 'Esensial (< 1,5 Jt)' },
                        { key: 'signature', label: 'Signature (1,5–2,2 Jt)' },
                        { key: 'luxury', label: isEn ? 'Ultra-Luxury (> 2.2M)' : 'Mewah (> 2,2 Jt)' },
                      ].map((b) => (
                        <button
                          key={b.key}
                          type="button"
                          onClick={() => {
                            setBudget(b.key as typeof budget);
                            setActivePopover(null);
                          }}
                          className={`px-3.5 py-2.5 rounded-[var(--r-sm)] text-xs font-semibold border transition ${
                            budget === b.key
                              ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                              : 'border-[var(--border)] text-[var(--text)] hover:bg-[var(--sand)]/40'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Showcase Rows: 2 Featured Destinations + Balanced Stats & Video Story */}
            <div className="space-y-5">
              {/* Row 1: 2 Featured Destinations */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
                {DESTINATIONS.slice(0, 2).map((featured) => (
                  <div
                    key={featured.id}
                    className="bg-[var(--surface)] rounded-[var(--r-md)] p-3.5 shadow-[var(--shadow-soft)] aegora-card-hover flex flex-col justify-between gap-3"
                  >
                    <div className="relative h-48 w-full rounded-[var(--r-sm)] overflow-hidden">
                      <img
                        src={featured.image}
                        alt={featured.name}
                        className="w-full h-full object-cover transition duration-300 hover:scale-[1.03]"
                      />
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[var(--surface)]/92 text-[var(--text)] text-[10px] font-semibold uppercase tracking-[0.18em]">
                        {isEn ? 'FEATURED DESTINATION' : 'DESTINASI UNGGULAN'}
                      </span>
                      <button
                        type="button"
                        aria-label={isEn ? `Save ${featured.name}` : `Simpan ${featured.name} ke wishlist`}
                        onClick={() =>
                          toggleSave({
                            id: featured.id,
                            name: featured.name,
                            region: featured.country,
                            rating: featured.rating,
                            price: featured.price,
                            image: featured.image,
                          })
                        }
                        className="absolute top-2.5 right-2.5 w-11 h-11 rounded-full bg-[var(--surface)]/92 text-[var(--text)] flex items-center justify-center shadow-xs transition"
                      >
                        <Heart
                          className={`w-4 h-4 ${isSaved(featured.id) ? 'fill-[var(--danger)] text-[var(--danger)]' : ''}`}
                          strokeWidth={1.5}
                        />
                      </button>
                    </div>

                    <div className="px-1 flex items-end justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                          <Star className="w-3.5 h-3.5 fill-[var(--bronze)] text-[var(--bronze)]" strokeWidth={1.5} />
                          <span className="font-semibold text-[var(--text)]">{featured.rating}</span>
                          <span>({isEn ? featured.reviewsEn : featured.reviewsId})</span>
                        </div>
                        <h3 className="font-serif text-[24px] leading-tight font-semibold text-[var(--text)]">
                          {featured.name}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                          {isEn ? featured.descriptionEn : featured.descriptionId}
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-label={isEn ? `View ${featured.name}` : `Lihat detail ${featured.name}`}
                        onClick={() => setActiveDestination(featured)}
                        className="w-11 h-11 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] flex items-center justify-center shrink-0 transition"
                      >
                        <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Row 2: Statistics + Testimonial & Video Story */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                {/* B. Statistics + Testimonial (7 cols) */}
                <div className="md:col-span-7 bg-[var(--surface)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-soft)] flex flex-col justify-between gap-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { icon: MapPin, num: '250+', label: isEn ? 'Unique Destinations' : 'Destinasi Unik' },
                    { icon: Users, num: '50K+', label: isEn ? 'Happy Travelers' : 'Tamu Bahagia' },
                    { icon: Sparkles, num: '1,200+', label: isEn ? 'Curated Experiences' : 'Pengalaman Kurasi' },
                    { icon: Globe2, num: '95+', label: isEn ? 'Countries' : 'Negara' },
                  ].map((stat) => {
                    const SIcon = stat.icon;
                    return (
                      <div key={stat.label} className="space-y-1">
                        <SIcon className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
                        <p className="font-serif text-[28px] leading-none font-semibold text-[var(--text)]">
                          {stat.num}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] leading-snug">{stat.label}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-[var(--border)] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1">
                      {STORIES.map((st, idx) => (
                        <img
                          key={st.name}
                          src={st.avatar}
                          alt={st.name}
                          className={`w-8 h-8 rounded-full object-cover border-2 border-[var(--surface)] ${
                            idx > 0 ? '-ml-2.5' : ''
                          }`}
                        />
                      ))}
                      <Link
                        href="/chat"
                        aria-label={isEn ? 'Chat with Aegora Concierge' : 'Mulai percakapan dengan Aegora Concierge'}
                        className="-ml-2 w-8 h-8 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold flex items-center justify-center border-2 border-[var(--surface)]"
                      >
                        +
                      </Link>
                    </div>
                    <p className="font-serif italic text-base text-[var(--text)] leading-snug">
                      {isEn
                        ? '“Unforgettable golden hour hospitality.”'
                        : '“Keramahan senja keemasan yang tak terlupakan.”'}
                    </p>
                  </div>

                  <div className="shrink-0 space-y-0.5 sm:text-right">
                    <div className="flex sm:justify-end gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className="w-3.5 h-3.5 fill-[var(--bronze)] text-[var(--bronze)]"
                          strokeWidth={1.5}
                        />
                      ))}
                    </div>
                    <p className="text-xs font-semibold text-[var(--text)]">Clara Vance</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isEn ? 'Santorini Sanctuary' : 'Suaka Santorini'}
                    </p>
                  </div>
                </div>
              </div>

                {/* C. Video Story (5 cols) */}
                <div
                  onClick={() => setVideoModalOpen('stories')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setVideoModalOpen('stories');
                    }
                  }}
                  className="md:col-span-5 relative rounded-[var(--r-md)] overflow-hidden shadow-[var(--shadow-soft)] aegora-card-hover min-h-[210px] cursor-pointer flex flex-col justify-end p-5"
                >
                <img
                  src="https://images.unsplash.com/photo-1540202404-a2f29016b523?auto=format&fit=crop&w=900&q=80"
                  alt={isEn ? 'Overwater coastal bay villa' : 'Vila di atas air teluk pesisir'}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background: 'linear-gradient(180deg, rgba(38,35,29,0.08) 0%, rgba(38,35,29,0.78) 100%)',
                  }}
                />
                <div className="relative z-10 space-y-2.5 text-[var(--text-inverse)]">
                  <span className="w-11 h-11 rounded-full bg-[var(--surface)] text-[var(--ink)] flex items-center justify-center shadow-md">
                    <Play className="w-4 h-4 fill-current ml-0.5" strokeWidth={1.5} />
                  </span>
                  <div>
                    <h3 className="font-serif text-xl font-semibold leading-tight">
                      {isEn ? 'Real Places. Real Stories.' : 'Tempat Nyata. Kisah Nyata.'}
                    </h3>
                    <p className="text-xs text-[var(--text-inverse)]/85 mt-0.5">
                      {isEn
                        ? 'Watch traveler stories from around the world.'
                        : 'Tonton kisah perjalanan tamu dari seluruh dunia.'}
                    </p>
                  </div>
                </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sections Below Hero (Section 4.6) */}
      <main className="flex-1">
        {/* 1. Popular Destinations */}
        <section
          id="destinations"
          className="scroll-mt-24 py-14 xl:py-24 px-4 md:px-8 xl:px-12"
        >
          <div className="max-w-[1280px] mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                  {isEn ? 'POPULAR DESTINATIONS' : 'DESTINASI POPULER'}
                </p>
                <h2 className="font-serif font-medium text-[30px] md:text-[40px] leading-[1.15] text-[var(--text)]">
                  {isEn ? (
                    <>
                      Places <span className="italic text-[var(--bronze)]">worth</span> the journey
                    </>
                  ) : (
                    <>
                      Tempat <span className="italic text-[var(--bronze)]">yang layak</span> dituju
                    </>
                  )}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['All', 'Coastal Cliffs', 'Island Villas', 'Heritage'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setSearchDest('');
                    }}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition border ${
                      selectedCategory === cat
                        ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                        : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {categoryLabels[cat]}
                  </button>
                ))}
              </div>
            </div>

            {filteredDestinations.length === 0 ? (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-12 text-center space-y-4">
                <Compass className="w-10 h-10 text-[var(--bronze)] mx-auto" strokeWidth={1.5} />
                <p className="text-base text-[var(--text-muted)]">
                  {isEn
                    ? 'No destinations match your current search filters.'
                    : 'Tidak ada destinasi yang cocok dengan filter pencarian Anda saat ini.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setBudget('any');
                    setSearchDest('');
                  }}
                  className="h-12 px-6 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-sm font-semibold"
                >
                  {isEn ? 'Show All Destinations' : 'Tampilkan Semua Destinasi'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
                {filteredDestinations.map((dest) => {
                  const saved = isSaved(dest.id);
                  return (
                    <article
                      key={dest.id}
                      className="bg-[var(--surface)] rounded-[var(--r-md)] p-3 shadow-[var(--shadow-soft)] aegora-card-hover flex flex-col justify-between gap-3"
                    >
                      <div className="relative aspect-[4/3] rounded-[var(--r-sm)] overflow-hidden">
                        <img
                          src={dest.image}
                          alt={dest.name}
                          loading="lazy"
                          className="w-full h-full object-cover transition duration-300 hover:scale-[1.03]"
                        />
                        <button
                          type="button"
                          aria-label={
                            saved
                              ? isEn
                                ? `Remove ${dest.name} from saved`
                                : `Hapus ${dest.name} dari wishlist`
                              : isEn
                                ? `Save ${dest.name}`
                                : `Simpan ${dest.name} ke wishlist`
                          }
                          onClick={() =>
                            toggleSave({
                              id: dest.id,
                              name: dest.name,
                              region: dest.country,
                              rating: dest.rating,
                              price: dest.price,
                              image: dest.image,
                            })
                          }
                          className="absolute top-2.5 right-2.5 w-11 h-11 rounded-full bg-[var(--surface)]/92 text-[var(--text)] flex items-center justify-center shadow-xs"
                        >
                          <Heart
                            className={`w-4 h-4 ${saved ? 'fill-[var(--danger)] text-[var(--danger)]' : ''}`}
                            strokeWidth={1.5}
                          />
                        </button>
                      </div>

                      <div className="px-1.5 pb-1.5 space-y-2 flex-1 flex flex-col justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                            <span>{dest.country}</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--text)]">
                              <Star className="w-3.5 h-3.5 fill-[var(--bronze)] text-[var(--bronze)]" strokeWidth={1.5} />
                              {dest.rating}
                            </span>
                          </div>
                          <h3 className="font-serif text-[22px] leading-snug font-semibold text-[var(--text)]">
                            {dest.name}
                          </h3>
                          <p className="text-sm text-[var(--text-muted)] line-clamp-2">
                            {isEn ? dest.descriptionEn : dest.descriptionId}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between">
                          <div>
                            <span className="block text-[11px] text-[var(--text-muted)]">
                              {isEn ? dest.durationEn : dest.durationId}
                            </span>
                            <span className="text-sm font-semibold text-[var(--text)]">{dest.price}</span>
                          </div>
                          <button
                            type="button"
                            aria-label={isEn ? `Details for ${dest.name}` : `Detail ${dest.name}`}
                            onClick={() => setActiveDestination(dest)}
                            className="w-11 h-11 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] flex items-center justify-center transition"
                          >
                            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 2. Curated Tours (Horizontal TourCards, Tide Suite style) */}
        <section id="tours" className="scroll-mt-24 py-14 xl:py-24 bg-[var(--sand)] px-4 md:px-8 xl:px-12">
          <div className="max-w-[1280px] mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                  {isEn ? 'CURATED TOURS & SUITES' : 'TUR & SUITE KURASI'}
                </p>
                <h2 className="font-serif font-medium text-[30px] md:text-[40px] leading-[1.15] text-[var(--text)]">
                  {isEn ? (
                    <>
                      Journeys <span className="italic">thoughtfully</span> planned
                    </>
                  ) : (
                    <>
                      Perjalanan <span className="italic">terencana</span> penuh makna
                    </>
                  )}
                </h2>
              </div>
              <Link
                href="/chat"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text)] hover:text-[var(--ink-hover)]"
              >
                <span>{isEn ? 'Plan Itinerary in Chat' : 'Konsultasi Itinerary di Chat'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="space-y-5">
              {CURATED_TOURS.map((tour) => (
                <div
                  key={tour.id}
                  className="bg-[var(--surface)] rounded-[var(--r-md)] p-4 md:p-5 shadow-[var(--shadow-soft)] aegora-card-hover grid grid-cols-1 md:grid-cols-12 gap-5 items-center"
                >
                  <div className="md:col-span-4 aspect-[4/3] md:aspect-[16/10] rounded-[var(--r-sm)] overflow-hidden">
                    <img
                      src={tour.image}
                      alt={isEn ? tour.titleEn : tour.titleId}
                      loading="lazy"
                      className="w-full h-full object-cover transition duration-300 hover:scale-[1.03]"
                    />
                  </div>
                  <div className="md:col-span-6 space-y-2">
                    <span className="inline-block text-xs font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">
                      {isEn ? tour.durationEn : tour.durationId}
                    </span>
                    <h3 className="font-serif text-[26px] font-semibold text-[var(--text)] leading-tight">
                      {isEn ? tour.titleEn : tour.titleId}
                    </h3>
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      {isEn ? tour.subtitleEn : tour.subtitleId}
                    </p>
                    <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                      {isEn ? tour.descriptionEn : tour.descriptionId}
                    </p>
                  </div>
                  <div className="md:col-span-2 flex md:flex-col items-center md:items-end justify-between gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-[var(--border)]">
                    <div className="md:text-right">
                      <span className="block text-[11px] text-[var(--text-muted)]">
                        {isEn ? 'Starting from' : 'Mulai dari'}
                      </span>
                      <span className="font-serif text-xl font-semibold text-[var(--text)]">
                        {isEn ? tour.priceEn : tour.priceId}
                      </span>
                    </div>
                    <Link
                      href={`/chat?new=1&prompt=${encodeURIComponent(isEn ? tour.promptEn : tour.promptId)}`}
                      aria-label={isEn ? `Book ${tour.titleEn}` : `Pesan ${tour.titleId}`}
                      className="h-11 px-5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2 transition"
                    >
                      <span>{isEn ? 'Book' : 'Pesan'}</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Experiences (Asymmetric grid) */}
        <section id="experiences" className="scroll-mt-24 py-14 xl:py-24 px-4 md:px-8 xl:px-12">
          <div className="max-w-[1280px] mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                  {isEn ? 'CURATED EXPERIENCES' : 'PENGALAMAN KURASI'}
                </p>
                <h2 className="font-serif font-medium text-[30px] md:text-[40px] leading-[1.15] text-[var(--text)]">
                  {isEn ? (
                    <>
                      Moments <span className="italic text-[var(--bronze)]">that stay</span>
                    </>
                  ) : (
                    <>
                      Momen <span className="italic text-[var(--bronze)]">yang tinggal</span> lama
                    </>
                  )}
                </h2>
              </div>
              <Link
                href="/chat"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text)] hover:text-[var(--bronze)]"
              >
                <span>{isEn ? 'Order Room & Dining Service' : 'Pesan Layanan Kamar & Dining'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <Link
                href={`/chat?new=1&prompt=${encodeURIComponent(
                  isEn
                    ? 'I would like to order dinner from The Verandah Restaurant to my room'
                    : 'Saya ingin memesan makan malam dari The Verandah Restaurant ke kamar'
                )}`}
                className="md:col-span-7 relative min-h-[340px] rounded-[var(--r-lg)] overflow-hidden shadow-[var(--shadow-soft)] aegora-card-hover flex flex-col justify-end p-7"
              >
                <img
                  src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1100&q=80"
                  alt="The Verandah Fine Dining"
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{ background: 'linear-gradient(180deg, transparent 25%, rgba(38,35,29,0.82) 100%)' }}
                />
                <div className="relative z-10 text-[var(--text-inverse)] space-y-2 max-w-md">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze-light)]">
                    {isEn ? 'THE VERANDAH DINING · FOLIO BILLING' : 'KULINER THE VERANDAH · TAGIHAN FOLIO'}
                  </span>
                  <h3 className="font-serif text-[28px] font-semibold leading-tight">
                    {isEn ? 'In-Room Artisanal Gastronomy' : 'Gastronomi Artisanal ke Kamar'}
                  </h3>
                  <p className="text-sm text-[var(--text-inverse)]/85">
                    {isEn
                      ? 'Truffle Fried Rice, Wagyu Ribeye MB7+, and High Tea Set billed directly to your room folio.'
                      : 'Nasi Goreng Truffle, Wagyu Ribeye MB7+, hingga High Tea Set langsung masuk tagihan folio kamar.'}
                  </p>
                </div>
              </Link>

              <div className="md:col-span-5 grid grid-cols-1 gap-6">
                <Link
                  href={`/chat?new=1&prompt=${encodeURIComponent(
                    isEn
                      ? 'I would like to reserve Aegora Spa Royal Balinese Massage'
                      : 'Saya ingin reservasi Aegora Spa Royal Balinese Massage'
                  )}`}
                  className="relative min-h-[160px] rounded-[var(--r-md)] overflow-hidden shadow-[var(--shadow-soft)] aegora-card-hover flex flex-col justify-end p-5"
                >
                  <img
                    src="https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80"
                    alt="Aegora Spa & Wellness"
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{ background: 'linear-gradient(180deg, transparent 10%, rgba(38,35,29,0.84) 100%)' }}
                  />
                  <div className="relative z-10 text-[var(--text-inverse)]">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--bronze-light)]">
                      {isEn ? 'HOLISTIC WELLNESS' : 'RELAKSASI HOLISTIK'}
                    </span>
                    <h3 className="font-serif text-xl font-semibold">
                      {isEn ? 'Aegora Cliffside Spa & Ritual' : 'Ritual & Spa Tebing Aegora'}
                    </h3>
                  </div>
                </Link>

                <Link
                  href="/chat"
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-soft)] aegora-card-hover flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--bronze)]">
                      {isEn ? '24/7 VOICE & CHAT CONCIERGE' : 'CONCIERGE SUARA & CHAT 24/7'}
                    </span>
                    <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                      {isEn ? 'Speak Directly with AI Concierge' : 'Bicara Langsung dengan AI Concierge'}
                    </h3>
                    <p className="text-sm text-[var(--text-muted)]">
                      {isEn
                        ? 'Request towels, book rooms, or start an HD voice call anytime.'
                        : 'Minta handuk, pesan kamar, atau panggilan suara HD kapan saja.'}
                    </p>
                  </div>
                  <span className="w-12 h-12 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] flex items-center justify-center shrink-0">
                    <MessageSquare className="w-5 h-5" strokeWidth={1.5} />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Why Us (3 points on sand) */}
        <section id="about" className="scroll-mt-24 py-14 xl:py-24 bg-[var(--sand)] px-4 md:px-8 xl:px-12">
          <div className="max-w-[1280px] mx-auto space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                {isEn ? 'WHY AEGORA' : 'MENGAPA AEGORA'}
              </p>
              <h2 className="font-serif font-medium text-[30px] md:text-[40px] leading-[1.15] text-[var(--text)]">
                {isEn ? (
                  <>
                    Hospitality <span className="italic">crafted</span> for stillness
                  </>
                ) : (
                  <>
                    Keramahan <span className="italic">dirancang</span> untuk ketenangan
                  </>
                )}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  icon: Compass,
                  title: isEn ? 'Golden Hour Coastal Sanctuaries' : 'Suaka Pesisir Senja Keemasan',
                  desc: isEn
                    ? 'Every suite and coastal cliff destination is handpicked for calm horizons and unhurried beauty.'
                    : 'Setiap suite dan destinasi tebing pesisir dipilih secara kuratorial demi pemandangan laut terbaik dan ketenangan penuh.',
                },
                {
                  icon: Sparkles,
                  title: isEn ? 'Personal AI & Voice Concierge 24/7' : 'AI & Voice Concierge Pribadi 24/7',
                  desc: isEn
                    ? 'Housekeeping requests, The Verandah orders, and Duty Manager escalations are handled in seconds.'
                    : 'Permintaan housekeeping, menu The Verandah, hingga eskalasi Duty Manager tertangani dalam hitungan detik.',
                },
                {
                  icon: Calendar,
                  title: isEn ? 'Seamless Folio & Booking Guard' : 'Folio Otomatis & Konfirmasi Booking',
                  desc: isEn
                    ? 'Room charges sync neatly to your folio, with repeat-booking confirmation and full history in your profile.'
                    : 'Semua tagihan kamar tercatat rapi ke folio, lengkap dengan konfirmasi pemesanan ulang dan riwayat di profil Anda.',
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
          </div>
        </section>

        {/* 5. Traveler Stories Carousel */}
        <section className="py-14 xl:py-24 px-4 md:px-8 xl:px-12">
          <div className="max-w-[1280px] mx-auto space-y-8">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                  {isEn ? 'TRAVELER STORIES' : 'KISAH TAMU'}
                </p>
                <h2 className="font-serif font-medium text-[30px] md:text-[40px] leading-[1.15] text-[var(--text)]">
                  {isEn ? (
                    <>
                      Words from <span className="italic text-[var(--bronze)]">recent</span> guests
                    </>
                  ) : (
                    <>
                      Kesan dari <span className="italic text-[var(--bronze)]">tamu</span> terkini
                    </>
                  )}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={isEn ? 'Previous story' : 'Testimoni sebelumnya'}
                  onClick={() => setStoryIndex((i) => (i - 1 + STORIES.length) % STORIES.length)}
                  className="w-11 h-11 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] flex items-center justify-center text-[var(--text)]"
                >
                  <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  aria-label={isEn ? 'Next story' : 'Testimoni berikutnya'}
                  onClick={() => setStoryIndex((i) => (i + 1) % STORIES.length)}
                  className="w-11 h-11 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] flex items-center justify-center"
                >
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <div className="bg-[var(--surface)] rounded-[var(--r-lg)] p-8 md:p-10 shadow-[var(--shadow-soft)] space-y-5">
              <div className="flex gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-[var(--bronze)] text-[var(--bronze)]" strokeWidth={1.5} />
                ))}
              </div>
              <p className="font-serif italic text-2xl md:text-3xl leading-snug text-[var(--text)]">
                {isEn ? STORIES[storyIndex].quoteEn : STORIES[storyIndex].quoteId}
              </p>
              <div className="flex items-center gap-3 pt-2">
                <img
                  src={STORIES[storyIndex].avatar}
                  alt={STORIES[storyIndex].name}
                  className="w-11 h-11 rounded-full object-cover"
                />
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">{STORIES[storyIndex].name}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {isEn ? STORIES[storyIndex].tripEn : STORIES[storyIndex].tripId}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. CTA Band */}
        <section id="contact" className="scroll-mt-24 pb-16 xl:pb-24 px-4 md:px-8 xl:px-12">
          <div className="max-w-[1280px] mx-auto">
            <div className="relative rounded-[var(--r-lg)] overflow-hidden shadow-[var(--shadow-float)] p-8 md:p-14 min-h-[340px] flex items-center">
              <img
                src="https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1400&q=80"
                alt={isEn ? 'Infinity pool overlooking the ocean at sunset' : 'Kolam infinity menghadap laut saat senja'}
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(246,239,228,.95) 0%, rgba(246,239,228,.80) 50%, rgba(246,239,228,.25) 100%)',
                }}
              />
              <div className="relative z-10 max-w-xl space-y-5">
                <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                  {isEn ? 'BEGIN YOUR STAY' : 'MULAI MENGINAP'}
                </p>
                <h2 className="font-serif font-medium text-[34px] md:text-[48px] leading-[1.08] text-[var(--text)]">
                  {isEn ? (
                    <>
                      Let&apos;s craft your <span className="italic text-[var(--bronze)]">golden hour</span> stay
                    </>
                  ) : (
                    <>
                      Mari rangkai <span className="italic text-[var(--bronze)]">senja keemasan</span> Anda
                    </>
                  )}
                </h2>
                <p className="text-base text-[var(--text-muted)] max-w-md">
                  {isEn
                    ? 'Connect directly with Aegora AI Concierge for room reservations, airport transfers, or tailored travel plans.'
                    : 'Terhubung langsung dengan Aegora AI Concierge untuk reservasi kamar, penjemputan bandara, atau rencana perjalanan personal Anda.'}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/chat"
                    className="h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2.5 transition"
                  >
                    <span>{isEn ? 'Book a Journey' : 'Pesan Perjalanan'}</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                  </Link>
                  <Link
                    href="/profile"
                    className="h-12 px-6 rounded-full border border-[var(--ink)] text-[var(--text)] hover:bg-[var(--surface)]/80 text-sm font-semibold inline-flex items-center transition"
                  >
                    {isEn ? 'View My Bookings' : 'Lihat Booking Saya'}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />

      {/* Destination Detail Modal */}
      {activeDestination && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[rgba(38,35,29,0.5)] backdrop-blur-xs">
          <div className="w-full max-w-xl bg-[var(--surface)] rounded-[var(--r-lg)] overflow-hidden shadow-[var(--shadow-float)] aegora-fade-in-up">
            <div className="relative aspect-[16/9]">
              <img src={activeDestination.image} alt={activeDestination.name} className="w-full h-full object-cover" />
              <button
                type="button"
                aria-label={isEn ? 'Close destination details' : 'Tutup detail destinasi'}
                onClick={() => setActiveDestination(null)}
                className="absolute top-4 right-4 w-11 h-11 rounded-full bg-[var(--surface)]/95 text-[var(--text)] flex items-center justify-center shadow-md"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--bronze)]">
                    {activeDestination.country} · {isEn ? activeDestination.durationEn : activeDestination.durationId}
                  </span>
                  <h3 className="font-serif text-3xl font-semibold text-[var(--text)]">{activeDestination.name}</h3>
                </div>
                <span className="font-serif text-xl font-semibold text-[var(--text)]">{activeDestination.price}</span>
              </div>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                {isEn ? activeDestination.descriptionEn : activeDestination.descriptionId}
              </p>
              <div className="flex flex-wrap gap-2">
                {(isEn ? activeDestination.highlightsEn : activeDestination.highlightsId).map((h) => (
                  <span
                    key={h}
                    className="px-3 py-1.5 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-xs font-medium text-[var(--text)]"
                  >
                    {h}
                  </span>
                ))}
              </div>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href={`/chat?new=1&prompt=${encodeURIComponent(
                    isEn
                      ? `I would like to book a stay or journey to ${activeDestination.name} for ${travelers} travelers (${checkIn} to ${checkOut})`
                      : `Saya ingin memesan kamar atau paket perjalanan ke ${activeDestination.name} untuk ${travelers} tamu (${checkIn} s/d ${checkOut})`
                  )}`}
                  className="flex-1 h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
                >
                  <span>{isEn ? 'Book via AI Concierge' : 'Pesan via AI Concierge'}</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Video Guide / Stories Modal */}
      {videoModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[rgba(38,35,29,0.55)] backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-[var(--surface)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-float)] space-y-4 aegora-fade-in-up">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                  {videoModalOpen === 'guide'
                    ? isEn
                      ? 'CONCIERGE GUIDE'
                      : 'PANDUAN CONCIERGE'
                    : isEn
                      ? 'TRAVELER STORIES'
                      : 'KISAH TAMU'}
                </p>
                <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                  {videoModalOpen === 'guide'
                    ? isEn
                      ? 'How Aegora Journeys Work'
                      : 'Cara Kerja Layanan Aegora'
                    : isEn
                      ? 'Real Places. Real Stories.'
                      : 'Tempat Nyata. Kisah Nyata.'}
                </h3>
              </div>
              <button
                type="button"
                aria-label={isEn ? 'Close guide' : 'Tutup panduan'}
                onClick={() => setVideoModalOpen(null)}
                className="w-11 h-11 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text)]"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
            <div className="relative aspect-[16/9] rounded-[var(--r-md)] overflow-hidden bg-[var(--ink)]">
              <img
                src={
                  videoModalOpen === 'guide'
                    ? 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80'
                    : 'https://images.unsplash.com/photo-1540202404-a2f29016b523?auto=format&fit=crop&w=1200&q=80'
                }
                alt={isEn ? 'Golden hour coastal resort walkthrough' : 'Cuplikan resor tebing pesisir saat senja'}
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex flex-col justify-end p-6 text-[var(--text-inverse)] space-y-1">
                <p className="text-sm font-medium">
                  {isEn
                    ? '[Caption] Experience instant cliffside reservations, real-time AI voice calls, and integrated room folio service 24/7.'
                    : '[Teks] Nikmati reservasi tebing laut instan, panggilan suara AI real-time, dan layanan folio kamar terintegrasi 24/7.'}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <Link
                href="/chat"
                className="h-12 px-6 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2"
              >
                <span>{isEn ? 'Try Live Concierge Now' : 'Coba Live Concierge Sekarang'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
