'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileText,
  FileUp,
  ImagePlus,
  LogOut,
  MapPin,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';
import { useAuth } from '@/components/AuthContext';
import PartnerEcosystemPanel, { PropertyGroupSwitcher } from '@/components/PartnerEcosystemPanel';
import type { ExtractedHotelSummary } from '@/lib/rag';

interface HotelDocRow {
  id: number;
  version: number;
  file_name: string;
  file_size_bytes: number;
  status: string;
  is_live: boolean;
  extracted_summary: ExtractedHotelSummary | null;
  missing_fields: string[] | null;
  created_at: string;
}

interface RoomRow {
  id: number;
  name: string;
  category: string;
  price_per_night: number;
  total_units: number;
  capacity: number;
  is_available: boolean;
  photos: string[] | null;
}

interface RateRow {
  id: number;
  room_id: number;
  date: string;
  price_override: number | null;
  is_closed: boolean;
  notes: string | null;
}

export default function PartnerHubPage() {
  const router = useRouter();
  const { isEn, lang, setLang } = useLanguage();
  const { logout } = useAuth();

  const [tab, setTab] = useState<'pdf' | 'verify' | 'inventory' | 'aitest' | 'ecosystem'>('pdf');
  const [propertyReloadKey, setPropertyReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState('');

  const [hotel, setHotel] = useState<{
    id: number;
    name: string;
    status: string;
    lat: number | null;
    lng: number | null;
    midtrans_merchant_id: string | null;
  } | null>(null);
  const [hotelPhotos, setHotelPhotos] = useState<string[]>([]);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');

  const [documents, setDocuments] = useState<HotelDocRow[]>([]);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  // Verification editor state
  const [verifyDocId, setVerifyDocId] = useState<number | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [summary, setSummary] = useState<ExtractedHotelSummary>({
    tagline: '',
    description: '',
    checkInTime: '',
    checkOutTime: '',
    cancellationPolicy: '',
    amenities: [],
    rooms: [],
    services: [],
  });
  const [approving, setApproving] = useState(false);

  // Inventory & Rates
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [rates, setRates] = useState<RateRow[]>([]);
  const [rateRoomId, setRateRoomId] = useState('');
  const [rateStart, setRateStart] = useState('');
  const [rateEnd, setRateEnd] = useState('');
  const [ratePrice, setRatePrice] = useState('');
  const [rateClosed, setRateClosed] = useState(false);

  // AI Test Sandbox
  const [aiQuery, setAiQuery] = useState('');
  const [aiTesting, setAiTesting] = useState(false);
  const [aiResult, setAiResult] = useState<{
    answer: string;
    hotelName: string;
    matchedChunks: { chunkIndex: number; score: number; content: string }[];
  } | null>(null);

  const loadAll = useCallback(async () => {
    const [docsRes, invRes] = await Promise.all([
      fetch('/api/partner/documents'),
      fetch('/api/partner/inventory'),
    ]);

    if (docsRes.status === 401 || docsRes.status === 403 || invRes.status === 401 || invRes.status === 403) {
      router.push('/login');
      return;
    }

    const [docsJson, invJson] = await Promise.all([docsRes.json(), invRes.json()]);
    const docsList: HotelDocRow[] = docsJson?.documents || [];
    setDocuments(docsList);

    if (invJson?.hotel) {
      setHotel(invJson.hotel);
      setLatInput(invJson.hotel.lat !== null ? String(invJson.hotel.lat) : '');
      setLngInput(invJson.hotel.lng !== null ? String(invJson.hotel.lng) : '');
    }
    setHotelPhotos(Array.isArray(invJson?.profile?.photos) ? invJson.profile.photos : []);
    const loadedRooms: RoomRow[] = invJson?.rooms || [];
    setRooms(loadedRooms);
    if (loadedRooms.length > 0 && !rateRoomId) {
      setRateRoomId(String(loadedRooms[0].id));
    }
    setRates(invJson?.rates || []);

    const latestPending = docsList.find((d) => d.status === 'pending_review') || docsList[0];
    if (latestPending && latestPending.extracted_summary && verifyDocId === null) {
      setVerifyDocId(latestPending.id);
      setSummary(latestPending.extracted_summary);
      setMissingFields(latestPending.missing_fields || []);
    }

    setLoading(false);
  }, [rateRoomId, router, verifyDocId]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadAll();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadAll]);

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    setBanner('');

    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/partner/documents', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setBanner(data.error || (isEn ? 'Failed to upload PDF.' : 'Gagal mengunggah PDF.'));
        return;
      }
      if (data.document) {
        setVerifyDocId(data.document.id);
        setSummary(data.document.extracted_summary || summary);
        setMissingFields(data.document.missing_fields || []);
        setTab('verify');
        setBanner(
          isEn
            ? `PDF v${data.document.version} processed. Please verify and approve the extracted summary.`
            : `PDF v${data.document.version} berhasil diproses. Silakan verifikasi dan setujui ringkasan.`
        );
      }
      void loadAll();
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleApproveDoc = async () => {
    if (!verifyDocId) return;
    setApproving(true);
    try {
      const res = await fetch(`/api/partner/documents/${verifyDocId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary }),
      });
      const data = await res.json();
      if (res.ok) {
        setBanner(
          data.autoActivated
            ? isEn
              ? 'PDF approved and hotel automatically activated!'
              : 'PDF disetujui dan status hotel otomatis menjadi aktif!'
            : isEn
              ? 'PDF approved and committed to hotel profile, rooms, and services.'
              : 'PDF disetujui dan disimpan ke profil hotel, kamar, serta layanan.'
        );
        void loadAll();
      } else {
        setBanner(data.error || 'Failed to approve.');
      }
    } finally {
      setApproving(false);
    }
  };

  const handleUploadMedia = async (file: File, target: 'hotel' | number) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/partner/media', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok || !data.url) {
      setBanner(data.error || 'Upload failed.');
      return;
    }

    if (target === 'hotel') {
      const next = [...hotelPhotos, data.url];
      setHotelPhotos(next);
      await fetch('/api/partner/inventory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_hotel_media_coords', photos: next }),
      });
    } else {
      const room = rooms.find((r) => r.id === target);
      const next = [...(Array.isArray(room?.photos) ? room.photos : []), data.url];
      await fetch('/api/partner/inventory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_room', roomId: target, photos: next }),
      });
    }
    setBanner(isEn ? 'Photo uploaded.' : 'Foto berhasil diunggah.');
    void loadAll();
  };

  const handleSaveCoords = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/partner/inventory', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_hotel_media_coords',
        lat: latInput,
        lng: lngInput,
        photos: hotelPhotos,
      }),
    });
    setBanner(isEn ? 'Coordinates & hotel media saved.' : 'Koordinat peta & media hotel disimpan.');
    void loadAll();
  };

  const handleUpsertRates = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/partner/inventory', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'upsert_room_rates',
        roomId: Number(rateRoomId),
        startDate: rateStart,
        endDate: rateEnd || rateStart,
        priceOverride: ratePrice || null,
        isClosed: rateClosed,
      }),
    });
    if (res.ok) {
      setBanner(isEn ? 'Room rate calendar updated.' : 'Kalender harga & ketersediaan kamar diperbarui.');
      void loadAll();
    }
  };

  const handleAiTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuery.trim()) return;
    setAiTesting(true);
    try {
      const res = await fetch('/api/partner/ai-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: aiQuery, locale: lang }),
      });
      const data = await res.json();
      if (res.ok) {
        setAiResult({
          answer: data.answer,
          hotelName: data.hotelName,
          matchedChunks: data.matchedChunks || [],
        });
      }
    } finally {
      setAiTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--canvas)] text-sm text-[var(--text-muted)]">
        {isEn ? 'Loading Partner Studio...' : 'Memuat Studio Mitra...'}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <header className="sticky top-0 z-30 h-16 bg-[var(--surface)] border-b border-[var(--border)] px-4 md:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/admin" className="font-serif text-xl font-semibold text-[var(--text)]">
            {hotel?.name || 'Aegora Partner'}
          </Link>
          {hotel && (
            <span className="px-3 py-1 rounded-full bg-[var(--sand)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text)]">
              {hotel.status}
            </span>
          )}
          <PropertyGroupSwitcher
            onSwitched={() => {
              setPropertyReloadKey((k) => k + 1);
              void loadAll();
            }}
          />
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin"
            className="h-9 px-3.5 rounded-full border border-[var(--border)] text-xs font-semibold text-[var(--text)] inline-flex items-center"
          >
            {isEn ? 'Operations' : 'Operasional'}
          </Link>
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
            className="h-9 px-3.5 rounded-full border border-[var(--border-strong)] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isEn ? 'Sign Out' : 'Keluar'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-8 space-y-6">
        {banner && (
          <div className="rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--bronze)]/50 px-4 py-3 text-sm text-[var(--text)]">
            {banner}
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'pdf', icon: FileUp, label: isEn ? '1. PDF Knowledge' : '1. Dokumen PDF' },
            { key: 'verify', icon: CheckCircle2, label: isEn ? '2. Verify & Approve' : '2. Verifikasi & Setujui' },
            { key: 'inventory', icon: Calendar, label: isEn ? '3. Rates, Media & Map' : '3. Harga, Media & Peta' },
            { key: 'aitest', icon: Sparkles, label: isEn ? '4. AI Test (Uji AI)' : '4. Uji AI Concierge' },
            { key: 'ecosystem', icon: AlertTriangle, label: isEn ? '5. Analytics, Alerts & PMS' : '5. Analitik, Alerts & PMS' },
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

        {/* TAB 1: PDF Ingestion & Versioning */}
        {tab === 'pdf' && (
          <div className="space-y-6">
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 space-y-4">
              <h2 className="font-serif text-2xl font-semibold">
                {isEn ? 'Upload Hotel Fact Sheet / Guide PDF (Max 20 MB)' : 'Unggah Dokumen PDF Profil & Tarif Hotel (Maks 20 MB)'}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                {isEn
                  ? 'Full PDF text is extracted, chunked, and embedded into your hotel vector store. Previous approved versions remain live until you approve the new version.'
                  : 'Seluruh teks PDF akan diekstrak, dipecah menjadi chunk, dan diindeks khusus untuk hotel Anda. Versi live sebelumnya tetap aktif hingga versi baru disetujui.'}
              </p>
              <label className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold cursor-pointer">
                <FileUp className="w-4 h-4" />
                <span>{uploadingPdf ? (isEn ? 'Processing PDF...' : 'Memproses PDF...') : isEn ? 'Select PDF File' : 'Pilih File PDF'}</span>
                <input type="file" accept="application/pdf" disabled={uploadingPdf} onChange={handlePdfUpload} className="hidden" />
              </label>
            </div>

            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] divide-y divide-[var(--border)]">
              {documents.length === 0 ? (
                <div className="p-6 text-sm text-[var(--text-muted)]">
                  {isEn ? 'No PDF versions uploaded yet.' : 'Belum ada versi PDF yang diunggah.'}
                </div>
              ) : (
                documents.map((d) => (
                  <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-[var(--bronze)]" />
                      <div>
                        <p className="text-sm font-semibold text-[var(--text)]">
                          v{d.version} · {d.file_name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {(d.file_size_bytes / 1024).toFixed(1)} KB · {d.status}
                          {d.is_live ? ' · LIVE' : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyDocId(d.id);
                        if (d.extracted_summary) setSummary(d.extracted_summary);
                        setMissingFields(d.missing_fields || []);
                        setTab('verify');
                      }}
                      className="h-9 px-4 rounded-full border border-[var(--border-strong)] text-xs font-semibold"
                    >
                      {isEn ? 'Inspect / Edit' : 'Periksa / Ubah'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: AI Extraction Verification & Approval */}
        {tab === 'verify' && (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 space-y-6">
            {!verifyDocId ? (
              <p className="text-sm text-[var(--text-muted)]">
                {isEn ? 'Upload or select a PDF version first.' : 'Unggah atau pilih versi PDF terlebih dahulu.'}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold">
                      {isEn ? 'Verify Extracted Hotel Data' : 'Verifikasi Data Hasil Ekstraksi AI'}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">Document ID #{verifyDocId}</p>
                  </div>
                  <button
                    type="button"
                    disabled={approving}
                    onClick={handleApproveDoc}
                    className="h-11 px-6 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-45"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{approving ? (isEn ? 'Committing...' : 'Menyimpan...') : isEn ? 'Approve & Commit' : 'Setujui & Simpan'}</span>
                  </button>
                </div>

                {missingFields.length > 0 && (
                  <div className="rounded-[var(--r-sm)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 p-3.5 text-xs text-[var(--danger)] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn ? 'Missing fields detected:' : 'Kolom belum lengkap:'} {missingFields.join(', ')}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">{isEn ? 'Check-in Time' : 'Waktu Check-in'}</label>
                    <input
                      value={summary.checkInTime}
                      onChange={(e) => setSummary({ ...summary, checkInTime: e.target.value })}
                      className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{isEn ? 'Check-out Time' : 'Waktu Check-out'}</label>
                    <input
                      value={summary.checkOutTime}
                      onChange={(e) => setSummary({ ...summary, checkOutTime: e.target.value })}
                      className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">{isEn ? 'Cancellation Policy' : 'Kebijakan Pembatalan'}</label>
                  <textarea
                    rows={2}
                    value={summary.cancellationPolicy}
                    onChange={(e) => setSummary({ ...summary, cancellationPolicy: e.target.value })}
                    className="w-full p-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                  />
                </div>

                {/* Rooms editor */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-lg font-semibold">{isEn ? 'Extracted Rooms' : 'Daftar Kamar'}</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setSummary({
                          ...summary,
                          rooms: [
                            ...summary.rooms,
                            {
                              name: 'New Room Type',
                              category: 'deluxe',
                              pricePerNight: 1200000,
                              capacity: 2,
                              totalUnits: 5,
                              sizeSqm: 36,
                              bedType: '1 King Bed',
                              description: '',
                            },
                          ],
                        })
                      }
                      className="h-8 px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Add Room' : 'Tambah Kamar'}</span>
                    </button>
                  </div>
                  {summary.rooms.map((r, idx) => (
                    <div key={idx} className="grid grid-cols-1 md:grid-cols-5 gap-2 p-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)]">
                      <input
                        value={r.name}
                        onChange={(e) => {
                          const next = [...summary.rooms];
                          next[idx] = { ...r, name: e.target.value };
                          setSummary({ ...summary, rooms: next });
                        }}
                        placeholder="Room Name"
                        className="h-10 px-3 rounded border bg-[var(--surface)] text-xs md:col-span-2"
                      />
                      <input
                        type="number"
                        value={r.pricePerNight}
                        onChange={(e) => {
                          const next = [...summary.rooms];
                          next[idx] = { ...r, pricePerNight: Number(e.target.value) };
                          setSummary({ ...summary, rooms: next });
                        }}
                        placeholder="Rate"
                        className="h-10 px-3 rounded border bg-[var(--surface)] text-xs"
                      />
                      <input
                        type="number"
                        value={r.totalUnits}
                        onChange={(e) => {
                          const next = [...summary.rooms];
                          next[idx] = { ...r, totalUnits: Number(e.target.value) };
                          setSummary({ ...summary, rooms: next });
                        }}
                        placeholder="Units"
                        className="h-10 px-3 rounded border bg-[var(--surface)] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setSummary({ ...summary, rooms: summary.rooms.filter((_, i) => i !== idx) })}
                        className="h-10 px-3 rounded border border-[var(--danger)] text-[var(--danger)] text-xs inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: Inventory, Rate Calendar, Media & Map Pin */}
        {tab === 'inventory' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Rate & Availability Calendar */}
            <form
              onSubmit={handleUpsertRates}
              className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 space-y-4"
            >
              <h2 className="font-serif text-2xl font-semibold">
                {isEn ? 'Room Rate & Blackout Calendar' : 'Kalender Harga & Penutupan Kamar'}
              </h2>
              <select
                value={rateRoomId}
                onChange={(e) => setRateRoomId(e.target.value)}
                className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (IDR {Number(r.price_per_night).toLocaleString('id-ID')})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{isEn ? 'Start Date' : 'Tanggal Mulai'}</label>
                  <input
                    type="date"
                    required
                    value={rateStart}
                    onChange={(e) => setRateStart(e.target.value)}
                    className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{isEn ? 'End Date' : 'Tanggal Selesai'}</label>
                  <input
                    type="date"
                    value={rateEnd}
                    onChange={(e) => setRateEnd(e.target.value)}
                    className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 items-center">
                <input
                  type="number"
                  placeholder={isEn ? 'Override Price (IDR)' : 'Harga Khusus (IDR)'}
                  value={ratePrice}
                  onChange={(e) => setRatePrice(e.target.value)}
                  className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                />
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" checked={rateClosed} onChange={(e) => setRateClosed(e.target.checked)} />
                  <span>{isEn ? 'Blackout / Close Dates' : 'Tutup Tanggal (Blackout)'}</span>
                </label>
              </div>
              <button type="submit" className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold">
                {isEn ? 'Apply Calendar Override' : 'Terapkan Perubahan Kalender'}
              </button>

              {rates.length > 0 && (
                <div className="pt-3 border-t border-[var(--border)] max-h-44 overflow-y-auto space-y-1.5 text-xs">
                  {rates.map((rt) => (
                    <div key={rt.id} className="flex justify-between py-1">
                      <span>
                        Room #{rt.room_id} · {rt.date}
                      </span>
                      <span className={rt.is_closed ? 'text-[var(--danger)] font-semibold' : ''}>
                        {rt.is_closed
                          ? 'CLOSED'
                          : rt.price_override
                            ? `IDR ${Number(rt.price_override).toLocaleString('id-ID')}`
                            : '-'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </form>

            {/* Hotel Media & Interactive Map Pin */}
            <form
              onSubmit={handleSaveCoords}
              className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[var(--bronze)]" />
                <h2 className="font-serif text-2xl font-semibold">
                  {isEn ? 'Hotel Coordinates & Photos' : 'Koordinat Peta & Foto Properti'}
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={lngInput}
                    onChange={(e) => setLngInput(e.target.value)}
                    className="w-full h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
                  />
                </div>
              </div>
              {/* Interactive click-to-nudge map pin grid */}
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const rx = (e.clientX - rect.left) / rect.width - 0.5;
                  const ry = (e.clientY - rect.top) / rect.height - 0.5;
                  const baseLat = Number(latInput) || -8.8291;
                  const baseLng = Number(lngInput) || 115.0849;
                  setLatInput((baseLat - ry * 0.02).toFixed(6));
                  setLngInput((baseLng + rx * 0.02).toFixed(6));
                }}
                className="h-28 rounded-[var(--r-sm)] bg-[var(--sand)]/60 border border-dashed border-[var(--border-strong)] flex flex-col items-center justify-center cursor-crosshair text-xs text-[var(--text-muted)]"
              >
                <MapPin className="w-5 h-5 text-[var(--bronze)] mb-1" />
                <span>{isEn ? 'Click anywhere here to fine-tune map pin' : 'Klik di area ini untuk menggeser pin koordinat'}</span>
              </div>

              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 h-9 px-4 rounded-full border border-[var(--border-strong)] text-xs font-semibold cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  <span>{isEn ? 'Upload Hotel Photo' : 'Unggah Foto Hotel'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadMedia(f, 'hotel');
                    }}
                    className="hidden"
                  />
                </label>
                <p className="text-xs text-[var(--text-muted)]">
                  {hotelPhotos.length} {isEn ? 'hotel photo(s) attached' : 'foto hotel terpasang'}
                </p>
              </div>

              <button type="submit" className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold">
                {isEn ? 'Save Map & Photos' : 'Simpan Peta & Foto'}
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: AI Test (Uji AI) Sandbox */}
        {tab === 'aitest' && (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold">
              {isEn ? 'AI Test Sandbox (Uji AI)' : 'Sandbox Uji AI Concierge'}
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              {isEn
                ? 'Simulate guest questions to verify answers are grounded strictly in your approved PDF and inventory.'
                : 'Simulasikan pertanyaan tamu untuk memastikan AI menjawab akurat sesuai PDF yang disetujui.'}
            </p>
            <form onSubmit={handleAiTest} className="flex gap-2">
              <input
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder={isEn ? 'e.g. What time is check-in and how much is the suite?' : 'Contoh: Jam berapa check-in dan berapa tarif suite?'}
                className="flex-1 h-11 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-sm"
              />
              <button
                type="submit"
                disabled={aiTesting}
                className="h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{aiTesting ? (isEn ? 'Testing...' : 'Menguji...') : isEn ? 'Run Test' : 'Uji AI'}</span>
              </button>
            </form>

            {aiResult && (
              <div className="rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">{aiResult.hotelName}</p>
                <p className="text-sm text-[var(--text)] whitespace-pre-wrap">{aiResult.answer}</p>
                {aiResult.matchedChunks.length > 0 && (
                  <div className="pt-2 border-t border-[var(--border)] text-xs text-[var(--text-muted)]">
                    <strong>{isEn ? 'Retrieved PDF Chunks:' : 'Potongan PDF Terkait:'}</strong>{' '}
                    {aiResult.matchedChunks.map((c) => `#${c.chunkIndex} (${c.score.toFixed(2)})`).join(', ')}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: Level 10 Analytics, Proactive Alerts, Omnichannel Notifications & PMS */}
        {tab === 'ecosystem' && <PartnerEcosystemPanel reloadKey={propertyReloadKey} />}
      </main>
    </div>
  );
}
