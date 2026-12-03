'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BedDouble, CalendarDays, CheckCircle2, KeyRound, MessageSquare, Pencil, Users, X } from 'lucide-react';
import type { SerializedBooking } from '@/lib/bookings';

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
    await fetch('/api/auth/logout', { method: 'POST' });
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
      <div className="min-h-screen flex items-center justify-center bg-[#FAF5E8] text-xs font-semibold text-[#571724]">
        Memuat profil tamu...
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF5E8]">
      <header className="w-full bg-[#FAF5E8]/90 backdrop-blur-md border-b border-[#EBE1CF] sticky top-0 z-40 px-4 sm:px-8 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#571724]/20 shadow-xs shrink-0 bg-[#350711]">
              <img src="/images/aegora-logo.jpg" alt="Aegora Assist Logo" className="w-full h-full object-cover" />
            </div>
            <div>
              <h1 className="font-serif font-bold text-base sm:text-lg text-[#3A111C] tracking-tight group-hover:text-[#571724] transition">
                Aegora Assist
              </h1>
              <p className="text-[10px] text-stone-500 uppercase tracking-widest font-semibold">
                Profil Tamu &amp; Riwayat
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/chat"
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#571724] text-white hover:bg-[#430F1A] shadow-xs transition active:scale-95"
            >
              <MessageSquare className="w-3.5 h-3.5 text-amber-200" />
              <span>Buka Chat Concierge</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-800 border border-rose-200 hover:bg-rose-50 transition"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {successMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-medium">{successMsg}</span>
            </div>
            <button type="button" onClick={() => setSuccessMsg('')} className="text-emerald-700 font-bold text-xs">
              ✕
            </button>
          </div>
        )}

        <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-6 sm:p-8 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-8 flex items-center gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#3B0A14] text-amber-200 font-serif font-bold text-2xl sm:text-3xl flex items-center justify-center shadow-md shrink-0">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#3B121C]">{user.name}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-[#571724] border border-[#DFCFA8]">
                  {user.role === 'staff' ? 'Staf Hotel' : 'Tamu Terverifikasi'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-stone-600">
                {user.email} • Telp: {user.phone || 'Belum diisi'}
              </p>
              <p className="text-[11px] text-stone-400">
                Bergabung sejak {new Date(user.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
              </p>
            </div>
          </div>

          <div className="md:col-span-4 flex md:justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setError('');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#FAF5E8] border border-[#DFCFA8] text-[#4A1521] hover:bg-[#F3EAD7] transition shadow-xs"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Profil</span>
            </button>
            <Link
              href="/chat"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#571724] text-white hover:bg-[#430F1A] transition shadow-xs"
            >
              + Sesi Chat Baru
            </Link>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-[#3B121C]">Kamar yang Sudah Dipesan</h3>
              <p className="text-xs text-stone-500">Daftar reservasi kamar yang tercatat pada akun Anda</p>
            </div>
            <span className="text-xs font-bold text-stone-600 bg-[#F3EAD5] px-3 py-1 rounded-xl border border-[#DFCFA8]">
              Total {bookings.length} Reservasi
            </span>
          </div>

          {bookings.length === 0 ? (
            <div className="bg-[#FBF8F1] border border-dashed border-[#DFCFA8] rounded-3xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#3B0A14] text-amber-200 flex items-center justify-center mx-auto">
                <BedDouble className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="font-serif font-bold text-base text-[#3B121C]">Belum Ada Kamar yang Dipesan</h4>
                <p className="text-xs text-stone-500 max-w-sm mx-auto">
                  Anda belum memiliki reservasi kamar. Pesan kamar langsung melalui Aegora Assist kapan saja.
                </p>
              </div>
              <Link
                href="/chat?prompt=Saya%20ingin%20pesan%20kamar"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition shadow-sm"
              >
                Pesan Kamar Sekarang &rarr;
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bookings.map((b) => {
                const statusBadgeClass =
                  b.status === 'confirmed' || b.status === 'checked_in'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : b.status === 'cancelled'
                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                      : b.status === 'completed'
                        ? 'bg-stone-100 text-stone-700 border-stone-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200';

                return (
                  <div
                    key={b.id}
                    className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-2xl p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#571724] text-amber-200 flex items-center justify-center shrink-0">
                          <BedDouble className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-serif font-bold text-base text-[#3B121C] truncate">{b.roomType}</h4>
                          <p className="text-[11px] font-mono text-stone-500">{b.bookingCode}</p>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${statusBadgeClass}`}>
                        {b.statusLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-stone-600 bg-[#FAF5E8] border border-[#EFE5D3] rounded-xl p-3">
                      <div className="flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-[#571724] shrink-0" />
                        <span>
                          {b.checkInFormatted} – {b.checkOutFormatted}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#571724] shrink-0" />
                        <span>
                          {b.guestName} ({b.guestCount} Tamu)
                        </span>
                      </div>
                    </div>

                    {b.specialRequests && (
                      <p className="text-[11px] text-stone-500 italic">
                        Permintaan khusus: {b.specialRequests}
                      </p>
                    )}

                    <div className="pt-2 border-t border-[#EFE5D3] flex items-center justify-between text-[11px]">
                      <span className="text-stone-400">
                        Dipesan {new Date(b.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                      <Link
                        href="/chat?prompt=Saya%20ingin%20pesan%20kamar"
                        className="font-bold text-[#571724] hover:underline"
                      >
                        Pesan Kamar Lagi &rarr;
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-[#3B121C]">Riwayat Percakapan Concierge</h3>
              <p className="text-xs text-stone-500">Daftar sesi tanya-jawab Anda dengan Aegora Assist</p>
            </div>
            <span className="text-xs font-bold text-stone-600 bg-[#F3EAD5] px-3 py-1 rounded-xl border border-[#DFCFA8]">
              Total {conversations.length} Sesi
            </span>
          </div>

          {conversations.length === 0 ? (
            <div className="bg-[#FBF8F1] border border-dashed border-[#DFCFA8] rounded-3xl p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#3B0A14] text-amber-200 flex items-center justify-center mx-auto">
                <MessageSquare className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="font-serif font-bold text-base text-[#3B121C]">Belum Ada Riwayat Percakapan</h4>
                <p className="text-xs text-stone-500 max-w-sm mx-auto">
                  Anda belum memulai obrolan dengan Aegora Assist. Mulai obrolan untuk memesan fasilitas, makanan, atau reservasi kamar.
                </p>
              </div>
              <Link
                href="/chat"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition shadow-sm"
              >
                Mulai Obrolan Sekarang &rarr;
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className="bg-[#FBF8F1] border border-[#E5DAC4] hover:border-[#571724]/40 rounded-2xl p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-4 group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-stone-500">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#571724]">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{conv._count.messages} Pesan</span>
                      </span>
                      <span>{new Date(conv.updatedAt).toLocaleDateString('id-ID')}</span>
                    </div>
                    <h4 className="font-bold text-sm text-[#3B121C] group-hover:text-[#571724] transition line-clamp-2">
                      {conv.title || 'Percakapan Tanpa Judul'}
                    </h4>
                    {conv.messages[0] && (
                      <p className="text-xs text-stone-500 line-clamp-2 italic">
                        &ldquo;{conv.messages[0].content.slice(0, 90)}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#EFE5D3] flex items-center justify-between">
                    <span className="text-[10px] text-stone-400 font-mono">
                      {new Date(conv.createdAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <Link
                      href={`/chat?session_id=${encodeURIComponent(conv.sessionId)}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#571724] hover:underline"
                    >
                      <span>Lanjutkan Chat</span>
                      <span>&rarr;</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-[#E9DFCE] pb-3">
              <h3 className="font-serif text-lg font-bold text-[#3B121C]">Perbarui Profil Tamu</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl p-3">{error}</div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8] text-stone-800 focus:outline-none focus:border-[#571724]"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Nomor WhatsApp / HP</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8] text-stone-800 focus:outline-none focus:border-[#571724]"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Alamat Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8] text-stone-800 focus:outline-none focus:border-[#571724]"
                />
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={togglePasswordSection}
                  className="text-xs font-bold text-[#571724] hover:underline inline-flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{showPasswordFields ? 'Batalkan ubah kata sandi' : 'Lupa / Ubah kata sandi?'}</span>
                </button>
              </div>

              {showPasswordFields && (
                <div className="space-y-3 pt-2 border-t border-[#EFE5D3]">
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Kata Sandi Baru</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8] text-stone-800 focus:outline-none focus:border-[#571724]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Konfirmasi Kata Sandi Baru</label>
                    <input
                      type="password"
                      value={passwordConfirmation}
                      onChange={(e) => setPasswordConfirmation(e.target.value)}
                      placeholder="Ulangi kata sandi baru"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8] text-stone-800 focus:outline-none focus:border-[#571724]"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#DFCFA8] text-stone-600 font-semibold hover:bg-[#F3EAD7]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#571724] text-white font-bold hover:bg-[#440F1B] shadow-sm disabled:opacity-60"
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
