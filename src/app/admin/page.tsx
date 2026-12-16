'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Bell, CalendarCheck, LogOut, Utensils } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';

interface Ticket {
  id: number;
  ticketCode: string;
  roomNumber: string | null;
  items: string;
  status: string;
}

interface Escalation {
  id: number;
  roomNumber: string | null;
  guestMessage: string;
  priority: string;
  status: string;
}

interface Order {
  id: number;
  orderCode: string;
  roomNumber: string | null;
  type: string;
  status: string;
}

interface Booking {
  id: number;
  bookingCode: string;
  guestName: string;
  roomType: string;
  status: string;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [escalations, setEscalations] = useState<Escalation[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [aiPersona, setAiPersona] = useState('jakarta_business');
  const [msg, setMsg] = useState('');

  const loadData = useCallback(async () => {
    const res = await fetch('/api/admin');
    if (res.status === 403 || res.status === 401) {
      router.push('/login');
      return;
    }
    const json = await res.json();
    if (json?.data) {
      setTickets(json.data.tickets || []);
      setEscalations(json.data.escalations || []);
      setOrders(json.data.orders || []);
      setBookings(json.data.bookings || []);
      setAiPersona(json.data.aiPersona || 'jakarta_business');
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadData();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadData]);

  const updatePersona = async (persona: string) => {
    setAiPersona(persona);
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_persona', aiPersona: persona }),
    });
    setMsg('Gaya bahasa AI Concierge diperbarui.');
  };

