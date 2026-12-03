'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Briefcase, User } from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';

export default function LoginPage() {
  const router = useRouter();
  const { lang, isEn, setLang } = useLanguage();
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
        setError(data.error || (isEn ? 'Login failed.' : 'Login gagal.'));
        return;
      }
      router.push(data.redirectTo || '/chat');
      router.refresh();
    } catch {
      setError(isEn ? 'Network error. Please try again.' : 'Terjadi kendala jaringan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="main-content" className="min-h-screen flex items-center justify-center p-4 md:p-8 bg-sand-textured">
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 sm:p-8 shadow-[var(--shadow-float)] space-y-6 aegora-fade-in-up">
        <div className="flex justify-end">
          <div className="flex items-center bg-[var(--canvas)] border border-[var(--border)] p-0.5 rounded-full text-xs font-semibold">
            <button
              type="button"
              onClick={() => setLang('id')}
              className={`px-3 py-1 rounded-full transition ${
                lang === 'id' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1 rounded-full transition ${
                lang === 'en' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div className="text-center space-y-2">
          <Link
            href="/"
            className="w-24 h-16 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--border)] overflow-hidden mx-auto flex items-center justify-center shadow-xs"
            aria-label={isEn ? 'Back to home' : 'Kembali ke beranda'}
          >
            <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
          </Link>
          <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
            {isEn ? 'AEGORA GUEST & STAFF PORTAL' : 'PORTAL TAMU & STAF AEGORA'}
          </p>
          <h1 className="font-serif text-[38px] leading-[1.05] font-medium text-[var(--text)]">
            {isEn ? (
              <>
                Welcome <span className="italic text-[var(--bronze)]">Back</span>
              </>
            ) : (
              <>
                Selamat <span className="italic text-[var(--bronze)]">Datang</span>
              </>
            )}
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            {isEn
              ? 'Sign in to access 24/7 AI Concierge, room bookings, and your journey history.'
              : 'Masuk untuk mengakses AI Concierge 24/7, booking kamar, dan riwayat perjalanan Anda.'}
          </p>
        </div>

        <div className="grid grid-cols-2 p-1 bg-[var(--canvas)] rounded-full border border-[var(--border)] text-sm font-semibold">
          <button
            type="button"
            onClick={() => switchMode('user')}
            className={`h-11 rounded-full transition inline-flex items-center justify-center gap-2 ${
              mode === 'user'
                ? 'bg-[var(--ink)] text-[var(--text-inverse)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <User className="w-4 h-4" strokeWidth={1.5} />
            <span>{isEn ? 'Hotel Guest' : 'Tamu Hotel'}</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('staff')}
            className={`h-11 rounded-full transition inline-flex items-center justify-center gap-2 ${
              mode === 'staff'
                ? 'bg-[var(--ink)] text-[var(--text-inverse)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <Briefcase className="w-4 h-4" strokeWidth={1.5} />
            <span>{isEn ? 'Staff Portal' : 'Portal Staf'}</span>
          </button>
        </div>

        {error && (
          <div className="rounded-[var(--r-sm)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)] text-sm p-3.5 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {mode === 'staff'
                ? isEn
                  ? 'Staff Email Address'
                  : 'Alamat Email Staf Hotel'
                : isEn
                  ? 'Guest Email Address'
                  : 'Alamat Email Tamu'}
            </label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {isEn ? 'Password' : 'Kata Sandi'}
            </label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
            />
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--text-muted)]">
              {isEn ? '7-day encrypted session' : 'Sesi terenkripsi 7 hari'}
            </span>
            <Link href="/" className="text-[var(--sea)] font-semibold hover:underline">
              {isEn ? 'Back to Home' : 'Ke Beranda'}
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] font-semibold text-sm inline-flex items-center justify-center gap-2 transition shadow-[var(--shadow-soft)] disabled:opacity-45"
          >
            <span>
              {loading
                ? isEn
                  ? 'Signing in...'
                  : 'Memproses...'
                : mode === 'staff'
                  ? isEn
                    ? 'Open Operations Dashboard'
                    : 'Masuk ke Dashboard Operasional'
                  : isEn
                    ? 'Enter Concierge Chat'
                    : 'Masuk ke Concierge Chat'}
            </span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </form>

        {mode === 'user' && (
          <div className="text-center text-sm text-[var(--text-muted)] pt-3 border-t border-[var(--border)]">
            {isEn ? "Don't have a guest account yet?" : 'Belum memiliki akun tamu?'}{' '}
            <Link href="/register" className="font-semibold text-[var(--sea)] hover:underline">
              {isEn ? 'Register Now' : 'Daftar Sekarang'}
            </Link>
          </div>
        )}

        <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-[var(--r-md)] p-3.5 text-center text-xs space-y-1">
          <span className="font-semibold text-[var(--bronze)] uppercase tracking-[0.16em]">
            {isEn ? 'Demo Account' : 'Akun Demo Siap Uji'}
          </span>
          {mode === 'user' ? (
            <p className="text-[var(--text-muted)]">
              {isEn ? 'Guest' : 'Tamu'}: <code className="text-[var(--text)]">tamu@aegora.com</code> | Pass:{' '}
              <code className="text-[var(--text)]">password123</code>
            </p>
          ) : (
            <p className="text-[var(--text-muted)]">
              {isEn ? 'Staff' : 'Staf'}: <code className="text-[var(--text)]">admin@aegora.com</code> | Pass:{' '}
              <code className="text-[var(--text)]">password123</code>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
