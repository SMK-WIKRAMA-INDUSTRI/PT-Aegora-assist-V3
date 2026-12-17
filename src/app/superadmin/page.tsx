'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Compass,
  KeyRound,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';
import { useAuth } from '@/components/AuthContext';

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

export default function SuperAdminPage() {
  const router = useRouter();
  const { isEn, lang, setLang } = useLanguage();
  const { logout } = useAuth();

  const [tab, setTab] = useState<'applications' | 'hotels' | 'destinations' | 'audit'>('applications');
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
    const [appsRes, hotelsRes, destsRes, logsRes] = await Promise.all([
      fetch('/api/superadmin/applications'),
      fetch('/api/superadmin/hotels'),
      fetch('/api/superadmin/destinations'),
      fetch(`/api/superadmin/audit-logs${auditHotelFilter ? `?hotelId=${auditHotelFilter}` : ''}`),
    ]);

    if (appsRes.status === 401 || appsRes.status === 403) {
      router.push('/login');
      return;
    }

    const [appsJson, hotelsJson, destsJson, logsJson] = await Promise.all([
      appsRes.json(),
      hotelsRes.json(),
      destsRes.json(),
      logsRes.json(),
    ]);

    setApplications(appsJson?.applications || []);
    setHotels(hotelsJson?.hotels || []);
    setDestinations(destsJson?.destinations || []);
    setAuditLogs(logsJson?.logs || []);
    setLoading(false);
  }, [auditHotelFilter, router]);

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

        {/* TAB 1: Partner Applications */}
        {tab === 'applications' && (
          <div className="space-y-4">
            {applications.length === 0 ? (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-8 text-center text-sm text-[var(--text-muted)]">
                {isEn ? 'No partner applications submitted yet.' : 'Belum ada pengajuan mitra hotel.'}
              </div>
            ) : (
              applications.map((app) => (
                <div
                  key={app.id}
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 space-y-3 shadow-[var(--shadow-soft)]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
                        #{app.id} · {app.destination_name} · {app.status.toUpperCase()}
                      </span>
                      <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">{app.hotel_name}</h3>
                      <p className="text-xs text-[var(--text-muted)]">{app.address}</p>
                    </div>
                    {app.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setApproveTarget(app);
                            setApproveCommission('10');
                            setApproveLat('');
                            setApproveLng('');
                          }}
                          className="h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Approve' : 'Setujui'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectTarget(app)}
                          className="h-9 px-4 rounded-full border border-[var(--danger)] text-[var(--danger)] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Reject' : 'Tolak'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border)]">
                    <div>
                      <strong className="text-[var(--text)]">PIC:</strong> {app.pic_name} ({app.email} / {app.whatsapp})
                    </div>
                    <div>
                      <strong className="text-[var(--text)]">{isEn ? 'Bank:' : 'Rekening:'}</strong> {app.bank_name} ·{' '}
                      {app.bank_account_number} ({app.bank_account_holder})
                    </div>
                    <div>
                      <strong className="text-[var(--text)]">{isEn ? 'Document:' : 'Dokumen:'}</strong>{' '}
                      {app.business_doc_url ? (
                        <a href={app.business_doc_url} target="_blank" rel="noreferrer" className="text-[var(--sea)] underline">
                          {app.business_doc_name || 'View Document'}
                        </a>
                      ) : (
                        '-'
                      )}
                    </div>
                  </div>
                  {app.rejection_reason && (
                    <p className="text-xs text-[var(--danger)]">
                      <strong>{isEn ? 'Rejection reason:' : 'Alasan penolakan:'}</strong> {app.rejection_reason}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: Hotels & Admins */}
        {tab === 'hotels' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setMDestId(destinations[0] ? String(destinations[0].id) : '');
                  setManualOpen(true);
                }}
                className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>{isEn ? 'Create Hotel Manually' : 'Tambah Hotel Manual'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {hotels.map((h) => (
                <div
                  key={h.id}
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 space-y-3 shadow-[var(--shadow-soft)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">
                        ID #{h.id} · {h.destinationName}
                      </p>
                      <h3 className="font-serif text-xl font-semibold text-[var(--text)]">{h.name}</h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        {isEn ? 'Commission:' : 'Komisi:'} {h.commission_percent}% · Admin:{' '}
                        {h.adminUser ? `${h.adminUser.loginId || h.adminUser.email}` : '-'}
                      </p>
                    </div>
                    <select
                      value={h.status}
                      onChange={(e) => void handleStatusChange(h.id, e.target.value)}
                      className="h-9 px-3 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text)]"
                    >
                      {['pending', 'onboarding', 'active', 'paused', 'rejected'].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)]">{h.contact_email || '-'}</span>
                    <button
                      type="button"
                      onClick={() => void handleResetAdminPassword(h.id)}
                      className="h-8 px-3.5 rounded-full border border-[var(--border-strong)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Reset Admin Password' : 'Reset Sandi Admin'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: Destinations CRUD */}
        {tab === 'destinations' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => openDestModal()}
                className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>{isEn ? 'Add Destination' : 'Tambah Destinasi'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {destinations.map((d) => (
                <div
                  key={d.id}
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[var(--bronze)]">
                      {d.country} · /{d.slug}
                    </p>
                    <h3 className="font-serif text-xl font-semibold text-[var(--text)]">{d.name}</h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Lat/Lng: {d.center_lat}, {d.center_lng}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openDestModal(d)}
                      className="h-8 px-3 rounded-full border border-[var(--border-strong)] text-xs font-semibold"
                    >
                      {isEn ? 'Edit' : 'Ubah'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDestination(d.id)}
                      aria-label="Delete destination"
                      className="w-8 h-8 rounded-full border border-[var(--danger)] text-[var(--danger)] flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: Audit Logs */}
        {tab === 'audit' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <select
                value={auditHotelFilter}
                onChange={(e) => setAuditHotelFilter(e.target.value)}
                className="h-10 px-4 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] text-xs font-semibold"
              >
                <option value="">{isEn ? 'All Hotels & Platform' : 'Semua Hotel & Platform'}</option>
                {hotels.map((h) => (
                  <option key={h.id} value={h.id}>
                    #{h.id} · {h.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] divide-y divide-[var(--border)]">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[var(--text)]">{log.action}</span> ·{' '}
                    <span className="text-[var(--text-muted)]">
                      {log.entity_type}#{log.entity_id || '-'} (Hotel #{log.hotel_id || 'Global'})
                    </span>
                  </div>
                  <span className="text-[var(--text-muted)]">{new Date(log.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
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
