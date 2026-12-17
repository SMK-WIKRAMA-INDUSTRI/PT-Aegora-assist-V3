'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Compass,
  LogOut,
  Search,
  ShieldCheck,
  User,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';
import { useAuth } from '@/components/AuthContext';
import SuperAdminAiQualityPanel from '@/components/SuperAdminAiQualityPanel';
import {
  SuperAdminAuditTimeline,
  SuperAdminDestinationsExplorer,
  SuperAdminHotelsExplorer,
} from '@/components/SuperAdminLiveExplorers';

interface PartnerApplication {
  id: number;
  hotel_name: string;
  destination_id: number | null;
  destination_name: string;
  address: string;
  pic_name: string;
  email: string;
  whatsapp: string;
  business_doc_url: string | null;
  business_doc_name: string | null;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  status: string;
  rejection_reason: string | null;
  created_at: string;
}

interface HotelRecord {
  id: number;
  destination_id: number;
  destinationName: string;
  name: string;
  slug: string;
  status: string;
  commission_percent: number;
  lat: number | null;
  lng: number | null;
  contact_email: string | null;
  adminUser: {
    id: number;
    name: string;
    email: string;
    loginId: string | null;
    mustChangePassword: boolean;
  } | null;
}

interface DestinationRecord {
  id: number;
  name: string;
  slug: string;
  country: string;
  category: string;
  description: string | null;
  description_en: string | null;
  image_url: string | null;
  center_lat: number;
  center_lng: number;
}

interface AuditLogRecord {
  id: number;
  hotel_id: number | null;
  user_id: number | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface HotelCommissionRollup {
  hotelId: number;
  hotelName: string;
  status: string;
  commissionPercent: number;
  midtransMerchantId: string | null;
  payoutMode: 'midtrans_split' | 'manual_ledger';
  settledCount: number;
  totalGross: number;
  totalHotelShare: number;
  totalAegoraCommission: number;
  totalMdrFee: number;
  totalRefunded: number;
  pendingManualPayout: number;
}

interface SuperAdminFinanceTx {
  id: number;
  bookingId?: number;
  paymentId?: number | null;
  hotelId: number;
  hotelName: string;
  bookingCode: string;
  guestName: string;
  guestEmail?: string;
  guestPhone?: string;
  roomType?: string;
  checkInDate?: string;
  checkOutDate?: string;
  nights?: number;
  guestCount?: number;
  midtransOrderId: string;
  method: string;
  grossAmount: number;
  hotelShare: number;
  aegoraCommission: number;
  commissionPercent?: number;
  mdrFee: number;
  payoutMode: string;
  manualPayoutStatus: string | null;
  status: string;
  isPaid?: boolean;
  isRefunded?: boolean;
  paidAt: string | null;
}

interface SuperAdminFinanceSummary {
  totalCustomerOrders: number;
  paidOrdersCount: number;
  totalGross: number;
  totalHotelShare: number;
  totalAegoraCommission: number;
  totalPendingManual: number;
}

export default function SuperAdminPage() {
  const router = useRouter();
  const { isEn, lang, setLang } = useLanguage();
  const { logout } = useAuth();

  const [tab, setTab] = useState<'applications' | 'hotels' | 'destinations' | 'finance' | 'ai_quality' | 'audit'>('applications');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState('');
  const [generatedCreds, setGeneratedCreds] = useState<{
    email: string;
    loginId: string | null;
    tempPassword: string;
  } | null>(null);

  const [applications, setApplications] = useState<PartnerApplication[]>([]);
  const [hotels, setHotels] = useState<HotelRecord[]>([]);
  const [destinations, setDestinations] = useState<DestinationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [auditHotelFilter, setAuditHotelFilter] = useState('');
  const [financeMonth, setFinanceMonth] = useState('all');
  const [financeRollups, setFinanceRollups] = useState<HotelCommissionRollup[]>([]);
  const [financeTxs, setFinanceTxs] = useState<SuperAdminFinanceTx[]>([]);
  const [financeSummary, setFinanceSummary] = useState<SuperAdminFinanceSummary | null>(null);
  const [financeSearch, setFinanceSearch] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [expandedAppId, setExpandedAppId] = useState<number | null>(null);

  // Approve modal state
  const [approveTarget, setApproveTarget] = useState<PartnerApplication | null>(null);
  const [approveCommission, setApproveCommission] = useState('10');
  const [approveLat, setApproveLat] = useState('');
  const [approveLng, setApproveLng] = useState('');

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<PartnerApplication | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Manual Hotel Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [mHotelName, setMHotelName] = useState('');
  const [mDestId, setMDestId] = useState('');
  const [mPicName, setMPicName] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mAddress, setMAddress] = useState('');
  const [mCommission, setMCommission] = useState('10');
  const [mLat, setMLat] = useState('');
  const [mLng, setMLng] = useState('');

