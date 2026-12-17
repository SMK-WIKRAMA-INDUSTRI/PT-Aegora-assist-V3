'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BedDouble,
  Bell,
  Calendar,
  Check,
  Compass,
  Copy,
  Home,
  KeyRound,
  Mic,
  Phone,
  PhoneCall,
  Plus,
  Send,
  Sparkles,
  User,
  Utensils,
  Wifi,
  X,
} from 'lucide-react';
import VoiceCallOverlay from '@/components/VoiceCallOverlay';
import type { SerializedBooking } from '@/lib/bookings';
import { useLanguage } from '@/components/LanguageContext';

interface ChatSpecialAction {
  type?: string;
  openBookingModal?: boolean;
  hotelId?: number;
  hotelName?: string;
  url?: string;
  bookUrl?: string;
  syncUrl?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  roomOptions?: { name: string; nightlyRate: number }[];
  destinationSlug?: string;
  hotelSlug?: string;
  targetName?: string;
  bookings?: SerializedBooking[];
}

interface ChatContextState {
  tier?: 'discovery' | 'hotel_view' | 'in_stay';
  destinationId?: number | null;
  destinationName?: string | null;
  destinationSlug?: string | null;
  hotelId?: number | null;
  hotelName?: string | null;
  hotelSlug?: string | null;
  bookingId?: number | null;
  bookingCode?: string | null;
  roomNumber?: string | null;
}

interface ChatMessage {
  id: string | number;
  role: 'user' | 'assistant';
  content: string;
  time: string;
  tool_called?: string | null;
  special_action?: ChatSpecialAction | null;
}

function getToolCompletedLabel(tool: string | null | undefined, lang: 'id' | 'en'): string | null {
  if (!tool) return null;
  const map: Record<string, { id: string; en: string }> = {
    checkAvailability: { id: 'Ketersediaan kamar selesai diperiksa', en: 'Room availability check complete' },
    searchHotels: { id: 'Pencarian hotel mitra selesai', en: 'Partner hotel search complete' },
    createBookingLink: { id: 'Tautan reservasi siap digunakan', en: 'Direct booking link ready' },
    getHotelDetail: { id: 'Informasi resmi hotel diperiksa', en: 'Verified hotel guide checked' },
    getFolio: { id: 'Folio berjalan selesai diperiksa', en: 'Live running folio checked' },
    createHousekeepingTask: { id: 'Tiket Housekeeping terkirim', en: 'Housekeeping ticket dispatched' },
    createSpaBooking: { id: 'Reservasi Spa diteruskan ke tim Spa', en: 'Spa booking routed to Spa team' },
    createFnbOrder: { id: 'Pesanan F&B diteruskan ke Restoran', en: 'Room service routed to Restaurant' },
    escalate: { id: 'Eskalasi diteruskan ke Duty Manager', en: 'Escalated to Duty Manager' },
  };
  const found = map[tool];
  return found ? (lang === 'en' ? found.en : found.id) : null;
}

function getCheckingStatusText(text: string, lang: 'id' | 'en'): string {
  const lower = text.toLowerCase();
  if (/(malam|night|orang|tamu|guest|ketersediaan|availab|cek kamar|harga kamar|tarif|besok|tomorrow)/i.test(lower)) {
    return lang === 'en'
      ? 'Checking live room availability & nightly rates...'
      : 'Sedang memeriksa ketersediaan kamar & tarif terbaru...';
  }
  if (/(bali|uluwatu|santorini|hotel|destinasi|jakarta|bandung|cari)/i.test(lower)) {
    return lang === 'en'
      ? 'Searching active partner hotels...'
      : 'Sedang mencari hotel mitra aktif...';
  }
  if (/(folio|tagihan|bill|check-out|checkout)/i.test(lower)) {
    return lang === 'en'
      ? 'Checking your live room folio...'
      : 'Sedang memeriksa ringkasan folio kamar Anda...';
  }
  if (/(spa|pijat|massage|handuk|towel|housekeeping|makan|room service|nasi goreng)/i.test(lower)) {
    return lang === 'en'
      ? 'Processing & routing your hotel service request...'
      : 'Sedang memproses permintaan layanan ke departemen hotel...';
  }
  return lang === 'en'
    ? 'Aegora Assist is checking & preparing your answer...'
    : 'Aegora Assist sedang memeriksa & menyiapkan jawaban...';
}

function extractReferenceCode(content: string): string | null {
  const match = content.match(/\b(AEG-BKG-[A-Z0-9]+|HK-[A-Z0-9]+|ORD-[A-Z0-9]+|SPA-[A-Z0-9]+|TSK-[A-Z0-9]+|ESC-[A-Z0-9]+)\b/);
  return match ? match[1] : null;
}

function getFollowUpSuggestions(lastContent: string, lang: 'id' | 'en'): { label: string; prompt: string }[] {
  const lower = lastContent.toLowerCase();
  if (/(kota atau destinasi mana|city or destination|belum memiliki hotel mitra|does not have partner hotels)/i.test(lower)) {
    return lang === 'en'
      ? [
          { label: 'Explore Uluwatu, Bali', prompt: 'I want to go to Uluwatu, Bali' },
          { label: 'Explore Santorini, Greece', prompt: 'I want to visit Santorini, Greece' },
        ]
      : [
          { label: 'Mau ke Uluwatu, Bali', prompt: 'Saya mau ke Uluwatu, Bali' },
          { label: 'Mau ke Santorini, Greece', prompt: 'Saya mau ke Santorini' },
        ];
  }
  if (/(booking|reservasi|aeg-bkg)/.test(lower)) {
    return lang === 'en'
      ? [
          { label: 'Schedule Airport Transfer', prompt: 'I want to schedule a Private Airport Transfer' },
          { label: 'Check Breakfast Hours', prompt: 'What are the breakfast hours at The Verandah?' },
        ]
      : [
          { label: 'Jadwalkan Airport Transfer', prompt: 'Saya ingin menjadwalkan Private Airport Transfer dari bandara' },
          { label: 'Jam Sarapan The Verandah', prompt: 'Jam berapa sarapan di The Verandah Restaurant?' },
        ];
  }
  if (/(housekeeping|hk-|handuk|towel)/.test(lower)) {
    return lang === 'en'
      ? [
          { label: 'Order Food to Room', prompt: 'I want to order food from The Verandah to my room' },
          { label: 'Hotel Wi-Fi Password', prompt: 'What is the hotel Wi-Fi network and password?' },
        ]
      : [
          { label: 'Pesan Makanan ke Kamar', prompt: 'Saya ingin memesan makanan dari The Verandah ke kamar' },
          { label: 'Password Wi-Fi Hotel', prompt: 'Berapa nama jaringan dan password Wi-Fi hotel?' },
        ];
  }
  return lang === 'en'
    ? [
        { label: 'Book a Room', prompt: 'I want to book a hotel room now' },
        { label: 'Pool & Spa Hours', prompt: 'What are the operating hours for Infinity Pool and Spa?' },
      ]
    : [
        { label: 'Pesan Kamar Hotel', prompt: 'Saya ingin pesan kamar hotel sekarang' },
        { label: 'Jam Infinity Pool & Spa', prompt: 'Jam berapa operasional Infinity Pool dan Aegora Spa?' },
      ];
}

