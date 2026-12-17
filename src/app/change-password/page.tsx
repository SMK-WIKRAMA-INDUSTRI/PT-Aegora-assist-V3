'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';

export default function ChangePasswordPage() {
  const router = useRouter();
  const { isEn } = useLanguage();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (isEn ? 'Failed to update password.' : 'Gagal memperbarui kata sandi.'));
        return;
      }
      router.push(data.redirectTo || '/admin');
      router.refresh();
    } catch {
      setError(isEn ? 'Network error.' : 'Terjadi kendala jaringan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8 bg-sand-textured">
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 sm:p-8 shadow-[var(--shadow-float)] space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[var(--bronze)] flex items-center justify-center mx-auto">
            <KeyRound className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
            {isEn ? 'SECURITY REQUIREMENT' : 'KEAMANAN AKUN'}
          </p>
          <h1 className="font-serif text-3xl font-medium text-[var(--text)]">
            {isEn ? 'Set Your New Password' : 'Buat Kata Sandi Baru'}
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            {isEn
              ? 'For your security, please replace your temporary password before accessing the portal.'
              : 'Demi keamanan akun, harap ganti kata sandi sementara Anda sebelum masuk ke dasbor.'}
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
            <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {isEn ? 'Current / Temporary Password' : 'Kata Sandi Sementara Saat Ini'}
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {isEn ? 'New Password (min. 8 characters)' : 'Kata Sandi Baru (min. 8 karakter)'}
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-12 px-4 pr-11 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
              />
              <button
                type="button"
                aria-label={isEn ? 'Toggle password visibility' : 'Tampilkan kata sandi'}
                onClick={() => setShowNew((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
              {isEn ? 'Confirm New Password' : 'Konfirmasi Kata Sandi Baru'}
            </label>
            <input
              type={showNew ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] font-semibold text-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-45"
          >
            <span>
              {loading
                ? isEn
                  ? 'Updating Password...'
                  : 'Menyimpan Kata Sandi...'
                : isEn
                  ? 'Update Password & Continue'
                  : 'Simpan Kata Sandi & Lanjutkan'}
            </span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </form>
      </div>
    </div>
  );
}
