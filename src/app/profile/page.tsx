'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Heart,
  KeyRound,
  LogOut,
  MessageSquare,
  Pencil,
  Star,
  Users,
  X,
} from 'lucide-react';
import type { SerializedBooking } from '@/lib/bookings';
import PublicNavbar from '@/components/PublicNavbar';
import PublicFooter from '@/components/PublicFooter';
import { useWishlist } from '@/components/WishlistContext';
import { useLanguage } from '@/components/LanguageContext';
import { useAuth } from '@/components/AuthContext';

interface UserData {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  createdAt: string;
}

interface ConversationItem {
  id: number;
  sessionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  _count: { messages: number };
  messages: { content: string }[];
}

export default function ProfilePage() {
  const router = useRouter();
  const { savedPlaces, toggleSave } = useWishlist();
  const { isEn } = useLanguage();
  const { logout } = useAuth();

  const [user, setUser] = useState<UserData | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [bookings, setBookings] = useState<SerializedBooking[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    fetch('/api/profile')
      .then((res) => {
        if (res.status === 401) {
          router.push('/login');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setName(data.user.name);
          setPhone(data.user.phone || '');
          setEmail(data.user.email);
          setConversations(data.conversations || []);
          setBookings(data.bookings || []);
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  const handleLogout = async () => {
    await logout();
    router.push('/');
    router.refresh();
  };

  const togglePasswordSection = () => {
    if (showPasswordFields) {
      setShowPasswordFields(false);
      setPassword('');
      setPasswordConfirmation('');
    } else {
      setShowPasswordFields(true);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccessMsg('');

    try {
      const payload: Record<string, string> = { name, phone, email };
      if (showPasswordFields && password) {
        payload.password = password;
        payload.password_confirmation = passwordConfirmation;
      }

      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui profil.');
        return;
      }

      setUser(data.user);
      setSuccessMsg(data.message || 'Profil Anda berhasil diperbarui!');
      setModalOpen(false);
      setShowPasswordFields(false);
      setPassword('');
      setPasswordConfirmation('');
      router.refresh();
    } catch {
      setError('Terjadi kendala jaringan.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--canvas)] p-6 md:p-12">
        <div className="max-w-[1280px] mx-auto space-y-6 animate-pulse">
          <div className="h-[300px] rounded-[var(--r-lg)] bg-[var(--sand)]" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-44 rounded-[var(--r-md)] bg-[var(--sand)]" />
            <div className="h-44 rounded-[var(--r-md)] bg-[var(--sand)]" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <PublicNavbar />

      <main id="main-content" className="flex-1 pb-16">
        {/* PageHero (Section 6.1 & 6.2: Booking saya) */}
        <section className="p-4 md:p-6">
          <div className="relative max-w-[1280px] mx-auto h-[300px] md:h-[380px] rounded-[var(--r-lg)] overflow-hidden shadow-[var(--shadow-soft)] flex items-end">
            <img
              src="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1600&q=80"
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(246,239,228,.95) 0%, rgba(246,239,228,.75) 45%, rgba(246,239,228,.2) 100%)',
              }}
            />
            <div className="relative z-10 max-w-[1280px] w-full mx-auto px-6 md:px-10 pb-8 md:pb-10 space-y-2">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                <Link href="/" className="hover:underline">
                  {isEn ? 'Home' : 'Beranda'}
                </Link>{' '}
                / {isEn ? 'My Bookings & Profile' : 'Booking Saya & Profil'}
              </p>
              <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                {isEn ? 'GUEST SANCTUARY' : 'SUAKA TAMU'}
              </p>
              <h1 className="font-serif font-medium text-[38px] md:text-[56px] leading-[1.05] text-[var(--text)]">
                {isEn ? (
                  <>
                    Your <span className="italic text-[var(--bronze)]">upcoming</span> journeys
                  </>
                ) : (
                  <>
                    Perjalanan <span className="italic text-[var(--bronze)]">mendatang</span> Anda
                  </>
                )}
              </h1>
              <p className="text-sm md:text-base text-[var(--text-muted)] max-w-lg">
                {isEn
                  ? 'Manage your guest profile, booked rooms, saved destinations, and concierge chat history.'
                  : 'Kelola profil tamu, kamar yang sudah dipesan, destinasi tersimpan, serta riwayat percakapan concierge.'}
              </p>
            </div>
          </div>
        </section>

        <div className="max-w-[1280px] mx-auto px-4 md:px-8 xl:px-12 space-y-12 pt-4">
          {successMsg && (
            <div className="bg-[var(--surface)] border border-[var(--success)]/40 text-[var(--success)] text-sm rounded-[var(--r-md)] p-4 flex items-center justify-between gap-3 shadow-[var(--shadow-soft)]">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0" strokeWidth={1.5} />
                <span className="font-medium">{successMsg}</span>
              </div>
              <button type="button" onClick={() => setSuccessMsg('')} className="text-xs font-semibold">
                Tutup
              </button>
            </div>
          )}

          {/* Profile Card */}
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 sm:p-8 shadow-[var(--shadow-soft)] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[var(--ink)] text-[var(--bronze-light)] font-serif font-medium text-3xl flex items-center justify-center shrink-0">
                {user.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--text)]">{user.name}</h2>
                  <span className="px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.16em] bg-[var(--canvas)] text-[var(--bronze)] border border-[var(--border)]">
                    {user.role === 'staff' ? 'Staf Hotel' : 'Tamu Terverifikasi'}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-muted)]">
                  {user.email} · Telp: {user.phone || 'Belum diisi'}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Bergabung sejak{' '}
                  {new Date(user.createdAt).toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setModalOpen(true);
                }}
                className="h-12 px-5 rounded-full border border-[var(--ink)] text-sm font-semibold text-[var(--text)] hover:bg-[var(--canvas)] inline-flex items-center gap-2 transition"
              >
                <Pencil className="w-4 h-4" strokeWidth={1.5} />
                <span>Edit Profil</span>
              </button>
              <Link
                href="/chat"
                className="h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2 transition"
              >
                <span>Buka Concierge</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="h-12 px-5 rounded-full border border-[var(--danger)]/40 text-[var(--danger)] hover:bg-[var(--danger)]/10 text-sm font-semibold inline-flex items-center gap-2 transition"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.5} />
                <span>Keluar</span>
              </button>
            </div>
          </section>

          {/* Booked Rooms Section */}
          <section className="space-y-5">
            <div className="flex items-end justify-between gap-3 flex-wrap">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                  {isEn ? 'ROOM RESERVATIONS' : 'RESERVASI KAMAR'}
                </p>
                <h2 className="font-serif text-[30px] font-medium text-[var(--text)]">
                  {isEn ? (
                    <>
                      Your <span className="italic text-[var(--bronze)]">Booked</span> Rooms
                    </>
                  ) : (
                    <>
                      Kamar yang <span className="italic text-[var(--bronze)]">Sudah</span> Dipesan
                    </>
                  )}
                </h2>
              </div>
              <span className="px-4 py-1.5 rounded-full bg-[var(--sand)] text-xs font-semibold text-[var(--text)]">
                {isEn ? `Total ${bookings.length} Bookings` : `Total ${bookings.length} Reservasi`}
              </span>
            </div>

            {bookings.length === 0 ? (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-10 text-center space-y-4">
                <BedDouble className="w-10 h-10 text-[var(--bronze)] mx-auto" strokeWidth={1.5} />
                <div className="space-y-1">
                  <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                    Belum Ada Kamar yang Dipesan
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
                    Anda belum memiliki reservasi kamar. Pesan kamar langsung melalui Aegora Assist kapan saja.
                  </p>
                </div>
                <Link
                  href="/chat?prompt=Saya%20ingin%20pesan%20kamar"
                  className="h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2 transition"
                >
                  <span>Pesan Kamar Sekarang</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {bookings.map((b) => {
                  const statusTone =
                    b.status === 'confirmed' || b.status === 'checked_in'
                      ? 'bg-[var(--success)]/12 text-[var(--success)] border-[var(--success)]/30'
                      : b.status === 'cancelled'
                        ? 'bg-[var(--danger)]/12 text-[var(--danger)] border-[var(--danger)]/30'
                        : 'bg-[var(--canvas)] text-[var(--bronze)] border-[var(--border)]';

                  return (
                    <div
                      key={b.id}
                      className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-6 shadow-[var(--shadow-soft)] space-y-4 aegora-card-hover"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-11 h-11 rounded-full bg-[var(--ink)] text-[var(--bronze-light)] flex items-center justify-center shrink-0">
                            <BedDouble className="w-5 h-5" strokeWidth={1.5} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="font-serif text-xl font-semibold text-[var(--text)] truncate">
                              {b.roomType}
                            </h3>
                            <p className="text-xs font-mono text-[var(--text-muted)]">{b.bookingCode}</p>
                          </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold border shrink-0 ${statusTone}`}>
                          {b.statusLabel}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-[var(--text)] bg-[var(--canvas)] rounded-[var(--r-sm)] p-3.5">
                        <div className="flex items-center gap-2">
                          <CalendarDays className="w-4 h-4 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
                          <span>
                            {b.checkInFormatted} – {b.checkOutFormatted}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
                          <span>
                            {b.guestName} ({b.guestCount} Tamu)
                          </span>
                        </div>
                      </div>

                      {b.specialRequests && (
                        <p className="text-xs text-[var(--text-muted)] italic">
                          Permintaan khusus: {b.specialRequests}
                        </p>
                      )}

                      <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                        <span className="text-[var(--text-muted)]">
                          Dipesan{' '}
                          {new Date(b.createdAt).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        <Link
                          href="/chat?prompt=Saya%20ingin%20pesan%20kamar"
                          className="font-semibold text-[var(--sea)] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Pesan Kamar Lagi</span>
                          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Saved Wishlist Destinations (Section 6.2: Wishlist) */}
          <section id="wishlist" className="scroll-mt-24 space-y-5">
            <div className="flex items-end justify-between gap-3 flex-wrap">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                  {isEn ? 'SAVED PLACES' : 'DESTINASI TERSIMPAN'}
                </p>
                <h2 className="font-serif text-[30px] font-medium text-[var(--text)]">
                  {isEn ? (
                    <>
                      Your <span className="italic text-[var(--bronze)]">saved</span> sanctuaries
                    </>
                  ) : (
                    <>
                      Suaka <span className="italic text-[var(--bronze)]">pilihan</span> Anda
                    </>
                  )}
                </h2>
              </div>
              <span className="px-4 py-1.5 rounded-full bg-[var(--sand)] text-xs font-semibold text-[var(--text)]">
                {isEn ? `${savedPlaces.length} Saved` : `${savedPlaces.length} Tersimpan`}
              </span>
            </div>

            {savedPlaces.length === 0 ? (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-8 text-center space-y-3">
                <Heart className="w-8 h-8 text-[var(--bronze)] mx-auto" strokeWidth={1.5} />
                <p className="text-sm text-[var(--text-muted)]">
                  Belum ada destinasi tersimpan. Tekan ikon hati di halaman utama untuk menyimpan destinasi favorit.
                </p>
                <Link
                  href="/#destinations"
                  className="h-11 px-5 rounded-full border border-[var(--ink)] text-sm font-semibold text-[var(--text)] inline-flex items-center gap-2"
                >
                  <span>Jelajahi Destinasi</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {savedPlaces.map((place) => (
                  <div
                    key={place.id}
                    className="bg-[var(--surface)] rounded-[var(--r-md)] p-3 shadow-[var(--shadow-soft)] aegora-card-hover space-y-3"
                  >
                    <div className="relative aspect-[4/3] rounded-[var(--r-sm)] overflow-hidden">
                      <img src={place.image} alt={place.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        aria-label={`Hapus ${place.name} dari wishlist`}
                        onClick={() => toggleSave(place)}
                        className="absolute top-2.5 right-2.5 w-11 h-11 rounded-full bg-[var(--surface)]/92 flex items-center justify-center"
                      >
                        <Heart className="w-4 h-4 fill-[var(--danger)] text-[var(--danger)]" strokeWidth={1.5} />
                      </button>
                    </div>
                    <div className="px-1.5 pb-1.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-[var(--bronze)] text-[var(--bronze)]" strokeWidth={1.5} />
                          {place.rating} · {place.region}
                        </span>
                        <h3 className="font-serif text-xl font-semibold text-[var(--text)]">{place.name}</h3>
                      </div>
                      <Link
                        href={`/chat?new=1&prompt=${encodeURIComponent(`Saya ingin memesan perjalanan ke ${place.name}`)}`}
                        aria-label={`Pesan ${place.name}`}
                        className="w-11 h-11 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] flex items-center justify-center shrink-0"
                      >
                        <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Concierge Chat History */}
          <section className="space-y-5">
            <div className="flex items-end justify-between gap-3 flex-wrap">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                  {isEn ? 'CONCIERGE HISTORY' : 'RIWAYAT CONCIERGE'}
                </p>
                <h2 className="font-serif text-[30px] font-medium text-[var(--text)]">
                  {isEn ? (
                    <>
                      Your <span className="italic text-[var(--bronze)]">Concierge</span> Conversations
                    </>
                  ) : (
                    <>
                      Riwayat <span className="italic text-[var(--bronze)]">Percakapan</span> Anda
                    </>
                  )}
                </h2>
              </div>
              <span className="px-4 py-1.5 rounded-full bg-[var(--sand)] text-xs font-semibold text-[var(--text)]">
                {isEn ? `Total ${conversations.length} Sessions` : `Total ${conversations.length} Sesi`}
              </span>
            </div>

            {conversations.length === 0 ? (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-10 text-center space-y-4">
                <MessageSquare className="w-9 h-9 text-[var(--bronze)] mx-auto" strokeWidth={1.5} />
                <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
                  Anda belum memulai obrolan dengan Aegora Assist. Mulai obrolan untuk memesan fasilitas atau kamar.
                </p>
                <Link
                  href="/chat"
                  className="h-12 px-6 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2"
                >
                  <span>Mulai Obrolan Sekarang</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-soft)] aegora-card-hover flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--bronze)]">
                          <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
                          <span>{conv._count.messages} Pesan</span>
                        </span>
                        <span>{new Date(conv.updatedAt).toLocaleDateString('id-ID')}</span>
                      </div>
                      <h3 className="font-serif text-xl font-semibold text-[var(--text)] line-clamp-2">
                        {conv.title || 'Percakapan Tanpa Judul'}
                      </h3>
                      {conv.messages[0] && (
                        <p className="text-sm text-[var(--text-muted)] line-clamp-2 italic">
                          &ldquo;{conv.messages[0].content.slice(0, 90)}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                      <span className="text-[var(--text-muted)]">
                        {new Date(conv.createdAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <Link
                        href={`/chat?session_id=${encodeURIComponent(conv.sessionId)}`}
                        className="font-semibold text-[var(--sea)] hover:underline inline-flex items-center gap-1"
                      >
                        <span>Lanjutkan</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <PublicFooter />

      {/* Edit Profile Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[70] bg-[rgba(38,35,29,0.5)] backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] max-w-md w-full p-6 sm:p-7 shadow-[var(--shadow-float)] space-y-5 aegora-fade-in-up">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                Perbarui <span className="italic text-[var(--bronze)]">Profil</span> Tamu
              </h3>
              <button
                type="button"
                aria-label="Tutup modal edit profil"
                onClick={() => setModalOpen(false)}
                className="w-11 h-11 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text)]"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            {error && (
              <div className="rounded-[var(--r-sm)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)] text-sm p-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label htmlFor="prof-name" className="block text-sm font-semibold text-[var(--text)] mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                />
              </div>

              <div>
                <label htmlFor="prof-phone" className="block text-sm font-semibold text-[var(--text)] mb-1">
                  Nomor WhatsApp / HP
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                />
              </div>

              <div>
                <label htmlFor="prof-email" className="block text-sm font-semibold text-[var(--text)] mb-1">
                  Alamat Email
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={togglePasswordSection}
                  className="text-sm font-semibold text-[var(--sea)] hover:underline inline-flex items-center gap-1.5"
                >
                  <KeyRound className="w-4 h-4" strokeWidth={1.5} />
                  <span>{showPasswordFields ? 'Batalkan ubah kata sandi' : 'Ubah kata sandi?'}</span>
                </button>
              </div>

              {showPasswordFields && (
                <div className="space-y-3 pt-2 border-t border-[var(--border)]">
                  <div>
                    <label htmlFor="prof-pass" className="block text-sm font-semibold text-[var(--text)] mb-1">
                      Kata Sandi Baru
                    </label>
                    <input
                      id="prof-pass"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-pass-confirm" className="block text-sm font-semibold text-[var(--text)] mb-1">
                      Konfirmasi Kata Sandi Baru
                    </label>
                    <input
                      id="prof-pass-confirm"
                      type="password"
                      value={passwordConfirmation}
                      onChange={(e) => setPasswordConfirmation(e.target.value)}
                      placeholder="Ulangi kata sandi baru"
                      className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-12 px-5 rounded-full border border-[var(--ink)] text-sm font-semibold text-[var(--text)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold disabled:opacity-45"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
