'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';
import { useAuth } from '@/components/AuthContext';

export default function RegisterPage() {
  const router = useRouter();
  const { lang, isEn, setLang } = useLanguage();
  const { setAuthUser } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          email,
          password,
          password_confirmation: passwordConfirmation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (isEn ? 'Registration failed.' : 'Pendaftaran gagal.'));
        return;
      }
      if (data.user) {
        setAuthUser(data.user);
      }
      router.push(data.redirectTo || '/chat');
      router.refresh();
    } catch {
      setError(isEn ? 'Network error.' : 'Terjadi kendala jaringan.');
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
            {isEn ? 'JOIN AEGORA JOURNEYS' : 'GABUNG BERSAMA AEGORA'}
          </p>
          <h1 className="font-serif text-[38px] leading-[1.05] font-medium text-[var(--text)]">
            {isEn ? (
              <>
                Create Guest <span className="italic text-[var(--bronze)]">Account</span>
              </>
            ) : (
              <>
                Daftar Akun <span className="italic text-[var(--bronze)]">Tamu</span>
              </>
            )}
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            {isEn
              ? 'Enjoy seamless AI Concierge service, room bookings, and journey history.'
              : 'Nikmati kemudahan layanan AI Concierge, pemesanan kamar, & riwayat perjalanan Anda.'}
          </p>
        </div>

        {error && (
          <div className="rounded-[var(--r-sm)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)] text-sm p-3.5 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {isEn ? 'Full Name' : 'Nama Lengkap Tamu'}
            </label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isEn ? 'e.g. Hendra Wijaya' : 'Contoh: Hendra Wijaya'}
              required
              className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
            />
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {isEn ? 'WhatsApp / Phone Number' : 'Nomor WhatsApp / HP'}
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="081234567890"
              required
              className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {isEn ? 'Email Address' : 'Alamat Email'}
            </label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              required
              className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {isEn ? 'Password (Min. 6 Characters)' : 'Kata Sandi (Min. 6 Karakter)'}
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full h-[52px] pl-4 pr-12 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? isEn
                      ? 'Hide password'
                      : 'Sembunyikan kata sandi'
                    : isEn
                      ? 'Show password'
                      : 'Tampilkan kata sandi'
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text)] transition"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" strokeWidth={1.5} />
                ) : (
                  <Eye className="w-5 h-5" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="reg-password-confirm" className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {isEn ? 'Confirm Password' : 'Konfirmasi Kata Sandi'}
            </label>
            <div className="relative">
              <input
                id="reg-password-confirm"
                type={showPasswordConfirmation ? 'text' : 'password'}
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                required
                className="w-full h-[52px] pl-4 pr-12 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
              />
              <button
                type="button"
                onClick={() => setShowPasswordConfirmation((prev) => !prev)}
                aria-label={
                  showPasswordConfirmation
                    ? isEn
                      ? 'Hide confirm password'
                      : 'Sembunyikan konfirmasi kata sandi'
                    : isEn
                      ? 'Show confirm password'
                      : 'Tampilkan konfirmasi kata sandi'
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text)] transition"
              >
                {showPasswordConfirmation ? (
                  <EyeOff className="w-5 h-5" strokeWidth={1.5} />
                ) : (
                  <Eye className="w-5 h-5" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] font-semibold text-sm inline-flex items-center justify-center gap-2 transition shadow-[var(--shadow-soft)] disabled:opacity-45"
            >
              <span>
                {loading
                  ? isEn
                    ? 'Creating account...'
                    : 'Mendaftarkan...'
                  : isEn
                    ? 'Register & Start Concierge Chat'
                    : 'Daftar & Mulai Chat Concierge'}
              </span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </form>

        <div className="text-center text-sm text-[var(--text-muted)] pt-3 border-t border-[var(--border)]">
          {isEn ? 'Already have an account?' : 'Sudah memiliki akun?'}{' '}
          <Link href="/login" className="font-semibold text-[var(--sea)] hover:underline">
            {isEn ? 'Sign In Here' : 'Masuk di Sini'}
          </Link>
        </div>
      </div>
    </div>
  );
}
