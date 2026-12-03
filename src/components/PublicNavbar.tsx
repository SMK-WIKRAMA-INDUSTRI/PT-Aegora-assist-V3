'use client';

import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Menu, Search, User, X } from 'lucide-react';
import { useLanguage } from './LanguageContext';

interface NavUser {
  id: number;
  name: string;
  role: string;
}

interface PublicNavbarProps {
  activeNav?: 'home' | 'destinations' | 'tours' | 'experiences' | 'about' | 'contact';
  embedded?: boolean;
  onSearchClick?: () => void;
}

export default function PublicNavbar({ activeNav = 'home', embedded = false, onSearchClick }: PublicNavbarProps) {
  const router = useRouter();
  const { lang, isEn, setLang } = useLanguage();

  const [user, setUser] = useState<NavUser | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [currentNav, setCurrentNav] = useState<string>(activeNav);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const navItems = [
    { id: 'home', label: isEn ? 'Home' : 'Beranda', href: '/', sectionId: '' },
    { id: 'destinations', label: isEn ? 'Destinations' : 'Destinasi', href: '/#destinations', sectionId: 'destinations' },
    { id: 'tours', label: isEn ? 'Tours' : 'Tur & Suite', href: '/#tours', sectionId: 'tours' },
    { id: 'experiences', label: isEn ? 'Experiences' : 'Pengalaman', href: '/#experiences', sectionId: 'experiences' },
    { id: 'about', label: isEn ? 'About' : 'Tentang', href: '/#about', sectionId: 'about' },
    { id: 'contact', label: isEn ? 'Contact' : 'Kontak', href: '/#contact', sectionId: 'contact' },
  ] as const;

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d?.authenticated && d?.user) setUser(d.user);
      })
      .catch(() => {});

    const sectionIds = ['destinations', 'tours', 'experiences', 'about', 'contact'];
    const handleScroll = () => {
      setScrolled(window.scrollY > 36);
      const scrollPos = window.scrollY + 180;
      let matched = activeNav;
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollPos) {
          matched = id as typeof activeNav;
        }
      }
      if (window.scrollY < 160 && activeNav === 'home') {
        matched = 'home';
      }
      setCurrentNav(matched);
    };

    const rafId = requestAnimationFrame(handleScroll);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [activeNav]);

  const handleNavClick = (e: React.MouseEvent, item: (typeof navItems)[number]) => {
    if (item.sectionId) {
      const el = document.getElementById(item.sectionId);
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.history.replaceState(null, '', `#${item.sectionId}`);
        setCurrentNav(item.id);
        setDrawerOpen(false);
      }
    } else {
      setDrawerOpen(false);
    }
  };

  const handleSearchButton = () => {
    if (onSearchClick) {
      onSearchClick();
      return;
    }
    const searchEl = document.getElementById('home-search-bar');
    if (searchEl) {
      searchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setQuickSearchOpen(true);
  };

  const headerShellClass = embedded
    ? scrolled
      ? 'fixed top-0 inset-x-0 z-50 glass-panel shadow-[var(--shadow-soft)]'
      : 'relative z-40 bg-transparent'
    : 'sticky top-0 z-50 glass-panel shadow-[var(--shadow-soft)]';

  return (
    <>
      <header className={`${headerShellClass} transition-all duration-300`}>
        <div className="max-w-[1376px] mx-auto h-16 md:h-20 px-4 md:px-8 xl:px-12 flex items-center justify-between gap-3">
          {/* Left: Brand logo + vertical divider + serif brand name */}
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <span className="h-10 w-14 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--border)] overflow-hidden flex items-center justify-center shadow-xs shrink-0">
              <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
            </span>
            <span className="w-px h-6 bg-[var(--border-strong)]/40" aria-hidden="true" />
            <span className="font-serif text-xl md:text-2xl font-medium tracking-tight text-[var(--text)]">
              Aegora
            </span>
          </Link>

          {/* Center: Glass nav pill (desktop >= 1200px) */}
          <nav
            aria-label={isEn ? 'Main navigation' : 'Navigasi utama'}
            className="hidden xl:flex items-center glass-panel rounded-full p-1.5 shadow-[var(--shadow-soft)]"
          >
            {navItems.map((item, idx) => {
              const isActive = currentNav === item.id;
              return (
                <Fragment key={item.id}>
                  {idx > 0 && <span className="w-px h-4 bg-[var(--border)] mx-0.5" aria-hidden="true" />}
                  <Link
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item)}
                    className={`px-3.5 py-2 rounded-full text-sm font-medium transition duration-200 whitespace-nowrap ${
                      isActive
                        ? 'bg-[var(--ink)] text-[var(--text-inverse)]'
                        : 'text-[var(--text)] hover:bg-[var(--sand)]/50'
                    }`}
                  >
                    {item.label}
                  </Link>
                </Fragment>
              );
            })}
          </nav>

          {/* Right: Language Pill + Account + Round Search 48px + CTA pill */}
          <div className="hidden xl:flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={isEn ? 'Language switcher' : 'Pilihan bahasa'}
              className="h-12 flex items-center bg-[var(--surface)]/90 border border-[var(--border)] p-1 rounded-full text-xs font-semibold"
            >
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`h-9 px-3 rounded-full transition ${
                  lang === 'id' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`h-9 px-3 rounded-full transition ${
                  lang === 'en' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              href={user ? '/profile' : '/login'}
              aria-label={user ? (isEn ? `Profile ${user.name}` : `Profil ${user.name}`) : isEn ? 'Sign in' : 'Masuk'}
              className="h-12 px-4 rounded-full bg-[var(--surface)]/90 border border-[var(--border)] hover:border-[var(--border-strong)] text-sm font-medium text-[var(--text)] inline-flex items-center gap-2 transition"
            >
              <User className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
              <span className="max-w-[90px] truncate">{user ? user.name : isEn ? 'Sign In' : 'Masuk'}</span>
            </Link>

            <button
              type="button"
              onClick={handleSearchButton}
              aria-label={isEn ? 'Search destinations or services' : 'Cari destinasi atau layanan'}
              className="w-12 h-12 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)] flex items-center justify-center transition shadow-xs"
            >
              <Search className="w-5 h-5" strokeWidth={1.5} />
            </button>

            <Link
              href="/chat"
              className="h-12 pl-5 pr-1.5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-3 transition shadow-[var(--shadow-soft)] whitespace-nowrap"
            >
              <span>{isEn ? 'Book a Journey' : 'Pesan Perjalanan'}</span>
              <span className="w-9 h-9 rounded-full bg-[var(--surface)] text-[var(--ink)] flex items-center justify-center">
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </span>
            </Link>
          </div>

          {/* Mobile & Tablet Actions (< 1200px) */}
          <div className="flex xl:hidden items-center gap-2">
            <div className="flex items-center bg-[var(--surface)] border border-[var(--border)] p-0.5 rounded-full text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`px-2.5 py-1.5 rounded-full transition ${
                  lang === 'id' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1.5 rounded-full transition ${
                  lang === 'en' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleSearchButton}
              aria-label={isEn ? 'Search destinations' : 'Cari destinasi'}
              className="w-11 h-11 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] flex items-center justify-center"
            >
              <Search className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-label={drawerOpen ? (isEn ? 'Close menu' : 'Tutup menu') : isEn ? 'Open menu' : 'Buka menu'}
              aria-expanded={drawerOpen}
              className="w-11 h-11 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] flex items-center justify-center"
            >
              {drawerOpen ? <X className="w-5 h-5" strokeWidth={1.5} /> : <Menu className="w-5 h-5" strokeWidth={1.5} />}
            </button>
          </div>
        </div>
      </header>

      {/* Tablet / Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[60] xl:hidden">
          <div
            className="absolute inset-0 bg-[rgba(38,35,29,0.5)] backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <nav
            aria-label={isEn ? 'Navigation drawer' : 'Drawer navigasi'}
            className="absolute right-0 top-0 bottom-0 w-80 max-w-[85vw] bg-[var(--surface)] p-6 flex flex-col justify-between shadow-[var(--shadow-float)] overflow-y-auto aegora-fade-in-up"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]">
                <span className="font-serif text-2xl font-medium text-[var(--text)]">Aegora</span>
                <button
                  type="button"
                  aria-label={isEn ? 'Close drawer' : 'Tutup drawer'}
                  onClick={() => setDrawerOpen(false)}
                  className="w-11 h-11 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text)]"
                >
                  <X className="w-5 h-5" strokeWidth={1.5} />
                </button>
              </div>

              <div className="space-y-1.5">
                {navItems.map((item) => {
                  const isActive = currentNav === item.id;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={(e) => handleNavClick(e, item)}
                      className={`block px-4 py-3 rounded-full text-sm font-medium transition ${
                        isActive
                          ? 'bg-[var(--ink)] text-[var(--text-inverse)]'
                          : 'text-[var(--text)] hover:bg-[var(--sand)]/50'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-[var(--border)] space-y-2">
                {user ? (
                  <>
                    <Link
                      href="/profile"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-[var(--canvas)] text-sm font-medium text-[var(--text)]"
                    >
                      <User className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
                      <span>{isEn ? `My Bookings · ${user.name}` : `Booking Saya · ${user.name}`}</span>
                    </Link>
                    {user.role === 'staff' && (
                      <Link
                        href="/admin"
                        onClick={() => setDrawerOpen(false)}
                        className="block px-4 py-3 rounded-full border border-[var(--border)] text-sm font-medium text-[var(--text)]"
                      >
                        {isEn ? 'Staff Operations Dashboard' : 'Dashboard Operasional Staf'}
                      </Link>
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/login"
                      onClick={() => setDrawerOpen(false)}
                      className="text-center py-3 rounded-full border border-[var(--ink)] text-sm font-medium text-[var(--text)]"
                    >
                      {isEn ? 'Sign In' : 'Masuk'}
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setDrawerOpen(false)}
                      className="text-center py-3 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-sm font-medium text-[var(--text)]"
                    >
                      {isEn ? 'Register' : 'Daftar'}
                    </Link>
                  </div>
                )}
              </div>
            </div>

            <Link
              href="/chat"
              onClick={() => setDrawerOpen(false)}
              className="mt-6 h-12 pl-5 pr-2 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-sm font-semibold flex items-center justify-between"
            >
              <span>{isEn ? 'Book a Journey' : 'Pesan Perjalanan'}</span>
              <span className="w-9 h-9 rounded-full bg-[var(--surface)] text-[var(--ink)] flex items-center justify-center">
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </span>
            </Link>
          </nav>
        </div>
      )}

      {/* Quick Search Modal for inner pages */}
      {quickSearchOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[rgba(38,35,29,0.5)] backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[var(--surface)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-float)] space-y-4 aegora-fade-in-up">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                {isEn ? (
                  <>
                    Search Your <span className="italic text-[var(--bronze)]">Journey</span>
                  </>
                ) : (
                  <>
                    Cari Perjalanan <span className="italic text-[var(--bronze)]">Anda</span>
                  </>
                )}
              </h3>
              <button
                type="button"
                aria-label={isEn ? 'Close search' : 'Tutup pencarian'}
                onClick={() => setQuickSearchOpen(false)}
                className="w-11 h-11 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text)]"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!quickQuery.trim()) return;
                setQuickSearchOpen(false);
                router.push(`/chat?new=1&prompt=${encodeURIComponent(quickQuery.trim())}`);
              }}
              className="space-y-3"
            >
              <label htmlFor="quick-search-input" className="block text-sm font-semibold text-[var(--text)]">
                {isEn
                  ? 'Ask Aegora Concierge about destinations, suites, or experiences'
                  : 'Tanyakan destinasi, kamar, atau pengalaman ke Aegora Concierge'}
              </label>
              <input
                id="quick-search-input"
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. Cliff villa in Santorini or Executive Club Suite'
                    : 'Contoh: Villa tebing di Santorini atau Executive Club Suite'
                }
                className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
              />
              <button
                type="submit"
                className="w-full h-12 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <span>{isEn ? 'Ask Concierge Now' : 'Tanya Concierge Sekarang'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
