'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  Bell,
  CheckCircle2,
  Clock,
  Compass,
  KeyRound,
  MessageSquare,
  Receipt,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';
import PublicNavbar from '@/components/PublicNavbar';
import PublicFooter from '@/components/PublicFooter';
import { useLanguage } from '@/components/LanguageContext';
import { formatIDR } from '@/lib/geo';

interface StayContext {
  tier: string;
  hotelId: number;
  hotelName: string | null;
  hotelSlug: string | null;
  bookingId: number;
  bookingCode: string | null;
  roomNumber: string | null;
  guestName: string | null;
}

interface FolioData {
  bookingCode: string;
  roomType: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  roomTotal: number;
  roomAlreadyPaid: boolean;
  incidentalsTotal: number;
  balanceDueAtCheckout: number;
  folioItems: {
    orderCode: string;
    type: string;
    name: string;
    amount: number;
    status: string;
    createdAt: string;
  }[];
}

interface HotelServiceItem {
  id: number;
  category: string;
  name: string;
  description: string | null;
  price: number;
  operatingHours: string | null;
  location: string | null;
}

interface StayTask {
  id: number;
  task_code: string;
  department: string;
  title: string;
  description: string;
  room_number: string | null;
  priority: string;
  status: string;
  created_at: string;
}

interface StayMessage {
  id: number | string;
  role: string;
  content: string;
  created_at?: string;
}

type HubTab = 'folio' | 'fnb' | 'spa' | 'housekeeping' | 'chat';

