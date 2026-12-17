'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Building2, CheckCircle2, FileUp, Landmark } from 'lucide-react';
import PublicNavbar from '@/components/PublicNavbar';
import PublicFooter from '@/components/PublicFooter';
import { useLanguage } from '@/components/LanguageContext';

interface DestinationOption {
  id: number;
  name: string;
  country: string;
}

export default function BecomePartnerPage() {
  const { isEn } = useLanguage();
  const [destinations, setDestinations] = useState<DestinationOption[]>([]);
  const [hotelName, setHotelName] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [customDestination, setCustomDestination] = useState('');
  const [address, setAddress] = useState('');
  const [picName, setPicName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountHolder, setBankAccountHolder] = useState('');
  const [businessDocUrl, setBusinessDocUrl] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/destinations?all=1')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.destinations)) {
          setDestinations(d.destinations);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const selectedDest = destinations.find((d) => String(d.id) === destinationId);
    const destName = selectedDest ? selectedDest.name : customDestination.trim();

    if (!destName) {
      setError(isEn ? 'Please select or enter a destination.' : 'Mohon pilih atau isi destinasi hotel.');
      setSubmitting(false);
      return;
    }

    try {
      const fd = new FormData();
      fd.append('hotel_name', hotelName);
      if (selectedDest) fd.append('destination_id', String(selectedDest.id));
      fd.append('destination_name', destName);
      fd.append('address', address);
      fd.append('pic_name', picName);
      fd.append('email', email);
      fd.append('whatsapp', whatsapp);
      fd.append('bank_name', bankName);
      fd.append('bank_account_number', bankAccountNumber);
      fd.append('bank_account_holder', bankAccountHolder);
      if (businessDocUrl.trim()) fd.append('business_doc_url', businessDocUrl.trim());
      if (docFile) fd.append('business_doc', docFile);

      const res = await fetch('/api/partner-applications', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (isEn ? 'Failed to submit application.' : 'Gagal mengirim pengajuan.'));
        return;
      }
      setSubmittedId(data.application?.id ?? 1);
    } catch {
      setError(isEn ? 'Network error. Please try again.' : 'Kendala jaringan. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <PublicNavbar activeNav="partner" />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 md:px-8 pt-28 pb-16 space-y-8">
        <div className="space-y-3 text-center max-w-2xl mx-auto">
          <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
            {isEn ? 'AEGORA PARTNER NETWORK' : 'JARINGAN MITRA AEGORA'}
          </p>
          <h1 className="font-serif text-4xl md:text-5xl font-medium text-[var(--text)] leading-tight">
            {isEn ? (
              <>
                Register Your <span className="italic text-[var(--bronze)]">Property</span>
              </>
            ) : (
              <>
                Daftarkan <span className="italic text-[var(--bronze)]">Properti</span> Anda
              </>
            )}
          </h1>
          <p className="text-sm md:text-base text-[var(--text-muted)]">
            {isEn
              ? 'Join Aegora to equip your hotel with 24/7 AI Concierge, direct bookings, and unified partner operations.'
              : 'Bergabung bersama Aegora untuk menghadirkan AI Concierge 24/7, reservasi langsung, dan dasbor operasional mitra terintegrasi.'}
          </p>
        </div>

        {submittedId ? (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-8 md:p-10 text-center space-y-5 shadow-[var(--shadow-soft)]">
            <CheckCircle2 className="w-12 h-12 text-[var(--success)] mx-auto" strokeWidth={1.5} />
            <h2 className="font-serif text-3xl font-semibold text-[var(--text)]">
              {isEn ? 'Application Submitted' : 'Pengajuan Berhasil Dikirim'}
            </h2>
            <p className="text-sm text-[var(--text-muted)] max-w-lg mx-auto leading-relaxed">
              {isEn
                ? `Reference #${submittedId} has been logged for ${hotelName}. A confirmation email has been sent to ${email}. Once approved by our Super-Admin team, your Login ID and temporary password will be emailed to you.`
                : `Nomor referensi #${submittedId} telah tercatat untuk ${hotelName}. Email konfirmasi telah dikirim ke ${email}. Setelah disetujui oleh tim Super-Admin, Login ID dan kata sandi sementara akan dikirim ke email Anda.`}
            </p>
            <div className="pt-2">
              <Link
                href="/"
                className="h-12 px-7 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2 transition"
              >
                <span>{isEn ? 'Back to Home' : 'Kembali ke Beranda'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 md:p-8 shadow-[var(--shadow-soft)] space-y-8"
          >
            {error && (
              <div className="rounded-[var(--r-sm)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)] text-sm p-4 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>{error}</span>
              </div>
            )}

            {/* Property Information */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--bronze)]">
                <Building2 className="w-4 h-4" strokeWidth={1.5} />
                <span>{isEn ? 'Property Details' : 'Informasi Properti'}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'Hotel / Resort Name' : 'Nama Hotel / Resor'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={hotelName}
                    onChange={(e) => setHotelName(e.target.value)}
                    placeholder="e.g. Aegora Cliff Resort"
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'Destination Region' : 'Wilayah Destinasi'} *
                  </label>
                  <select
                    value={destinationId}
                    onChange={(e) => setDestinationId(e.target.value)}
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  >
                    <option value="">{isEn ? '-- Other / Enter manually --' : '-- Lainnya / Isi manual --'}</option>
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.country})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!destinationId && (
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'Destination Name' : 'Nama Destinasi'} *
                  </label>
                  <input
                    type="text"
                    required={!destinationId}
                    value={customDestination}
                    onChange={(e) => setCustomDestination(e.target.value)}
                    placeholder="e.g. Seminyak, Bali"
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                  {isEn ? 'Full Property Address' : 'Alamat Lengkap Properti'} *
                </label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                />
              </div>
            </div>

            {/* PIC & Contact */}
            <div className="space-y-4 pt-4 border-t border-[var(--border)]">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--bronze)]">
                {isEn ? 'Person In Charge (PIC)' : 'Penanggung Jawab (PIC)'}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'PIC Full Name' : 'Nama Lengkap PIC'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={picName}
                    onChange={(e) => setPicName(e.target.value)}
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'Official Email' : 'Email Resmi'} *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'WhatsApp Number' : 'Nomor WhatsApp'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+62 812-xxxx-xxxx"
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
              </div>
            </div>

            {/* Business Documents */}
            <div className="space-y-4 pt-4 border-t border-[var(--border)]">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--bronze)]">
                <FileUp className="w-4 h-4" strokeWidth={1.5} />
                <span>{isEn ? 'Business Documents (NIB / SIUP / TDUP)' : 'Dokumen Legalitas Usaha (NIB / SIUP / TDUP)'}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'Upload Document (PDF / Image, max 5MB)' : 'Unggah Dokumen (PDF / Gambar, maks 5MB)'}
                  </label>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    className="w-full text-sm text-[var(--text-muted)] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[var(--ink)] file:text-[var(--text-inverse)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'Or Document Link (Optional)' : 'Atau Tautan Dokumen (Opsional)'}
                  </label>
                  <input
                    type="url"
                    value={businessDocUrl}
                    onChange={(e) => setBusinessDocUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
              </div>
            </div>

            {/* Bank Account */}
            <div className="space-y-4 pt-4 border-t border-[var(--border)]">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--bronze)]">
                <Landmark className="w-4 h-4" strokeWidth={1.5} />
                <span>{isEn ? 'Settlement Bank Account' : 'Rekening Bank Pencairan'}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'Bank Name' : 'Nama Bank'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="BCA / Mandiri / BNI"
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'Account Number' : 'Nomor Rekening'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1.5">
                    {isEn ? 'Account Holder Name' : 'Nama Pemilik Rekening'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={bankAccountHolder}
                    onChange={(e) => setBankAccountHolder(e.target.value)}
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 px-6 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] font-semibold text-sm inline-flex items-center justify-center gap-2 transition shadow-[var(--shadow-soft)] disabled:opacity-45"
            >
              <span>
                {submitting
                  ? isEn
                    ? 'Submitting Application...'
                    : 'Mengirim Pengajuan...'
                  : isEn
                    ? 'Submit Partner Application'
                    : 'Kirim Pengajuan Mitra Hotel'}
              </span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </form>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