  const updateTicketStatus = async (id: number, status: string) => {
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_ticket', id, status }),
    });
    void loadData();
  };

  const updateEscalationStatus = async (id: number, status: string) => {
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_escalation', id, status }),
    });
    void loadData();
  };

  const handleLogout = async () => {
    await logout();
    router.push('/');
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--canvas)] p-8">
        <div className="max-w-[1280px] mx-auto space-y-6 animate-pulse">
          <div className="h-20 rounded-[var(--r-lg)] bg-[var(--sand)]" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-64 rounded-[var(--r-md)] bg-[var(--sand)]" />
            <div className="h-64 rounded-[var(--r-md)] bg-[var(--sand)]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--canvas)] flex flex-col">
      <header className="sticky top-0 z-40 glass-panel shadow-[var(--shadow-soft)] px-4 sm:px-8">
        <div className="max-w-[1280px] mx-auto h-20 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="h-10 w-14 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--border)] overflow-hidden flex items-center justify-center shrink-0">
              <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
            </span>
            <span className="w-px h-6 bg-[var(--border)]" />
            <div>
              <h1 className="font-serif text-xl font-medium text-[var(--text)]">Aegora Operations</h1>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--bronze)] font-semibold">
                Duty Manager &amp; Staff Console
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/chat"
              className="h-11 px-5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-sm font-semibold text-[var(--text)] inline-flex items-center"
            >
              Chat Concierge
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-sm font-semibold inline-flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-10 space-y-8">
        <div className="space-y-1">
          <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--bronze)]">
            HOSPITALITY COMMAND
          </p>
          <h2 className="font-serif text-[36px] md:text-[44px] leading-[1.1] font-medium text-[var(--text)]">
            Live Operations <span className="italic text-[var(--bronze)]">Overview</span>
          </h2>
        </div>

        {msg && (
          <div className="rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--success)]/40 text-[var(--success)] px-4 py-3 text-sm font-semibold">
            {msg}
          </div>
        )}

        {/* AI Persona Switcher */}
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">Kepribadian AI Concierge</h3>
            <p className="text-sm text-[var(--text-muted)]">
              Atur gaya bahasa sapaan AI untuk seluruh tamu hotel secara real-time.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'jakarta_business', label: 'Jakarta Luxury Business' },
              { id: 'bali_resort', label: 'Bali Resort Hangat' },
              { id: 'luxury_heritage', label: 'Luxury Heritage' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => updatePersona(p.id)}
                className={`h-11 px-5 rounded-full text-sm font-semibold transition border ${
                  aiPersona === p.id
                    ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                    : 'bg-[var(--canvas)] border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Urgent Escalations */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-6 shadow-[var(--shadow-soft)] space-y-4">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[var(--danger)]" strokeWidth={1.5} />
              <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                Eskalasi Darurat &amp; Komplain ({escalations.length})
              </h3>
            </div>
            <div className="space-y-3 text-sm">
              {escalations.length === 0 ? (
                <p className="text-[var(--text-muted)]">Belum ada eskalasi komplain.</p>
              ) : (
                escalations.map((e) => (
                  <div
                    key={e.id}
                    className="p-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--text)]">
                        Kamar {e.roomNumber || '-'} · Prioritas: {e.priority}
                      </p>
                      <p className="text-[var(--text-muted)] truncate">{e.guestMessage}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateEscalationStatus(e.id, e.status === 'resolved' ? 'open' : 'resolved')}
                      className={`h-10 px-4 rounded-full text-xs font-semibold shrink-0 transition ${
                        e.status === 'resolved'
                          ? 'bg-[var(--success)]/15 text-[var(--success)]'
                          : 'bg-[var(--ink)] text-[var(--text-inverse)]'
                      }`}
                    >
                      {e.status === 'resolved' ? 'Selesai' : 'Tandai Selesai'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Housekeeping Tickets */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-6 shadow-[var(--shadow-soft)] space-y-4">
            <div className="flex items-center gap-2.5">
              <Bell className="w-5 h-5 text-[var(--bronze)]" strokeWidth={1.5} />
              <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                Tiket Housekeeping ({tickets.length})
              </h3>
            </div>
            <div className="space-y-3 text-sm">
              {tickets.length === 0 ? (
                <p className="text-[var(--text-muted)]">Belum ada tiket housekeeping.</p>
              ) : (
                tickets.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--text)]">
                        {t.ticketCode} · Kamar {t.roomNumber || '-'}
                      </p>
                      <p className="text-[var(--text-muted)] truncate">{t.items}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateTicketStatus(t.id, t.status === 'completed' ? 'pending' : 'completed')}
                      className={`h-10 px-4 rounded-full text-xs font-semibold shrink-0 transition ${
                        t.status === 'completed'
                          ? 'bg-[var(--success)]/15 text-[var(--success)]'
                          : 'bg-[var(--ink)] text-[var(--text-inverse)]'
                      }`}
                    >
                      {t.status === 'completed' ? 'Diantar' : 'Selesaikan'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* F&B & Spa Orders */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-6 shadow-[var(--shadow-soft)] space-y-4">
            <div className="flex items-center gap-2.5">
              <Utensils className="w-5 h-5 text-[var(--bronze)]" strokeWidth={1.5} />
              <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                Pesanan F&amp;B &amp; Spa Folio ({orders.length})
              </h3>
            </div>
            <div className="space-y-3 text-sm">
              {orders.length === 0 ? (
                <p className="text-[var(--text-muted)]">Belum ada pesanan kamar.</p>
              ) : (
                orders.map((o) => (
                  <div
                    key={o.id}
                    className="p-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)]"
                  >
                    <p className="font-semibold text-[var(--text)]">
                      {o.orderCode} · {o.type.toUpperCase()} · Kamar {o.roomNumber || '-'}
                    </p>
                    <p className="text-[var(--text-muted)]">Status: {o.status} (Tagihan Folio)</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Guest Bookings */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-md)] p-6 shadow-[var(--shadow-soft)] space-y-4">
            <div className="flex items-center gap-2.5">
              <CalendarCheck className="w-5 h-5 text-[var(--bronze)]" strokeWidth={1.5} />
              <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                Reservasi Kamar ({bookings.length})
              </h3>
            </div>
            <div className="space-y-3 text-sm">
              {bookings.length === 0 ? (
                <p className="text-[var(--text-muted)]">Belum ada reservasi masuk.</p>
              ) : (
                bookings.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)]"
                  >
                    <p className="font-semibold text-[var(--text)]">
                      {b.bookingCode} · {b.guestName}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {b.roomType} · Status: {b.status}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