function MyStayHubInner() {
  const searchParams = useSearchParams();
  const urlCode = searchParams.get('code') || '';
  const urlSession = searchParams.get('sessionId') || '';

  const { lang, isEn } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [context, setContext] = useState<StayContext | null>(null);
  const [folio, setFolio] = useState<FolioData | null>(null);
  const [services, setServices] = useState<HotelServiceItem[]>([]);
  const [tasks, setTasks] = useState<StayTask[]>([]);
  const [messages, setMessages] = useState<StayMessage[]>([]);

  const [activeTab, setActiveTab] = useState<HubTab>('folio');

  // Verification form
  const [bookingCodeInput, setBookingCodeInput] = useState(urlCode);
  const [whatsappInput, setWhatsappInput] = useState('');
  const [verifySubmitting, setVerifySubmitting] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  // Service forms
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [customHk, setCustomHk] = useState('');
  const [customFnb, setCustomFnb] = useState('');
  const [spaTimeNote, setSpaTimeNote] = useState('16:00');
  const [escalateText, setEscalateText] = useState('');

  // Embedded chat
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const loadHub = useCallback(
    async (opts?: { sid?: string; code?: string; silent?: boolean }) => {
      try {
        const params = new URLSearchParams();
        const targetSid = opts?.sid || sessionId || urlSession || (typeof window !== 'undefined' ? localStorage.getItem('aegora_stay_session_id') || '' : '');
        const targetCode = opts?.code || urlCode;
        if (targetSid) params.set('sessionId', targetSid);
        if (targetCode) params.set('bookingCode', targetCode);

        const res = await fetch(`/api/stay/hub${params.toString() ? `?${params.toString()}` : ''}`);
        if (!res.ok) return;
        const json = await res.json();
        if (json?.verified) {
          setVerified(true);
          setSessionId(json.sessionId || targetSid);
          if (json.sessionId && typeof window !== 'undefined') {
            localStorage.setItem('aegora_stay_session_id', json.sessionId);
          }
          setContext(json.context || null);
          setFolio(json.folio || null);
          setServices(Array.isArray(json.services) ? json.services : []);
          setTasks(Array.isArray(json.tasks) ? json.tasks : []);
          setMessages(Array.isArray(json.messages) ? json.messages : []);
        } else if (!opts?.silent) {
          setVerified(false);
        }
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [sessionId, urlCode, urlSession]
  );

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    const storedSid = typeof window !== 'undefined' ? localStorage.getItem('aegora_stay_session_id') || '' : '';
    const initSid = urlSession || storedSid;
    if (initSid) params.set('sessionId', initSid);
    if (urlCode) params.set('bookingCode', urlCode);

    fetch(`/api/stay/hub${params.toString() ? `?${params.toString()}` : ''}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        if (json.verified) {
          setVerified(true);
          setSessionId(json.sessionId || initSid);
          if (json.sessionId && typeof window !== 'undefined') {
            localStorage.setItem('aegora_stay_session_id', json.sessionId);
          }
          setContext(json.context || null);
          setFolio(json.folio || null);
          setServices(Array.isArray(json.services) ? json.services : []);
          setTasks(Array.isArray(json.tasks) ? json.tasks : []);
          setMessages(Array.isArray(json.messages) ? json.messages : []);
        } else {
          setVerified(false);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [urlCode, urlSession]);

  // Auto-poll every 8s while verified so staff task completions and chat updates appear automatically
  useEffect(() => {
    if (!verified || !sessionId) return;
    const interval = setInterval(() => {
      loadHub({ sid: sessionId, silent: true }).catch(() => {});
    }, 8000);
    return () => clearInterval(interval);
  }, [verified, sessionId, loadHub]);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError('');
    setVerifySubmitting(true);
    try {
      const res = await fetch('/api/stay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingCode: bookingCodeInput.trim(),
          whatsapp: whatsappInput.trim(),
          sessionId: sessionId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setVerifyError(json.error || (isEn ? 'Verification failed.' : 'Verifikasi gagal.'));
        return;
      }
      const nextSid = json.sessionId || `stay_${bookingCodeInput.trim().toLowerCase()}`;
      if (typeof window !== 'undefined') {
        localStorage.setItem('aegora_stay_session_id', nextSid);
      }
      setSessionId(nextSid);
      await loadHub({ sid: nextSid });
    } catch {
      setVerifyError(isEn ? 'Network error. Please retry.' : 'Kendala jaringan. Silakan coba lagi.');
    } finally {
      setVerifySubmitting(false);
    }
  };

  const triggerStayAction = async (payload: {
    action: 'housekeeping' | 'spa' | 'fnb' | 'escalate';
    requestText: string;
    serviceId?: number;
  }) => {
    if (!context || !sessionId) return;
    setActionBusy(true);
    setToast(null);
    try {
      const res = await fetch('/api/stay/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          bookingId: context.bookingId,
          ...payload,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({ type: 'error', text: json.error || (isEn ? 'Request failed.' : 'Permintaan gagal.') });
        return;
      }
      const code = json.orderCode || json.ticketCode || json.taskCode || '';
      setToast({
        type: 'success',
        text: isEn
          ? `Dispatched to ${json.department || 'hotel team'} (${code || 'recorded'}). You will be notified in chat when completed.`
          : `Diteruskan ke departemen ${json.department || 'hotel'} (${code || 'tercatat'}). Anda akan menerima notifikasi otomatis di chat saat selesai.`,
      });
      if (payload.action === 'housekeeping') setCustomHk('');
      if (payload.action === 'fnb') setCustomFnb('');
      if (payload.action === 'escalate') setEscalateText('');
      await loadHub({ sid: sessionId, silent: true });
    } catch {
      setToast({ type: 'error', text: isEn ? 'Connection error.' : 'Kendala koneksi.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendChat = async (overrideText?: string) => {
    const clean = (overrideText ?? chatInput).trim();
    if (!clean || !sessionId || !context || chatSending) return;
    setChatSending(true);
    setChatInput('');
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', content: clean }]);
    try {
      const res = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          session_id: sessionId,
          locale: lang,
          hotel_id: context.hotelId,
          booking_id: context.bookingId,
        }),
      });
      const json = await res.json();
      const assistant = json?.data?.assistant_message;
      if (assistant) {
        setMessages((prev) => [
          ...prev,
          { id: assistant.id || `a_${Date.now()}`, role: 'assistant', content: assistant.content },
        ]);
      }
      await loadHub({ sid: sessionId, silent: true });
    } finally {
      setChatSending(false);
    }
  };

  const handleSwitchStay = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('aegora_stay_session_id');
    }
    setVerified(false);
    setContext(null);
    setFolio(null);
    setTasks([]);
    setMessages([]);
    setSessionId('');
  };

  const diningServices = services.filter((s) => s.category === 'dining');
  const spaServices = services.filter((s) => s.category === 'spa');

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <PublicNavbar activeNav="stay" />

      <main id="main-content" className="flex-1 max-w-[1280px] w-full mx-auto px-4 md:px-8 xl:px-12 py-10 space-y-8">
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-36 rounded-[var(--r-lg)] bg-[var(--sand)]" />
            <div className="h-64 rounded-[var(--r-lg)] bg-[var(--sand)]" />
          </div>
        ) : !verified || !context ? (
          /* Unverified Gate */
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="text-center space-y-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
                {isEn ? 'VERIFIED IN-STAY HUB' : 'PUSAT LAYANAN MENGINAP SAYA'}
              </p>
              <h1 className="font-serif text-4xl md:text-5xl font-medium text-[var(--text)]">
                {isEn ? 'My Stay' : 'Menginap Saya'}
              </h1>
              <p className="text-sm text-[var(--text-muted)] max-w-lg mx-auto">
                {isEn
                  ? 'Verify your checked-in booking using your booking code and registered WhatsApp number to unlock room service, housekeeping, spa reservations, live running folio, and private concierge chat.'
                  : 'Verifikasi reservasi check-in Anda menggunakan kode booking dan nomor WhatsApp terdaftar untuk mengakses room service, housekeeping, spa, folio berjalan, dan chat concierge kamar.'}
              </p>
            </div>

            <form
              onSubmit={handleVerify}
              className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 md:p-8 shadow-[var(--shadow-soft)] space-y-5"
            >
              <div className="flex items-center gap-3 pb-4 border-b border-[var(--border)]">
                <span className="w-11 h-11 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[var(--bronze)] flex items-center justify-center">
                  <KeyRound className="w-5 h-5" strokeWidth={1.5} />
                </span>
                <div>
                  <h2 className="font-serif text-2xl font-medium text-[var(--text)]">
                    {isEn ? 'In-Stay Verification' : 'Verifikasi Tamu Check-In'}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {isEn
                      ? 'Active only after hotel front desk checks you in.'
                      : 'Aktif otomatis setelah resepsionis hotel melakukan check-in.'}
                  </p>
                </div>
              </div>

              {verifyError && (
                <div className="p-3.5 rounded-[var(--r-sm)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs font-medium text-[var(--danger)]">
                  {verifyError}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1.5">
                    {isEn ? 'Booking Code' : 'Kode Booking'}
                  </label>
                  <input
                    type="text"
                    required
                    value={bookingCodeInput}
                    onChange={(e) => setBookingCodeInput(e.target.value.toUpperCase())}
                    placeholder="AEG-BKG-XXXXXX"
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm font-mono text-[var(--text)] focus:outline-none focus:border-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1.5">
                    {isEn ? 'Registered WhatsApp Number' : 'Nomor WhatsApp Terdaftar'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsappInput}
                    onChange={(e) => setWhatsappInput(e.target.value)}
                    placeholder="+62 812-3456-7890"
                    className="w-full h-12 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--ink)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={verifySubmitting}
                className="w-full h-12 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] disabled:opacity-50 text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
                <span>
                  {verifySubmitting
                    ? isEn
                      ? 'Verifying...'
                      : 'Memverifikasi...'
                    : isEn
                      ? 'Unlock My Stay Hub'
                      : 'Buka Hub Menginap Saya'}
                </span>
              </button>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <Link href="/my-bookings" className="underline hover:text-[var(--text)]">
                  {isEn ? 'View My Bookings' : 'Lihat Booking Saya'}
                </Link>
                <Link href="/chat" className="inline-flex items-center gap-1 font-semibold text-[var(--bronze)] hover:underline">
                  <span>{isEn ? 'Browse with Pre-Stay AI Concierge' : 'Gunakan AI Concierge Pra-Menginap'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </form>
          </div>
        ) : (
          /* Verified In-Stay Hub */
          <>
            <div className="bg-[var(--ink)] text-[var(--text-inverse)] rounded-[var(--r-lg)] p-6 md:p-8 shadow-[var(--shadow-soft)] flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-300 text-[11px] font-semibold uppercase tracking-[0.14em]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Verified In-Stay' : 'Tamu Terverifikasi'}</span>
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/10 text-[var(--bronze-light)] text-xs font-mono font-semibold">
                    {isEn ? 'Room' : 'Kamar'} {context.roomNumber}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-mono">
                    {context.bookingCode}
                  </span>
                </div>
                <h1 className="font-serif text-3xl md:text-4xl font-medium">
                  {context.hotelName || 'Aegora Partner Hotel'}
                </h1>
                <p className="text-sm text-[var(--text-inverse)]/80">
                  {isEn
                    ? `Welcome, ${context.guestName || 'Guest'}. All requests below route directly to your hotel's live department dashboards.`
                    : `Selamat datang, ${context.guestName || 'Tamu'}. Semua permintaan di bawah langsung terhubung ke dashboard departemen hotel Anda.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => loadHub({ sid: sessionId })}
                  className="h-10 px-4 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Refresh' : 'Muat Ulang'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSwitchStay}
                  className="h-10 px-4 rounded-full border border-white/25 hover:bg-white/10 text-xs font-semibold transition"
                >
                  {isEn ? 'Switch Booking' : 'Ganti Booking'}
                </button>
              </div>
            </div>

            {toast && (
              <div
                className={`p-4 rounded-[var(--r-md)] border text-sm font-medium ${
                  toast.type === 'success'
                    ? 'bg-[var(--success)]/10 border-[var(--success)]/30 text-[var(--success)]'
                    : 'bg-[var(--danger)]/10 border-[var(--danger)]/30 text-[var(--danger)]'
                }`}
              >
                {toast.text}
              </div>
            )}

            {/* Hub Navigation Pills */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-4">
              {(
                [
                  { id: 'folio', icon: Receipt, label: isEn ? 'Running Folio & Check-Out' : 'Folio & Check-Out' },
                  { id: 'fnb', icon: Utensils, label: isEn ? 'Room Service & Dining' : 'Room Service' },
                  { id: 'spa', icon: Sparkles, label: isEn ? 'Spa & Wellness' : 'Spa & Wellness' },
                  { id: 'housekeeping', icon: Bell, label: isEn ? 'Housekeeping & Help' : 'Housekeeping & Bantuan' },
                  { id: 'chat', icon: MessageSquare, label: isEn ? 'In-Stay Concierge Chat' : 'Chat Concierge' },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`h-11 px-5 rounded-full text-xs font-semibold border transition inline-flex items-center gap-2 ${
                      active
                        ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                        : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.5} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Primary Panel */}
              <div className="lg:col-span-8 space-y-5">
                {activeTab === 'folio' && folio && (
                  <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
                          {isEn ? 'LIVE RUNNING FOLIO' : 'FOLIO KAMAR BERJALAN'}
                        </p>
                        <h2 className="font-serif text-2xl font-medium text-[var(--text)]">
                          {folio.roomType} · {isEn ? 'Room' : 'Kamar'} {folio.roomNumber}
                        </h2>
                        <p className="text-xs text-[var(--text-muted)]">
                          {folio.checkInDate} &rarr; {folio.checkOutDate}
                        </p>
                      </div>
                      <div className="sm:text-right">
                        <span className="block text-[11px] text-[var(--text-muted)]">
                          {isEn ? 'Balance Due at Check-Out' : 'Sisa Tagihan Check-Out'}
                        </span>
                        <span className="font-serif text-3xl font-semibold text-[var(--text)]">
                          {formatIDR(folio.balanceDueAtCheckout)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5 text-sm">
                      <div className="flex items-center justify-between py-2 border-b border-[var(--border)]/60">
                        <div>
                          <p className="font-semibold text-[var(--text)]">
                            {isEn ? 'Room Accommodation' : 'Akomodasi Kamar'} ({folio.roomType})
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {folio.roomAlreadyPaid
                              ? isEn
                                ? 'Paid via Midtrans'
                                : 'Lunas via Midtrans'
                              : isEn
                                ? 'Unpaid'
                                : 'Belum lunas'}
                          </p>
                        </div>
                        <span className="font-semibold text-[var(--success)]">
                          {formatIDR(folio.roomTotal)} {folio.roomAlreadyPaid ? '(PAID)' : ''}
                        </span>
                      </div>

                      {folio.folioItems.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)] py-3">
                          {isEn
                            ? 'No incidental room service or spa charges posted yet.'
                            : 'Belum ada tagihan tambahan room service atau spa pada folio kamar Anda.'}
                        </p>
                      ) : (
                        folio.folioItems.map((item) => (
                          <div
                            key={item.orderCode}
                            className="flex items-center justify-between py-2 border-b border-[var(--border)]/60"
                          >
                            <div>
                              <p className="font-medium text-[var(--text)]">{item.name}</p>
                              <p className="text-[11px] font-mono text-[var(--text-muted)]">
                                {item.orderCode} · {item.type.toUpperCase()} · {item.status}
                              </p>
                            </div>
                            <span className="font-semibold text-[var(--text)]">{formatIDR(item.amount)}</span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <p className="text-xs text-[var(--text-muted)]">
                        {isEn
                          ? 'Ready to depart? Ask AI Concierge for an itemized check-out summary.'
                          : 'Siap check-out? Minta ringkasan folio check-out melalui AI Concierge.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('chat');
                          handleSendChat(
                            isEn
                              ? 'Please give me my full check-out folio summary.'
                              : 'Tolong berikan ringkasan lengkap folio check-out saya.'
                          );
                        }}
                        className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Check-Out Summary' : 'Ringkasan Check-Out'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'fnb' && (
                  <div className="space-y-5">
                    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
                          {isEn ? 'IN-ROOM DINING' : 'LAYANAN MAKAN KE KAMAR'}
                        </p>
                        <h2 className="font-serif text-2xl font-medium text-[var(--text)]">
                          {context.hotelName} · {isEn ? 'Active Menu' : 'Menu Aktif'}
                        </h2>
                      </div>

                      {diningServices.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {diningServices.map((srv) => (
                            <div
                              key={srv.id}
                              className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] flex flex-col justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <h3 className="font-serif text-lg font-semibold text-[var(--text)]">{srv.name}</h3>
                                {srv.description && (
                                  <p className="text-xs text-[var(--text-muted)]">{srv.description}</p>
                                )}
                                <p className="text-xs font-semibold text-[var(--bronze)]">
                                  {srv.price > 0 ? formatIDR(srv.price) : isEn ? 'Complimentary' : 'Gratis'}
                                  {srv.operatingHours ? ` · ${srv.operatingHours}` : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() =>
                                  triggerStayAction({
                                    action: 'fnb',
                                    serviceId: srv.id,
                                    requestText: `${srv.name} (Room ${context.roomNumber})`,
                                  })
                                }
                                className="h-10 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] disabled:opacity-50 text-[var(--text-inverse)] text-xs font-semibold"
                              >
                                {isEn ? 'Order to Room (Folio)' : 'Pesan ke Kamar (Folio)'}
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--text-muted)]">
                          {isEn
                            ? 'Use the custom room service order form below to request dining to your room.'
                            : 'Gunakan formulir pesanan di bawah untuk memesan makanan/minuman ke kamar Anda.'}
                        </p>
                      )}

                      <div className="pt-4 border-t border-[var(--border)] flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={customFnb}
                          onChange={(e) => setCustomFnb(e.target.value)}
                          placeholder={
                            isEn
                              ? 'Custom order (e.g., 1 Nasi Goreng + 2 Iced Lattes)...'
                              : 'Pesanan khusus (misal: 1 Nasi Goreng + 2 Iced Latte)...'
                          }
                          className="flex-1 h-11 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
                        />
                        <button
                          type="button"
                          disabled={actionBusy || !customFnb.trim()}
                          onClick={() => triggerStayAction({ action: 'fnb', requestText: customFnb })}
                          className="h-11 px-5 rounded-full bg-[var(--ink)] disabled:opacity-50 text-[var(--text-inverse)] text-xs font-semibold"
                        >
                          {isEn ? 'Send to Kitchen' : 'Kirim ke Restoran'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'spa' && (
                  <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
                          {isEn ? 'SPA & WELLNESS RESERVATIONS' : 'RESERVASI SPA & WELLNESS'}
                        </p>
                        <h2 className="font-serif text-2xl font-medium text-[var(--text)]">
                          {context.hotelName} · Spa
                        </h2>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span>{isEn ? 'Preferred Time:' : 'Jam Pilihan:'}</span>
                        <input
                          type="time"
                          value={spaTimeNote}
                          onChange={(e) => setSpaTimeNote(e.target.value)}
                          className="h-9 px-3 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs text-[var(--text)]"
                        />
                      </label>
                    </div>

                    {spaServices.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {spaServices.map((srv) => (
                          <div
                            key={srv.id}
                            className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <h3 className="font-serif text-lg font-semibold text-[var(--text)]">{srv.name}</h3>
                              {srv.description && (
                                <p className="text-xs text-[var(--text-muted)]">{srv.description}</p>
                              )}
                              <p className="text-xs font-semibold text-[var(--bronze)]">
                                {srv.price > 0 ? formatIDR(srv.price) : isEn ? 'Complimentary' : 'Gratis'}
                                {srv.operatingHours ? ` · ${srv.operatingHours}` : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() =>
                                triggerStayAction({
                                  action: 'spa',
                                  serviceId: srv.id,
                                  requestText: `${srv.name} at ${spaTimeNote} for Room ${context.roomNumber}`,
                                })
                              }
                              className="h-10 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] disabled:opacity-50 text-[var(--text-inverse)] text-xs font-semibold"
                            >
                              {isEn ? 'Book Spa Treatment' : 'Reservasi Perawatan Spa'}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-5 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] text-xs text-[var(--text-muted)] space-y-2">
                        <p>
                          {isEn
                            ? 'No active Spa treatments are currently listed in this hotel’s menu.'
                            : 'Saat ini belum ada layanan Spa aktif yang terdaftar untuk hotel ini.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'housekeeping' && (
                  <div className="space-y-5">
                    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
                          HOUSEKEEPING DISPATCH
                        </p>
                        <h2 className="font-serif text-2xl font-medium text-[var(--text)]">
                          {isEn ? `Deliver to Room ${context.roomNumber}` : `Antar ke Kamar ${context.roomNumber}`}
                        </h2>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {(isEn
                          ? [
                              '2 Extra Bath Towels',
                              'Room Make-Up Service',
                              'Dental & Amenity Kit',
                              '2 Extra Pillows',
                              '4 Bottles Mineral Water',
                              'Evening Turndown',
                            ]
                          : [
                              '2 Handuk Mandi Tambahan',
                              'Pembersihan Kamar (Make-Up)',
                              'Sikat Gigi & Amenities',
                              '2 Bantal Tambahan',
                              '4 Botol Air Mineral',
                              'Turndown Service Malam',
                            ]
                        ).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            disabled={actionBusy}
                            onClick={() => triggerStayAction({ action: 'housekeeping', requestText: preset })}
                            className="p-3 rounded-[var(--r-sm)] bg-[var(--canvas)] hover:bg-[var(--sand)]/60 border border-[var(--border)] text-xs font-semibold text-[var(--text)] text-left transition"
                          >
                            + {preset}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 pt-2">
                        <input
                          type="text"
                          value={customHk}
                          onChange={(e) => setCustomHk(e.target.value)}
                          placeholder={isEn ? 'Other housekeeping request...' : 'Permintaan housekeeping lainnya...'}
                          className="flex-1 h-11 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
                        />
                        <button
                          type="button"
                          disabled={actionBusy || !customHk.trim()}
                          onClick={() => triggerStayAction({ action: 'housekeeping', requestText: customHk })}
                          className="h-11 px-5 rounded-full bg-[var(--ink)] disabled:opacity-50 text-[var(--text-inverse)] text-xs font-semibold"
                        >
                          {isEn ? 'Request' : 'Kirim'}
                        </button>
                      </div>
                    </div>

                    <div className="bg-[var(--surface)] border border-[var(--danger)]/30 rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-3">
                      <div className="flex items-center gap-2 text-[var(--danger)]">
                        <AlertTriangle className="w-4 h-4" />
                        <h3 className="font-serif text-xl font-semibold">
                          {isEn ? 'Urgent Issue or Complaint' : 'Kendala Mendesak / Komplain'}
                        </h3>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {isEn
                          ? 'Report room maintenance issues, noise, or urgent assistance directly to the Duty Manager (Complaints tab).'
                          : 'Laporkan kendala fasilitas kamar, kebisingan, atau bantuan darurat langsung ke Duty Manager (tab Complaints).'}
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={escalateText}
                          onChange={(e) => setEscalateText(e.target.value)}
                          placeholder={
                            isEn ? 'Describe the urgent issue...' : 'Jelaskan kendala mendesak di kamar Anda...'
                          }
                          className="flex-1 h-11 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
                        />
                        <button
                          type="button"
                          disabled={actionBusy || !escalateText.trim()}
                          onClick={() => triggerStayAction({ action: 'escalate', requestText: escalateText })}
                          className="h-11 px-5 rounded-full bg-[var(--danger)] disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          {isEn ? 'Escalate Now' : 'Eskalasi Sekarang'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'chat' && (
                  <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] shadow-[var(--shadow-soft)] overflow-hidden flex flex-col h-[560px]">
                    <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--canvas)]/60">
                      <div className="flex items-center gap-2.5">
                        <Compass className="w-5 h-5 text-[var(--bronze)]" strokeWidth={1.5} />
                        <div>
                          <p className="text-sm font-semibold text-[var(--text)]">
                            {isEn ? 'In-Stay AI Concierge' : 'AI Concierge Menginap'}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {context.hotelName} · {isEn ? 'Room' : 'Kamar'} {context.roomNumber} ·{' '}
                            {isEn ? 'Auto-notifies on task completion' : 'Notifikasi otomatis saat tugas selesai'}
                          </p>
                        </div>
                      </div>
                      <Link
                        href={`/chat?session_id=${encodeURIComponent(sessionId)}&hotelId=${context.hotelId}&bookingId=${context.bookingId}`}
                        className="text-xs font-semibold text-[var(--bronze)] hover:underline"
                      >
                        {isEn ? 'Full Screen' : 'Layar Penuh'}
                      </Link>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-3">
                      {messages.length === 0 ? (
                        <div className="text-center py-10 space-y-2">
                          <BedDouble className="w-8 h-8 text-[var(--bronze)] mx-auto" strokeWidth={1.5} />
                          <p className="text-sm text-[var(--text-muted)]">
                            {isEn
                              ? `Ask anything about ${context.hotelName}, book a spa session, order room service, or check your folio.`
                              : `Tanyakan apa saja tentang ${context.hotelName}, reservasi spa, pesan room service, atau cek folio Anda.`}
                          </p>
                        </div>
                      ) : (
                        messages.map((m) => (
                          <div
                            key={m.id}
                            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[85%] rounded-[var(--r-md)] px-4 py-3 text-xs whitespace-pre-wrap leading-relaxed ${
                                m.role === 'user'
                                  ? 'bg-[var(--ink)] text-[var(--text-inverse)]'
                                  : 'bg-[var(--canvas)] border border-[var(--border)] text-[var(--text)]'
                              }`}
                            >
                              {m.content}
                            </div>
                          </div>
                        ))
                      )}
                      {chatSending && (
                        <p className="text-xs text-[var(--text-muted)]">
                          {isEn ? 'Concierge is responding...' : 'Concierge sedang membalas...'}
                        </p>
                      )}
                      <div ref={chatBottomRef} />
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSendChat();
                      }}
                      className="p-3 border-t border-[var(--border)] flex items-center gap-2 bg-[var(--surface)]"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Ask for towels, spa, food, or check-out folio...'
                            : 'Minta handuk, spa, makanan, atau folio check-out...'
                        }
                        className="flex-1 h-11 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={chatSending || !chatInput.trim()}
                        className="w-11 h-11 rounded-full bg-[var(--ink)] disabled:opacity-50 text-[var(--text-inverse)] flex items-center justify-center shrink-0"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* Right Sidebar: Live Service Requests Tracker */}
              <aside className="lg:col-span-4 space-y-4">
                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-5 shadow-[var(--shadow-soft)] space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-medium text-[var(--text)]">
                      {isEn ? 'Live Service Requests' : 'Status Permintaan Layanan'}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-xs font-semibold">
                      {tasks.length}
                    </span>
                  </div>

                  {tasks.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      {isEn
                        ? 'Your housekeeping, spa, dining, and staff requests will appear here in real time.'
                        : 'Permintaan housekeeping, spa, room service, dan staf akan muncul secara real-time di sini.'}
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {tasks.map((t) => (
                        <div
                          key={t.id}
                          className="p-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                              {t.department}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                t.status === 'completed'
                                  ? 'bg-[var(--success)]/15 text-[var(--success)]'
                                  : 'bg-[var(--bronze)]/15 text-[var(--bronze)]'
                              }`}
                            >
                              {t.status === 'completed' ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              <span>{t.status}</span>
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[var(--text)]">{t.title}</p>
                          <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">{t.description}</p>
                          <p className="text-[10px] font-mono text-[var(--text-muted)]">{t.task_code}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}

export default function MyStayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--canvas)] p-8">
          <div className="max-w-4xl mx-auto h-64 rounded-[var(--r-lg)] bg-[var(--sand)] animate-pulse" />
        </div>
      }
    >
      <MyStayHubInner />
    </Suspense>
  );
}
