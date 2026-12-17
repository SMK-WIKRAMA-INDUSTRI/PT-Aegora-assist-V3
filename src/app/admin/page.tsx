'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Bell,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Laptop,
  Lock,
  LogOut,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  Utensils,
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { useLanguage } from '@/components/LanguageContext';

interface TaskItem {
  id: number;
  taskCode: string;
  department: string;
  title: string;
  description: string;
  roomNumber: string | null;
  priority: string;
  status: string;
  claimedByDeviceId: number | null;
  completedByDeviceId: number | null;
  createdAt: string;
}

interface BookingReceiptInfo {
  receiptNumber: string;
  type: string;
  pdfUrl: string;
  qrToken: string;
  checkedInAt: string | null;
}

interface BookingItem {
  id: number;
  bookingCode: string;
  guestName: string;
  guestEmail: string | null;
  guestPhone: string;
  roomType: string;
  checkInDate: string;
  checkOutDate: string;
  totalAmount: number;
  status: string;
  paymentMethod: string | null;
  paymentStatus: string | null;
  receipts: BookingReceiptInfo[];
}

interface PartnerFinanceTransaction {
  id: number;
  bookingCode: string;
  guestName: string;
  roomType: string;
  midtransOrderId: string;
  method: string;
  grossAmount: number;
  hotelShare: number;
  aegoraCommission: number;
  mdrFee: number;
  commissionPercent: number;
  payoutMode: string;
  manualPayoutStatus: string | null;
  status: string;
  paidAt: string | null;
  refundAmount: number;
}

interface PartnerFinanceResponse {
  hotel: {
    id: number;
    name: string;
    commissionPercent: number;
    midtransMerchantId: string | null;
    payoutMode: 'midtrans_split' | 'manual_ledger';
  };
  summary: {
    totalGross: number;
    totalNetPayout: number;
    totalCommission: number;
    totalMdrFee: number;
    totalRefunded: number;
    pendingManualPayout: number;
    settledCount: number;
  };
  transactions: PartnerFinanceTransaction[];
}

interface OrderItem {
  id: number;
  orderCode: string;
  roomNumber: string | null;
  type: string;
  status: string;
}

interface DeviceItem {
  id: number;
  name: string;
  department: string;
  isPrimary: boolean;
  isApproved: boolean;
  lastActiveAt: string;
  revokedAt: string | null;
}

interface ConversationItem {
  id: number;
  sessionId: string;
  title: string;
  humanTakeover: boolean;
  takenOverByDeviceId: number | null;
  updatedAt: string;
  messages: { id: number; role: string; content: string; created_at: string }[];
}

type DashboardTab =
  | 'overview'
  | 'bookings'
  | 'housekeeping'
  | 'spa'
  | 'restaurant'
  | 'complaints'
  | 'guest_chat'
  | 'devices'
  | 'finance';

