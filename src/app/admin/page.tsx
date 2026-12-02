'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Bell, CalendarCheck, LogOut, Utensils } from 'lucide-react';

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
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [escalations, setEscalations] = useState<Escalation[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [aiPersona, setAiPersona] = useState('jakarta_business');
  const [msg, setMsg] = useState('');

  const loadData = async () => {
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
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updatePersona = async (nextPersona: string) => {
    setAiPersona(nextPersona);
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_persona', aiPersona: nextPersona }),
    });
    setMsg('Gaya bahasa AI Concierge berhasil diperbarui.');
  };

  const updateTicket = async (id: number, status: string) => {
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_ticket', id, status }),
    });
    loadData();
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF5E8] text-xs font-semibold text-[#571724]">
        Memuat Dashboard Operasional...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF5E8] flex flex-col">
      <header className="bg-[#3B0A14] text-white px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="font-serif text-lg font-bold">Aegora Hotel Operations &amp; AI Control</h1>
          <p className="text-[11px] text-amber-200/80">Dashboard Staf, Housekeeping, Eskalasi &amp; Pengaturan Gaya Bahasa AI</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/" className="text-xs px-3 py-1.5 rounded-xl bg-[#571724] hover:bg-[#6E1C2E]">
            Landing Page
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl bg-rose-900/60 hover:bg-rose-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {msg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl p-3">{msg}</div>
        )}

        {/* Persona Config */}
        <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-6 space-y-4">
          <h2 className="font-serif text-lg font-bold text-[#3B121C]">Pengaturan Gaya Bahasa (AI Persona)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[
              { key: 'jakarta_business', title: 'Jakarta Business Luxury', desc: 'Profesional, efisien, formal hangat.' },
              { key: 'bali_resort', title: 'Bali Boutique Resort', desc: 'Santai, ramah, hangat ("Halo Kak...").' },
              { key: 'luxury_heritage', title: 'Luxury Heritage', desc: 'Anggun, berkelas, tata krama nusantara.' },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => updatePersona(p.key)}
                className={`p-4 rounded-2xl border text-left transition ${
                  aiPersona === p.key
                    ? 'bg-[#571724] text-white border-[#571724]'
                    : 'bg-[#FAF5E8] border-[#DFCFA8] text-stone-800 hover:bg-[#F3EAD7]'
                }`}
              >
                <p className="font-bold">{p.title}</p>
                <p className={`text-[11px] mt-1 ${aiPersona === p.key ? 'text-amber-200' : 'text-stone-500'}`}>
                  {p.desc}
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Housekeeping Tickets */}
          <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#571724]" />
              <h3 className="font-serif text-base font-bold text-[#3B121C]">Tiket Housekeeping ({tickets.length})</h3>
            </div>
            <div className="space-y-2.5 text-xs">
              {tickets.length === 0 ? (
                <p className="text-stone-500">Belum ada tiket housekeeping.</p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="p-3 rounded-2xl bg-[#FAF5E8] border border-[#E5DAC4] flex justify-between gap-3">
                    <div>
                      <p className="font-bold text-[#3B121C]">
                        {t.ticketCode} • Kamar {t.roomNumber || '-'}
                      </p>
                      <p className="text-stone-600">{t.items}</p>
                    </div>
                    <select
                      value={t.status}
                      onChange={(e) => updateTicket(t.id, e.target.value)}
                      className="px-2 py-1 rounded-lg border border-[#DFCFA8] bg-white text-[11px] h-fit"
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">Diproses</option>
                      <option value="completed">Selesai</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Urgent Escalations */}
          <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-700" />
              <h3 className="font-serif text-base font-bold text-[#3B121C]">
                Eskalasi Komplain &amp; Darurat ({escalations.length})
              </h3>
            </div>
            <div className="space-y-2.5 text-xs">
              {escalations.length === 0 ? (
                <p className="text-stone-500">Belum ada eskalasi komplain.</p>
              ) : (
                escalations.map((e) => (
                  <div key={e.id} className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                    <p className="font-bold text-rose-900">
                      Kamar {e.roomNumber || '-'} • Prioritas: {e.priority}
                    </p>
                    <p className="text-rose-800 mt-0.5">{e.guestMessage}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Room Orders */}
          <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Utensils className="w-5 h-5 text-[#571724]" />
              <h3 className="font-serif text-base font-bold text-[#3B121C]">Pesanan F&amp;B &amp; Spa ({orders.length})</h3>
            </div>
            <div className="space-y-2.5 text-xs">
              {orders.length === 0 ? (
                <p className="text-stone-500">Belum ada pesanan kamar.</p>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="p-3 rounded-2xl bg-[#FAF5E8] border border-[#E5DAC4]">
                    <p className="font-bold text-[#3B121C]">
                      {o.orderCode} • {o.type.toUpperCase()} • Kamar {o.roomNumber || '-'}
                    </p>
                    <p className="text-emerald-700 text-[11px]">Billed to Folio • Status: {o.status}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Guest Bookings */}
          <div className="bg-[#FBF8F1] border border-[#E5DAC4] rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-[#571724]" />
              <h3 className="font-serif text-base font-bold text-[#3B121C]">Reservasi Kamar ({bookings.length})</h3>
            </div>
            <div className="space-y-2.5 text-xs">
              {bookings.length === 0 ? (
                <p className="text-stone-500">Belum ada reservasi masuk.</p>
              ) : (
                bookings.map((b) => (
                  <div key={b.id} className="p-3 rounded-2xl bg-[#FAF5E8] border border-[#E5DAC4]">
                    <p className="font-bold text-[#3B121C]">
                      {b.bookingCode} • {b.guestName}
                    </p>
                    <p className="text-stone-600">
                      {b.roomType} • Status: {b.status}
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
