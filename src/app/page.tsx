import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  FileText,
  MessageCircle,
  MessageSquare,
  Plane,
  Sparkles,
  Utensils,
  Waves,
} from 'lucide-react';
import PublicNavbar from '@/components/PublicNavbar';
import PublicFooter from '@/components/PublicFooter';
import {
  FloatingConciergeBubble,
  HeroConciergeSimulator,
  InteractiveDiningAndSpa,
  InteractiveRoomShowcase,
} from '@/components/InteractiveLandingWidgets';

export default function LandingPage() {
  const features = [
    {
      icon: Bell,
      title: 'Permintaan Fasilitas Instan',
      desc: 'Tamu cukup mengetik "Minta 2 handuk dan sikat gigi ke kamar 304", chatbot otomatis mencatat nomor kamar dan meneruskan tiket ke dashboard staf housekeeping.',
      prompt: 'Minta 2 handuk tambahan dan sikat gigi ke kamar 304',
    },
    {
      icon: Utensils,
      title: 'Pemesanan F&B & Spa (Folio Billing)',
      desc: 'Tamu memesan hidangan restoran The Verandah atau reservasi sesi Aegora Spa langsung di chat, dengan tagihan otomatis dicatat ke tagihan kamar (folio) saat check-out.',
      prompt: 'Saya ingin memesan makanan dari The Verandah ke kamar saya',
    },
    {
      icon: MessageCircle,
      title: 'Adaptasi Gaya Bahasa (Persona)',
      desc: 'Pemilik hotel dapat memilih kepribadian AI: gaya santai & hangat Bali Resort ("Halo Kak...") atau formal & ringkas Jakarta Luxury Business dari panel kontrol.',
      prompt: 'Halo, ceritakan tentang fasilitas unggulan hotel Aegora',
    },
    {
      icon: AlertTriangle,
      title: 'Deteksi Emosi & Komplain Darurat',
      desc: 'Jika mendeteksi komplain berat ("AC bocor dan berisik"), AI berhenti dari template biasa, meminta maaf empatik, dan otomatis mengeskalasikan ke Duty Manager.',
      prompt: 'AC di kamar saya tidak dingin dan berisik, mohon segera dibantu',
    },
    {
      icon: Sparkles,
      title: 'Proactive Upselling',
      desc: 'Mendeteksi momen perayaan ulang tahun atau honeymoon untuk menawarkan dekorasi bunga mawar atau upgrade ke Executive Suite dengan harga khusus.',
      prompt: 'Besok ulang tahun pasangan saya, paket kejutan apa yang tersedia?',
    },
    {
      icon: FileText,
      title: 'Form Booking & Upload PDF',
      desc: 'Menyediakan formulir pemesanan kamar yang rapi di dalam obrolan, menerbitkan bukti booking, dan mendukung upload file PDF tiket/voucher tamu.',
      prompt: 'Saya ingin pesan kamar hotel sekarang',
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
            <HeroConciergeSimulator />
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
                <Link
                  key={f.title}
                  href={`/chat?new=1&prompt=${encodeURIComponent(f.prompt)}`}
                  scroll={false}
                  className="group bg-[#FAF5E8] border border-[#E5DAC4] hover:border-[#571724]/50 rounded-3xl p-6 shadow-xs space-y-3 hover:shadow-md hover:-translate-y-0.5 transition flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#3B0A14] text-amber-200 flex items-center justify-center shadow-xs group-hover:scale-105 transition">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="font-serif font-bold text-lg text-[#3B121C] group-hover:text-[#571724] transition">
                      {f.title}
                    </h3>
                    <p className="text-xs text-stone-600 leading-relaxed">{f.desc}</p>
                  </div>
                  <span className="text-[11px] font-bold text-[#571724] pt-2 inline-flex items-center gap-1 opacity-80 group-hover:opacity-100">
                    Coba langsung di Chat <span>&rarr;</span>
                  </span>
                </Link>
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

        <InteractiveRoomShowcase />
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

          <InteractiveDiningAndSpa />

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
      <FloatingConciergeBubble />
    </div>
  );
}
