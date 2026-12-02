import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Heart,
  MessageCircle,
  MessageSquare,
  Plane,
  Sparkles,
  Utensils,
  Waves,
} from 'lucide-react';
import PublicNavbar from '@/components/PublicNavbar';
import PublicFooter from '@/components/PublicFooter';

export default function LandingPage() {
  const features = [
    {
      icon: Bell,
      title: 'Permintaan Fasilitas Instan',
      desc: 'Tamu cukup mengetik "Minta 2 handuk dan sikat gigi ke kamar 304", chatbot otomatis mencatat nomor kamar dan meneruskan tiket ke dashboard staf housekeeping.',
    },
    {
      icon: Utensils,
      title: 'Pemesanan F&B & Spa (Folio Billing)',
      desc: 'Tamu memesan hidangan restoran The Verandah atau reservasi sesi Aegora Spa langsung di chat, dengan tagihan otomatis dicatat ke tagihan kamar (folio) saat check-out.',
    },
    {
      icon: MessageCircle,
      title: 'Adaptasi Gaya Bahasa (Persona)',
      desc: 'Pemilik hotel dapat memilih kepribadian AI: gaya santai & hangat Bali Resort ("Halo Kak...") atau formal & ringkas Jakarta Luxury Business dari panel kontrol.',
    },
    {
      icon: AlertTriangle,
      title: 'Deteksi Emosi & Komplain Darurat',
      desc: 'Jika mendeteksi komplain berat ("AC bocor dan berisik"), AI berhenti dari template biasa, meminta maaf empatik, dan otomatis mengeskalasikan ke Duty Manager.',
    },
    {
      icon: Sparkles,
      title: 'Proactive Upselling',
      desc: 'Mendeteksi momen perayaan ulang tahun atau honeymoon untuk menawarkan dekorasi bunga mawar atau upgrade ke Executive Suite dengan harga khusus.',
    },
    {
      icon: FileText,
      title: 'Form Booking & Upload PDF',
      desc: 'Menyediakan formulir pemesanan kamar yang rapi di dalam obrolan, menerbitkan bukti booking, dan mendukung upload file PDF tiket/voucher tamu.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF5E8]">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="relative pt-12 pb-20 px-4 sm:px-8 overflow-hidden">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F5EAD4] border border-[#DFCFA8] text-[#571724] text-xs font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-amber-700" />
              <span>AI HOTEL CONCIERGE &amp; CS AGENT GENERASI TERBARU</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold text-[#3B121C] leading-[1.15] tracking-tight">
              Keramahan Bintang Lima, <br className="hidden sm:inline" />
              <span className="italic font-normal text-[#6E1C2E]">Terhubung Cerdas 24/7.</span>
            </h1>

            <p className="text-sm sm:text-base text-stone-600 leading-relaxed max-w-2xl">
              Tingkatkan pengalaman menginap tamu Anda dengan asisten virtual pribadi. Menerima pesanan F&amp;B langsung masuk tagihan kamar, meneruskan tiket fasilitas housekeeping instan, menangani eskalasi komplain secara empatik, dan meningkatkan omzet dengan <em>proactive upselling</em>.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/chat"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#571724] text-white hover:bg-[#430F1A] font-semibold text-sm shadow-lg transition active:scale-95"
              >
                <MessageSquare className="w-4 h-4 text-amber-200" />
                <span>Buka Percakapan Tamu</span>
                <span className="text-amber-300">&rarr;</span>
              </Link>
              <a
                href="#fitur"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-[#FAF5E8] border border-[#DFCFA8] hover:bg-[#F2E8D3] font-semibold text-sm text-[#4A1521] transition"
              >
                <span>Pelajari Fitur Unik</span>
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-[#E8DFC9]">
              <div>
                <div className="font-serif text-2xl sm:text-3xl font-bold text-[#571724]">&lt; 2 Detik</div>
                <p className="text-xs text-stone-500 mt-0.5">Respon AI Instan</p>
              </div>
              <div>
                <div className="font-serif text-2xl sm:text-3xl font-bold text-[#571724]">100%</div>
                <p className="text-xs text-stone-500 mt-0.5">Tiket Terdistribusi ke Staff</p>
              </div>
              <div>
                <div className="font-serif text-2xl sm:text-3xl font-bold text-[#571724]">+38%</div>
                <p className="text-xs text-stone-500 mt-0.5">Upselling F&amp;B &amp; Spa</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <div className="relative bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFE5D3] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl overflow-hidden bg-[#350711]">
                    <img src="/images/aegora-logo.jpg" alt="Aegora" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-[#3B121C]">Simulasi AI Concierge</h3>
                    <p className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Siaga Melayani
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#F2E8D4] text-[#571724] font-bold">
                  Lantai 304
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex justify-end">
                  <div className="bg-[#F4ECE0] border border-[#DFCFA8] rounded-2xl rounded-tr-xs px-4 py-2.5 max-w-[85%] text-stone-800">
                    Minta 2 handuk tambahan dan sikat gigi ke kamar 304 ya.
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg overflow-hidden bg-[#350711] shrink-0 mt-0.5">
                    <img src="/images/aegora-logo.jpg" alt="Aegora" className="w-full h-full object-cover" />
                  </div>
                  <div className="bg-[#FAF5E8] border border-[#E8DFC9] rounded-2xl rounded-tl-xs p-3.5 space-y-2 text-stone-700 shadow-2xs">
                    <div className="flex items-center justify-between text-[10px] font-bold text-[#571724]">
                      <span className="inline-flex items-center gap-1.5">
                        <ClipboardCheck className="w-3.5 h-3.5 text-[#571724]" />
                        <span>TIKET HOUSEKEEPING #HK-9821</span>
                      </span>
                      <span className="text-emerald-700 font-semibold">Terkirim ke Staff</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Permintaan Anda telah masuk ke sistem. Petugas <em>room attendant</em> akan mengantarkan ke{' '}
                      <strong>Kamar 304</strong> dalam estimasi <strong>10–15 menit</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <div className="bg-[#F4ECE0] border border-[#DFCFA8] rounded-2xl rounded-tr-xs px-4 py-2.5 max-w-[85%] text-stone-800">
                    Besok ulang tahun istri saya, ada rekomendasi?
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg overflow-hidden bg-[#350711] shrink-0 mt-0.5">
                    <img src="/images/aegora-logo.jpg" alt="Aegora" className="w-full h-full object-cover" />
                  </div>
                  <div className="bg-[#FAF5E8] border border-[#E8DFC9] rounded-2xl rounded-tl-xs p-3.5 space-y-2 text-stone-700 shadow-2xs">
                    <div className="text-[10px] font-bold text-amber-800 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                      <span>PROACTIVE UPSELLING</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Selamat ulang tahun untuk istri Anda! Kami memiliki{' '}
                      <strong>Paket Dekorasi Mawar Romantis &amp; Artisanal Cake</strong> (Rp350.000) atau{' '}
                      <strong>Upgrade Executive Club Suite (Diskon 30%)</strong>. Mau kami siapkan kejutan ini?
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  href="/chat"
                  className="w-full block text-center py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition shadow-xs"
                >
                  Buka Percakapan Lengkap Tamu &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Fitur Unik Section */}
      <section id="fitur" className="scroll-mt-24 py-16 bg-[#F6F0E2] border-y border-[#E8DEC7] px-4 sm:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#7C2436]">KEUNGGULAN KOMPETITIF</span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#3B121C]">
              6 Fitur Khusus Berbasis Kebutuhan Industri Perhotelan
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Dirancang bukan sekadar bot FAQ umum, melainkan asisten operasional hotel yang terintegrasi langsung dengan PMS dan staf hotel.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="bg-[#FAF5E8] border border-[#E5DAC4] rounded-3xl p-6 shadow-xs space-y-3 hover:shadow-md transition"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#3B0A14] text-amber-200 flex items-center justify-center shadow-xs">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-serif font-bold text-lg text-[#3B121C]">{f.title}</h3>
                  <p className="text-xs text-stone-600 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Koleksi Kamar Section */}
      <section id="kamar" className="scroll-mt-24 py-16 px-4 sm:px-8 max-w-7xl mx-auto space-y-10 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#7C2436]">AKOMODASI TERBAIK</span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#3B121C]">Pilihan Tipe Kamar &amp; Suite</h2>
          </div>
          <Link href="/chat" className="text-xs font-bold text-[#571724] hover:underline flex items-center gap-1">
            <span>Tanya Ketersediaan di Chat</span> &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-[#FBF8F1] border border-[#E7DDC5] rounded-3xl overflow-hidden shadow-xs hover:shadow-md transition">
            <div className="h-64 bg-stone-800 relative overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80"
                alt="Deluxe Room"
                className="w-full h-full object-cover opacity-90 hover:scale-105 transition duration-500"
              />
              <span className="absolute top-4 right-4 bg-[#571724] text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-sm">
                Mulai IDR 1.250.000++ / malam
              </span>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#3B121C]">Deluxe King / Twin Room (36 m²)</h3>
                <p className="text-xs text-stone-500 mt-1">
                  Pemandangan Kota • Tempat Tidur King Koil • Walk-in Rain Shower
                </p>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                Dirancang untuk kenyamanan istirahat maksimal, dilengkapi Smart TV 55&quot;, koneksi Wi-Fi berkecepatan tinggi, dan complimentary amenities artisanal.
              </p>
              <Link
                href="/chat?new=1&prompt=Saya%20ingin%20memesan%20Deluxe%20King%20Room"
                scroll={false}
                className="block text-center py-2.5 rounded-xl bg-[#571724] text-white text-xs font-semibold hover:bg-[#450F1B] transition"
              >
                Pesan Kamar Ini via Chat
              </Link>
            </div>
          </div>

          <div className="bg-[#FBF8F1] border border-[#E7DDC5] rounded-3xl overflow-hidden shadow-xs hover:shadow-md transition">
            <div className="h-64 bg-stone-800 relative overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=800&q=80"
                alt="Executive Club Suite"
                className="w-full h-full object-cover opacity-90 hover:scale-105 transition duration-500"
              />
              <span className="absolute top-4 right-4 bg-[#571724] text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-sm">
                Mulai IDR 2.450.000++ / malam
              </span>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#3B121C]">Executive Club Suite (58 m²)</h3>
                <p className="text-xs text-stone-500 mt-1">
                  Akses Club Lounge Lt. 21 • Bathtub Marmer • Mesin Kopi Nespresso
                </p>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                Kemewahan tanpa kompromi dengan sajian Evening Cocktails &amp; Canapés gratis di Club Lounge, ruang tamu terpisah, dan layanan personal concierge prioritas.
              </p>
              <Link
                href="/chat?new=1&prompt=Saya%20ingin%20memesan%20Executive%20Club%20Suite"
                scroll={false}
                className="block text-center py-2.5 rounded-xl bg-[#571724] text-white text-xs font-semibold hover:bg-[#450F1B] transition"
              >
                Pesan Suite Ini via Chat
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Fasilitas & Dining Section */}
      <section id="fasilitas" className="scroll-mt-24 py-16 bg-[#F6F0E2] border-t border-[#E8DEC7] px-4 sm:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#7C2436]">
                KULINER &amp; RELAKSASI EKSKLUSIF
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#3B121C]">
                Fasilitas &amp; <span className="italic font-normal text-[#6E1C2E]">Fine Dining</span>
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                Nikmati pengalaman kuliner kelas dunia, perawatan spa holistik, hingga layanan antar-jemput privat. Seluruh pemesanan dapat dilakukan instan melalui Concierge Chat dengan tagihan langsung masuk ke <strong>Folio Kamar</strong> Anda.
              </p>
            </div>
            <Link
              href="/chat"
              className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] shadow-md transition shrink-0"
            >
              <MessageSquare className="w-4 h-4 text-amber-200" />
              <span>Pesan Layanan via Concierge Chat</span>
            </Link>
          </div>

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
                    <p className="text-xs text-stone-500">All-Day Fine Dining &amp; In-Room Artisanal Gastronomy</p>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Menyajikan perpaduan cita rasa Nusantara modern dan hidangan kontinental premium yang diracik oleh Executive Chef kami menggunakan bahan organik pilihan.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="bg-[#FAF5E8] border border-[#E5DAC4] rounded-2xl p-3.5">
                    <p className="text-xs font-bold text-[#3B121C]">Aegora Truffle Nasi Goreng</p>
                    <p className="text-[11px] text-stone-500 mt-0.5">Wagyu skewer, telur omega, acar</p>
                    <p className="text-xs font-bold text-[#571724] mt-2">IDR 185.000++</p>
                  </div>
                  <div className="bg-[#FAF5E8] border border-[#E5DAC4] rounded-2xl p-3.5">
                    <p className="text-xs font-bold text-[#3B121C]">Wagyu Ribeye MB7+</p>
                    <p className="text-[11px] text-stone-500 mt-0.5">Truffle mash, red wine jus</p>
                    <p className="text-xs font-bold text-[#571724] mt-2">IDR 640.000++</p>
                  </div>
                  <div className="bg-[#FAF5E8] border border-[#E5DAC4] rounded-2xl p-3.5">
                    <p className="text-xs font-bold text-[#3B121C]">Artisanal High Tea Set</p>
                    <p className="text-[11px] text-stone-500 mt-0.5">Scones, pastry, TWG selection</p>
                    <p className="text-xs font-bold text-[#571724] mt-2">IDR 290.000++</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE5D3]">
                <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Tagihan otomatis masuk ke Folio Kamar
                </span>
                <Link
                  href="/chat?new=1&prompt=Saya%20ingin%20memesan%20makanan%20dari%20The%20Verandah%20Restaurant%20ke%20kamar%20saya"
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
                    <p className="text-xs text-stone-500">Holistic Relaxation, Aromatherapy &amp; Private Treatment Suites</p>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Pulihkan energi Anda dengan terapi pijat tradisional Nusantara, minyak esensial organik, serta ruang perawatan privat yang tenang dan eksklusif.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="bg-[#FAF5E8] border border-[#E5DAC4] rounded-2xl p-3.5">
                    <p className="text-xs font-bold text-[#3B121C]">Royal Balinese Massage</p>
                    <p className="text-[11px] text-stone-500 mt-0.5">Durasi 90 Menit • Full Body</p>
                    <p className="text-xs font-bold text-[#571724] mt-2">IDR 750.000++</p>
                  </div>
                  <div className="bg-[#FAF5E8] border border-[#E5DAC4] rounded-2xl p-3.5">
                    <p className="text-xs font-bold text-[#3B121C]">Javanese Lulur Ritual</p>
                    <p className="text-[11px] text-stone-500 mt-0.5">Durasi 120 Menit • Scrub &amp; Bath</p>
                    <p className="text-xs font-bold text-[#571724] mt-2">IDR 950.000++</p>
                  </div>
                  <div className="bg-[#FAF5E8] border border-[#E5DAC4] rounded-2xl p-3.5">
                    <p className="text-xs font-bold text-[#3B121C]">Couples Serenity Retreat</p>
                    <p className="text-[11px] text-stone-500 mt-0.5">Durasi 90 Menit • 2 Tamu</p>
                    <p className="text-xs font-bold text-[#571724] mt-2">IDR 1.450.000++</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE5D3]">
                <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Konfirmasi jadwal langsung &amp; Folio Billing
                </span>
                <Link
                  href="/chat?new=1&prompt=Saya%20ingin%20reservasi%20jadwal%20Aegora%20Spa%20Royal%20Balinese%20Massage"
                  scroll={false}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition shadow-xs"
                >
                  <span>Reservasi Jadwal Spa</span>
                  <span>&rarr;</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Infinity Pool & Airport Transfer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl overflow-hidden shadow-sm flex flex-col justify-between">
              <div className="h-56 bg-stone-900 relative overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80"
                  alt="Infinity Pool & Lounge"
                  className="w-full h-full object-cover opacity-90"
                />
                <span className="absolute top-4 right-4 px-3 py-1 rounded-full bg-[#3B0A14]/90 text-amber-200 text-[11px] font-bold">
                  Lantai 3 • 06:00 – 21:00 WIB
                </span>
              </div>
              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#3B0A14] text-amber-200 flex items-center justify-center shrink-0">
                      <Waves className="w-4 h-4" />
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#3B121C]">Infinity Pool &amp; Sky Lounge</h3>
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Kolam renang air hangat berpemandangan cakrawala kota dengan cabana privat, handuk dingin gratis, serta sajian signature mocktails langsung dari Poolside Bar.
                  </p>
                </div>
                <Link
                  href="/chat?new=1&prompt=Saya%20ingin%20memesan%20cabana%20atau%20minuman%20di%20Infinity%20Pool%20Lounge"
                  scroll={false}
                  className="block text-center py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition"
                >
                  Reservasi Cabana Poolside &rarr;
                </Link>
              </div>
            </div>

            <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl overflow-hidden shadow-sm flex flex-col justify-between">
              <div className="h-56 bg-stone-900 relative overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80"
                  alt="Private Airport Transfer"
                  className="w-full h-full object-cover opacity-90"
                />
                <span className="absolute top-4 right-4 px-3 py-1 rounded-full bg-[#3B0A14]/90 text-amber-200 text-[11px] font-bold">
                  24/7 VIP Meet &amp; Greet
                </span>
              </div>
              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#3B0A14] text-amber-200 flex items-center justify-center shrink-0">
                      <Plane className="w-4 h-4" />
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#3B121C]">Private Airport Transfer</h3>
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Penjemputan dan pengantaran bandara menggunakan armada Executive Sedan atau Luxury MPV, dilengkapi pengemudi profesional, Wi-Fi kabin, dan cold towel.
                  </p>
                </div>
                <Link
                  href="/chat?new=1&prompt=Saya%20ingin%20memesan%20Private%20Airport%20Transfer%20dari%20bandara"
                  scroll={false}
                  className="block text-center py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition"
                >
                  Jadwalkan Penjemputan Bandara &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