function renderMessageContent(content: string) {
  const renderInline = (text: string, keyPrefix: string) =>
    text.split(/(\*\*[^*]+?\*\*|`[^`]+?`)/g).map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={`${keyPrefix}-${index}`} className="font-semibold text-[var(--text)]">
            {part.slice(2, -2).replace(/`/g, '')}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code
            key={`${keyPrefix}-${index}`}
            className="px-1.5 py-0.5 rounded bg-[var(--sand)] text-[var(--text)] font-mono text-[0.85em]"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      const cleaned = part.replace(/\*\*/g, '').replace(/`/g, '');
      return <span key={`${keyPrefix}-${index}`}>{cleaned}</span>;
    });

  return content.split(/\r?\n/).map((rawLine, index) => {
    const line = rawLine.replace(/^#{1,6}\s+/, '');
    const bullet = line.match(/^\s*[-*•]\s+(.+)$/);
    if (bullet) {
      return (
        <div key={index} className="flex items-start gap-2">
          <span aria-hidden="true" className="shrink-0 text-[var(--bronze)]">
            •
          </span>
          <span>{renderInline(bullet[1], `line-${index}`)}</span>
        </div>
      );
    }

    return line ? (
      <div key={index}>{renderInline(line, `line-${index}`)}</div>
    ) : (
      <div key={index} className="h-2" />
    );
  });
}

function ChatWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSession = searchParams.get('session_id');
  const urlPrompt = searchParams.get('prompt');
  const urlNewChat = searchParams.get('new') === '1';
  const urlDestinationId = Number(searchParams.get('destinationId')) || null;
  const urlHotelId = Number(searchParams.get('hotelId')) || null;
  const urlBookingId = Number(searchParams.get('bookingId')) || null;

  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [convContext, setConvContext] = useState<ChatContextState>({
    destinationId: urlDestinationId,
    hotelId: urlHotelId,
    bookingId: urlBookingId,
  });
  const { lang, isEn, setLang } = useLanguage();
  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendingStatus, setSendingStatus] = useState('');
  const [hasUserMessaged, setHasUserMessaged] = useState(false);

  const [voiceCallOpen, setVoiceCallOpen] = useState(false);
  const [isMicRecording, setIsMicRecording] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [staffModalOpen, setStaffModalOpen] = useState(false);

  const [bkgName, setBkgName] = useState('');
  const [bkgPhone, setBkgPhone] = useState('');
  const [bkgEmail, setBkgEmail] = useState('');
  const [bkgHotelName, setBkgHotelName] = useState('');
  const [bkgRoomOptions, setBkgRoomOptions] = useState<{ name: string; nightlyRate: number }[]>([
    { name: 'Deluxe King Room', nightlyRate: 1250000 },
    { name: 'Executive Club Suite', nightlyRate: 2450000 },
  ]);
  const [bkgRoomType, setBkgRoomType] = useState('Deluxe King Room');
  const [bkgCheckin, setBkgCheckin] = useState('');
  const [bkgCheckout, setBkgCheckout] = useState('');
  const [bkgGuests, setBkgGuests] = useState(2);
  const [bkgRequests, setBkgRequests] = useState('');
  const [bkgSubmitting, setBkgSubmitting] = useState(false);
  const [existingBookings, setExistingBookings] = useState<SerializedBooking[]>([]);
  const [repeatBookingConfirmed, setRepeatBookingConfirmed] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const micRecRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d?.authenticated && d.user) {
          setUser(d.user);
          setBkgName((prev) => prev || d.user?.name || '');
          setBkgPhone((prev) => prev || d.user?.phone || '');
          setBkgEmail((prev) => prev || d.user?.email || '');
          fetch('/api/chat/booking')
            .then((r) => r.json())
            .then((bData) => {
              if (Array.isArray(bData?.bookings)) {
                setExistingBookings(bData.bookings);
              }
            })
            .catch(() => {});
        }
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const sid =
        urlSession ||
        (urlNewChat ? `aegora_${Math.random().toString(36).slice(2, 10)}_${Date.now()}` : null) ||
        localStorage.getItem('aegora_session_id') ||
        `aegora_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;
      localStorage.setItem('aegora_session_id', sid);
      setSessionId(sid);

      if (urlPrompt) {
        setInput(urlPrompt);
      }

      const today = new Date();
      const tomorrow = new Date();
      tomorrow.setDate(today.getDate() + 1);
      setBkgCheckin(today.toISOString().split('T')[0]);
      setBkgCheckout(tomorrow.toISOString().split('T')[0]);

      if (urlSession || !urlNewChat) {
        fetch(`/api/chat/history?session_id=${encodeURIComponent(sid)}`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.data?.context) {
              setConvContext((prev) => ({
                ...prev,
                ...d.data.context,
              }));
            }
            if (d?.data?.messages?.length > 0) {
              setMessages(d.data.messages);
              setHasUserMessaged(true);
            }
          })
          .catch(() => {});
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [urlPrompt, urlSession, urlNewChat]);

  // Poll for automatic staff completion notifications pushed to this conversation
  useEffect(() => {
    if (!sessionId || !hasUserMessaged) return;
    const interval = setInterval(() => {
      fetch(`/api/chat/history?session_id=${encodeURIComponent(sessionId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.data?.context) {
            setConvContext(d.data.context);
          }
          if (Array.isArray(d?.data?.messages)) {
            setMessages((prev) => {
              if (d.data.messages.length > prev.length) {
                return d.data.messages;
              }
              return prev;
            });
          }
        })
        .catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, [sessionId, hasUserMessaged]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const sendMessageText = useCallback(
    async (textToSend: string): Promise<string> => {
      const clean = textToSend.trim();
      if (!clean || !sessionId) return '';

      setHasUserMessaged(true);
      const nowStr =
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';
      setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', content: clean, time: nowStr }]);
      setInput('');
      setSendingStatus(getCheckingStatusText(clean, lang));
      setIsSending(true);

      try {
        const res = await fetch('/api/chat/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: clean,
            session_id: sessionId,
            locale: lang,
            destination_id: convContext.destinationId ?? urlDestinationId ?? undefined,
            hotel_id: convContext.hotelId ?? urlHotelId ?? undefined,
            booking_id: convContext.bookingId ?? urlBookingId ?? undefined,
          }),
        });
        const data = await res.json();
        if (data?.data?.context) {
          setConvContext(data.data.context);
        }
        const assistant = data?.data?.assistant_message;
        if (assistant) {
          setMessages((prev) => [
            ...prev,
            {
              id: assistant.id || `a_${Date.now()}`,
              role: 'assistant',
              content: assistant.content,
              time: assistant.time || nowStr,
              tool_called: data?.data?.tool_called ?? null,
              special_action: assistant.special_action,
            },
          ]);
          if (
            assistant.special_action?.type === 'booking_form' ||
            assistant.special_action?.openBookingModal
          ) {
            const act = assistant.special_action as ChatSpecialAction;
            if (act.hotelName) setBkgHotelName(act.hotelName);
            if (act.checkIn) setBkgCheckin(act.checkIn);
            if (act.checkOut) setBkgCheckout(act.checkOut);
            if (act.guests && act.guests > 0) setBkgGuests(act.guests);
            if (Array.isArray(act.roomOptions) && act.roomOptions.length > 0) {
              setBkgRoomOptions(act.roomOptions);
              setBkgRoomType(act.roomOptions[0].name);
            }
            setRepeatBookingConfirmed(assistant.source === 'booking_intent_confirmed');
            setBookingError('');
            setBookingModalOpen(true);
          }
          if (
            assistant.special_action?.type === 'booking_confirm_repeat' &&
            Array.isArray(assistant.special_action?.bookings)
          ) {
            setExistingBookings(assistant.special_action.bookings);
          }
          return assistant.content;
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'assistant',
            content: 'Mohon maaf, sistem concierge sedang mengalami kendala jaringan.',
            time: nowStr,
          },
        ]);
      } finally {
        setIsSending(false);
      }
      return '';
    },
    [convContext.bookingId, convContext.destinationId, convContext.hotelId, lang, sessionId, urlBookingId, urlDestinationId, urlHotelId]
  );

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSending && input.trim()) {
      sendMessageText(input);
    }
  };

  const toggleMicStt = () => {
    if (isMicRecording) {
      micRecRef.current?.stop();
      setIsMicRecording(false);
      return;
    }

    const SR =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SR) {
      alert('Browser Anda tidak mendukung pengenalan suara.');
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SR as any)();
    micRecRef.current = rec;
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang === 'en' ? 'en-US' : 'id-ID';
    const base = input ? input + ' ' : '';

    rec.onstart = () => setIsMicRecording(true);
    rec.onresult = (ev: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] }) => {
      let final = '';
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) final += t;
        else interim += t;
      }
      setInput((base + final + interim).trim());
    };
    rec.onerror = () => setIsMicRecording(false);
    rec.onend = () => setIsMicRecording(false);
    rec.start();
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError('');
    if (existingBookings.length > 0 && !repeatBookingConfirmed) {
      setBookingError('Mohon centang konfirmasi pemesanan kamar lagi terlebih dahulu.');
      return;
    }

    setBkgSubmitting(true);
    try {
      const res = await fetch('/api/chat/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sessionId,
          guest_name: bkgName,
          guest_phone: bkgPhone,
          guest_email: bkgEmail,
          room_type: bkgRoomType,
          check_in_date: bkgCheckin,
          check_out_date: bkgCheckout,
          guest_count: bkgGuests,
          special_requests: bkgRequests,
          confirm_repeat: repeatBookingConfirmed,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data?.needs_confirmation) {
        if (Array.isArray(data.existing_bookings)) {
          setExistingBookings(data.existing_bookings);
        }
        setRepeatBookingConfirmed(false);
        setBookingError(data.error || 'Mohon konfirmasi pemesanan kamar lagi terlebih dahulu.');
        return;
      }
      if (!res.ok) {
        setBookingError(data?.error || 'Gagal mengirim reservasi.');
        return;
      }
      if (data?.status === 'success') {
        setBookingModalOpen(false);
        setRepeatBookingConfirmed(false);
        setBookingError('');
        const d = data.data;
        if (d?.booking) {
          setExistingBookings((prev) => [d.booking, ...prev]);
        }
        const nowStr =
          new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';
        setMessages((prev) => [
          ...prev,
          {
            id: `bkg_${Date.now()}`,
            role: 'assistant',
            content: `Reservasi Berhasil Dicatat! Kode Booking: ${d.booking_code} | Tamu: ${d.guest_name} | Kamar: ${d.room_type} (${d.check_in} - ${d.check_out}). Tim hotel akan menghubungi WhatsApp Anda (${d.phone}).`,
            time: nowStr,
          },
        ]);
      }
    } finally {
      setBkgSubmitting(false);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 2000);
  };

  const stayNights = (() => {
    if (!bkgCheckin || !bkgCheckout) return 1;
    const diff = new Date(bkgCheckout).getTime() - new Date(bkgCheckin).getTime();
    const days = Math.round(diff / (1000 * 60 * 60 * 24));
    return days > 0 ? days : 1;
  })();
  const selectedRoomOption = bkgRoomOptions.find((r) => r.name === bkgRoomType);
  const nightlyRate = selectedRoomOption
    ? selectedRoomOption.nightlyRate
    : bkgRoomType.toLowerCase().includes('suite')
      ? 2450000
      : 1250000;
  const estimatedStayTotal = Math.round(stayNights * nightlyRate * 1.21);

  const handleNewChat = () => {
    const newSid = `aegora_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;
    localStorage.setItem('aegora_session_id', newSid);
    setSessionId(newSid);
    setMessages([]);
    setHasUserMessaged(false);
    router.push('/chat');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[var(--canvas)] p-6">
        <div className="max-w-4xl mx-auto space-y-5 animate-pulse">
          <div className="h-20 rounded-full bg-[var(--sand)]" />
          <div className="h-44 rounded-[var(--r-lg)] bg-[var(--sand)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      {/* DESIGN.md Glass Header */}
      <header className="w-full glass-panel sticky top-0 z-40 px-3 sm:px-8 shadow-[var(--shadow-soft)]">
        <div className="max-w-[1280px] mx-auto h-16 md:h-20 flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="flex items-center gap-3 group min-w-0">
            <span className="h-10 w-14 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--border)] overflow-hidden flex items-center justify-center shrink-0">
              <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
            </span>
            <span className="hidden sm:block w-px h-6 bg-[var(--border)]" />
            <div className="hidden min-[380px]:block">
              <div className="flex items-center gap-2">
                <h1 className="font-serif font-medium text-xl text-[var(--text)] tracking-tight">Aegora</h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--success)]/15 text-[var(--success)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)] animate-pulse" />
                  ONLINE
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] hidden sm:block">24/7 Personal AI Concierge</p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden md:inline-flex items-center gap-1.5 h-11 px-4 rounded-full text-[var(--text)] text-sm font-medium hover:bg-[var(--sand)]/50 transition"
            >
              <Home className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
              <span>{isEn ? 'Home' : 'Beranda'}</span>
            </Link>

            <button
              type="button"
              onClick={() => setStaffModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-11 px-3 sm:px-4 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)] text-xs sm:text-sm font-medium transition"
            >
              <Phone className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
              <span className="hidden sm:inline">{isEn ? 'Contact Staff' : 'Hubungi Staf'}</span>
            </button>

            <div className="flex items-center text-xs font-semibold bg-[var(--sand)]/70 p-1 rounded-full border border-[var(--border)]">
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

            {user && (
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 h-11 px-3.5 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] text-xs sm:text-sm font-medium text-[var(--text)]"
              >
                <User className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
                <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={handleNewChat}
              aria-label="Mulai sesi obrolan baru"
              title="Mulai Obrolan Baru"
              className="w-11 h-11 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] flex items-center justify-center transition"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-8 pt-6 pb-40 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Main Conversation Column */}
        <div className="lg:col-span-8 flex flex-col space-y-5 min-w-0">
          {/* Editorial Welcome & Quick Voice Banner */}
          <div className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 sm:p-7 shadow-[var(--shadow-soft)] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
              <div className="flex items-center gap-4">
                <span className="h-12 w-16 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--border)] overflow-hidden flex items-center justify-center shrink-0">
                  <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.22em] text-[var(--bronze)] uppercase">
                    {isEn ? 'GOLDEN HOUR CONCIERGE' : 'CONCIERGE SENJA KEEMASAN'}
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[var(--text)] leading-tight">
                    {isEn ? (
                      <>
                        Aegora <span className="italic text-[var(--bronze)]">Concierge</span> Suite
                      </>
                    ) : (
                      <>
                        Suaka <span className="italic text-[var(--bronze)]">Concierge</span> Aegora
                      </>
                    )}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVoiceCallOpen(true)}
                  className="h-11 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition shadow-xs"
                >
                  <PhoneCall className="w-4 h-4 text-[var(--bronze-light)]" strokeWidth={1.5} />
                  <span>{isEn ? 'Start Voice Call' : 'Mulai Telepon AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBookingError('');
                    setBookingModalOpen(true);
                  }}
                  className="h-11 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)] text-xs font-semibold inline-flex items-center gap-1.5 transition"
                >
                  <Calendar className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
                  <span>{isEn ? 'Book Room' : 'Form Kamar'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--canvas)] border border-[var(--border)] font-semibold text-[var(--text)]">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--bronze)]" strokeWidth={1.5} />
                  <span>
                    {convContext.tier === 'in_stay'
                      ? isEn
                        ? `Verified In-Stay · ${convContext.hotelName || 'Hotel'} · Room ${convContext.roomNumber || '-'}`
                        : `In-Stay Terverifikasi · ${convContext.hotelName || 'Hotel'} · Kamar ${convContext.roomNumber || '-'}`
                      : convContext.tier === 'hotel_view' && convContext.hotelName
                        ? `${isEn ? 'Hotel Context' : 'Konteks Hotel'} · ${convContext.hotelName}`
                        : convContext.destinationName
                          ? `${isEn ? 'Discovery' : 'Eksplorasi'} · ${convContext.destinationName}`
                          : isEn
                            ? 'Pre-Stay Discovery Mode'
                            : 'Mode Eksplorasi Destinasi'}
                  </span>
                </span>
                {convContext.destinationSlug && (
                  <Link
                    href={`/search?destination=${encodeURIComponent(convContext.destinationSlug)}`}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[var(--border-strong)] hover:border-[var(--ink)] font-semibold text-[var(--text)] transition"
                  >
                    <span>{isEn ? 'Sync Map & List' : 'Buka Peta & Daftar'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
              <Link
                href="/my-stay"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bronze)]/15 text-[var(--bronze)] text-xs font-semibold hover:bg-[var(--bronze)]/25 transition"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isEn ? 'My Stay Hub' : 'Hub Menginap Saya'}</span>
              </Link>
            </div>

            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {isEn ? (
                <>
                  I am <strong className="text-[var(--text)] font-semibold">Aegora Assist</strong>, ready 24/7 for room
                  reservations, The Verandah folio orders, Aegora Spa schedules, or housekeeping delivery.
                </>
              ) : (
                <>
                  Saya <strong className="text-[var(--text)] font-semibold">Aegora Assist</strong>, siap 24/7 melayani
                  reservasi kamar, pesanan The Verandah ke folio, jadwal Aegora Spa, maupun permintaan housekeeping.
                </>
              )}
            </p>
          </div>

          {/* Messages */}
          <div className="space-y-4">
            {messages.map((m, idx) => {
              const refCode = m.role === 'assistant' ? extractReferenceCode(m.content) : null;
              const isLastAssistant = m.role === 'assistant' && idx === messages.length - 1;
              const followUps = isLastAssistant && !isSending ? getFollowUpSuggestions(m.content, lang) : [];

              return m.role === 'user' ? (
                <div key={m.id} className="flex justify-end aegora-fade-in-up">
                  <div className="max-w-xl min-w-0 flex flex-col items-end">
                    <div className="bg-[var(--ink)] text-[var(--text-inverse)] rounded-[var(--r-md)] rounded-tr-xs px-5 py-3.5 shadow-[var(--shadow-soft)] text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                      {m.content}
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)] mt-1">{m.time}</span>
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex items-start gap-3 min-w-0 aegora-fade-in-up">
                  <span className="w-9 h-9 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--bronze)] flex items-center justify-center shrink-0 shadow-xs">
                    <Compass className="w-4 h-4" strokeWidth={1.5} />
                  </span>
                  <div className="max-w-2xl min-w-0 flex-1 space-y-2">
                    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] rounded-tl-xs px-5 py-4 shadow-[var(--shadow-soft)] text-[var(--text)] text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed">
                      {getToolCompletedLabel(m.tool_called, lang) && (
                        <div className="mb-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--success)]/12 border border-[var(--success)]/30 text-[11px] font-semibold text-[var(--success)]">
                          <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          <span>{getToolCompletedLabel(m.tool_called, lang)}</span>
                        </div>
                      )}
                      {renderMessageContent(m.content)}
                      {refCode && (
                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(refCode)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--canvas)] hover:bg-[var(--sand)] border border-[var(--border)] text-[var(--text)] text-xs font-mono font-semibold transition"
                          >
                            {copiedCode === refCode ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[var(--success)]" strokeWidth={1.5} />
                                <span>{isEn ? `Copied: ${refCode}` : `Tersalin: ${refCode}`}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[var(--bronze)]" strokeWidth={1.5} />
                                <span>{isEn ? `Copy Code: ${refCode}` : `Salin Kode: ${refCode}`}</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                      {m.special_action?.type === 'confirm_context_switch' && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => sendMessageText(isEn ? 'Yes, switch' : 'Ya, pindah')}
                            className="h-10 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold transition"
                          >
                            {isEn
                              ? `Yes, Switch to ${m.special_action.targetName || 'New Selection'}`
                              : `Ya, Pindah ke ${m.special_action.targetName || 'Pilihan Baru'}`}
                          </button>
                          <button
                            type="button"
                            onClick={() => sendMessageText(isEn ? 'No, stay here' : 'Tidak, tetap di sini')}
                            className="h-10 px-4 rounded-full border border-[var(--border-strong)] text-[var(--text)] text-xs font-semibold hover:bg-[var(--canvas)] transition"
                          >
                            {isEn ? 'Stay Here' : 'Tetap di Sini'}
                          </button>
                        </div>
                      )}
                      {(m.special_action?.type === 'context_switched' ||
                        m.special_action?.type === 'sync_search_view') &&
                        (m.special_action.syncUrl || m.special_action.destinationSlug) && (
                          <div className="mt-3">
                            <Link
                              href={
                                m.special_action.syncUrl ||
                                `/search?destination=${encodeURIComponent(m.special_action.destinationSlug || '')}`
                              }
                              className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition"
                            >
                              <span>{isEn ? 'Sync List & Map View' : 'Sinkronkan Daftar & Peta'}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        )}
                      {m.special_action?.type === 'availability_result' && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const act = m.special_action;
                              if (act?.hotelName) setBkgHotelName(act.hotelName);
                              if (act?.checkIn) setBkgCheckin(act.checkIn);
                              if (act?.checkOut) setBkgCheckout(act.checkOut);
                              if (act?.guests) setBkgGuests(act.guests);
                              if (Array.isArray(act?.roomOptions) && act.roomOptions.length > 0) {
                                setBkgRoomOptions(act.roomOptions);
                                setBkgRoomType(act.roomOptions[0].name);
                              }
                              setBookingError('');
                              setBookingModalOpen(true);
                            }}
                            className="h-10 px-4 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition"
                          >
                            <span>{isEn ? 'Open Reservation Form' : 'Buka Formulir Reservasi Hotel'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          {m.special_action.bookUrl && (
                            <Link
                              href={m.special_action.bookUrl}
                              className="h-10 px-4 rounded-full border border-[var(--border-strong)] hover:border-[var(--ink)] text-[var(--text)] text-xs font-semibold inline-flex items-center gap-1.5 transition"
                            >
                              <span>{isEn ? 'View Hotel Page' : 'Lihat Halaman Hotel'}</span>
                            </Link>
                          )}
                        </div>
                      )}
                      {m.special_action?.type === 'booking_link' && m.special_action.url && (
                        <div className="mt-3">
                          <Link
                            href={m.special_action.url}
                            className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition"
                          >
                            <span>{isEn ? 'Proceed to Room Booking' : 'Lanjut ke Reservasi Kamar'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      )}
                      {m.special_action?.type === 'offer_staff_escalation' && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() =>
                              sendMessageText(isEn ? 'Yes, escalate to hotel staff' : 'Ya, eskalasi ke staf hotel')
                            }
                            className="h-10 px-4 rounded-full bg-[var(--bronze)] text-white text-xs font-semibold inline-flex items-center gap-2 transition"
                          >
                            <span>{isEn ? 'Escalate to Hotel Staff' : 'Eskalasi ke Staf Hotel'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      {(m.special_action?.type === 'verification_required' ||
                        m.special_action?.type === 'folio_order_blocked') && (
                        <div className="mt-3">
                          <Link
                            href="/my-stay"
                            className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Verify on My Stay' : 'Verifikasi di Menginap Saya'}</span>
                          </Link>
                        </div>
                      )}
                      {m.special_action?.type === 'booking_form' && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => {
                              setBookingError('');
                              setBookingModalOpen(true);
                            }}
                            className="h-11 px-5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2 transition"
                          >
                            <span>{isEn ? 'Open Room Reservation Form' : 'Buka Formulir Reservasi Kamar'}</span>
                            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                        </div>
                      )}
                      {m.special_action?.type === 'booking_confirm_repeat' && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setRepeatBookingConfirmed(true);
                              setBookingError('');
                              setBookingModalOpen(true);
                            }}
                            className="h-11 px-5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-xs font-semibold transition"
                          >
                            {isEn ? 'Yes, Book Another Room' : 'Ya, Pesan Kamar Lagi'}
                          </button>
                          <Link
                            href="/profile"
                            className="h-11 px-5 rounded-full border border-[var(--ink)] text-[var(--text)] text-xs font-semibold inline-flex items-center hover:bg-[var(--canvas)] transition"
                          >
                            {isEn ? 'View My Bookings in Profile' : 'Lihat Kamar di Profil'}
                          </Link>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)]">{m.time}</span>
                      {followUps.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {followUps.map((f) => (
                            <button
                              key={f.label}
                              type="button"
                              onClick={() => sendMessageText(f.prompt)}
                              className="px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--ink)] text-xs font-medium text-[var(--text)] transition"
                            >
                              + {f.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start gap-3 min-w-0 aegora-fade-in-up" role="status" aria-live="polite">
                <span className="w-9 h-9 rounded-full bg-gradient-to-br from-[var(--surface)] to-[var(--sand)] border border-[var(--bronze)]/45 text-[var(--bronze)] flex items-center justify-center shrink-0 aegora-halo-orb">
                  <Sparkles className="w-4 h-4 animate-pulse" strokeWidth={1.75} />
                </span>
                <div className="relative overflow-hidden bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--border)] rounded-[var(--r-md)] rounded-tl-xs px-4 py-3 shadow-[var(--shadow-soft)] max-w-md w-full space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold tracking-[0.01em] aegora-shimmer-text">
                      {sendingStatus ||
                        (isEn
                          ? 'Aegora Assist is checking & preparing your answer...'
                          : 'Aegora Assist sedang memeriksa & menyiapkan jawaban...')}
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[var(--bronze)] aegora-wave-dot"
                        style={{ animationDelay: '0ms' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[var(--bronze)] aegora-wave-dot"
                        style={{ animationDelay: '180ms' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[var(--bronze)] aegora-wave-dot"
                        style={{ animationDelay: '360ms' }}
                      />
                    </span>
                  </div>
                  <div className="relative h-[2px] w-full rounded-full bg-[var(--sand)]/80 overflow-hidden">
                    <div className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-gradient-to-r from-transparent via-[var(--bronze)] to-transparent aegora-sheen-beam" />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Right Side Concierge Quick Desk (Desktop lg:) */}
        <aside className="hidden lg:flex lg:col-span-4 lg:sticky lg:top-24 flex-col space-y-4">
          {/* Voice Concierge Card */}
          <div className="bg-[var(--ink)] text-[var(--text-inverse)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--bronze-light)]">
                {isEn ? 'HD VOICE CONCIERGE' : 'PANGGILAN SUARA HD'}
              </span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <h3 className="font-serif text-2xl font-medium leading-tight">
              {isEn ? 'Prefer speaking directly?' : 'Lebih suka berbicara langsung?'}
            </h3>
            <p className="text-xs text-[var(--text-inverse)]/80 leading-relaxed">
              {isEn
                ? 'Start a real-time voice call with Aegora Assist to reserve suites or request room service.'
                : 'Hubungi asisten suara real-time Aegora untuk memesan kamar atau meminta layanan kamar.'}
            </p>
            <button
              type="button"
              onClick={() => setVoiceCallOpen(true)}
              className="w-full h-11 rounded-full bg-[var(--bronze-light)] hover:opacity-90 text-[var(--ink)] text-xs font-semibold inline-flex items-center justify-center gap-2 transition"
            >
              <PhoneCall className="w-4 h-4" strokeWidth={1.5} />
              <span>{isEn ? 'Call Aegora Voice Now' : 'Telepon AI Concierge Sekarang'}</span>
            </button>
          </div>

          {/* Account Bookings Status Card */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-soft)] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BedDouble className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
                <h3 className="font-serif text-lg font-semibold text-[var(--text)]">
                  {isEn ? 'Your Room Bookings' : 'Reservasi Kamar Anda'}
                </h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-xs font-semibold text-[var(--text)]">
                {existingBookings.length}
              </span>
            </div>

            {existingBookings.length > 0 ? (
              <div className="rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] p-3 space-y-1 text-xs">
                <p className="font-semibold text-[var(--text)]">{existingBookings[0].roomType}</p>
                <p className="font-mono text-[11px] text-[var(--text-muted)]">{existingBookings[0].bookingCode}</p>
                <p className="text-[11px] text-[var(--bronze)] font-medium">
                  {existingBookings[0].checkInFormatted} – {existingBookings[0].checkOutFormatted}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                {isEn
                  ? 'No active room reservations yet.'
                  : 'Belum ada reservasi kamar aktif pada akun Anda.'}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setBookingError('');
                  setBookingModalOpen(true);
                }}
                className="h-10 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold transition"
              >
                {isEn ? 'Book Room' : 'Pesan Kamar'}
              </button>
              <Link
                href="/profile"
                className="h-10 rounded-full border border-[var(--border-strong)] text-[var(--text)] text-xs font-semibold inline-flex items-center justify-center hover:bg-[var(--canvas)] transition"
              >
                {isEn ? 'View Profile' : 'Lihat Profil'}
              </Link>
            </div>
          </div>

          {/* 1-Click Quick Hotel Services */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 shadow-[var(--shadow-soft)] space-y-2.5">
            <h3 className="font-serif text-lg font-semibold text-[var(--text)]">
              {isEn ? 'Quick Concierge Actions' : 'Layanan Cepat 1-Klik'}
            </h3>
            <div className="space-y-2">
              {[
                {
                  icon: Bell,
                  label: isEn ? 'Extra Towels & Amenities' : 'Minta Handuk & Amenities',
                  prompt: isEn
                    ? 'Please send 2 extra towels and dental kit to my room'
                    : 'Minta tambahan 2 handuk dan sikat gigi ke kamar saya',
                },
                {
                  icon: Utensils,
                  label: isEn ? 'Order The Verandah (Folio)' : 'Pesan Makanan (Folio)',
                  prompt: isEn
                    ? 'I want to order Truffle Fried Rice from The Verandah to my room'
                    : 'Saya ingin memesan Nasi Goreng Truffle The Verandah ke kamar',
                },
                {
                  icon: Sparkles,
                  label: isEn ? 'Reserve Aegora Spa' : 'Jadwalkan Aegora Spa',
                  prompt: isEn
                    ? 'I want to reserve Royal Balinese Massage at Aegora Spa'
                    : 'Saya ingin reservasi Royal Balinese Massage di Aegora Spa',
                },
              ].map((act) => {
                const AIcon = act.icon;
                return (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => sendMessageText(act.prompt)}
                    className="w-full px-3.5 py-2.5 rounded-[var(--r-sm)] bg-[var(--canvas)] hover:bg-[var(--sand)]/60 border border-[var(--border)] text-left text-xs font-semibold text-[var(--text)] flex items-center justify-between gap-2 transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      <AIcon className="w-4 h-4 text-[var(--bronze)] shrink-0" strokeWidth={1.5} />
                      <span>{act.label}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </main>

      {/* Bottom Glass Input Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-[var(--canvas)] via-[var(--canvas)]/95 to-transparent pt-4 pb-4 px-3 sm:px-6">
        <div className="max-w-[1280px] mx-auto space-y-2.5">
          {!hasUserMessaged && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs lg:max-w-[66%]">
              {(isEn
                ? [
                    { icon: KeyRound, label: 'Express check-out?', prompt: 'How does express check-out work?' },
                    { icon: Sparkles, label: 'Book a Room', prompt: 'I want to book a hotel room now' },
                    {
                      icon: Bell,
                      label: '2 towels to Room 304',
                      prompt: 'Please send 2 extra towels and a toothbrush to room 304',
                    },
                    { icon: Wifi, label: 'Hotel Wi-Fi Password', prompt: 'What is the hotel Wi-Fi network and password?' },
                  ]
                : [
                    { icon: KeyRound, label: 'Check-out ekspres?', prompt: 'Bagaimana cara check-out ekspres tanpa antre?' },
                    { icon: Sparkles, label: 'Pesan Kamar', prompt: 'Saya ingin pesan kamar hotel sekarang' },
                    {
                      icon: Bell,
                      label: 'Minta 2 handuk ke kamar 304',
                      prompt: 'Minta tambahan 2 handuk dan sikat gigi ke kamar 304',
                    },
                    { icon: Wifi, label: 'Password Wi-Fi hotel', prompt: 'Berapa nama jaringan dan password Wi-Fi hotel?' },
                  ]
              ).map((q) => {
                const QIcon = q.icon;
                return (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => sendMessageText(q.prompt)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--surface)] hover:bg-[var(--sand)]/50 border border-[var(--border)] text-[var(--text)] font-medium whitespace-nowrap transition shadow-xs"
                  >
                    <QIcon className="w-3.5 h-3.5 text-[var(--bronze)]" strokeWidth={1.5} />
                    <span>{q.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <form
            onSubmit={handleFormSubmit}
            className="lg:max-w-[66%] glass-panel rounded-full p-2 shadow-[var(--shadow-float)] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'Ask about reservations, dining, or housekeeping...'
                  : 'Tanyakan apa saja seputar reservasi, fasilitas, atau check-in...'
              }
              className="flex-1 bg-transparent border-0 focus:outline-none focus:ring-0 px-2 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] min-w-0"
            />

            <button
              type="button"
              onClick={toggleMicStt}
              aria-label="Dikte suara"
              title="Dikte Suara (Mikrofon)"
              className={`w-11 h-11 rounded-full flex items-center justify-center transition shrink-0 ${
                isMicRecording
                  ? 'aegora-mic-recording'
                  : 'text-[var(--text-muted)] hover:bg-[var(--sand)]/50 hover:text-[var(--text)]'
              }`}
            >
              <Mic className="w-5 h-5" strokeWidth={1.5} />
            </button>

            <button
              type="button"
              onClick={() => setVoiceCallOpen(true)}
              aria-label="Mulai panggilan suara"
              title="Mulai Panggilan Suara (Deepgram)"
              className="w-11 h-11 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--bronze)] hover:border-[var(--border-strong)] flex items-center justify-center transition shrink-0"
            >
              <PhoneCall className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <button
              type="submit"
              aria-label="Kirim pesan"
              disabled={isSending || !input.trim()}
              className="h-11 px-5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] disabled:opacity-45 flex items-center justify-center transition shrink-0"
            >
              <Send className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </form>
        </div>
      </div>

      {voiceCallOpen && (
        <VoiceCallOverlay
          lang={lang}
          sessionId={sessionId}
          onClose={() => setVoiceCallOpen(false)}
          onOpenBookingModal={() => setBookingModalOpen(true)}
          onFallbackSendMessage={sendMessageText}
        />
      )}

      {/* Booking Modal */}
      {bookingModalOpen && (
        <div className="fixed inset-0 z-[10000] bg-[rgba(38,35,29,0.5)] backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] max-w-lg w-full p-5 sm:p-7 shadow-[var(--shadow-float)] space-y-4 max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] overflow-y-auto overscroll-contain aegora-fade-in-up">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 rounded-full bg-[var(--ink)] text-[var(--bronze-light)] flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" strokeWidth={1.5} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[var(--text)]">
                    Formulir <span className="italic text-[var(--bronze)]">Reservasi</span> Kamar
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {bkgHotelName || convContext.hotelName
                      ? `${bkgHotelName || convContext.hotelName} · Kamar tersedia & pemesanan instan`
                      : 'Kamar tersedia · Pemesanan instan tanpa perlu check-in manual'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup formulir reservasi"
                onClick={() => setBookingModalOpen(false)}
                className="w-11 h-11 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text)] shrink-0"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleBookingSubmit} className="space-y-3.5 text-sm">
              {existingBookings.length > 0 && (
                <div className="rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--bronze)]/40 p-4 space-y-2 text-[var(--text)]">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-[var(--bronze)] shrink-0 mt-0.5" strokeWidth={1.5} />
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold text-xs">Akun Anda sudah memiliki reservasi kamar berikut:</p>
                      <ul className="space-y-1 text-xs text-[var(--text-muted)]">
                        {existingBookings.slice(0, 3).map((b) => (
                          <li key={b.id}>
                            • <span className="font-semibold text-[var(--text)]">{b.roomType}</span> ({b.bookingCode}) —{' '}
                            {b.checkInFormatted} s/d {b.checkOutFormatted}
                          </li>
                        ))}
                        {existingBookings.length > 3 && (
                          <li className="italic">+{existingBookings.length - 3} reservasi lainnya di Profil</li>
                        )}
                      </ul>
                    </div>
                  </div>
                  <label className="flex items-start gap-2.5 pt-2 border-t border-[var(--border)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={repeatBookingConfirmed}
                      onChange={(e) => {
                        setRepeatBookingConfirmed(e.target.checked);
                        if (e.target.checked) setBookingError('');
                      }}
                      className="mt-0.5 w-4 h-4 accent-[var(--ink)]"
                    />
                    <span className="text-xs font-semibold text-[var(--text)]">
                      Konfirmasi: Saya ingin memesan kamar lagi (reservasi baru tambahan).
                    </span>
                  </label>
                </div>
              )}

              {bookingError && (
                <div className="rounded-[var(--r-sm)] bg-[var(--danger)]/10 border border-[var(--danger)]/30 px-3.5 py-2.5 text-[var(--danger)] text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>{bookingError}</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-[var(--text)] mb-1">Nama Lengkap Tamu</label>
                <input
                  type="text"
                  required
                  value={bkgName}
                  onChange={(e) => setBkgName(e.target.value)}
                  placeholder="Contoh: Bpk. Hendra Wijaya"
                  className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1">No. WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={bkgPhone}
                    onChange={(e) => setBkgPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1">Email (Opsional)</label>
                  <input
                    type="email"
                    value={bkgEmail}
                    onChange={(e) => setBkgEmail(e.target.value)}
                    className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[var(--text)] mb-1">Tipe Kamar</label>
                <select
                  value={bkgRoomType}
                  onChange={(e) => setBkgRoomType(e.target.value)}
                  className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                >
                  {bkgRoomOptions.map((opt) => (
                    <option key={opt.name} value={opt.name}>
                      {opt.name} (IDR {opt.nightlyRate.toLocaleString('id-ID')}++ / malam)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1">Check-in</label>
                  <input
                    type="date"
                    required
                    value={bkgCheckin}
                    onChange={(e) => setBkgCheckin(e.target.value)}
                    className="w-full h-[52px] px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1">Check-out</label>
                  <input
                    type="date"
                    required
                    value={bkgCheckout}
                    onChange={(e) => setBkgCheckout(e.target.value)}
                    className="w-full h-[52px] px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm text-[var(--text)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[var(--text)] mb-1">Tamu</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={bkgGuests}
                    onChange={(e) => setBkgGuests(Number(e.target.value))}
                    className="w-full h-[52px] px-3 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[var(--text)] mb-1">Permintaan Khusus</label>
                <input
                  type="text"
                  value={bkgRequests}
                  onChange={(e) => setBkgRequests(e.target.value)}
                  placeholder="Contoh: Honeymoon decoration, non-smoking"
                  className="w-full h-[52px] px-4 rounded-[var(--r-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-base text-[var(--text)]"
                />
              </div>
              <div className="rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[var(--text)]">
                    Estimasi {stayNights} Malam · {bkgRoomType}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">Termasuk 21% pajak &amp; layanan hotel</p>
                </div>
                <span className="font-serif text-xl font-semibold text-[var(--bronze)]">
                  IDR {estimatedStayTotal.toLocaleString('id-ID')}
                </span>
              </div>
              <button
                type="submit"
                disabled={bkgSubmitting || (existingBookings.length > 0 && !repeatBookingConfirmed)}
                className="w-full h-12 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] font-semibold text-sm transition disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {bkgSubmitting ? 'Mengirim Reservasi...' : 'Kirim Reservasi ke Pihak Hotel'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Staff Contact Modal */}
      {staffModalOpen && (
        <div className="fixed inset-0 z-50 bg-[rgba(38,35,29,0.5)] backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] max-w-md w-full p-6 shadow-[var(--shadow-float)] space-y-4 aegora-fade-in-up">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                Hubungi Tim <span className="italic text-[var(--bronze)]">Resepsionis</span>
              </h3>
              <button
                type="button"
                aria-label="Tutup modal kontak staf"
                onClick={() => setStaffModalOpen(false)}
                className="w-11 h-11 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text)]"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Tekan angka <strong className="text-[var(--text)]">0</strong> pada intercom kamar atau hubungi WhatsApp
              Concierge kami di <strong className="text-[var(--text)]">+62 812-3456-7890</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setStaffModalOpen(false);
                sendMessageText('Halo, saya ingin meminta staf resepsionis menghubungi kamar saya.');
              }}
              className="w-full h-12 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-sm font-semibold transition"
            >
              Minta Panggilan Staf ke Kamar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--canvas)] text-sm text-[var(--text-muted)]">
          Memuat ruang concierge...
        </div>
      }
    >
      <ChatWorkspace />
    </Suspense>
  );
}
