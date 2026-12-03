'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileUp,
  Home,
  KeyRound,
  Mic,
  Phone,
  PhoneCall,
  Plus,
  Send,
  Sparkles,
  User,
  Wifi,
  X,
} from 'lucide-react';
import VoiceCallOverlay from '@/components/VoiceCallOverlay';
import type { SerializedBooking } from '@/lib/bookings';

interface ChatMessage {
  id: string | number;
  role: 'user' | 'assistant';
  content: string;
  time: string;
  special_action?: { type?: string } | null;
}

function extractReferenceCode(content: string): string | null {
  const match = content.match(/\b(AEG-BKG-[A-Z0-9]+|HK-[A-Z0-9]+|ORD-[A-Z0-9]+)\b/);
  return match ? match[1] : null;
}

function getFollowUpSuggestions(lastContent: string, lang: 'id' | 'en'): { label: string; prompt: string }[] {
  const lower = lastContent.toLowerCase();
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
          <strong key={`${keyPrefix}-${index}`} className="font-semibold text-stone-800">
            {part.slice(2, -2).replace(/`/g, '')}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code
            key={`${keyPrefix}-${index}`}
            className="px-1.5 py-0.5 rounded bg-[#EFE5D3] text-[#571724] font-mono text-[0.85em]"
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
          <span aria-hidden="true" className="shrink-0">•</span>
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

  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [lang, setLang] = useState<'id' | 'en'>('id');
  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [hasUserMessaged, setHasUserMessaged] = useState(false);

  const [voiceCallOpen, setVoiceCallOpen] = useState(false);
  const [isMicRecording, setIsMicRecording] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [staffModalOpen, setStaffModalOpen] = useState(false);

  const [bkgName, setBkgName] = useState('');
  const [bkgPhone, setBkgPhone] = useState('');
  const [bkgEmail, setBkgEmail] = useState('');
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

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const micRecRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (!d?.authenticated) {
          router.push('/login');
          return;
        }
        setUser(d.user);
        setBkgName((prev) => prev || d.user?.name || '');
        setBkgPhone((prev) => prev || d.user?.phone || '');
        setBkgEmail((prev) => prev || d.user?.email || '');
        setAuthChecked(true);
        fetch('/api/chat/booking')
          .then((r) => r.json())
          .then((bData) => {
            if (Array.isArray(bData?.bookings)) {
              setExistingBookings(bData.bookings);
            }
          })
          .catch(() => {});
      })
      .catch(() => router.push('/login'));
  }, [router]);

  useEffect(() => {
    const savedLang = (localStorage.getItem('aegora_lang') as 'id' | 'en') || 'id';
    setLang(savedLang);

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

    if (urlSession) {
      fetch(`/api/chat/history?session_id=${encodeURIComponent(urlSession)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d?.data?.messages?.length > 0) {
            setMessages(d.data.messages);
            setHasUserMessaged(true);
          }
        })
        .catch(() => {});
    }
  }, [urlPrompt, urlSession, urlNewChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const sendMessageText = useCallback(
    async (textToSend: string): Promise<string> => {
      const clean = textToSend.trim();
      if (!clean || !sessionId) return '';

      setHasUserMessaged(true);
      const nowStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';
      setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', content: clean, time: nowStr }]);
      setInput('');
      setIsSending(true);

      try {
        const res = await fetch('/api/chat/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: clean, session_id: sessionId, locale: lang }),
        });
        const data = await res.json();
        const assistant = data?.data?.assistant_message;
        if (assistant) {
          setMessages((prev) => [
            ...prev,
            {
              id: assistant.id || `a_${Date.now()}`,
              role: 'assistant',
              content: assistant.content,
              time: assistant.time || nowStr,
              special_action: assistant.special_action,
            },
          ]);
          if (assistant.special_action?.type === 'booking_form') {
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
    [lang, sessionId]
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

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !sessionId) return;

    setHasUserMessaged(true);
    setIsSending(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('session_id', sessionId);
    fd.append('locale', lang);

    try {
      const res = await fetch('/api/chat/upload-pdf', { method: 'POST', body: fd });
      const data = await res.json();
      if (data?.status === 'success') {
        const nowStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';
        setMessages((prev) => [
          ...prev,
          { id: `pdf_u_${Date.now()}`, role: 'user', content: `[Mengunggah Dokumen PDF: ${data.data.file_name}]`, time: nowStr },
          { id: `pdf_a_${Date.now()}`, role: 'assistant', content: data.data.assistant_reply, time: nowStr },
        ]);
      }
    } finally {
      setIsSending(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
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
        const nowStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';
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
  const nightlyRate = bkgRoomType.toLowerCase().includes('suite') ? 2450000 : 1250000;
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
      <div className="min-h-screen flex items-center justify-center bg-[#FAF5E8] text-xs font-semibold text-[#571724]">
        Memverifikasi sesi tamu...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF5E8]">
      <header className="w-full bg-[#FAF5E8]/90 backdrop-blur-md border-b border-[#EBE1CF] px-3 sm:px-8 py-3 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="flex items-center gap-2 sm:gap-3 group min-w-0">
            <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#571724]/20 shadow-xs shrink-0 bg-[#350711]">
              <img src="/images/aegora-logo.jpg" alt="Aegora Assist Logo" className="w-full h-full object-cover" />
            </div>
            <div className="hidden min-[380px]:block">
              <div className="flex items-center gap-1 sm:gap-2">
                <h1 className="font-serif font-bold text-lg text-[#3A111C] tracking-tight">Aegora Assist</h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  ONLINE
                </span>
              </div>
              <p className="text-[11px] text-stone-500 hidden sm:block">Your Hotel Assistant, Available 24/7</p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-stone-700 text-xs font-semibold hover:bg-[#EFE7D4] transition"
            >
              <Home className="w-3.5 h-3.5 text-[#571724]" />
              <span>Beranda</span>
            </Link>

            <button
              type="button"
              onClick={() => setStaffModalOpen(true)}
              className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl text-[#4A1521] text-xs font-semibold hover:bg-[#F0E6D2] border border-[#DFCFA8] transition"
            >
              <Phone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'en' ? 'Contact Staff' : 'Hubungi Staf'}</span>
            </button>

            <div className="flex items-center text-[11px] font-semibold bg-[#EFE7D4] p-0.5 rounded-xl border border-[#DFCFA8]">
              <button
                type="button"
                onClick={() => {
                  setLang('id');
                  localStorage.setItem('aegora_lang', 'id');
                }}
                className={`px-2.5 py-1 rounded-lg transition ${
                  lang === 'id' ? 'text-[#571724] font-bold bg-[#FAF5E8] shadow-xs' : 'text-stone-500'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => {
                  setLang('en');
                  localStorage.setItem('aegora_lang', 'en');
                }}
                className={`px-2.5 py-1 rounded-lg transition ${
                  lang === 'en' ? 'text-[#571724] font-bold bg-[#FAF5E8] shadow-xs' : 'text-stone-500'
                }`}
              >
                EN
              </button>
            </div>

            {user && (
              <Link
                href="/profile"
                className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#F5EAD4] border border-[#DFCFA8] text-[#571724] hover:bg-[#ECE0C6] transition"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={handleNewChat}
              title="Percakapan Baru"
              className="p-2 rounded-xl text-stone-600 hover:bg-[#EFE7D4] border border-[#DFCFA8] transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-40 flex flex-col space-y-5">
        <div className="w-full bg-[#FAF5E8]/80 border border-[#E9DFCB] rounded-2xl px-4 py-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#571724]" />
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-[#3B121C]">Aegora Assist Concierge</h2>
              <p className="text-[11px] text-stone-500">Online • Respon instan dalam hitungan detik | PT Aegora Hospitality</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/profile"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F5EAD4] text-[#571724] border border-[#DFCFA8] hover:bg-[#EFE3CF]"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Riwayat Chat</span>
            </Link>
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F8E3D8] text-[#571724] border border-[#ECD1C3]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Terverifikasi Tamu</span>
            </div>
          </div>
        </div>

        {/* Welcome Card */}
        <div className="w-full bg-[#FAF5E8] border border-[#E8DFC9] rounded-3xl p-5 sm:p-7 shadow-xs space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border border-[#571724]/20 shadow-sm shrink-0 bg-[#350711]">
              <img src="/images/aegora-logo.jpg" alt="Aegora" className="w-full h-full object-cover" />
            </div>
            <div>
              <span className="text-[10px] font-bold tracking-widest text-[#7C2436] uppercase">
                LAYANAN KERAMAHAN DIGITAL
              </span>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#3B121C]">
                Selamat Datang di Aegora Hotel
              </h2>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            Saya <strong>Aegora Assist</strong>, asisten virtual pribadi Anda. Ketik atau gunakan tombol <strong>Voice Call</strong> untuk bertanya seputar reservasi kamar, pesan menu The Verandah, atau permintaan housekeeping.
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
                  <div className="bg-[#F8F2E4] border border-[#E7DDC5] rounded-2xl rounded-tr-xs px-4 sm:px-5 py-3.5 shadow-2xs text-stone-800 text-xs sm:text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {m.content}
                  </div>
                  <span className="text-[10px] text-stone-400 mt-1">{m.time}</span>
                </div>
              </div>
            ) : (
              <div key={m.id} className="flex items-start gap-3 min-w-0 aegora-fade-in-up">
                <div className="w-8 h-8 rounded-xl overflow-hidden border border-[#571724]/20 shrink-0 bg-[#350711]">
                  <img src="/images/aegora-logo.jpg" alt="Aegora" className="w-full h-full object-cover" />
                </div>
                <div className="max-w-2xl min-w-0 flex-1 space-y-1.5">
                  <div className="bg-[#FBF8F1] border border-[#E9DFCE] rounded-2xl rounded-tl-sm px-4 sm:px-5 py-3.5 shadow-xs text-stone-700 text-xs sm:text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed">
                    {renderMessageContent(m.content)}
                    {refCode && (
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyCode(refCode)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFE5D3] hover:bg-[#E4D5BB] border border-[#DFCFA8] text-[#571724] text-[11px] font-mono font-bold transition"
                        >
                          {copiedCode === refCode ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-700" />
                              <span>Tersalin: {refCode}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Salin Kode: {refCode}</span>
                            </>
                          )}
                        </button>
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
                          className="px-4 py-2 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition"
                        >
                          Buka Formulir Reservasi Kamar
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
                          className="px-4 py-2 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B] transition"
                        >
                          {lang === 'en' ? 'Yes, Book Another Room' : 'Ya, Pesan Kamar Lagi'}
                        </button>
                        <Link
                          href="/profile"
                          className="px-4 py-2 rounded-xl bg-[#EFE5D3] border border-[#DFCFA8] text-[#571724] text-xs font-bold hover:bg-[#E5D7BF] transition"
                        >
                          {lang === 'en' ? 'View My Bookings in Profile' : 'Lihat Kamar di Profil'}
                        </Link>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] text-stone-400">{m.time}</span>
                    {followUps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {followUps.map((f) => (
                          <button
                            key={f.label}
                            type="button"
                            onClick={() => sendMessageText(f.prompt)}
                            className="px-2.5 py-1 rounded-full bg-[#F5EAD4] border border-[#DFCFA8] hover:border-[#571724] text-[11px] font-semibold text-[#571724] transition"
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
            <div className="flex items-center gap-2 text-xs text-stone-500 pl-11">
              <span className="w-2 h-2 rounded-full bg-[#571724] animate-bounce" />
              <span>Aegora Assist sedang merespons...</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </main>

      {/* Bottom Input Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-[#FAF5E8] via-[#FAF5E8]/95 to-transparent pt-3 pb-3 px-3 sm:px-6">
        <div className="max-w-5xl mx-auto space-y-2.5">
          {!hasUserMessaged && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
              {[
                { icon: KeyRound, label: 'Check-out ekspres?', prompt: 'Bagaimana cara check-out ekspres tanpa antre?' },
                { icon: Sparkles, label: 'Pesan Kamar', prompt: 'Saya ingin pesan kamar hotel sekarang' },
                { icon: Bell, label: 'Minta 2 handuk ke kamar 304', prompt: 'Minta tambahan 2 handuk dan sikat gigi ke kamar 304' },
                { icon: Wifi, label: 'Password Wi-Fi hotel', prompt: 'Berapa nama jaringan dan password Wi-Fi hotel?' },
              ].map((q) => {
                const QIcon = q.icon;
                return (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => sendMessageText(q.prompt)}
                    className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF5E8] hover:bg-[#F0E6D2] border border-[#DFCFA8] text-stone-700 font-medium transition"
                  >
                    <QIcon className="w-3.5 h-3.5 text-[#571724]" />
                    <span>{q.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <form
            onSubmit={handleFormSubmit}
            className="flex items-center gap-2 bg-[#FBF8F1] border border-[#DFCFA8] rounded-2xl p-2 shadow-lg"
          >
            <input ref={fileInputRef} type="file" accept="application/pdf" className="hidden" onChange={handlePdfUpload} />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Upload PDF"
              className="p-2.5 rounded-xl text-stone-600 hover:bg-[#EFE7D4] transition"
            >
              <FileUp className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'Ask anything about reservations, facilities, or check-in...'
                  : 'Tanyakan apa saja seputar reservasi, fasilitas, atau check-in...'
              }
              className="flex-1 bg-transparent text-xs sm:text-sm text-stone-800 px-2 py-2 focus:outline-none"
            />

            <button
              type="button"
              onClick={toggleMicStt}
              title="Speech to Text"
              className={`p-2.5 rounded-xl transition ${
                isMicRecording ? 'aegora-mic-recording' : 'text-stone-600 hover:bg-[#EFE7D4]'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setVoiceCallOpen(true)}
              title="Mulai Panggilan Suara (Deepgram)"
              className="p-2.5 rounded-xl bg-[#EFE5D3] text-[#571724] hover:bg-[#E4D5BB] transition"
            >
              <PhoneCall className="w-4 h-4" />
            </button>

            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="p-2.5 px-4 rounded-xl bg-[#571724] text-white hover:bg-[#440F1B] disabled:opacity-50 transition"
            >
              <Send className="w-4 h-4" />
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
        <div className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-2xl sm:rounded-3xl max-w-lg w-full p-4 sm:p-7 shadow-2xl space-y-4 max-h-[calc(100dvh-1rem)] sm:max-h-[90vh] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between border-b border-[#E9DFCE] pb-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#571724] text-amber-200 flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif text-sm sm:text-lg font-bold text-[#3B121C]">Formulir Reservasi Kamar</h3>
                  <p className="text-[10px] sm:text-xs text-stone-500">Pemesanan instan tanpa perlu check-in manual</p>
                </div>
              </div>
              <button type="button" aria-label="Tutup formulir reservasi" onClick={() => setBookingModalOpen(false)} className="text-stone-500 p-1 shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBookingSubmit} className="space-y-3 text-xs">
              {existingBookings.length > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-2 text-amber-950">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <p className="font-bold text-xs">Akun Anda sudah memiliki reservasi kamar berikut:</p>
                      <ul className="space-y-1 text-[11px] text-amber-900">
                        {existingBookings.slice(0, 3).map((b) => (
                          <li key={b.id}>
                            • <span className="font-semibold">{b.roomType}</span> ({b.bookingCode}) — {b.checkInFormatted} s/d {b.checkOutFormatted}
                          </li>
                        ))}
                        {existingBookings.length > 3 && (
                          <li className="italic">+{existingBookings.length - 3} reservasi lainnya di halaman Profil</li>
                        )}
                      </ul>
                    </div>
                  </div>
                  <label className="flex items-start gap-2 pt-1.5 border-t border-amber-200/80 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={repeatBookingConfirmed}
                      onChange={(e) => {
                        setRepeatBookingConfirmed(e.target.checked);
                        if (e.target.checked) setBookingError('');
                      }}
                      className="mt-0.5 accent-[#571724]"
                    />
                    <span className="text-[11px] font-semibold text-[#571724]">
                      Konfirmasi: Saya ingin memesan kamar lagi (reservasi baru tambahan).
                    </span>
                  </label>
                </div>
              )}

              {bookingError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-red-800 font-medium">
                  {bookingError}
                </div>
              )}

              <div>
                <label className="block font-bold text-stone-700 mb-1">Nama Lengkap Tamu</label>
                <input
                  type="text"
                  required
                  value={bkgName}
                  onChange={(e) => setBkgName(e.target.value)}
                  placeholder="Contoh: Bpk. Hendra Wijaya"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">No. WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={bkgPhone}
                    onChange={(e) => setBkgPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Email (Opsional)</label>
                  <input
                    type="email"
                    value={bkgEmail}
                    onChange={(e) => setBkgEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-stone-700 mb-1">Tipe Kamar</label>
                <select
                  value={bkgRoomType}
                  onChange={(e) => setBkgRoomType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8]"
                >
                  <option value="Deluxe King Room">Deluxe King Room (IDR 1.250.000++ / malam)</option>
                  <option value="Executive Club Suite">Executive Club Suite (IDR 2.450.000++ / malam)</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Check-in</label>
                  <input
                    type="date"
                    required
                    value={bkgCheckin}
                    onChange={(e) => setBkgCheckin(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Check-out</label>
                  <input
                    type="date"
                    required
                    value={bkgCheckout}
                    onChange={(e) => setBkgCheckout(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Jumlah Tamu</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={bkgGuests}
                    onChange={(e) => setBkgGuests(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-stone-700 mb-1">Permintaan Khusus</label>
                <input
                  type="text"
                  value={bkgRequests}
                  onChange={(e) => setBkgRequests(e.target.value)}
                  placeholder="Contoh: Honeymoon decoration, non-smoking"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5EFE2] border border-[#DFCFA8]"
                />
              </div>
              <div className="rounded-2xl bg-[#FAF5E8] border border-[#DFCFA8] p-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-stone-600">
                    Estimasi {stayNights} Malam • {bkgRoomType}
                  </p>
                  <p className="text-[10px] text-stone-500">Termasuk 21% pajak &amp; layanan hotel</p>
                </div>
                <span className="font-serif text-sm font-bold text-[#571724]">
                  IDR {estimatedStayTotal.toLocaleString('id-ID')}
                </span>
              </div>
              <button
                type="submit"
                disabled={bkgSubmitting || (existingBookings.length > 0 && !repeatBookingConfirmed)}
                className="w-full py-3 rounded-xl bg-[#571724] text-white font-bold hover:bg-[#440F1B] transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {bkgSubmitting ? 'Mengirim Reservasi...' : 'Kirim Reservasi ke Pihak Hotel'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Staff Contact Modal */}
      {staffModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E9DFCE] pb-3">
              <h3 className="font-serif text-lg font-bold text-[#3B121C]">Hubungi Tim Resepsionis</h3>
              <button type="button" onClick={() => setStaffModalOpen(false)}>
                <X className="w-5 h-5 text-stone-500" />
              </button>
            </div>
            <p className="text-xs text-stone-600">
              Tekan angka <strong>0</strong> pada intercom kamar atau hubungi WhatsApp Concierge kami di{' '}
              <strong>+62 812-3456-7890</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setStaffModalOpen(false);
                sendMessageText('Halo, saya ingin meminta staf resepsionis menghubungi kamar saya.');
              }}
              className="w-full py-2.5 rounded-xl bg-[#571724] text-white text-xs font-bold hover:bg-[#440F1B]"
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
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#FAF5E8] text-xs">Memuat...</div>}>
      <ChatWorkspace />
    </Suspense>
  );
}
