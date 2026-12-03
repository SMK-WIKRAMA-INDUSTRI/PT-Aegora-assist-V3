'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Heart,
  MessageSquare,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';

interface ScenarioItem {
  id: string;
  label: string;
  guestPrompt: string;
  badgeText: string;
  badgeClass: string;
  aiReply: string;
  chatPrompt: string;
}

const SCENARIOS: ScenarioItem[] = [
  {
    id: 'hk',
    label: 'Housekeeping',
    guestPrompt: 'Minta 2 handuk tambahan dan sikat gigi ke kamar 304 ya.',
    badgeText: 'TIKET HOUSEKEEPING #HK-9821',
    badgeClass: 'text-[#571724]',
    aiReply:
      'Permintaan Anda telah masuk ke sistem. Petugas room attendant akan mengantarkan ke Kamar 304 dalam estimasi 10–15 menit.',
    chatPrompt: 'Minta tambahan 2 handuk dan sikat gigi ke kamar 304',
  },
  {
    id: 'fnb',
    label: 'F&B Folio',
    guestPrompt: 'Pesan 1 Aegora Truffle Nasi Goreng ke kamar 408 dong.',
    badgeText: 'FOLIO ORDER #ORD-712A',
    badgeClass: 'text-emerald-800',
    aiReply:
      'Pesanan dari The Verandah Restaurant dikonfirmasi untuk Kamar 408. Tagihan IDR 185.000++ otomatis dicatat ke Folio Kamar Anda.',
    chatPrompt: 'Saya ingin memesan Aegora Truffle Nasi Goreng ke kamar 408',
  },
  {
    id: 'upsell',
    label: 'Upselling',
    guestPrompt: 'Besok ulang tahun istri saya, ada rekomendasi?',
    badgeText: 'PROACTIVE UPSELLING',
    badgeClass: 'text-amber-800',
    aiReply:
      'Selamat ulang tahun untuk istri Anda! Kami memiliki Paket Dekorasi Mawar Romantis & Artisanal Cake (IDR 350.000) atau Upgrade Executive Club Suite (Diskon 30%).',
    chatPrompt: 'Besok ulang tahun pasangan saya, paket kejutan apa yang tersedia?',
  },
  {
    id: 'urgent',
    label: 'Eskalasi',
    guestPrompt: 'AC di kamar 215 tidak dingin dan agak berisik.',
    badgeText: 'ESKALASI DUTY MANAGER',
    badgeClass: 'text-rose-700',
    aiReply:
      'Kami mohon maaf atas ketidaknyamanannya. Keluhan Kamar 215 langsung dieskalasikan ke Duty Manager & Tim Engineering sebagai prioritas utama.',
    chatPrompt: 'AC di kamar saya tidak dingin dan berisik, mohon dibantu',
  },
];

function simulateQuickReply(input: string): { badgeText: string; badgeClass: string; aiReply: string } {
  const lower = input.toLowerCase();
  if (/(handuk|bantal|sikat|sabun|air|housekeeping)/.test(lower)) {
    return {
      badgeText: 'SIMULASI TIKET HOUSEKEEPING',
      badgeClass: 'text-[#571724]',
      aiReply:
        'Permintaan perlengkapan kamar Anda siap diproses instan dan langsung diteruskan ke tim Housekeeping (estimasi 10–15 menit).',
    };
  }
  if (/(makan|nasi|kopi|wagyu|spa|pijat|massage)/.test(lower)) {
    return {
      badgeText: 'SIMULASI FOLIO ORDER',
      badgeClass: 'text-emerald-800',
      aiReply:
        'Pesanan layanan hotel Anda dapat langsung dijadwalkan dan tagihannya tercatat otomatis ke Folio Kamar saat check-out.',
    };
  }
  if (/(kamar|booking|pesan|suite|deluxe|harga|tarif)/.test(lower)) {
    return {
      badgeText: 'SIMULASI RESERVASI KAMAR',
      badgeClass: 'text-[#571724]',
      aiReply:
        'Tersedia Deluxe King/Twin (mulai IDR 1.250.000++/malam) dan Executive Club Suite (mulai IDR 2.450.000++/malam). Klik tombol di bawah untuk membuka formulir reservasi.',
    };
  }
  return {
    badgeText: 'AEGORA ASSIST LIVE PREVIEW',
    badgeClass: 'text-[#571724]',
    aiReply:
      'Terima kasih! Pertanyaan Anda siap dijawab oleh AI Concierge Aegora secara real-time di halaman Live Chat lengkap.',
  };
}

