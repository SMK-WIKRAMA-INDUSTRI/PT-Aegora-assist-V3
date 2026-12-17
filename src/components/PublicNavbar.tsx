'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CalendarCheck, MapPin, Menu, Search, User, X } from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { useAuth } from './AuthContext';
import type { ActiveDestinationSummary } from '@/lib/guestSearch';
import { formatIDR } from '@/lib/geo';

interface PublicNavbarProps {
  activeNav?: 'home' | 'destinations' | 'partner' | 'help' | 'login' | 'bookings' | 'stay' | 'profile';
  embedded?: boolean;
  onSelectDestination?: (slug: string, name: string) => void;
}

export default function PublicNavbar({
  activeNav,
  embedded = false,
  onSelectDestination,
}: PublicNavbarProps) {
  const router = useRouter();
  const { lang, isEn, setLang } = useLanguage();
  const { user } = useAuth();

  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [destinations, setDestinations] = useState<ActiveDestinationSummary[]>([]);

  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  const navItems = [
    { id: 'home', label: isEn ? 'Home' : 'Beranda', href: '/' },
    { id: 'destinations', label: isEn ? 'Destinations' : 'Destinasi', href: '/search' },
    { id: 'partner', label: isEn ? 'Become a Partner' : 'Jadi Mitra', href: '/become-a-partner' },
    { id: 'help', label: isEn ? 'Help' : 'Bantuan', href: '/chat' },
    user
      ? { id: 'bookings', label: isEn ? 'My Bookings' : 'Booking Saya', href: '/my-bookings' }
      : { id: 'login', label: isEn ? 'Login' : 'Masuk', href: '/login' },
  ] as const;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 36);
    const rafId = requestAnimationFrame(handleScroll);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/destinations')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.destinations)) {
          setDestinations(data.destinations);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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
  const matchedDestinations = destinations.filter((d) => {
    if (!normalizedSearch) return true;
    return [d.name, d.country, d.category, d.description || '', d.descriptionEn || '']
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

  const handleChooseDestination = (dest: ActiveDestinationSummary) => {
    setSearchQuery(dest.name);
    setSearchExpanded(false);
    if (onSelectDestination) {
      onSelectDestination(dest.slug, dest.name);
      return;
    }
    router.push(`/destinasi/${encodeURIComponent(dest.slug)}`);
  };

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchExpanded(false);
    if (!trimmed) {
      router.push('/search');
      return;
    }
    if (matchedDestinations.length === 1) {
      router.push(`/destinasi/${encodeURIComponent(matchedDestinations[0].slug)}`);
      return;
    }
    router.push(`/search?destination=${encodeURIComponent(trimmed)}`);
  };

  const renderSearchResultsDropdown = () => (
    <div className="absolute right-0 left-0 xl:left-auto xl:w-[390px] top-full mt-2.5 z-[70] bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] shadow-[var(--shadow-float)] overflow-hidden aegora-fade-in-up">
      <div className="max-h-[360px] overflow-y-auto divide-y divide-[var(--border)]">
        {matchedDestinations.length > 0 ? (
          <div className="p-2.5 space-y-1">
            <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--bronze)] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{isEn ? 'Active Destinations' : 'Destinasi Aktif'}</span>
            </p>
            {matchedDestinations.map((dest) => (
              <button
                key={dest.id}
                type="button"
                onClick={() => handleChooseDestination(dest)}
                className="w-full text-left px-2.5 py-2 rounded-[var(--r-sm)] hover:bg-[var(--sand)]/50 transition flex items-center gap-3"
              >
                <img
                  src={
                    dest.imageUrl ||
                    'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=400&q=80'
                  }
                  alt={dest.name}
                  className="w-11 h-11 rounded-[var(--r-sm)] object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--text)] truncate">{dest.name}</p>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {dest.activeHotelCount} {isEn ? 'Partner Hotels' : 'Hotel Mitra'}
                    {dest.minNightlyRate ? ` · ${formatIDR(dest.minNightlyRate)}` : ''}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" strokeWidth={1.5} />
              </button>
            ))}
          </div>
        ) : (
          <div className="p-5 text-center space-y-3">
            <p className="text-sm text-[var(--text-muted)]">
              {isEn
                ? `No destinations matching "${searchQuery}".`
                : `Tidak ditemukan destinasi untuk "${searchQuery}".`}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchExpanded(false);
                router.push(`/search?destination=${encodeURIComponent(searchQuery.trim())}`);
              }}
              className="h-10 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition"
            >
              <span>{isEn ? 'Search Hotels' : 'Cari Hotel'}</span>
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
          {/* Brand */}
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <span className="h-10 w-14 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--border)] overflow-hidden flex items-center justify-center shadow-xs shrink-0">
              <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
            </span>
            <span className="w-px h-6 bg-[var(--border-strong)]/40" aria-hidden="true" />
            <span className="font-serif text-xl md:text-2xl font-medium tracking-tight text-[var(--text)]">
              Aegora
            </span>
          </Link>

          {/* Center Nav Pill (>= 1200px) */}
          <nav
            aria-label={isEn ? 'Main navigation' : 'Navigasi utama'}
            className={`hidden xl:flex items-center glass-panel rounded-full p-1.5 shadow-[var(--shadow-soft)] transition-all duration-300 ${
              searchExpanded ? 'xl:hidden 2xl:flex' : ''
            }`}
          >
            {navItems.map((item, idx) => {
              const isActive = activeNav === item.id;
              return (
                <Fragment key={item.id}>
                  {idx > 0 && <span className="w-px h-4 bg-[var(--border)] mx-0.5" aria-hidden="true" />}
                  <Link
                    href={item.href}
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

          {/* Right Actions */}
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

            {user && (
              <Link
                href="/profile"
                aria-label={isEn ? `Profile ${user.name}` : `Profil ${user.name}`}
                className={`h-12 px-4 rounded-full border text-sm font-medium inline-flex items-center gap-2 transition ${
                  activeNav === 'profile'
                    ? 'bg-[var(--ink)] border-[var(--ink)] text-[var(--text-inverse)]'
                    : 'bg-[var(--surface)]/90 border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)]'
                }`}
              >
                <User
                  className={`w-4 h-4 ${activeNav === 'profile' ? 'text-[var(--bronze-light)]' : 'text-[var(--bronze)]'}`}
                  strokeWidth={1.5}
                />
                <span className="max-w-[96px] truncate">{user.name}</span>
              </Link>
            )}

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
                  placeholder={isEn ? 'Search destinations...' : 'Cari destinasi...'}
                  aria-label={isEn ? 'Search destinations' : 'Cari destinasi'}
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
              href="/search"
              className="h-12 pl-5 pr-1.5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-3 transition shadow-[var(--shadow-soft)] whitespace-nowrap"
            >
              <span>{isEn ? 'Search hotels' : 'Cari hotel'}</span>
              <span className="w-9 h-9 rounded-full bg-[var(--surface)] text-[var(--ink)] flex items-center justify-center">
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </span>
            </Link>
          </div>

          {/* Mobile & Tablet Actions */}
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
              aria-label={isEn ? 'Search destinations' : 'Cari destinasi'}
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

        {/* Mobile Search Bar */}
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
                placeholder={isEn ? 'Search destinations...' : 'Cari destinasi...'}
                className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </form>
            <div className="relative">{renderSearchResultsDropdown()}</div>
          </div>
        )}
      </header>

      {/* Mobile Drawer */}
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
                  const isActive = activeNav === item.id;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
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
                      href="/my-bookings"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-[var(--canvas)] text-sm font-medium text-[var(--text)]"
                    >
                      <CalendarCheck className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
                      <span>{isEn ? 'My Bookings' : 'Booking Saya'}</span>
                    </Link>
                    <Link
                      href="/my-stay"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-[var(--bronze)]/10 text-sm font-semibold text-[var(--bronze)]"
                    >
                      <CalendarCheck className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
                      <span>{isEn ? 'My Stay Hub' : 'Hub Menginap Saya'}</span>
                    </Link>
                    <Link
                      href="/profile"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-3 rounded-full border border-[var(--border)] text-sm font-medium text-[var(--text)]"
                    >
                      <User className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
                      <span>{user.name}</span>
                    </Link>
                  </>
                ) : (
                  <div className="space-y-2">
                    <Link
                      href="/login"
                      onClick={() => setDrawerOpen(false)}
                      className="block text-center py-3 rounded-full border border-[var(--ink)] text-sm font-medium text-[var(--text)]"
                    >
                      {isEn ? 'Guest Login' : 'Masuk Tamu'}
                    </Link>
                    <Link
                      href="/partner/login"
                      onClick={() => setDrawerOpen(false)}
                      className="block text-center py-3 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-sm font-medium text-[var(--text)]"
                    >
                      {isEn ? 'Hotel Partner Login' : 'Masuk Mitra Hotel'}
                    </Link>
                  </div>
                )}
              </div>
            </div>

            <Link
              href="/search"
              onClick={() => setDrawerOpen(false)}
              className="mt-6 h-12 pl-5 pr-2 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-sm font-semibold flex items-center justify-between"
            >
              <span>{isEn ? 'Search hotels' : 'Cari hotel'}</span>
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