function playDepartmentChime(isComplaint = false) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isComplaint ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isComplaint ? 880 : 660, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Browser audio autoplay blocked before user interaction
  }
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { isEn } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const initializedDeptTab = useRef(false);
  const prevPendingIds = useRef<Set<number>>(new Set());

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [counters, setCounters] = useState<Record<string, number>>({});
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingNotifications, setBookingNotifications] = useState<{ id: number; title: string; description: string }[]>([]);
  const [qrScanInput, setQrScanInput] = useState('');
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [financeData, setFinanceData] = useState<PartnerFinanceResponse | null>(null);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [currentDevice, setCurrentDevice] = useState<{ id: number; name: string; department: string; isPrimary: boolean } | null>(null);
  const [sensitiveUnlocked, setSensitiveUnlocked] = useState(false);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<number | null>(null);
  const [staffReply, setStaffReply] = useState('');
  const [aiPersona, setAiPersona] = useState('jakarta_business');
  const [banner, setBanner] = useState('');

  // Step-up verification state
  const [stepUpRequested, setStepUpRequested] = useState(false);
  const [stepUpCode, setStepUpCode] = useState('');
  const [maskedContact, setMaskedContact] = useState('');

  const loadAll = useCallback(async () => {
    const [tasksRes, bookingsRes, settingsRes, devicesRes, convsRes] = await Promise.all([
      fetch('/api/partner/tasks'),
      fetch('/api/partner/bookings'),
      fetch('/api/partner/settings'),
      fetch('/api/partner/devices'),
      fetch('/api/partner/conversations'),
    ]);

    if (tasksRes.status === 401 || tasksRes.status === 403 || bookingsRes.status === 401 || bookingsRes.status === 403) {
      router.push('/login');
      return;
    }

    const [tasksJson, bookingsJson, settingsJson, devicesJson, convsJson] = await Promise.all([
      tasksRes.json(),
      bookingsRes.json(),
      settingsRes.json(),
      devicesRes.json(),
      convsRes.json(),
    ]);

    const nextTasks: TaskItem[] = tasksJson?.tasks || [];
    const dev = devicesJson?.currentDevice || null;
    const devDept = dev?.department || 'overview';

    // Default each device to its assigned department tab once on load
    if (!initializedDeptTab.current && devDept) {
      initializedDeptTab.current = true;
      setActiveTab(devDept as DashboardTab);
    }

    // Play department-specific chime (Complaints alert ALL devices)
    const pendingNow = nextTasks.filter((t) => t.status === 'pending');
    if (prevPendingIds.current.size > 0) {
      const newlyArrived = pendingNow.filter((t) => !prevPendingIds.current.has(t.id));
      for (const nt of newlyArrived) {
        if (nt.department === 'complaints') {
          playDepartmentChime(true);
          break;
        }
        if (devDept === 'overview' || nt.department === devDept) {
          playDepartmentChime(false);
          break;
        }
      }
    }
    prevPendingIds.current = new Set(pendingNow.map((t) => t.id));

    setTasks(nextTasks);
    setCounters(tasksJson?.counters || {});
    setBookings(bookingsJson?.bookings || []);
    setBookingNotifications(bookingsJson?.notifications || []);
    setAiPersona(settingsJson?.aiPersona || 'jakarta_business');
    setDevices(devicesJson?.devices || []);
    setCurrentDevice(dev);
    setSensitiveUnlocked(Boolean(devicesJson?.sensitiveUnlocked));
    setConversations(convsJson?.conversations || []);

    if (devicesJson?.sensitiveUnlocked) {
      const [ordRes, finRes] = await Promise.all([
        fetch('/api/partner/orders'),
        fetch('/api/partner/finance'),
      ]);
      if (ordRes.ok) {
        const ordJson = await ordRes.json();
        setOrders(ordJson?.orders || []);
      }
      if (finRes.ok) {
        const finJson = (await finRes.json()) as PartnerFinanceResponse;
        setFinanceData(finJson);
      }
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadAll();
    });
    const timer = setInterval(() => {
      void loadAll();
    }, 15_000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, [loadAll]);

  const handleTaskAction = async (id: number, action: 'claim' | 'in_progress' | 'complete') => {
    const res = await fetch('/api/partner/tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action }),
    });
    if (res.ok) {
      void loadAll();
    }
  };

  const handleToggleTakeover = async (conversationId: number, action: 'takeover' | 'handback') => {
    const res = await fetch('/api/partner/conversations', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId, action }),
    });
    if (res.ok) {
      setBanner(action === 'takeover' ? 'Human takeover active. AI paused for this chat.' : 'Chat handed back to AI.');
      void loadAll();
    }
  };

  const handleSendStaffReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConvId || !staffReply.trim()) return;
    const res = await fetch('/api/partner/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: selectedConvId, content: staffReply }),
    });
    if (res.ok) {
      setStaffReply('');
      void loadAll();
    }
  };

  const handleUpdateDevice = async (id: number, payload: Record<string, unknown>) => {
    const res = await fetch(`/api/partner/devices/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || 'Failed to update device.');
      return;
    }
    setBanner('Device updated.');
    void loadAll();
  };

  const handleRequestStepUp = async () => {
    const res = await fetch('/api/partner/devices/step-up', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'request' }),
    });
    const data = await res.json();
    if (res.ok) {
      setStepUpRequested(true);
      setMaskedContact(data.maskedContact || '');
    }
  };

  const handleVerifyStepUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/partner/devices/step-up', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', code: stepUpCode }),
    });
    const data = await res.json();
    if (res.ok) {
      setSensitiveUnlocked(true);
      setStepUpRequested(false);
      setStepUpCode('');
      setBanner('Sensitive menus unlocked for 30 minutes on this device.');
      void loadAll();
    } else {
      setBanner(data.error || 'Invalid code.');
    }
  };

  const updatePersona = async (persona: string) => {
    setAiPersona(persona);
    await fetch('/api/partner/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aiPersona: persona }),
    });
    setBanner('AI Concierge persona updated.');
  };

  const handleQrCheckIn = async (codeOrToken: string) => {
    const clean = codeOrToken.trim();
    if (!clean) return;
    const res = await fetch('/api/partner/receipts/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codeOrToken: clean }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner(json.error || 'QR Check-In failed.');
      return;
    }
    setQrScanInput('');
    setBanner(`Checked in ${json.guestName} (${json.bookingCode}) via Receipt ${json.receiptNumber}.`);
    void loadAll();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--canvas)] flex items-center justify-center text-sm text-[var(--text-muted)]">
        {isEn ? 'Loading Operations Dashboard...' : 'Memuat Dasbor Operasional...'}
      </div>
    );
  }

  const selectedConv = conversations.find((c) => c.id === selectedConvId) || conversations[0] || null;
  const visibleTasks =
    activeTab === 'overview'
      ? tasks
      : tasks.filter((t) => t.department === activeTab);

  const tabs: { key: DashboardTab; label: string; count?: number; icon: typeof ClipboardList }[] = [
    { key: 'overview', label: 'Overview', count: counters.overview, icon: ClipboardList },
    { key: 'bookings', label: 'Bookings', count: counters.bookings, icon: CalendarDays },
    { key: 'housekeeping', label: 'Housekeeping', count: counters.housekeeping, icon: Bell },
    { key: 'spa', label: 'Spa', count: counters.spa, icon: Sparkles },
    { key: 'restaurant', label: 'Restaurant', count: counters.restaurant, icon: Utensils },
    { key: 'complaints', label: 'Complaints', count: counters.complaints, icon: AlertTriangle },
    { key: 'guest_chat', label: 'Guest Chat', count: conversations.length, icon: MessageSquare },
    { key: 'finance', label: 'Finance', icon: Lock },
    { key: 'devices', label: 'Devices', count: devices.filter((d) => !d.revokedAt).length, icon: Laptop },
  ];

  return (
    <div className="min-h-screen bg-[var(--canvas)] flex flex-col">
      <header className="sticky top-0 z-40 glass-panel shadow-[var(--shadow-soft)] px-4 sm:px-8">
        <div className="max-w-[1280px] mx-auto h-20 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="h-10 w-14 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--border)] overflow-hidden flex items-center justify-center shrink-0">
              <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
            </span>
            <div>
              <h1 className="font-serif text-xl font-medium text-[var(--text)]">Aegora Partner</h1>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--bronze)] font-semibold">
                {currentDevice
                  ? `${currentDevice.name} · ${currentDevice.isPrimary ? 'PRIMARY' : currentDevice.department.toUpperCase()}`
                  : 'Operations Console'}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            {sensitiveUnlocked ? (
              <Link
                href="/partner"
                className="h-10 px-4 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] inline-flex items-center"
              >
                PDF, Rooms &amp; AI
              </Link>
            ) : (
              <span className="h-10 px-4 rounded-full bg-[var(--sand)] text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>Primary Required for PDF/Rooms</span>
              </span>
            )}
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push('/');
              }}
              className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isEn ? 'Sign Out' : 'Keluar'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-8 space-y-6">
        {banner && (
          <div className="rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--bronze)]/50 px-4 py-3 text-sm text-[var(--text)]">
            {banner}
          </div>
        )}

        {/* Department Tabs with Pending Counters */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`h-10 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-2 border transition ${
                  activeTab === t.key
                    ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                    : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {typeof t.count === 'number' && t.count > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bronze)] text-white text-[10px]">{t.count}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW / DEPARTMENT TASK BOARD */}
        {['overview', 'housekeeping', 'spa', 'restaurant', 'complaints'].includes(activeTab) && (
          <div className="space-y-4">
            {activeTab === 'overview' && (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">
                  AI Concierge Persona
                </span>
                <select
                  value={aiPersona}
                  onChange={(e) => void updatePersona(e.target.value)}
                  className="h-9 px-3 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs font-semibold"
                >
                  <option value="jakarta_business">Jakarta Business</option>
                  <option value="bali_warm">Bali Warm Hospitality</option>
                  <option value="mediterranean_luxury">Mediterranean Luxury</option>
                </select>
              </div>
            )}

            {visibleTasks.length === 0 ? (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-8 text-center text-sm text-[var(--text-muted)]">
                No tasks in this department.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleTasks.map((t) => (
                  <div
                    key={t.id}
                    className={`bg-[var(--surface)] border rounded-[var(--r-md)] p-5 space-y-3 ${
                      t.department === 'complaints' ? 'border-[var(--danger)]/50' : 'border-[var(--border)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--bronze)]">
                          {t.taskCode} · {t.department} · Room {t.roomNumber || '-'}
                        </p>
                        <h3 className="font-serif text-xl font-semibold text-[var(--text)]">{t.title}</h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[var(--canvas)] border text-[11px] font-semibold">
                        {t.status}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--text-muted)]">{t.description}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
                      {t.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void handleTaskAction(t.id, 'claim')}
                          className="h-8 px-3.5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
                        >
                          Claim
                        </button>
                      )}
                      {(t.status === 'pending' || t.status === 'claimed') && (
                        <button
                          type="button"
                          onClick={() => void handleTaskAction(t.id, 'in_progress')}
                          className="h-8 px-3.5 rounded-full border border-[var(--border-strong)] text-xs font-semibold"
                        >
                          In Progress
                        </button>
                      )}
                      {t.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => void handleTaskAction(t.id, 'complete')}
                          className="h-8 px-3.5 rounded-full bg-[var(--success)] text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Complete</span>
                        </button>
                      )}
                      {t.claimedByDeviceId && (
                        <span className="text-[11px] text-[var(--text-muted)] ml-auto">
                          Device #{t.claimedByDeviceId}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* BOOKINGS TAB */}
        {activeTab === 'bookings' && (
          <div className="space-y-4">
            {bookingNotifications.length > 0 && (
              <div className="rounded-[var(--r-md)] bg-[var(--bronze)]/15 border border-[var(--bronze)]/40 p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                  New Confirmed Payment Notifications ({bookingNotifications.length})
                </p>
                {bookingNotifications.map((n) => (
                  <p key={n.id} className="text-xs text-[var(--text)]">
                    <strong>{n.title}</strong> — {n.description}
                  </p>
                ))}
              </div>
            )}

            {/* QR Receipt Check-In Scanner */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleQrCheckIn(qrScanInput);
              }}
              className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4 flex flex-wrap items-center gap-3"
            >
              <input
                type="text"
                value={qrScanInput}
                onChange={(e) => setQrScanInput(e.target.value)}
                placeholder="Scan or paste QR token / Receipt # (RCP-...) / Booking code (AEG-BKG-...)"
                className="flex-1 min-w-[240px] h-10 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
              />
              <button
                type="submit"
                className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
              >
                Scan QR &amp; Check In
              </button>
            </form>

            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] divide-y divide-[var(--border)]">
              {bookings.length === 0 ? (
                <div className="p-6 text-sm text-[var(--text-muted)]">No bookings recorded yet.</div>
              ) : (
                bookings.map((b) => {
                  const rec = b.receipts?.[0];
                  return (
                    <div key={b.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                      <div className="space-y-1">
                        <p className="font-semibold text-[var(--text)]">
                          {b.bookingCode} · {b.guestName}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {b.roomType} · {b.checkInDate} &rarr; {b.checkOutDate}
                          {b.totalAmount > 0 ? ` · IDR ${b.totalAmount.toLocaleString('id-ID')}` : ''}
                        </p>
                        {b.paymentMethod && (
                          <p className="text-[11px] text-[var(--success)] font-semibold uppercase">
                            Payment: {b.paymentStatus} ({b.paymentMethod})
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {rec && (
                          <>
                            <a
                              href={rec.pdfUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="h-8 px-3 rounded-full border border-[var(--border-strong)] text-xs font-semibold inline-flex items-center"
                            >
                              PDF Receipt ({rec.receiptNumber})
                            </a>
                            {b.status === 'confirmed' && !rec.checkedInAt && (
                              <button
                                type="button"
                                onClick={() => void handleQrCheckIn(rec.qrToken)}
                                className="h-8 px-3 rounded-full bg-[var(--success)] text-white text-xs font-semibold"
                              >
                                Check-In QR
                              </button>
                            )}
                            {rec.checkedInAt && (
                              <span className="px-2.5 py-1 rounded-full bg-[var(--success)]/15 text-[var(--success)] text-[11px] font-semibold">
                                Checked In
                              </span>
                            )}
                          </>
                        )}
                        <span className="px-3 py-1 rounded-full bg-[var(--canvas)] border text-xs font-semibold">
                          {b.status}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* GUEST CHAT TAKEOVER TAB */}
        {activeTab === 'guest_chat' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] divide-y divide-[var(--border)] max-h-[540px] overflow-y-auto">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedConvId(c.id)}
                  className={`w-full text-left p-4 space-y-1 transition ${
                    selectedConv?.id === c.id ? 'bg-[var(--sand)]/60' : 'hover:bg-[var(--canvas)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[var(--text)] truncate">{c.title}</span>
                    {c.humanTakeover && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--bronze)] text-white text-[10px]">HUMAN</span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] truncate">{c.sessionId}</p>
                </button>
              ))}
            </div>

            <div className="lg:col-span-2 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-5 flex flex-col justify-between min-h-[460px]">
              {!selectedConv ? (
                <p className="text-sm text-[var(--text-muted)]">Select a guest conversation.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
                    <div>
                      <h3 className="font-serif text-xl font-semibold">{selectedConv.title}</h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        {selectedConv.humanTakeover ? 'Handled by Staff' : 'Handled by AI Concierge'}
                      </p>
                    </div>
                    {selectedConv.humanTakeover ? (
                      <button
                        type="button"
                        onClick={() => void handleToggleTakeover(selectedConv.id, 'handback')}
                        className="h-9 px-4 rounded-full border border-[var(--border-strong)] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Bot className="w-3.5 h-3.5" />
                        <span>Hand back to AI</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleToggleTakeover(selectedConv.id, 'takeover')}
                        className="h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Take over Chat</span>
                      </button>
                    )}
                  </div>

                  <div className="flex-1 py-4 space-y-2 max-h-[300px] overflow-y-auto">
                    {selectedConv.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 rounded-[var(--r-sm)] text-xs max-w-[80%] ${
                          m.role === 'user'
                            ? 'bg-[var(--canvas)] border border-[var(--border)]'
                            : 'bg-[var(--sand)]/60 ml-auto'
                        }`}
                      >
                        <span className="font-semibold uppercase block text-[10px] text-[var(--bronze)]">{m.role}</span>
                        <span>{m.content}</span>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleSendStaffReply} className="pt-3 border-t border-[var(--border)] flex gap-2">
                    <input
                      value={staffReply}
                      onChange={(e) => setStaffReply(e.target.value)}
                      placeholder="Reply directly as hotel staff..."
                      className="flex-1 h-10 px-4 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
                    />
                    <button
                      type="submit"
                      className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {/* SENSITIVE MENU: FINANCE & DEVICES */}
        {(activeTab === 'finance' || activeTab === 'devices') && !sensitiveUnlocked && (
          <div className="bg-[var(--surface)] border border-[var(--danger)]/40 rounded-[var(--r-lg)] p-8 max-w-lg mx-auto text-center space-y-4">
            <ShieldAlert className="w-10 h-10 text-[var(--danger)] mx-auto" />
            <h2 className="font-serif text-2xl font-semibold">Primary Device Required</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Finance, Device Management, PDF Context, and Rooms &amp; Rates are restricted to the Primary Device. Verify with a 6-digit code sent to the hotel&apos;s official contact to unlock temporarily.
            </p>
            {!stepUpRequested ? (
              <button
                type="button"
                onClick={handleRequestStepUp}
                className="h-11 px-6 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
              >
                Send Verification Code
              </button>
            ) : (
              <form onSubmit={handleVerifyStepUp} className="space-y-3">
                <p className="text-xs text-[var(--bronze)]">Code sent to {maskedContact}</p>
                <input
                  required
                  value={stepUpCode}
                  onChange={(e) => setStepUpCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="w-full h-11 px-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border text-center text-sm"
                />
                <button
                  type="submit"
                  className="h-10 px-6 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
                >
                  Unlock Sensitive Menus
                </button>
              </form>
            )}
          </div>
        )}

        {activeTab === 'finance' && sensitiveUnlocked && (
          <div className="space-y-6">
            {financeData && (
              <>
                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                      Midtrans Settlement &amp; Commission ({financeData.hotel.commissionPercent}%)
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Merchant ID: <strong>{financeData.hotel.midtransMerchantId || 'Pending Approval'}</strong>
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      financeData.hotel.payoutMode === 'midtrans_split'
                        ? 'bg-[var(--success)]/15 text-[var(--success)]'
                        : 'bg-[var(--bronze)]/15 text-[var(--bronze)]'
                    }`}
                  >
                    {financeData.hotel.payoutMode === 'midtrans_split'
                      ? 'Automated Midtrans Split Active'
                      : 'Fallback Manual Payout Ledger (Aegora Settlement)'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4">
                    <p className="text-[11px] uppercase text-[var(--text-muted)] font-semibold">Gross Settled</p>
                    <p className="font-serif text-2xl font-semibold text-[var(--text)]">
                      IDR {financeData.summary.totalGross.toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4">
                    <p className="text-[11px] uppercase text-[var(--text-muted)] font-semibold">Hotel Net Payout</p>
                    <p className="font-serif text-2xl font-semibold text-[var(--success)]">
                      IDR {financeData.summary.totalNetPayout.toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4">
                    <p className="text-[11px] uppercase text-[var(--text-muted)] font-semibold">Aegora Commission</p>
                    <p className="font-serif text-2xl font-semibold text-[var(--bronze)]">
                      IDR {financeData.summary.totalCommission.toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4">
                    <p className="text-[11px] uppercase text-[var(--text-muted)] font-semibold">
                      Pending Manual Payout / Refunds
                    </p>
                    <p className="font-serif text-2xl font-semibold text-[var(--text)]">
                      IDR {financeData.summary.pendingManualPayout.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Refunds: IDR {financeData.summary.totalRefunded.toLocaleString('id-ID')}
                    </p>
                  </div>
                </div>

                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] divide-y divide-[var(--border)]">
                  <div className="p-4 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                    Split Payment Transactions ({financeData.transactions.length})
                  </div>
                  {financeData.transactions.length === 0 ? (
                    <div className="p-6 text-sm text-[var(--text-muted)]">No payment transactions recorded yet.</div>
                  ) : (
                    financeData.transactions.map((tx) => (
                      <div key={tx.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                        <div className="space-y-1">
                          <p className="font-semibold text-sm text-[var(--text)]">
                            {tx.bookingCode} · {tx.guestName} ({tx.method.toUpperCase()})
                          </p>
                          <p className="text-[var(--text-muted)]">
                            Order: {tx.midtransOrderId} · Mode: {tx.payoutMode}
                            {tx.manualPayoutStatus ? ` (${tx.manualPayoutStatus})` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-right">
                          <div>
                            <span className="block text-[var(--text-muted)]">Gross</span>
                            <strong>IDR {tx.grossAmount.toLocaleString('id-ID')}</strong>
                          </div>
                          <div>
                            <span className="block text-[var(--text-muted)]">Net Hotel</span>
                            <strong className="text-[var(--success)]">
                              IDR {tx.hotelShare.toLocaleString('id-ID')}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[var(--text-muted)]">Commission</span>
                            <strong className="text-[var(--bronze)]">
                              IDR {tx.aegoraCommission.toLocaleString('id-ID')}
                            </strong>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-[var(--canvas)] border font-semibold uppercase">
                            {tx.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] divide-y divide-[var(--border)]">
              <div className="p-4 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
                In-Stay Room Folio Orders ({orders.length})
              </div>
              {orders.length === 0 ? (
                <div className="p-6 text-sm text-[var(--text-muted)]">No folio orders recorded yet.</div>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="p-4 flex items-center justify-between text-sm">
                    <span>
                      {o.orderCode} · Room {o.roomNumber || '-'} ({o.type})
                    </span>
                    <span className="font-semibold">{o.status}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'devices' && sensitiveUnlocked && (
          <div className="space-y-3">
            {devices.map((d) => (
              <div
                key={d.id}
                className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">
                    {d.name} {d.isPrimary ? '(PRIMARY)' : ''} {d.revokedAt ? '(REVOKED)' : ''}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    ID #{d.id} · Last active: {new Date(d.lastActiveAt).toLocaleString()}
                  </p>
                </div>
                {!d.revokedAt && (
                  <div className="flex items-center gap-2">
                    <select
                      value={d.department}
                      onChange={(e) => void handleUpdateDevice(d.id, { department: e.target.value })}
                      className="h-9 px-3 rounded-full bg-[var(--canvas)] border text-xs font-semibold"
                    >
                      <option value="overview">Overview</option>
                      <option value="bookings">Bookings</option>
                      <option value="housekeeping">Housekeeping</option>
                      <option value="spa">Spa</option>
                      <option value="restaurant">Restaurant</option>
                      <option value="complaints">Complaints</option>
                      <option value="guest_chat">Guest Chat</option>
                    </select>
                    {!d.isPrimary && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateDevice(d.id, { action: 'revoke' })}
                        className="h-9 px-3 rounded-full border border-[var(--danger)] text-[var(--danger)] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Revoke</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