export function HeroConciergeSimulator() {
  const [selectedId, setSelectedId] = useState<string>('hk');
  const [customInput, setCustomInput] = useState('');
  const [customResult, setCustomResult] = useState<{
    guestPrompt: string;
    badgeText: string;
    badgeClass: string;
    aiReply: string;
  } | null>(null);
  const [isTyping, setIsTyping] = useState(false);

  const activeScenario = SCENARIOS.find((s) => s.id === selectedId) || SCENARIOS[0];

  const handleSelectScenario = (id: string) => {
    setSelectedId(id);
    setCustomResult(null);
    setIsTyping(true);
    setTimeout(() => setIsTyping(false), 320);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    setIsTyping(true);
    setCustomInput('');
    setTimeout(() => {
      const sim = simulateQuickReply(trimmed);
      setCustomResult({ guestPrompt: trimmed, ...sim });
      setIsTyping(false);
    }, 450);
  };

  const displayGuest = customResult ? customResult.guestPrompt : activeScenario.guestPrompt;
  const displayBadge = customResult ? customResult.badgeText : activeScenario.badgeText;
  const displayBadgeClass = customResult ? customResult.badgeClass : activeScenario.badgeClass;
  const displayReply = customResult ? customResult.aiReply : activeScenario.aiReply;
  const targetPrompt = customResult ? customResult.guestPrompt : activeScenario.chatPrompt;

  return (
    <div className="relative bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
      <div className="flex items-center justify-between border-b border-[#EFE5D3] pb-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl overflow-hidden bg-[#350711]">
            <img src="/images/aegora-logo.jpg" alt="Aegora" className="w-full h-full object-cover" />
          </div>
          <div>
            <h3 className="font-bold text-xs text-[#3B121C]">Simulasi Interaktif AI Concierge</h3>
            <p className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Coba Klik Skenario atau Ketik Pesan
            </p>
          </div>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#F2E8D4] text-[#571724] font-bold">
          Live Preview
        </span>
      </div>

      {/* Scenario Switcher Pills */}
      <div className="flex flex-wrap gap-1.5">
        {SCENARIOS.map((s) => {
          const active = !customResult && selectedId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSelectScenario(s.id)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition border ${
                active
                  ? 'bg-[#571724] text-amber-100 border-[#571724] shadow-xs'
                  : 'bg-[#FAF5E8] text-[#571724] border-[#DFCFA8] hover:bg-[#F2E8D3]'
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-3 text-xs min-h-[168px]">
        <div className="flex justify-end aegora-fade-in-up">
          <div className="bg-[#F4ECE0] border border-[#DFCFA8] rounded-2xl rounded-tr-xs px-4 py-2.5 max-w-[85%] text-stone-800">
            {displayGuest}
          </div>
        </div>

        <div className="flex items-start gap-2.5 aegora-fade-in-up">
          <div className="w-7 h-7 rounded-lg overflow-hidden bg-[#350711] shrink-0 mt-0.5">
            <img src="/images/aegora-logo.jpg" alt="Aegora" className="w-full h-full object-cover" />
          </div>
          {isTyping ? (
            <div className="bg-[#FAF5E8] border border-[#E8DFC9] rounded-2xl rounded-tl-xs px-4 py-3 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#571724] animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#571724] animate-bounce [animation-delay:0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#571724] animate-bounce [animation-delay:0.3s]" />
            </div>
          ) : (
            <div className="bg-[#FAF5E8] border border-[#E8DFC9] rounded-2xl rounded-tl-xs p-3.5 space-y-2 text-stone-700 shadow-2xs flex-1">
              <div className={`flex items-center justify-between text-[10px] font-bold ${displayBadgeClass}`}>
                <span className="inline-flex items-center gap-1.5">
                  {selectedId === 'urgent' && !customResult ? (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  ) : selectedId === 'upsell' && !customResult ? (
                    <Sparkles className="w-3.5 h-3.5" />
                  ) : (
                    <ClipboardCheck className="w-3.5 h-3.5" />
                  )}
                  <span>{displayBadge}</span>
                </span>
                <span className="text-emerald-700 font-semibold">Respon &lt; 2 dtk</span>
              </div>
              <p className="text-[11px] leading-relaxed">{displayReply}</p>
            </div>
          )}
        </div>
      </div>

      {/* Quick Test Input */}
      <form onSubmit={handleCustomSubmit} className="flex items-center gap-2 pt-1">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          placeholder="Coba ketik: Minta bantal ke kamar 202..."
          className="flex-1 px-3 py-2 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8] text-xs text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#571724]"
        />
        <button
          type="submit"
          aria-label="Kirim simulasi"
          className="p-2 rounded-xl bg-[#EFE5D3] text-[#571724] hover:bg-[#E4D5BB] transition"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>

      <div>
        <Link
          href={`/chat?new=1&prompt=${encodeURIComponent(targetPrompt)}`}
          scroll={false}
          className="w-full block text-center py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition shadow-xs"
        >
          Lanjutkan di Percakapan Tamu Live &rarr;
        </Link>
      </div>
    </div>
  );
}

interface RoomOption {
  id: 'deluxe' | 'suite';
  name: string;
  shortTitle: string;
  size: string;
  pricePerNight: number;
  image: string;
  highlights: string;
  description: string;
  facilities: string[];
}

const ROOM_OPTIONS: RoomOption[] = [
  {
    id: 'deluxe',
    name: 'Deluxe King Room',
    shortTitle: 'Deluxe King / Twin Room (36 m²)',
    size: '36 m² • Maks. 2 Tamu',
    pricePerNight: 1250000,
    image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
    highlights: 'Pemandangan Kota • Tempat Tidur King Koil • Walk-in Rain Shower',
    description:
      'Dirancang untuk kenyamanan istirahat maksimal, dilengkapi Smart TV 55", koneksi Wi-Fi berkecepatan tinggi, dan complimentary amenities artisanal.',
    facilities: ['Smart TV 55" Netflix Ready', 'Walk-in Rain Shower', 'Wi-Fi 5G Gratis', 'Artisanal Bath Amenities'],
  },
  {
    id: 'suite',
    name: 'Executive Club Suite',
    shortTitle: 'Executive Club Suite (58 m²)',
    size: '58 m² • Maks. 3 Tamu',
    pricePerNight: 2450000,
    image: 'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=800&q=80',
    highlights: 'Akses Club Lounge Lt. 21 • Bathtub Marmer • Mesin Kopi Nespresso',
    description:
      'Kemewahan tanpa kompromi dengan sajian Evening Cocktails & Canapés gratis di Club Lounge, ruang tamu terpisah, dan layanan personal concierge prioritas.',
    facilities: ['Akses Club Lounge Lt. 21', 'Bathtub Marmer Mewah', 'Mesin Kopi Nespresso', 'Ruang Tamu Terpisah'],
  },
];

export function InteractiveRoomShowcase() {
  const [selectedRoomId, setSelectedRoomId] = useState<'deluxe' | 'suite'>('deluxe');
  const [nights, setNights] = useState(2);
  const [expandedFacilities, setExpandedFacilities] = useState<Record<string, boolean>>({});

  const selectedRoom = ROOM_OPTIONS.find((r) => r.id === selectedRoomId) || ROOM_OPTIONS[0];
  const subtotal = selectedRoom.pricePerNight * nights;
  const tax = Math.round(subtotal * 0.21);
  const total = subtotal + tax;

  const formatIdr = (v: number) => 'IDR ' + v.toLocaleString('id-ID');

  return (
    <div className="space-y-8">
      {/* Live Stay Estimator Bar */}
      <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-5 sm:p-6 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-4 space-y-1">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#7C2436]">
            <Calendar className="w-3.5 h-3.5" />
            Kalkulator Estimasi Menginap
          </span>
          <h3 className="font-serif text-lg font-bold text-[#3B121C]">{selectedRoom.name}</h3>
          <p className="text-xs text-stone-500">Pilih durasi malam dan bandingkan tipe kamar di bawah</p>
        </div>

        <div className="lg:col-span-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-[#FAF5E8] border border-[#DFCFA8] rounded-2xl px-3 py-2">
            <span className="text-xs font-semibold text-stone-600">Durasi:</span>
            <button
              type="button"
              onClick={() => setNights((n) => Math.max(1, n - 1))}
              aria-label="Kurangi malam"
              className="w-7 h-7 rounded-lg bg-[#EFE5D3] text-[#571724] flex items-center justify-center hover:bg-[#E4D5BB] transition"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-bold text-[#3B121C] min-w-[54px] text-center">{nights} Malam</span>
            <button
              type="button"
              onClick={() => setNights((n) => Math.min(14, n + 1))}
              aria-label="Tambah malam"
              className="w-7 h-7 rounded-lg bg-[#EFE5D3] text-[#571724] flex items-center justify-center hover:bg-[#E4D5BB] transition"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center justify-between gap-3 bg-[#FAF5E8] border border-[#EFE5D3] rounded-2xl p-3.5">
          <div>
            <p className="text-[11px] text-stone-500">Estimasi Total (+21% Pajak &amp; Layanan)</p>
            <p className="font-serif text-lg font-bold text-[#571724]">{formatIdr(total)}</p>
          </div>
          <Link
            href={`/chat?new=1&prompt=${encodeURIComponent(
              `Saya ingin memesan ${selectedRoom.name} untuk ${nights} malam`
            )}`}
            scroll={false}
            className="px-4 py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition text-center shrink-0"
          >
            Pesan Sekarang &rarr;
          </Link>
        </div>
      </div>

      {/* Room Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {ROOM_OPTIONS.map((room) => {
          const isSelected = room.id === selectedRoomId;
          const isExpanded = Boolean(expandedFacilities[room.id]);

          return (
            <div
              key={room.id}
              onClick={() => setSelectedRoomId(room.id)}
              className={`bg-[#FBF8F1] rounded-3xl overflow-hidden transition cursor-pointer border-2 ${
                isSelected
                  ? 'border-[#571724] shadow-lg'
                  : 'border-[#E7DDC5] shadow-xs hover:shadow-md hover:border-[#CBB68E]'
              }`}
            >
              <div className="h-64 bg-stone-800 relative overflow-hidden">
                <img
                  src={room.image}
                  alt={room.name}
                  className="w-full h-full object-cover opacity-90 hover:scale-105 transition duration-500"
                />
                <span className="absolute top-4 right-4 bg-[#571724] text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-sm">
                  Mulai {formatIdr(room.pricePerNight)}++ / malam
                </span>
                {isSelected && (
                  <span className="absolute top-4 left-4 bg-emerald-700 text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-sm inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Dipilih di Kalkulator
                  </span>
                )}
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-xl font-bold text-[#3B121C]">{room.shortTitle}</h3>
                  </div>
                  <p className="text-xs text-stone-500 mt-1">{room.highlights}</p>
                </div>

                <p className="text-xs text-stone-600 leading-relaxed">{room.description}</p>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedFacilities((prev) => ({ ...prev, [room.id]: !prev[room.id] }));
                  }}
                  className="text-xs font-bold text-[#571724] hover:underline"
                >
                  {isExpanded ? 'Sembunyikan Detail Fasilitas ▲' : 'Lihat Detail Fasilitas Kamar ▼'}
                </button>

                {isExpanded && (
                  <div className="grid grid-cols-2 gap-2 pt-1 aegora-fade-in-up">
                    {room.facilities.map((fac) => (
                      <div
                        key={fac}
                        className="flex items-center gap-1.5 text-[11px] text-stone-700 bg-[#FAF5E8] border border-[#EFE5D3] rounded-xl px-2.5 py-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>{fac}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2.5 pt-1">
                  <Link
                    href={`/chat?new=1&prompt=${encodeURIComponent(
                      `Saya ingin memesan ${room.name} untuk ${nights} malam`
                    )}`}
                    scroll={false}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 text-center py-2.5 rounded-xl bg-[#571724] text-white text-xs font-semibold hover:bg-[#450F1B] transition"
                  >
                    Pesan {room.id === 'suite' ? 'Suite' : 'Kamar'} Ini via Chat
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface CatalogItem {
  id: string;
  category: 'fnb' | 'spa';
  title: string;
  subtitle: string;
  price: number;
}

const DINING_ITEMS: CatalogItem[] = [
  { id: 'nasgor', category: 'fnb', title: 'Aegora Truffle Nasi Goreng', subtitle: 'Wagyu skewer, telur omega, acar', price: 185000 },
  { id: 'wagyu', category: 'fnb', title: 'Wagyu Ribeye MB7+', subtitle: 'Truffle mash, red wine jus', price: 640000 },
  { id: 'hightea', category: 'fnb', title: 'Artisanal High Tea Set', subtitle: 'Scones, pastry, TWG selection', price: 290000 },
];

const SPA_ITEMS: CatalogItem[] = [
  { id: 'balinese', category: 'spa', title: 'Royal Balinese Massage', subtitle: 'Durasi 90 Menit • Full Body', price: 750000 },
  { id: 'lulur', category: 'spa', title: 'Javanese Lulur Ritual', subtitle: 'Durasi 120 Menit • Scrub & Bath', price: 950000 },
  { id: 'couples', category: 'spa', title: 'Couples Serenity Retreat', subtitle: 'Durasi 90 Menit • 2 Tamu', price: 1450000 },
];

export function InteractiveDiningAndSpa() {
  const [selectedItems, setSelectedItems] = useState<CatalogItem[]>([]);

  const toggleItem = (item: CatalogItem) => {
    setSelectedItems((prev) =>
      prev.some((x) => x.id === item.id) ? prev.filter((x) => x.id !== item.id) : [...prev, item]
    );
  };

  const totalFolio = selectedItems.reduce((sum, item) => sum + item.price, 0);
  const orderPrompt =
    selectedItems.length > 0
      ? `Saya ingin memesan layanan berikut ke kamar saya (masuk Folio): ${selectedItems
          .map((i) => i.title)
          .join(', ')}`
      : '';

  return (
    <div className="space-y-8">
      {/* Live Folio Basket Bar when items selected */}
      {selectedItems.length > 0 && (
        <div className="bg-[#3B0A14] text-amber-50 rounded-3xl p-4 sm:p-5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 aegora-fade-in-up">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#571724] border border-amber-300/30 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 text-amber-200" />
            </div>
            <div>
              <p className="text-xs font-bold text-amber-200">
                Preview Pesanan Folio ({selectedItems.length} item dipilih)
              </p>
              <p className="text-xs text-amber-50/90 mt-0.5">
                {selectedItems.map((i) => i.title).join(' • ')} —{' '}
                <strong className="text-amber-200">Estimasi IDR {totalFolio.toLocaleString('id-ID')}++</strong>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedItems([])}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset
            </button>
            <Link
              href={`/chat?new=1&prompt=${encodeURIComponent(orderPrompt)}`}
              scroll={false}
              className="px-4 py-2 rounded-xl bg-amber-200 text-[#3B0A14] text-xs font-bold hover:bg-amber-100 transition"
            >
              Pesan ke Kamar via Chat &rarr;
            </Link>
          </div>
        </div>
      )}

      {/* The Verandah Restaurant */}
      <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 h-64 lg:h-auto bg-stone-900 relative overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80"
            alt="The Verandah Restaurant"
            className="w-full h-full object-cover opacity-90"
          />
          <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#3B0A14]/90 text-amber-200 text-[11px] font-bold border border-amber-300/30">
            Lantai Lobby • 06:00 – 23:00 WIB
          </span>
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#3B0A14] text-amber-200 flex items-center justify-center shrink-0">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-2xl font-bold text-[#3B121C]">The Verandah Restaurant</h3>
                <p className="text-xs text-stone-500">Klik menu di bawah untuk menambahkan ke estimasi pesanan kamar</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Menyajikan perpaduan cita rasa Nusantara modern dan hidangan kontinental premium yang diracik oleh Executive Chef kami menggunakan bahan organik pilihan.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {DINING_ITEMS.map((item) => {
                const picked = selectedItems.some((x) => x.id === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleItem(item)}
                    className={`text-left rounded-2xl p-3.5 border transition ${
                      picked
                        ? 'bg-[#571724] text-white border-[#571724] shadow-md'
                        : 'bg-[#FAF5E8] border-[#E5DAC4] hover:border-[#571724]/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-xs font-bold ${picked ? 'text-white' : 'text-[#3B121C]'}`}>{item.title}</p>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] ${
                          picked ? 'bg-amber-200 text-[#3B0A14]' : 'bg-[#EFE5D3] text-[#571724]'
                        }`}
                      >
                        {picked ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                      </span>
                    </div>
                    <p className={`text-[11px] mt-0.5 ${picked ? 'text-amber-100/80' : 'text-stone-500'}`}>
                      {item.subtitle}
                    </p>
                    <p className={`text-xs font-bold mt-2 ${picked ? 'text-amber-200' : 'text-[#571724]'}`}>
                      IDR {item.price.toLocaleString('id-ID')}++
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE5D3]">
            <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Tagihan otomatis masuk ke Folio Kamar
            </span>
            <Link
              href={
                selectedItems.some((x) => x.category === 'fnb')
                  ? `/chat?new=1&prompt=${encodeURIComponent(
                      `Saya ingin memesan ${selectedItems
                        .filter((x) => x.category === 'fnb')
                        .map((x) => x.title)
                        .join(', ')} dari The Verandah ke kamar saya`
                    )}`
                  : '/chat?new=1&prompt=Saya%20ingin%20memesan%20makanan%20dari%20The%20Verandah%20Restaurant%20ke%20kamar%20saya'
              }
              scroll={false}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition shadow-xs"
            >
              <span>Pesan Menu ke Kamar</span>
              <span>&rarr;</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Aegora Spa & Wellness */}
      <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 h-64 lg:h-auto bg-stone-900 relative overflow-hidden lg:order-2">
          <img
            src="https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80"
            alt="Aegora Spa & Wellness"
            className="w-full h-full object-cover opacity-90"
          />
          <span className="absolute top-4 right-4 px-3 py-1 rounded-full bg-[#3B0A14]/90 text-amber-200 text-[11px] font-bold border border-amber-300/30">
            Lantai 5 • 09:00 – 22:00 WIB
          </span>
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6 lg:order-1">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#3B0A14] text-amber-200 flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-2xl font-bold text-[#3B121C]">Aegora Spa &amp; Wellness</h3>
                <p className="text-xs text-stone-500">Klik paket perawatan untuk memilih jadwal reservasi spa</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Pulihkan energi Anda dengan terapi pijat tradisional Nusantara, minyak esensial organik, serta ruang perawatan privat yang tenang dan eksklusif.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {SPA_ITEMS.map((item) => {
                const picked = selectedItems.some((x) => x.id === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleItem(item)}
                    className={`text-left rounded-2xl p-3.5 border transition ${
                      picked
                        ? 'bg-[#571724] text-white border-[#571724] shadow-md'
                        : 'bg-[#FAF5E8] border-[#E5DAC4] hover:border-[#571724]/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-xs font-bold ${picked ? 'text-white' : 'text-[#3B121C]'}`}>{item.title}</p>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] ${
                          picked ? 'bg-amber-200 text-[#3B0A14]' : 'bg-[#EFE5D3] text-[#571724]'
                        }`}
                      >
                        {picked ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                      </span>
                    </div>
                    <p className={`text-[11px] mt-0.5 ${picked ? 'text-amber-100/80' : 'text-stone-500'}`}>
                      {item.subtitle}
                    </p>
                    <p className={`text-xs font-bold mt-2 ${picked ? 'text-amber-200' : 'text-[#571724]'}`}>
                      IDR {item.price.toLocaleString('id-ID')}++
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE5D3]">
            <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Konfirmasi jadwal langsung &amp; Folio Billing
            </span>
            <Link
              href={
                selectedItems.some((x) => x.category === 'spa')
                  ? `/chat?new=1&prompt=${encodeURIComponent(
                      `Saya ingin reservasi jadwal Aegora Spa: ${selectedItems
                        .filter((x) => x.category === 'spa')
                        .map((x) => x.title)
                        .join(', ')}`
                    )}`
                  : '/chat?new=1&prompt=Saya%20ingin%20reservasi%20jadwal%20Aegora%20Spa%20Royal%20Balinese%20Massage'
              }
              scroll={false}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition shadow-xs"
            >
              <span>Reservasi Jadwal Spa</span>
              <span>&rarr;</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FloatingConciergeBubble() {
  const [open, setOpen] = useState(false);

  const quickActions = [
    { label: 'Pesan Kamar Hotel', prompt: 'Saya ingin memesan kamar hotel', icon: Calendar },
    { label: 'Minta Handuk / Amenities', prompt: 'Minta 2 handuk tambahan ke kamar saya', icon: Bell },
    { label: 'Pesan Makanan / Spa', prompt: 'Saya ingin memesan menu The Verandah ke kamar', icon: Utensils },
  ];

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <div className="w-72 bg-[#FBF8F1] border border-[#DFCFA8] rounded-3xl p-4 shadow-2xl space-y-3 aegora-fade-in-up">
          <div className="flex items-center justify-between border-b border-[#EFE5D3] pb-2.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg overflow-hidden bg-[#350711]">
                <img src="/images/aegora-logo.jpg" alt="Aegora" className="w-full h-full object-cover" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#3B121C]">Aegora Quick Concierge</p>
                <p className="text-[10px] text-emerald-700 font-semibold">Online 24/7</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Tutup quick concierge"
              onClick={() => setOpen(false)}
              className="p-1 text-stone-400 hover:text-stone-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.label}
                  href={`/chat?new=1&prompt=${encodeURIComponent(act.prompt)}`}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#FAF5E8] border border-[#E8DFC9] hover:border-[#571724] text-xs font-semibold text-[#3B121C] transition"
                >
                  <Icon className="w-3.5 h-3.5 text-[#571724] shrink-0" />
                  <span>{act.label}</span>
                </Link>
              );
            })}
          </div>

          <Link
            href="/chat"
            className="block text-center py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition"
          >
            Buka Live Chat &amp; Voice Call &rarr;
          </Link>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#571724] text-white shadow-xl hover:bg-[#440F1B] transition active:scale-95 text-xs font-bold border border-amber-300/30"
      >
        <MessageSquare className="w-4 h-4 text-amber-200" />
        <span>{open ? 'Tutup Bantuan' : 'Butuh Bantuan Concierge?'}</span>
      </button>
    </div>
  );
}
