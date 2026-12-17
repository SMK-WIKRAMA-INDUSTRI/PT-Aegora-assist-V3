'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Building2, ShieldCheck } from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';
import { useAuth } from '@/components/AuthContext';

export default function PartnerLoginPage() {
  const router = useRouter();
  const { lang, isEn, setLang } = useLanguage();
  const { setAuthUser } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [pendingDeviceId, setPendingDeviceId] = useState<number | null>(null);
  const [maskedContact, setMaskedContact] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [deviceDept, setDeviceDept] = useState('overview');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: identifier, password }),
      });
      const data = await res.json();
      if (data.status === 'device_verification_required') {
        setPendingDeviceId(data.pendingDeviceId);
        setMaskedContact(data.maskedContact || '');
        return;
      }
      if (!res.ok) {
        setError(data.error || (isEn ? 'Partner login failed.' : 'Login mitra hotel gagal.'));
        return;
      }
      if (data.user) {
        setAuthUser(data.user);
      }
      router.push(data.redirectTo || '/partner');
      router.refresh();
    } catch {
      setError(isEn ? 'Network error. Please try again.' : 'Kendala jaringan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDeviceId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/verify-device', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pendingDeviceId,
          code: verifyCode,
          deviceName,
          department: deviceDept,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (isEn ? 'Device verification failed.' : 'Verifikasi perangkat gagal.'));
        return;
      }
      if (data.user) {
        setAuthUser(data.user);
      }
      router.push(data.redirectTo || '/partner');
      router.refresh();
    } catch {
      setError(isEn ? 'Network error. Please try again.' : 'Kendala jaringan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="main-content" className="min-h-screen flex items-center justify-center p-4 md:p-8 bg-sand-textured">
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 sm:p-8 shadow-[var(--shadow-float)] space-y-6 aegora-fade-in-up">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-xs font-semibold text-[var(--bronze)] hover:underline">
            &larr; {isEn ? 'Back to Aegora' : 'Kembali ke Aegora'}
          </Link>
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
          <div className="w-24 h-16 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--border)] overflow-hidden mx-auto flex items-center justify-center shadow-xs">
            <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
          </div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)] inline-flex items-center gap-1.5 justify-center">
            <Building2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{isEn ? 'HOTEL PARTNER PORTAL' : 'PORTAL MITRA HOTEL'}</span>
          </p>
          <h1 className="font-serif text-[34px] leading-[1.08] font-medium text-[var(--text)]">
            {isEn ? (
              <>
                Partner <span className="italic text-[var(--bronze)]">Sign In</span>
              </>
            ) : (
              <>
                Masuk <span className="italic text-[var(--bronze)]">Mitra Hotel</span>
              </>
            )}
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            {isEn
              ? 'Manage PDF knowledge, room rates, inventory holds, and live hotel operations.'
              : 'Kelola PDF profil hotel, tarif kamar harian, inventori, dan operasional hotel.'}
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-[var(--r-sm)] bg-[var(--danger)]/10 border border-[var(--danger)]/25 text-xs text-[var(--danger)] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {pendingDeviceId ? (
          <form onSubmit={handleVerifyDevice} className="space-y-4">
            <div className="p-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] text-xs text-[var(--text)] space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[var(--bronze)]" />
                {isEn ? 'New Device Verification Required' : 'Verifikasi Perangkat Baru'}
              </p>
              <p className="text-[var(--text-muted)]">
                {isEn
                  ? `Enter the 6-digit code sent to ${maskedContact || 'your hotel contact email'}.`
                  : `Masukkan kode 6 digit yang dikirim ke ${maskedContact || 'email kontak hotel'}.`}
              </p>
            </div>
            <input
              type="text"
              required
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder={isEn ? '6-digit verification code' : 'Kode verifikasi 6 digit'}
              className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm"
            />
            <input
              type="text"
              required
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder={isEn ? 'Device label (e.g. Front Desk Tablet)' : 'Nama perangkat (mis. Tablet Front Desk)'}
              className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm"
            />
            <select
              value={deviceDept}
              onChange={(e) => setDeviceDept(e.target.value)}
              className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm"
            >
              <option value="overview">General Manager / Overview</option>
              <option value="front_office">Front Office</option>
              <option value="housekeeping">Housekeeping</option>
              <option value="fnb">F&amp;B / Spa</option>
            </select>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold transition disabled:opacity-60"
            >
              {loading ? (isEn ? 'Verifying...' : 'Memverifikasi...') : isEn ? 'Verify & Continue' : 'Verifikasi & Lanjutkan'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="partner-id" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {isEn ? 'Hotel Email or Login ID' : 'Email Hotel atau Login ID'}
              </label>
              <input
                id="partner-id"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@aegora.com / HTL1-ADMIN"
                className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="partner-password" className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {isEn ? 'Password' : 'Kata Sandi'}
              </label>
              <input
                id="partner-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <span>{loading ? (isEn ? 'Signing in...' : 'Sedang masuk...') : isEn ? 'Sign In to Partner Hub' : 'Masuk ke Portal Mitra'}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <Link href="/become-a-partner" className="font-semibold text-[var(--bronze)] hover:underline">
            {isEn ? 'Apply to Become a Partner' : 'Daftar Menjadi Mitra'}
          </Link>
          <Link href="/login" className="font-semibold text-[var(--text)] hover:underline">
            {isEn ? 'Guest Login ->' : 'Login Tamu ->'}
          </Link>
        </div>
      </div>
    </div>
  );
}
