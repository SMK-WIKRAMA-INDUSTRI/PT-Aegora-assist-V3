'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, User, X } from 'lucide-react';

interface NavUser {
  id: number;
  name: string;
  role: string;
}

export default function PublicNavbar() {
  const [user, setUser] = useState<NavUser | null>(null);
  const [activeSection, setActiveSection] = useState<string>('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d?.authenticated && d?.user) setUser(d.user);
      })
      .catch(() => {});

    const sectionIds = ['fitur', 'kamar', 'fasilitas'];
    const handleScroll = () => {
      const scrollY = window.scrollY + 140;
      let current = '';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollY) {
          current = id;
        }
      }
      if (!current) {
        const hash = window.location.hash.replace('#', '');
        if (sectionIds.includes(hash)) current = hash;
      }
      setActiveSection(current);
    };

    const rafId = requestAnimationFrame(handleScroll);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const scrollToSection = (e: React.MouseEvent, sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', `#${sectionId}`);
      setActiveSection(sectionId);
      setMenuOpen(false);
    }
  };

  return (
    <header className="relative w-full bg-[#FAF5E8]/95 backdrop-blur-md border-b border-[#EBE1CF] sticky top-0 z-50 px-4 sm:px-8 py-3.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#571724]/20 shadow-xs shrink-0 bg-[#350711] flex items-center justify-center">
            <img src="/images/aegora-logo.jpg" alt="Aegora Assist Logo" className="w-full h-full object-cover" />
          </div>
          <div className="hidden sm:block">
            <h1 className="font-serif font-bold text-lg text-[#3A111C] tracking-tight group-hover:text-[#571724] transition">
              Aegora Assist
            </h1>
            <p className="text-[10px] text-stone-500 uppercase tracking-widest font-semibold">Luxury AI Hospitality</p>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1.5 text-xs font-semibold">
          {[
            { id: 'fitur', label: 'Fitur Unggulan' },
            { id: 'kamar', label: 'Koleksi Kamar' },
            { id: 'fasilitas', label: 'Fasilitas & Dining' },
          ].map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => scrollToSection(e, item.id)}
              className={`px-3.5 py-2 rounded-xl transition ${
                activeSection === item.id
                  ? 'bg-[#571724] text-amber-100 shadow-xs'
                  : 'text-stone-700 hover:text-[#571724] hover:bg-[#F3EAD7]'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2 sm:gap-2.5">
          {user ? (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#571724] bg-[#F7EFE2] border border-[#DFCFA8] hover:bg-[#EFE3CF] transition"
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[110px] truncate">{user.name}</span>
              </Link>
              {user.role === 'staff' && (
                <Link
                  href="/admin"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#571724] border border-[#DFCFA8] hover:bg-[#F3EAD7] transition"
                >
                  Dashboard Staf
                </Link>
              )}
              <Link
                href="/chat"
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#571724] text-white hover:bg-[#46111C] shadow-md transition active:scale-95"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Concierge Chat</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/register"
                className="hidden sm:inline-block px-3.5 py-2 rounded-xl text-xs font-semibold text-[#571724] border border-[#DFCFA8] hover:bg-[#F3EAD7] transition"
              >
                Daftar Tamu
              </Link>
              <Link
                href="/login"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#571724] border border-[#DFCFA8] hover:bg-[#F3EAD7] transition"
              >
                Masuk
              </Link>
              <Link
                href="/chat"
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#571724] text-white hover:bg-[#46111C] shadow-md transition active:scale-95"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Coba Concierge Live</span>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-[#DFCFA8] text-[#571724] hover:bg-[#F3EAD7] transition"
          aria-label={menuOpen ? 'Tutup navigasi' : 'Buka navigasi'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-navigation"
          className="lg:hidden absolute top-full inset-x-0 bg-[#FAF5E8] border-b border-[#EBE1CF] shadow-lg px-4 py-4 max-h-[calc(100dvh-4.5rem)] overflow-y-auto"
          aria-label="Navigasi utama"
        >
          <div className="max-w-7xl mx-auto space-y-1">
            {[
              { id: 'fitur', label: 'Fitur Unggulan' },
              { id: 'kamar', label: 'Koleksi Kamar' },
              { id: 'fasilitas', label: 'Fasilitas & Dining' },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => scrollToSection(e, item.id)}
                className={`block rounded-xl px-3.5 py-3 text-sm font-semibold transition ${
                  activeSection === item.id
                    ? 'bg-[#571724] text-amber-100'
                    : 'text-stone-700 hover:bg-[#F3EAD7]'
                }`}
              >
                {item.label}
              </a>
            ))}

            <div className="border-t border-[#EBE1CF] mt-3 pt-3 space-y-1">
              {user ? (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3.5 py-3 text-sm font-semibold text-[#571724] hover:bg-[#F3EAD7]"
                  >
                    <User className="w-4 h-4" />
                    Profil{user.name ? ` · ${user.name}` : ''}
                  </Link>
                  {user.role === 'staff' && (
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-xl px-3.5 py-3 text-sm font-semibold text-stone-700 hover:bg-[#F3EAD7]"
                    >
                      Dashboard Staf
                    </Link>
                  )}
                  <Link
                    href="/chat"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-xl px-3.5 py-3 text-sm font-semibold bg-[#571724] text-white"
                  >
                    Concierge Chat
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/register"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-xl px-3.5 py-3 text-sm font-semibold text-stone-700 hover:bg-[#F3EAD7]"
                  >
                    Daftar Tamu
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-xl px-3.5 py-3 text-sm font-semibold text-stone-700 hover:bg-[#F3EAD7]"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/chat"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-xl px-3.5 py-3 text-sm font-semibold bg-[#571724] text-white"
                  >
                    Coba Concierge Live
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