  // Destination Modal
  const [destModalOpen, setDestModalOpen] = useState(false);
  const [editingDestId, setEditingDestId] = useState<number | null>(null);
  const [dName, setDName] = useState('');
  const [dSlug, setDSlug] = useState('');
  const [dCountry, setDCountry] = useState('Indonesia');
  const [dDesc, setDDesc] = useState('');
  const [dImage, setDImage] = useState('');
  const [dLat, setDLat] = useState('');
  const [dLng, setDLng] = useState('');

  const loadAll = useCallback(async () => {
    const [appsRes, hotelsRes, destsRes, logsRes, finRes] = await Promise.all([
      fetch('/api/superadmin/applications'),
      fetch('/api/superadmin/hotels'),
      fetch('/api/superadmin/destinations'),
      fetch(`/api/superadmin/audit-logs${auditHotelFilter ? `?hotelId=${auditHotelFilter}` : ''}`),
      fetch(`/api/superadmin/finance?month=${encodeURIComponent(financeMonth)}`),
    ]);

    if (appsRes.status === 401 || appsRes.status === 403) {
      router.push('/login');
      return;
    }

    const [appsJson, hotelsJson, destsJson, logsJson, finJson] = await Promise.all([
      appsRes.json(),
      hotelsRes.json(),
      destsRes.json(),
      logsRes.json(),
      finRes.json(),
    ]);

    setApplications(appsJson?.applications || []);
    setHotels(hotelsJson?.hotels || []);
    setDestinations(destsJson?.destinations || []);
    setAuditLogs(logsJson?.logs || []);
    setFinanceRollups(finJson?.rollups || []);
    setFinanceTxs(finJson?.transactions || []);
    setFinanceSummary(finJson?.summary || null);
    setLoading(false);
  }, [auditHotelFilter, financeMonth, router]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadAll();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadAll]);

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;

    const res = await fetch(`/api/superadmin/applications/${approveTarget.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        commissionPercent: Number(approveCommission) || 10,
        lat: approveLat,
        lng: approveLng,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setApproveTarget(null);
      setGeneratedCreds(data.credentials || null);
      setBanner(
        isEn
          ? `Approved ${approveTarget.hotel_name}. Credentials generated and emailed.`
          : `${approveTarget.hotel_name} disetujui. Kredensial dibuat dan dikirim via email.`
      );
      void loadAll();
    } else {
      setBanner(data.error || 'Failed to approve.');
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;

    const res = await fetch(`/api/superadmin/applications/${rejectTarget.id}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: rejectReason }),
    });
    const data = await res.json();
    if (res.ok) {
      setRejectTarget(null);
      setRejectReason('');
      setBanner(isEn ? 'Application rejected.' : 'Pengajuan ditolak.');
      void loadAll();
    } else {
      setBanner(data.error || 'Failed to reject.');
    }
  };

  const handleManualCreateHotel = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/superadmin/hotels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hotelName: mHotelName,
        destinationId: Number(mDestId),
        picName: mPicName,
        contactEmail: mEmail,
        contactPhone: mPhone,
        address: mAddress,
        commissionPercent: Number(mCommission) || 10,
        lat: mLat,
        lng: mLng,
        status: 'onboarding',
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setManualOpen(false);
      setMHotelName('');
      setMPicName('');
      setMEmail('');
      setGeneratedCreds(data.credentials || null);
      setBanner(isEn ? 'Hotel & Admin account provisioned.' : 'Hotel & akun admin berhasil dibuat.');
      void loadAll();
    } else {
      setBanner(data.error || 'Failed to create hotel.');
    }
  };

  const handleStatusChange = async (hotelId: number, nextStatus: string) => {
    const res = await fetch(`/api/superadmin/hotels/${hotelId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setBanner(isEn ? 'Hotel status updated.' : 'Status hotel diperbarui.');
      void loadAll();
    }
  };

  const handleResetAdminPassword = async (hotelId: number) => {
    const res = await fetch(`/api/superadmin/hotels/${hotelId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset_admin_password' }),
    });
    const data = await res.json();
    if (res.ok) {
      setGeneratedCreds(data.credentials || null);
      setBanner(
        isEn
          ? 'Temporary password reset and invitation email resent.'
          : 'Kata sandi sementara direset dan email undangan dikirim ulang.'
      );
      void loadAll();
    } else {
      setBanner(data.error || 'Failed to reset password.');
    }
  };

  const openDestModal = (dest?: DestinationRecord) => {
    if (dest) {
      setEditingDestId(dest.id);
      setDName(dest.name);
      setDSlug(dest.slug);
      setDCountry(dest.country);
      setDDesc(dest.description || '');
      setDImage(dest.image_url || '');
      setDLat(String(dest.center_lat));
      setDLng(String(dest.center_lng));
    } else {
      setEditingDestId(null);
      setDName('');
      setDSlug('');
      setDCountry('Indonesia');
      setDDesc('');
      setDImage('');
      setDLat('');
      setDLng('');
    }
    setDestModalOpen(true);
  };

  const handleSaveDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = editingDestId ? 'PATCH' : 'POST';
    const res = await fetch('/api/superadmin/destinations', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingDestId,
        name: dName,
        slug: dSlug,
        country: dCountry,
        description: dDesc,
        imageUrl: dImage,
        centerLat: Number(dLat),
        centerLng: Number(dLng),
      }),
    });
    if (res.ok) {
      setDestModalOpen(false);
      setBanner(isEn ? 'Destination saved.' : 'Destinasi disimpan.');
      void loadAll();
    }
  };

  const handleDeleteDestination = async (id: number) => {
    const res = await fetch(`/api/superadmin/destinations?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setBanner(isEn ? 'Destination deleted.' : 'Destinasi dihapus.');
      void loadAll();
    } else {
      const data = await res.json();
      setBanner(data.error || 'Cannot delete destination.');
    }
  };

  const handleMarkManualPayoutSettled = async (paymentId: number) => {
    const res = await fetch('/api/superadmin/finance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'mark_manual_payout_settled', paymentId }),
    });
    if (res.ok) {
      setBanner(isEn ? 'Manual payout marked settled.' : 'Payout manual ditandai selesai.');
      void loadAll();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--canvas)] text-sm text-[var(--text-muted)]">
        {isEn ? 'Loading Super-Admin Console...' : 'Memuat Konsol Super-Admin...'}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <header className="sticky top-0 z-30 h-16 bg-[var(--surface)] border-b border-[var(--border)] px-4 md:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-serif text-xl font-semibold text-[var(--text)]">
            Aegora <span className="text-[var(--bronze)]">Super-Admin</span>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[var(--canvas)] border border-[var(--border)] p-0.5 rounded-full text-xs font-semibold">
            <button
              type="button"
              onClick={() => setLang('id')}
              className={`px-2.5 py-1 rounded-full ${lang === 'id' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'}`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1 rounded-full ${lang === 'en' ? 'bg-[var(--ink)] text-[var(--text-inverse)]' : 'text-[var(--text-muted)]'}`}
            >
              EN
            </button>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push('/login');
            }}
            className="h-9 px-4 rounded-full border border-[var(--border-strong)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isEn ? 'Sign Out' : 'Keluar'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-8 space-y-6">
        {banner && (
          <div className="rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--bronze)]/40 px-4 py-3 text-sm text-[var(--text)] flex items-center justify-between">
            <span>{banner}</span>
            <button type="button" onClick={() => setBanner('')} aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {generatedCreds && (
          <div className="rounded-[var(--r-md)] bg-[var(--sand)] border border-[var(--bronze)] p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--bronze)]">
                {isEn ? 'GENERATED PARTNER CREDENTIALS' : 'KREDENSIAL MITRA BARU'}
              </p>
              <button type="button" onClick={() => setGeneratedCreds(null)} aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[var(--text)]">
              <strong>Login ID:</strong> {generatedCreds.loginId} · <strong>Email:</strong> {generatedCreds.email} ·{' '}
              <strong>{isEn ? 'Temporary Password:' : 'Kata Sandi Sementara:'}</strong>{' '}
              <code className="px-2 py-0.5 rounded bg-[var(--surface)] font-mono">{generatedCreds.tempPassword}</code>
            </p>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'applications', icon: ShieldCheck, label: isEn ? `Applications (${applications.length})` : `Pengajuan (${applications.length})` },
            { key: 'hotels', icon: Building2, label: isEn ? `Hotels (${hotels.length})` : `Hotel (${hotels.length})` },
            { key: 'destinations', icon: Compass, label: isEn ? `Destinations (${destinations.length})` : `Destinasi (${destinations.length})` },
            { key: 'finance', icon: ClipboardList, label: isEn ? 'Finance & Commissions' : 'Keuangan & Komisi' },
            { key: 'ai_quality', icon: ShieldCheck, label: isEn ? 'AI Quality, Alerts & Groups' : 'Kualitas AI, Alerts & Grup' },
            { key: 'audit', icon: ClipboardList, label: isEn ? 'Audit Logs' : 'Log Audit' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key as typeof tab)}
                className={`h-10 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-2 border transition ${
                  tab === t.key
                    ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                    : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: Partner Applications (Compact Accordion + Clean Form Sheet) */}
        {tab === 'applications' && (
          <div className="space-y-4">
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-4 shadow-[var(--shadow-soft)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[var(--text)]">
                  {isEn ? 'Partner Hotel Applications' : 'Daftar Pengajuan Mitra Hotel'}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {isEn
                    ? 'Click any row to open the structured registration form & review details.'
                    : 'Klik baris pengajuan untuk membuka detail formulir lengkap secara ringkas.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: `${isEn ? 'All' : 'Semua'} (${applications.length})` },
                    {
                      id: 'pending',
                      label: `${isEn ? 'Pending' : 'Menunggu'} (${applications.filter((a) => a.status === 'pending').length})`,
                    },
                    {
                      id: 'approved',
                      label: `${isEn ? 'Approved' : 'Disetujui'} (${applications.filter((a) => a.status === 'approved').length})`,
                    },
                    {
                      id: 'rejected',
                      label: `${isEn ? 'Rejected' : 'Ditolak'} (${applications.filter((a) => a.status === 'rejected').length})`,
                    },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setAppStatusFilter(pill.id)}
                    className={`h-9 px-3.5 rounded-full text-xs font-semibold border transition ${
                      appStatusFilter === pill.id
                        ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                        : 'bg-[var(--canvas)] text-[var(--text)] border-[var(--border)]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {applications.filter((a) => (appStatusFilter === 'all' ? true : a.status === appStatusFilter)).length === 0 ? (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-8 text-center text-sm text-[var(--text-muted)]">
                {isEn ? 'No partner applications in this category.' : 'Belum ada pengajuan mitra di kategori ini.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {applications
                  .filter((a) => (appStatusFilter === 'all' ? true : a.status === appStatusFilter))
                  .map((app) => {
                    const isOpen = expandedAppId === app.id;
                    const badgeStyle =
                      app.status === 'approved'
                        ? 'bg-[var(--success)]/15 text-[var(--success)]'
                        : app.status === 'rejected'
                          ? 'bg-[var(--danger)]/15 text-[var(--danger)]'
                          : 'bg-[var(--bronze)]/15 text-[var(--bronze)]';
                    const statusLabel =
                      app.status === 'approved'
                        ? isEn ? 'Approved' : 'Disetujui'
                        : app.status === 'rejected'
                          ? isEn ? 'Rejected' : 'Ditolak'
                          : isEn ? 'Pending Review' : 'Menunggu Verifikasi';

                    return (
                      <div
                        key={app.id}
                        className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] shadow-[var(--shadow-soft)] overflow-hidden transition"
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedAppId(isOpen ? null : app.id)}
                          className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[var(--canvas)]/60 transition"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase shrink-0 ${badgeStyle}`}>
                              {statusLabel}
                            </span>
                            <div className="min-w-0">
                              <h3 className="font-serif text-lg sm:text-xl font-semibold text-[var(--text)] truncate">
                                {app.hotel_name}
                              </h3>
                              <p className="text-xs text-[var(--text-muted)] truncate">
                                {app.destination_name} · PIC: {app.pic_name} · #{app.id}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="hidden sm:inline text-[11px] text-[var(--text-muted)]">
                              {new Date(app.created_at).toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                            <span className="w-8 h-8 rounded-full bg-[var(--canvas)] border border-[var(--border)] flex items-center justify-center text-[var(--text)]">
                              {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </span>
                          </div>
                        </button>

                        {isOpen && (
                          <div className="px-5 pb-5 pt-4 border-t border-[var(--border)] bg-[var(--canvas)]/45 space-y-4 aegora-fade-in-up">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                              <div className="space-y-1">
                                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                  Nama Properti / Hotel
                                </label>
                                <div className="h-10 px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center font-semibold text-[var(--text)]">
                                  {app.hotel_name}
                                </div>
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                  Destinasi / Wilayah
                                </label>
                                <div className="h-10 px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center text-[var(--text)]">
                                  {app.destination_name}
                                </div>
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                  Penanggung Jawab (PIC)
                                </label>
                                <div className="h-10 px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center text-[var(--text)]">
                                  {app.pic_name}
                                </div>
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                  Email Resmi
                                </label>
                                <div className="h-10 px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center text-[var(--text)] truncate">
                                  {app.email}
                                </div>
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                  Nomor WhatsApp
                                </label>
                                <div className="h-10 px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center font-mono text-[var(--text)]">
                                  {app.whatsapp}
                                </div>
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                  Dokumen Legalitas (NIB / TDUP)
                                </label>
                                <div className="h-10 px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border)] flex items-center text-[var(--text)] truncate">
                                  {app.business_doc_url ? (
                                    <a href={app.business_doc_url} target="_blank" rel="noreferrer" className="text-[var(--sea)] underline truncate">
                                      {app.business_doc_name || 'Lihat Dokumen'}
                                    </a>
                                  ) : (
                                    <span className="text-[var(--text-muted)] truncate">{app.business_doc_name || 'Belum diunggah'}</span>
                                  )}
                                </div>
                              </div>
                              <div className="sm:col-span-2 space-y-1">
                                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                  Alamat Lengkap Properti
                                </label>
                                <div className="min-h-10 px-3 py-2 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)]">
                                  {app.address}
                                </div>
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                  Rekening Pencairan
                                </label>
                                <div className="min-h-10 px-3 py-2 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)]">
                                  <span className="font-semibold">{app.bank_name}</span> · {app.bank_account_number} ({app.bank_account_holder})
                                </div>
                              </div>
                            </div>

                            {app.rejection_reason && (
                              <div className="p-3 rounded-[var(--r-sm)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs text-[var(--danger)]">
                                <strong>{isEn ? 'Rejection reason:' : 'Alasan penolakan:'}</strong> {app.rejection_reason}
                              </div>
                            )}

                            {app.status === 'pending' && (
                              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
                                <button
                                  type="button"
                                  onClick={() => setRejectTarget(app)}
                                  className="h-10 px-4 rounded-full border border-[var(--danger)] text-[var(--danger)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--danger)]/10"
                                >
                                  <XCircle className="w-4 h-4" />
                                  <span>{isEn ? 'Reject Application' : 'Tolak Pengajuan'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setApproveTarget(app);
                                    setApproveCommission('10');
                                    setApproveLat('');
                                    setApproveLng('');
                                  }}
                                  className="h-10 px-5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                  <span>{isEn ? 'Approve & Activate Hotel' : 'Setujui & Aktifkan Mitra'}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Hotels & Real-Time Province -> City Explorer */}
        {tab === 'hotels' && (
          <SuperAdminHotelsExplorer
            hotels={hotels}
            destinations={destinations}
            onStatusChange={(id, st) => void handleStatusChange(id, st)}
            onResetPassword={(id) => void handleResetAdminPassword(id)}
            onOpenManualModal={() => {
              setMDestId(destinations[0] ? String(destinations[0].id) : '');
              setManualOpen(true);
            }}
            onImportedHotel={(msg) => {
              setBanner(msg);
              void loadAll();
            }}
          />
        )}

        {/* TAB 3: Real-Time Destinations Explorer */}
        {tab === 'destinations' && (
          <SuperAdminDestinationsExplorer
            destinations={destinations}
            onEdit={(d) => openDestModal(d)}
            onDelete={(id) => void handleDeleteDestination(id)}
            onOpenNewModal={() => openDestModal()}
            onImportedDestination={(msg) => {
              setBanner(msg);
              void loadAll();
            }}
          />
        )}

        {/* TAB 4: Finance & Customer Booking Revenue Ledger */}
        {tab === 'finance' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="p-5 rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-soft)]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  {isEn ? 'Customer Bookings' : 'Pesanan Customer'}
                </p>
                <p className="font-serif text-3xl font-semibold text-[var(--text)] mt-1">
                  {financeSummary?.totalCustomerOrders ?? financeTxs.length}
                </p>
                <p className="text-[11px] text-[var(--success)] mt-0.5">
                  {financeSummary?.paidOrdersCount ?? 0} {isEn ? 'paid orders' : 'transaksi lunas'}
                </p>
              </div>
              <div className="p-5 rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-soft)]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  {isEn ? 'Total Gross Revenue' : 'Total Omzet Customer'}
                </p>
                <p className="font-serif text-2xl font-semibold text-[var(--text)] mt-1">
                  IDR {(financeSummary?.totalGross ?? 0).toLocaleString('id-ID')}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Dari semua pesanan lunas</p>
              </div>
              <div className="p-5 rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-soft)]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  {isEn ? 'Net Hotel Payout' : 'Total Bagian Hotel'}
                </p>
                <p className="font-serif text-2xl font-semibold text-[var(--success)] mt-1">
                  IDR {(financeSummary?.totalHotelShare ?? 0).toLocaleString('id-ID')}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Manual pending: IDR {(financeSummary?.totalPendingManual ?? 0).toLocaleString('id-ID')}
                </p>
              </div>
              <div className="p-5 rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-soft)]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  {isEn ? 'Aegora Commission' : 'Total Komisi Aegora'}
                </p>
                <p className="font-serif text-2xl font-semibold text-[var(--bronze)] mt-1">
                  IDR {(financeSummary?.totalAegoraCommission ?? 0).toLocaleString('id-ID')}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Otomatis dari split pembayaran</p>
              </div>
            </div>

            <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] shadow-[var(--shadow-soft)] overflow-hidden">
              <div className="p-5 border-b border-[var(--border)] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)] inline-flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>{isEn ? 'CUSTOMER ORDER FINANCE LEDGER' : 'LAPORAN KEUANGAN PER CUSTOMER'}</span>
                  </p>
                  <h2 className="font-serif text-2xl font-medium text-[var(--text)]">
                    {isEn ? 'Bookings & Payment Breakdown by Customer' : 'Rincian Pembayaran per Data Customer'}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={financeSearch}
                      onChange={(e) => setFinanceSearch(e.target.value)}
                      placeholder={isEn ? 'Search customer / booking...' : 'Cari nama tamu / kode...'}
                      className="h-9 pl-8 pr-3 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs w-48"
                    />
                  </div>
                  <input
                    type="month"
                    value={financeMonth === 'all' ? '' : financeMonth}
                    onChange={(e) => setFinanceMonth(e.target.value || 'all')}
                    className="h-9 px-3 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => setFinanceMonth('all')}
                    className="h-9 px-3.5 rounded-full border border-[var(--border-strong)] text-xs font-semibold hover:bg-[var(--canvas)]"
                  >
                    {isEn ? 'All' : 'Semua'}
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[var(--border)]">
                {financeTxs
                  .filter((tx) => {
                    if (!financeSearch.trim()) return true;
                    const q = financeSearch.toLowerCase();
                    return `${tx.guestName} ${tx.guestEmail || ''} ${tx.bookingCode} ${tx.hotelName} ${tx.roomType || ''}`
                      .toLowerCase()
                      .includes(q);
                  })
                  .map((tx) => {
                    const statusBadge =
                      tx.status === 'paid' || tx.status === 'settlement'
                        ? 'bg-[var(--success)]/15 text-[var(--success)]'
                        : tx.status === 'refunded'
                          ? 'bg-[var(--danger)]/15 text-[var(--danger)]'
                          : 'bg-[var(--bronze)]/15 text-[var(--bronze)]';
                    return (
                      <div key={`${tx.bookingCode}-${tx.id}`} className="p-4 sm:p-5 hover:bg-[var(--canvas)]/45 transition space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span className="w-10 h-10 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[var(--bronze)] flex items-center justify-center shrink-0">
                              <User className="w-4 h-4" />
                            </span>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-sm font-semibold text-[var(--text)]">{tx.guestName}</h4>
                                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--canvas)] border border-[var(--border)] text-[var(--bronze)] font-semibold">
                                  {tx.bookingCode}
                                </span>
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${statusBadge}`}>
                                  {tx.status}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                {tx.hotelName} · <strong>{tx.roomType || 'Kamar Hotel'}</strong> · {tx.checkInDate || '-'} →{' '}
                                {tx.checkOutDate || '-'} ({tx.nights || 1} malam)
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {tx.guestEmail || '-'} · {tx.guestPhone || '-'} · Metode: <strong>{tx.method.toUpperCase()}</strong>
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {tx.payoutMode === 'manual_ledger' &&
                              tx.isPaid &&
                              !tx.isRefunded &&
                              tx.manualPayoutStatus !== 'settled' &&
                              tx.paymentId && (
                                <button
                                  type="button"
                                  onClick={() => void handleMarkManualPayoutSettled(tx.paymentId!)}
                                  className="h-8 px-3.5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
                                >
                                  {isEn ? 'Mark Payout Settled' : 'Tandai Payout Selesai'}
                                </button>
                              )}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border)]/60 text-xs bg-[var(--canvas)]/60 rounded-[var(--r-sm)] p-2.5">
                          <div>
                            <span className="block text-[10px] uppercase text-[var(--text-muted)]">Total Bayar Customer</span>
                            <strong className="text-[var(--text)]">IDR {tx.grossAmount.toLocaleString('id-ID')}</strong>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase text-[var(--text-muted)]">Bagian Hotel</span>
                            <strong className="text-[var(--success)]">IDR {tx.hotelShare.toLocaleString('id-ID')}</strong>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase text-[var(--text-muted)]">
                              Komisi Aegora ({tx.commissionPercent || 10}%)
                            </span>
                            <strong className="text-[var(--bronze)]">IDR {tx.aegoraCommission.toLocaleString('id-ID')}</strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {financeRollups.map((r) => (
                <div
                  key={r.hotelId}
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4 space-y-2 shadow-[var(--shadow-soft)] text-xs"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                    {r.payoutMode === 'midtrans_split' ? 'Midtrans Split' : 'Manual Payout Ledger'} · {r.commissionPercent}%
                  </p>
                  <h3 className="font-serif text-lg font-semibold text-[var(--text)]">{r.hotelName}</h3>
                  <div className="flex items-center justify-between pt-1 border-t border-[var(--border)]">
                    <span className="text-[var(--text-muted)]">{r.settledCount} lunas</span>
                    <strong className="text-[var(--text)]">IDR {r.totalGross.toLocaleString('id-ID')}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: Friendly Audit Activity Timeline */}
        {tab === 'audit' && (
          <SuperAdminAuditTimeline
            auditLogs={auditLogs}
            hotels={hotels}
            hotelFilter={auditHotelFilter}
            onHotelFilterChange={(val) => setAuditHotelFilter(val)}
          />
        )}

        {/* TAB 6: Chart.js AI Quality Dashboard, Stale-Data Alerts & Multi-Property Groups */}
        {tab === 'ai_quality' && <SuperAdminAiQualityPanel />}
      </main>

      {/* Approve Modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={handleApprove}
            className="w-full max-w-md bg-[var(--surface)] rounded-[var(--r-lg)] p-6 space-y-4"
          >
            <h3 className="font-serif text-2xl font-semibold">
              {isEn ? 'Approve Partner' : 'Setujui Mitra'}: {approveTarget.hotel_name}
            </h3>
            <div>
              <label className="block text-xs font-semibold mb-1">{isEn ? 'Commission (%)' : 'Komisi (%)'}</label>
              <input
                type="number"
                step="0.5"
                required
                value={approveCommission}
                onChange={(e) => setApproveCommission(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={approveLat}
                  onChange={(e) => setApproveLat(e.target.value)}
                  className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={approveLng}
                  onChange={(e) => setApproveLng(e.target.value)}
                  className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setApproveTarget(null)} className="h-10 px-4 rounded-full border text-xs font-semibold">
                {isEn ? 'Cancel' : 'Batal'}
              </button>
              <button type="submit" className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold">
                {isEn ? 'Approve & Provision' : 'Setujui & Buat Akun'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form onSubmit={handleReject} className="w-full max-w-md bg-[var(--surface)] rounded-[var(--r-lg)] p-6 space-y-4">
            <h3 className="font-serif text-2xl font-semibold">{isEn ? 'Reject Application' : 'Tolak Pengajuan'}</h3>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={isEn ? 'Enter rejection reason...' : 'Masukkan alasan penolakan...'}
              className="w-full p-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="h-10 px-4 rounded-full border text-xs font-semibold">
                {isEn ? 'Cancel' : 'Batal'}
              </button>
              <button type="submit" className="h-10 px-5 rounded-full bg-[var(--danger)] text-white text-xs font-semibold">
                {isEn ? 'Confirm Reject' : 'Tolak'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Hotel Modal */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={handleManualCreateHotel}
            className="w-full max-w-lg bg-[var(--surface)] rounded-[var(--r-lg)] p-6 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-serif text-2xl font-semibold">{isEn ? 'Create Hotel Manually' : 'Tambah Hotel Manual'}</h3>
            <input
              required
              placeholder={isEn ? 'Hotel Name' : 'Nama Hotel'}
              value={mHotelName}
              onChange={(e) => setMHotelName(e.target.value)}
              className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
            />
            <select
              required
              value={mDestId}
              onChange={(e) => setMDestId(e.target.value)}
              className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder={isEn ? 'PIC Name' : 'Nama PIC'}
                value={mPicName}
                onChange={(e) => setMPicName(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
              <input
                required
                type="email"
                placeholder={isEn ? 'Official Email' : 'Email Resmi'}
                value={mEmail}
                onChange={(e) => setMEmail(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="WhatsApp"
                value={mPhone}
                onChange={(e) => setMPhone(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
              <input
                type="number"
                step="0.5"
                placeholder="Commission %"
                value={mCommission}
                onChange={(e) => setMCommission(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
            </div>
            <input
              placeholder={isEn ? 'Address' : 'Alamat'}
              value={mAddress}
              onChange={(e) => setMAddress(e.target.value)}
              className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                step="any"
                placeholder="Latitude"
                value={mLat}
                onChange={(e) => setMLat(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
              <input
                type="number"
                step="any"
                placeholder="Longitude"
                value={mLng}
                onChange={(e) => setMLng(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setManualOpen(false)} className="h-10 px-4 rounded-full border text-xs font-semibold">
                {isEn ? 'Cancel' : 'Batal'}
              </button>
              <button type="submit" className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold">
                {isEn ? 'Create Hotel' : 'Buat Hotel'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Destination Modal */}
      {destModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form onSubmit={handleSaveDestination} className="w-full max-w-md bg-[var(--surface)] rounded-[var(--r-lg)] p-6 space-y-3">
            <h3 className="font-serif text-2xl font-semibold">
              {editingDestId ? (isEn ? 'Edit Destination' : 'Ubah Destinasi') : isEn ? 'Add Destination' : 'Tambah Destinasi'}
            </h3>
            <input
              required
              placeholder={isEn ? 'Destination Name' : 'Nama Destinasi'}
              value={dName}
              onChange={(e) => setDName(e.target.value)}
              className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="Slug"
                value={dSlug}
                onChange={(e) => setDSlug(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
              <input
                required
                placeholder={isEn ? 'Country' : 'Negara'}
                value={dCountry}
                onChange={(e) => setDCountry(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
            </div>
            <input
              placeholder={isEn ? 'Photo URL' : 'URL Foto'}
              value={dImage}
              onChange={(e) => setDImage(e.target.value)}
              className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
            />
            <textarea
              rows={2}
              placeholder={isEn ? 'Description' : 'Deskripsi'}
              value={dDesc}
              onChange={(e) => setDDesc(e.target.value)}
              className="w-full p-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                type="number"
                step="any"
                placeholder="Center Lat"
                value={dLat}
                onChange={(e) => setDLat(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
              <input
                required
                type="number"
                step="any"
                placeholder="Center Lng"
                value={dLng}
                onChange={(e) => setDLng(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDestModalOpen(false)} className="h-10 px-4 rounded-full border text-xs font-semibold">
                {isEn ? 'Cancel' : 'Batal'}
              </button>
              <button type="submit" className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold">
                {isEn ? 'Save' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
