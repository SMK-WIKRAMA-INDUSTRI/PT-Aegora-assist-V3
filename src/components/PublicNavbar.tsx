'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Building2, MapPin, Menu, Search, Star, User, X } from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { useAuth } from './AuthContext';
import { CURATED_TOURS, DESTINATIONS } from '@/lib/catalog';

interface PublicNavbarProps {
  activeNav?: 'home' | 'destinations' | 'tours' | 'experiences' | 'about' | 'contact';
  embedded?: boolean;
  onSearchClick?: () => void;
  onSelectDestination?: (query: string) => void;
  onSelectHotel?: (hotelId: string) => void;
}

export default function PublicNavbar({
  activeNav = 'home',
  embedded = false,
  onSelectDestination,
  onSelectHotel,
}: PublicNavbarProps) {
  const router = useRouter();
  const { lang, isEn, setLang } = useLanguage();
  const { user } = useAuth();

  const [scrolled, setScrolled] = useState(false);
  const [currentNav, setCurrentNav] = useState<string>(activeNav);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  const navItems = [
    { id: 'home', label: isEn ? 'Home' : 'Beranda', href: '/', sectionId: '' },
    { id: 'destinations', label: isEn ? 'Destinations' : 'Destinasi', href: '/#destinations', sectionId: 'destinations' },
    { id: 'tours', label: isEn ? 'Tours' : 'Tur & Suite', href: '/#tours', sectionId: 'tours' },
    { id: 'experiences', label: isEn ? 'Experiences' : 'Pengalaman', href: '/#experiences', sectionId: 'experiences' },
    { id: 'about', label: isEn ? 'About' : 'Tentang', href: '/#about', sectionId: 'about' },
    { id: 'contact', label: isEn ? 'Contact' : 'Kontak', href: '/#contact', sectionId: 'contact' },
  ] as const;

  useEffect(() => {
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

  useEffect(() => {
    if (!searchExpanded) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const inDesktop = desktopSearchRef.current?.contains(target);
      const inMobile = mobileSearchRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setSearchExpanded(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchExpanded(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [searchExpanded]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const matchedDestinations = DESTINATIONS.filter((d) => {
    if (!normalizedSearch) return true;
    return [d.name, d.country, d.category, d.descriptionId, d.descriptionEn, ...d.highlightsId, ...d.highlightsEn]
      .join(' ')
      .toLowerCase()
      .includes(normalizedSearch);
  });

  const matchedHotels = CURATED_TOURS.filter((h) => {
    if (!normalizedSearch) return true;
    return [h.titleId, h.titleEn, h.subtitleId, h.subtitleEn, h.descriptionId, h.descriptionEn]
      .join(' ')
      .toLowerCase()
      .includes(normalizedSearch);
  });

  const openSearchBar = (target: 'desktop' | 'mobile') => {
    setSearchExpanded(true);
    setTimeout(() => {
      if (target === 'desktop') {
        desktopInputRef.current?.focus();
      } else {
        mobileInputRef.current?.focus();
      }
    }, 60);
  };

  const handleChooseDestination = (destName: string) => {
    setSearchQuery(destName);
    setSearchExpanded(false);
    if (onSelectDestination) {
      onSelectDestination(destName);
      return;
    }
    const el = document.getElementById('destinations');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      router.push('/#destinations');
    }
  };

  const handleChooseHotel = (hotelId: string, promptText: string) => {
    setSearchExpanded(false);
    if (onSelectHotel) {
      onSelectHotel(hotelId);
      return;
    }
    const el = document.getElementById('tours');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      router.push(`/chat?new=1&prompt=${encodeURIComponent(promptText)}`);
    }
  };

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    if (matchedDestinations.length > 0 && onSelectDestination) {
      handleChooseDestination(trimmed);
      return;
    }
    if (matchedHotels.length > 0 && onSelectHotel) {
      handleChooseHotel(matchedHotels[0].id, isEn ? matchedHotels[0].promptEn : matchedHotels[0].promptId);
      return;
    }
    setSearchExpanded(false);
    if (onSelectDestination) {
      onSelectDestination(trimmed);
    } else {
      router.push(`/chat?new=1&prompt=${encodeURIComponent(trimmed)}`);
    }
  };

  const renderSearchResultsDropdown = () => (
    <div className="absolute right-0 left-0 xl:left-auto xl:w-[390px] top-full mt-2.5 z-[70] bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] shadow-[var(--shadow-float)] overflow-hidden aegora-fade-in-up">
      <div className="max-h-[380px] overflow-y-auto divide-y divide-[var(--border)]">
        {matchedDestinations.length > 0 && (
          <div className="p-2.5 space-y-1">
            <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--bronze)] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{isEn ? 'Destinations' : 'Destinasi'}</span>
            </p>
            {matchedDestinations.map((dest) => (
              <button
                key={dest.id}
                type="button"
                onClick={() => handleChooseDestination(dest.name)}
                className="w-full text-left px-2.5 py-2 rounded-[var(--r-sm)] hover:bg-[var(--sand)]/50 transition flex items-center gap-3"
              >
                <img
                  src={dest.image}
                  alt={dest.name}
                  className="w-11 h-11 rounded-[var(--r-sm)] object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--text)] truncate">{dest.name}</p>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {dest.country} · {dest.price}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text)] shrink-0">
                  <Star className="w-3.5 h-3.5 fill-[var(--bronze)] text-[var(--bronze)]" strokeWidth={1.5} />
                  {dest.rating}
                </span>
              </button>
            ))}
          </div>
        )}

        {matchedHotels.length > 0 && (
          <div className="p-2.5 space-y-1">
            <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--bronze)] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{isEn ? 'Hotels & Suites' : 'Daftar Hotel & Suite'}</span>
            </p>
            {matchedHotels.map((hotel) => (
              <button
                key={hotel.id}
                type="button"
                onClick={() => handleChooseHotel(hotel.id, isEn ? hotel.promptEn : hotel.promptId)}
                className="w-full text-left px-2.5 py-2 rounded-[var(--r-sm)] hover:bg-[var(--sand)]/50 transition flex items-center gap-3"
              >
                <img
                  src={hotel.image}
                  alt={isEn ? hotel.titleEn : hotel.titleId}
                  className="w-11 h-11 rounded-[var(--r-sm)] object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--text)] truncate">
                    {isEn ? hotel.titleEn : hotel.titleId}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {isEn ? hotel.priceEn : hotel.priceId}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" strokeWidth={1.5} />
              </button>
            ))}
          </div>
        )}

        {matchedDestinations.length === 0 && matchedHotels.length === 0 && (
          <div className="p-5 text-center space-y-3">
            <p className="text-sm text-[var(--text-muted)]">
              {isEn
                ? `No destinations or hotels found for "${searchQuery}".`
                : `Tidak ditemukan destinasi atau hotel untuk "${searchQuery}".`}
            </p>
            <button
              type="button"
              onClick={() => {
                const q = searchQuery.trim();
                setSearchExpanded(false);
                router.push(`/chat?new=1&prompt=${encodeURIComponent(q)}`);
              }}
              className="h-10 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition"
            >
              <span>{isEn ? 'Ask AI Concierge' : 'Tanya AI Concierge'}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </div>
    </div>
  );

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
            className={`hidden xl:flex items-center glass-panel rounded-full p-1.5 shadow-[var(--shadow-soft)] transition-all duration-300 ${
              searchExpanded ? 'xl:hidden 2xl:flex' : ''
            }`}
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

            {/* Interactive Expanding Search Bar */}
            <div ref={desktopSearchRef} className="relative">
              <form
                onSubmit={handleSubmitSearch}
                className={`h-12 rounded-full bg-[var(--surface)] border transition-all duration-300 ease-out flex items-center shadow-xs overflow-hidden ${
                  searchExpanded
                    ? 'w-72 2xl:w-80 px-3.5 border-[var(--ink)]/40 shadow-[var(--shadow-soft)]'
                    : 'w-12 justify-center border-[var(--border)] hover:border-[var(--border-strong)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (!searchExpanded) {
                      openSearchBar('desktop');
                    } else {
                      desktopInputRef.current?.focus();
                    }
                  }}
                  aria-label={isEn ? 'Search destinations or hotels' : 'Cari destinasi atau hotel'}
                  aria-expanded={searchExpanded}
                  className="text-[var(--text)] flex items-center justify-center shrink-0"
                >
                  <Search className="w-5 h-5" strokeWidth={1.5} />
                </button>
                <input
                  ref={desktopInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isEn ? 'Search destinations or hotels...' : 'Cari destinasi atau hotel...'}
                  aria-label={isEn ? 'Search destinations or hotels' : 'Cari destinasi atau hotel'}
                  className={`bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none transition-all duration-300 ${
                    searchExpanded ? 'w-full ml-2.5 opacity-100' : 'w-0 ml-0 opacity-0 pointer-events-none'
                  }`}
                />
                {searchExpanded && (
                  <button
                    type="button"
                    aria-label={searchQuery ? (isEn ? 'Clear search' : 'Hapus pencarian') : isEn ? 'Close search' : 'Tutup pencarian'}
                    onClick={() => {
                      if (searchQuery) {
                        setSearchQuery('');
                        desktopInputRef.current?.focus();
                      } else {
                        setSearchExpanded(false);
                      }
                    }}
                    className="w-7 h-7 rounded-full hover:bg-[var(--sand)]/60 text-[var(--text-muted)] hover:text-[var(--text)] flex items-center justify-center shrink-0 ml-1 transition"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                )}
              </form>
              {searchExpanded && renderSearchResultsDropdown()}
            </div>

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
              onClick={() => {
                if (searchExpanded) {
                  setSearchExpanded(false);
                } else {
                  openSearchBar('mobile');
                }
              }}
              aria-label={isEn ? 'Search destinations or hotels' : 'Cari destinasi atau hotel'}
              aria-expanded={searchExpanded}
              className={`w-11 h-11 rounded-full border flex items-center justify-center transition ${
                searchExpanded
                  ? 'bg-[var(--ink)] border-[var(--ink)] text-[var(--text-inverse)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
              }`}
            >
              {searchExpanded ? <X className="w-4 h-4" strokeWidth={1.5} /> : <Search className="w-4 h-4" strokeWidth={1.5} />}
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

        {/* Mobile / Tablet Expanding Search Bar */}
        {searchExpanded && (
          <div ref={mobileSearchRef} className="xl:hidden px-4 md:px-8 pb-3 relative aegora-fade-in-up">
            <form
              onSubmit={handleSubmitSearch}
              className="h-12 px-4 rounded-full bg-[var(--surface)] border border-[var(--ink)]/35 shadow-[var(--shadow-soft)] flex items-center gap-2.5"
            >
              <Search className="w-4 h-4 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
              <input
                ref={mobileInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search destinations or hotels...' : 'Cari destinasi atau hotel...'}
                className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label={isEn ? 'Clear search' : 'Hapus pencarian'}
                  onClick={() => {
                    setSearchQuery('');
                    mobileInputRef.current?.focus();
                  }}
                  className="w-7 h-7 rounded-full hover:bg-[var(--sand)]/60 text-[var(--text-muted)] flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              )}
            </form>
            <div className="relative">{renderSearchResultsDropdown()}</div>
          </div>
        )}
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

    </>
  );
}
