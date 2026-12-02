'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Briefcase, User } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'user' | 'staff'>('user');
  const [email, setEmail] = useState('tamu@aegora.com');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (nextMode: 'user' | 'staff') => {
    setMode(nextMode);
    setEmail(nextMode === 'staff' ? 'admin@aegora.com' : 'tamu@aegora.com');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login gagal.');
        return;
      }
      router.push(data.redirectTo || '/chat');
      router.refresh();
    } catch {
      setError('Terjadi kendala jaringan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#FAF5E8]">
      <div className="w-full max-w-md bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl overflow-hidden mx-auto bg-[#350711] border border-[#571724]/20 shadow-md">
            <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-cover" />
          </div>
          <h2 className="font-serif text-2xl font-bold text-[#3B121C]">Selamat Datang</h2>
          <p className="text-xs text-stone-500">Masuk untuk mengakses AI Concierge 24/7 dan riwayat percakapan</p>
        </div>

        <div className="grid grid-cols-2 p-1 bg-[#F0E7D3] rounded-2xl border border-[#DFCFA8] text-xs font-bold text-center">
          <button
            type="button"
            onClick={() => switchMode('user')}
            className={`py-2 rounded-xl transition inline-flex items-center justify-center gap-1.5 ${
              mode === 'user' ? 'bg-[#571724] text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Tamu Hotel</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('staff')}
            className={`py-2 rounded-xl transition inline-flex items-center justify-center gap-1.5 ${
              mode === 'staff' ? 'bg-[#571724] text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Portal Staf</span>
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl p-3">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-bold text-[#3B121C] mb-1">
              {mode === 'staff' ? 'Alamat Email Staf Hotel' : 'Alamat Email Tamu'}
            </label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F2E4] border border-[#DFCFA8] text-xs sm:text-sm text-stone-800 focus:outline-none focus:border-[#571724]"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-bold text-[#3B121C] mb-1">
              Password
            </label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F2E4] border border-[#DFCFA8] text-xs sm:text-sm text-stone-800 focus:outline-none focus:border-[#571724]"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-500">Sesi terenkripsi 7 hari</span>
            <Link href="/" className="text-[#571724] font-semibold hover:underline">
              Ke Beranda
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#571724] text-white font-bold text-xs sm:text-sm hover:bg-[#440F1B] active:scale-[0.98] transition shadow-md disabled:opacity-60"
          >
            {loading
              ? 'Memproses...'
              : mode === 'staff'
                ? 'Masuk ke Dashboard Operasional'
                : 'Masuk ke Concierge Chat'}
          </button>
        </form>

        {mode === 'user' && (
          <div className="text-center text-xs text-stone-600 pt-2 border-t border-[#EBE1CF]">
            Belum memiliki akun tamu?{' '}
            <Link href="/register" className="font-bold text-[#571724] hover:underline">
              Daftar Sekarang
            </Link>
          </div>
        )}

        <div className="bg-[#F3EAD5] border border-[#DECFA8] rounded-2xl p-3 text-center text-xs space-y-1">
          <span className="font-bold text-[#571724] text-[11px] uppercase tracking-wide">Akun Demo Siap Uji:</span>
          {mode === 'user' ? (
            <p className="text-[11px] text-stone-600">
              Tamu: <code>tamu@aegora.com</code> | Pass: <code>password123</code>
            </p>
          ) : (
            <p className="text-[11px] text-stone-600">
              Staf: <code>admin@aegora.com</code> | Pass: <code>password123</code>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
