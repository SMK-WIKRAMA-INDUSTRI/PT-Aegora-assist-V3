import Link from 'next/link';
import { BookOpen, Home, MessageSquare, Phone, Sparkles } from 'lucide-react';

export default function PublicFooter() {
  return (
    <footer className="mt-auto bg-[#310A14] text-stone-300 pt-14 pb-10 px-4 sm:px-8 border-t border-[#4E1422]">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#4E1422]">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#571724] border border-amber-300/30 shrink-0">
                <img src="/images/aegora-logo.jpg" alt="Aegora" className="w-full h-full object-cover" />
              </div>
              <div>
                <h4 className="font-serif font-bold text-white text-lg">Aegora Assist</h4>
                <p className="text-[11px] text-amber-200/80 uppercase tracking-widest font-semibold">
                  Luxury AI Hospitality
                </p>
              </div>
            </div>
            <p className="text-xs text-stone-300/90 leading-relaxed max-w-md">
              Platform AI Concierge &amp; Smart Hospitality resmi PT Aegora yang menghadirkan keramahan bintang lima,
              pemesanan F&amp;B terintegrasi folio kamar, serta layanan tamu hotel secara real-time 24/7.
            </p>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h5 className="text-xs font-bold uppercase tracking-widest text-amber-200">Navigasi Cepat</h5>
            <ul className="space-y-2.5 text-xs text-stone-300">
              <li>
                <a href="#fitur" className="inline-flex items-center gap-1.5 hover:text-amber-200 transition">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300/80" />
                  <span>Fitur Unggulan</span>
                </a>
              </li>
              <li>
                <a href="#kamar" className="inline-flex items-center gap-1.5 hover:text-amber-200 transition">
                  <Home className="w-3.5 h-3.5 text-amber-300/80" />
                  <span>Koleksi Kamar</span>
                </a>
              </li>
              <li>
                <a href="#fasilitas" className="inline-flex items-center gap-1.5 hover:text-amber-200 transition">
                  <BookOpen className="w-3.5 h-3.5 text-amber-300/80" />
                  <span>Fasilitas &amp; Dining</span>
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h5 className="text-xs font-bold uppercase tracking-widest text-amber-200">Layanan Tamu 24/7</h5>
            <div className="flex flex-col gap-2.5 text-xs">
              <Link
                href="/chat"
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#46111E] border border-[#681D30] text-amber-100 hover:bg-[#571724] transition"
              >
                <MessageSquare className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="font-semibold">Live Concierge Chat</span>
              </Link>
              <a
                href="https://wa.me/6281234567890"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#3B0A14] border border-[#5A1828] text-stone-200 hover:border-amber-300/40 hover:text-white transition"
              >
                <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-semibold">WhatsApp Support</span>
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-stone-400">
          <p>&copy; 2026 Aegora Hospitality Solutions. All rights reserved.</p>
          <p className="text-stone-400/80">Enkripsi Privat Tamu Hotel • Layanan Resepsionis Digital 24/7</p>
        </div>
      </div>
    </footer>
  );
}
