'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  Copy,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Star,
} from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { formatIDR } from '@/lib/geo';
import type { HotelAnalyticsReport } from '@/lib/analytics';

interface ManagedProperty {
  id: number;
  name: string;
  slug: string;
  status: string;
  destinationName: string;
}

export function PropertyGroupSwitcher({ onSwitched }: { onSwitched?: () => void }) {
  const { isEn } = useLanguage();
  const [groupName, setGroupName] = useState<string | null>(null);
  const [properties, setProperties] = useState<ManagedProperty[]>([]);
  const [activeHotelId, setActiveHotelId] = useState<number>(0);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/partner/properties')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setGroupName(d.group?.name || null);
        setProperties(Array.isArray(d.properties) ? d.properties : []);
        setActiveHotelId(Number(d.activeHotelId || 0));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (properties.length <= 1) return null;

  const handleSwitch = async (nextId: number) => {
    if (!nextId || nextId === activeHotelId || switching) return;
    setSwitching(true);
    try {
      const res = await fetch('/api/partner/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hotelId: nextId }),
      });
      if (res.ok) {
        setActiveHotelId(nextId);
        onSwitched?.();
      }
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--canvas)] border border-[var(--border-strong)] text-xs">
      <Building2 className="w-3.5 h-3.5 text-[var(--bronze)] shrink-0" />
      {groupName && <span className="hidden md:inline font-semibold text-[var(--bronze)]">{groupName}:</span>}
      <select
        aria-label={isEn ? 'Switch property' : 'Ganti properti'}
        value={activeHotelId}
        disabled={switching}
        onChange={(e) => handleSwitch(Number(e.target.value))}
        className="bg-transparent font-semibold text-[var(--text)] focus:outline-none cursor-pointer"
      >
        {properties.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} ({p.destinationName})
          </option>
        ))}
      </select>
    </div>
  );
}

interface NotifLog {
  id: number;
  channel: string;
  recipient: string;
  department: string | null;
  title: string;
  status: string;
  created_at: string;
}

interface PmsConnectionRow {
  id: number;
  provider: string;
  property_external_id: string;
  api_endpoint: string | null;
  webhook_secret: string;
  sync_mode: string;
  is_active: boolean;
  last_synced_at: string | null;
}

interface PmsSyncLogRow {
  id: number;
  direction: string;
  channel_name: string;
  external_reservation_id: string | null;
  check_in_date: string | null;
  check_out_date: string | null;
  units_blocked: number;
  status: string;
  created_at: string;
}

export default function PartnerEcosystemPanel({ reloadKey = 0 }: { reloadKey?: number }) {
  const { isEn } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState('');
  const [report, setReport] = useState<HotelAnalyticsReport | null>(null);

  // Notifications
  const [notifWa, setNotifWa] = useState('');
  const [pushUrl, setPushUrl] = useState('');
  const [waPhoneId, setWaPhoneId] = useState('');
  const [notifLogs, setNotifLogs] = useState<NotifLog[]>([]);

  // PMS / Channel Manager
  const [pmsConn, setPmsConn] = useState<PmsConnectionRow | null>(null);
  const [pmsProvider, setPmsProvider] = useState('siteminder');
  const [pmsExternalId, setPmsExternalId] = useState('');
  const [pmsEndpoint, setPmsEndpoint] = useState('');
  const [pmsSyncMode, setPmsSyncMode] = useState('two_way');
  const [pmsLogs, setPmsLogs] = useState<PmsSyncLogRow[]>([]);
  const [busy, setBusy] = useState(false);

  const loadEcosystem = useCallback(async () => {
    const [anRes, notifRes, pmsRes] = await Promise.all([
      fetch('/api/partner/analytics'),
      fetch('/api/partner/notifications'),
      fetch('/api/partner/pms'),
    ]);

    if (anRes.ok) {
      const json = await anRes.json();
      setReport(json.report || null);
    }
    if (notifRes.ok) {
      const json = await notifRes.json();
      setNotifWa(json.config?.notificationWhatsapp || '');
      setPushUrl(json.config?.pushWebhookUrl || '');
      setWaPhoneId(json.config?.whatsappPhoneNumberId || '');
      setNotifLogs(Array.isArray(json.logs) ? json.logs : []);
    }
    if (pmsRes.ok) {
      const json = await pmsRes.json();
      setPmsConn(json.connection || null);
      if (json.connection) {
        setPmsProvider(json.connection.provider || 'siteminder');
        setPmsExternalId(json.connection.property_external_id || '');
        setPmsEndpoint(json.connection.api_endpoint || '');
        setPmsSyncMode(json.connection.sync_mode || 'two_way');
      }
      setPmsLogs(Array.isArray(json.logs) ? json.logs : []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/partner/analytics').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/partner/notifications').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/partner/pms').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([an, notif, pms]) => {
        if (!active) return;
        if (an) setReport(an.report || null);
        if (notif) {
          setNotifWa(notif.config?.notificationWhatsapp || '');
          setPushUrl(notif.config?.pushWebhookUrl || '');
          setWaPhoneId(notif.config?.whatsappPhoneNumberId || '');
          setNotifLogs(Array.isArray(notif.logs) ? notif.logs : []);
        }
        if (pms) {
          setPmsConn(pms.connection || null);
          if (pms.connection) {
            setPmsProvider(pms.connection.provider || 'siteminder');
            setPmsExternalId(pms.connection.property_external_id || '');
            setPmsEndpoint(pms.connection.api_endpoint || '');
            setPmsSyncMode(pms.connection.sync_mode || 'two_way');
          }
          setPmsLogs(Array.isArray(pms.logs) ? pms.logs : []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/partner/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notificationWhatsapp: notifWa,
          pushWebhookUrl: pushUrl,
          whatsappPhoneNumberId: waPhoneId,
        }),
      });
      if (res.ok) {
        setBanner(isEn ? 'Notification channels saved.' : 'Kanal notifikasi perangkat disimpan.');
        await loadEcosystem();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTestNotification = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/partner/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ department: 'housekeeping' }),
      });
      if (res.ok) {
        setBanner(isEn ? 'Test Push/WhatsApp task alert dispatched.' : 'Notifikasi uji Push/WhatsApp telah dikirim.');
        await loadEcosystem();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSavePms = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/partner/pms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: pmsProvider,
          propertyExternalId: pmsExternalId,
          apiEndpoint: pmsEndpoint,
          syncMode: pmsSyncMode,
        }),
      });
      if (res.ok) {
        setBanner(isEn ? 'PMS / Channel Manager connection saved.' : 'Koneksi PMS / Channel Manager disimpan.');
        await loadEcosystem();
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePmsAction = async (mode: 'outbound_push' | 'simulate_ota_block') => {
    setBusy(true);
    try {
      const res = await fetch('/api/partner/pms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, channelName: 'booking_com' }),
      });
      const json = await res.json();
      if (res.ok) {
        setBanner(
          mode === 'outbound_push'
            ? isEn
              ? `Pushed ${json.pushedRoomsCount} room inventory snapshots to PMS.`
              : `Berhasil mengirim snapshot ${json.pushedRoomsCount} tipe kamar ke PMS.`
            : isEn
              ? `Simulated Booking.com OTA block across ${json.nightsAffected} night(s) — double-booking protected.`
              : `Simulasi blok OTA Booking.com (${json.nightsAffected} malam) aktif — proteksi double-booking terjaga.`
        );
        await loadEcosystem();
      } else {
        setBanner(json.error || 'PMS sync warning.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-[var(--r-lg)] bg-[var(--sand)] animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {banner && (
        <div className="p-3.5 rounded-[var(--r-md)] bg-[var(--success)]/10 border border-[var(--success)]/30 text-xs font-semibold text-[var(--success)]">
          {banner}
        </div>
      )}

      {/* 1. Hotel Performance Report */}
      {report && (
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)] inline-flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{isEn ? 'HOTEL PERFORMANCE REPORT' : 'LAPORAN PERFORMA HOTEL'}</span>
              </p>
              <h2 className="font-serif text-2xl font-semibold text-[var(--text)]">{report.hotelName}</h2>
            </div>
            <button
              type="button"
              onClick={() => void loadEcosystem()}
              className="h-9 px-3.5 rounded-full border border-[var(--border-strong)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Refresh' : 'Segarkan'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)]">
              <p className="text-[11px] text-[var(--text-muted)]">{isEn ? '30d Occupancy' : 'Okupansi 30 Hari'}</p>
              <p className="font-serif text-2xl font-semibold text-[var(--text)]">{report.occupancyRatePercent}%</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {report.bookedRoomNights30d}/{report.totalRoomCapacityNights30d} room-nights
              </p>
            </div>
            <div className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)]">
              <p className="text-[11px] text-[var(--text-muted)]">{isEn ? 'Settled Revenue' : 'Pendapatan Lunas'}</p>
              <p className="font-serif text-2xl font-semibold text-[var(--text)]">{formatIDR(report.grossRevenue)}</p>
              <p className="text-[11px] text-[var(--success)]">Net: {formatIDR(report.netHotelPayout)}</p>
            </div>
            <div className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)]">
              <p className="text-[11px] text-[var(--text-muted)]">{isEn ? 'AI Conversations' : 'Percakapan AI'}</p>
              <p className="font-serif text-2xl font-semibold text-[var(--text)]">{report.aiConversationsCount}</p>
              <p className="text-[11px] text-[var(--text-muted)]">In-Stay: {report.inStayConversationsCount}</p>
            </div>
            <div className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)]">
              <p className="text-[11px] text-[var(--text-muted)]">{isEn ? 'Escalation Rate' : 'Rasio Eskalasi'}</p>
              <p className="font-serif text-2xl font-semibold text-[var(--text)]">{report.escalationRatePercent}%</p>
              <p className="text-[11px] text-[var(--text-muted)]">{report.escalationsCount} tickets</p>
            </div>
            <div className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)]">
              <p className="text-[11px] text-[var(--text-muted)]">{isEn ? 'Verified Rating' : 'Rating Terverifikasi'}</p>
              <p className="font-serif text-2xl font-semibold text-[var(--text)] inline-flex items-center gap-1">
                <Star className="w-4 h-4 text-[var(--bronze)] fill-current" />
                <span>{report.averageRating ? report.averageRating.toFixed(1) : '—'}</span>
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">{report.reviewCount} reviews</p>
            </div>
          </div>

          {/* Stale-Data & PDF Alerts */}
          <div className="space-y-2.5 pt-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
              {isEn ? 'Proactive Stale-Data & PDF Alerts' : 'Peringatan Proaktif Data & PDF'}
            </p>
            {report.alerts.length === 0 ? (
              <div className="p-3.5 rounded-[var(--r-sm)] bg-[var(--success)]/10 border border-[var(--success)]/25 text-xs text-[var(--success)] inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{isEn ? 'All calendars and hotel PDF guides are fresh.' : 'Kalender harga dan dokumen PDF hotel up-to-date.'}</span>
              </div>
            ) : (
              <div className="space-y-2">
                {report.alerts.map((al) => (
                  <div
                    key={al.code}
                    className={`p-3.5 rounded-[var(--r-sm)] border text-xs space-y-1 ${
                      al.severity === 'critical'
                        ? 'bg-[var(--danger)]/10 border-[var(--danger)]/30 text-[var(--danger)]'
                        : 'bg-[var(--bronze)]/10 border-[var(--bronze)]/30 text-[var(--text)]'
                    }`}
                  >
                    <p className="font-semibold flex items-center gap-1.5">
                      {al.severity === 'critical' ? <ShieldAlert className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4 text-[var(--bronze)]" />}
                      <span>{al.title}</span>
                    </p>
                    <p className="opacity-85">{al.detail}</p>
                    <p className="font-medium text-[var(--bronze)]">{al.recommendedAction}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Omnichannel Push & WhatsApp Device Notifications */}
      <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)] inline-flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5" />
              <span>{isEn ? 'OMNICHANNEL ALERTS & WHATSAPP CONCIERGE' : 'NOTIFIKASI PERANGKAT & WHATSAPP CONCIERGE'}</span>
            </p>
            <h3 className="font-serif text-2xl font-medium text-[var(--text)]">
              {isEn ? 'Push & WhatsApp Task Notifications' : 'Notifikasi Push & WhatsApp Tugas Baru'}
            </h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleTestNotification}
            className="h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isEn ? 'Send Test Alert' : 'Kirim Uji Notifikasi'}</span>
          </button>
        </div>

        <form onSubmit={handleSaveNotifications} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={notifWa}
            onChange={(e) => setNotifWa(e.target.value)}
            placeholder={isEn ? 'Duty WhatsApp (+62812...)' : 'WhatsApp Staf (+62812...)'}
            className="h-11 px-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
          />
          <input
            value={pushUrl}
            onChange={(e) => setPushUrl(e.target.value)}
            placeholder="Push Webhook URL (https://...)"
            className="h-11 px-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
          />
          <div className="flex gap-2">
            <input
              value={waPhoneId}
              onChange={(e) => setWaPhoneId(e.target.value)}
              placeholder="Meta WA Phone Number ID"
              className="flex-1 h-11 px-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-11 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold shrink-0"
            >
              {isEn ? 'Save' : 'Simpan'}
            </button>
          </div>
        </form>

        {notifLogs.length > 0 && (
          <div className="space-y-1.5 max-h-44 overflow-y-auto pt-2 border-t border-[var(--border)]">
            {notifLogs.slice(0, 8).map((l) => (
              <div key={l.id} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[var(--border)]/50">
                <span className="truncate">
                  <strong className="uppercase text-[var(--bronze)]">[{l.channel}]</strong> {l.title} → {l.recipient}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-[10px] font-semibold uppercase shrink-0">
                  {l.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. PMS / Channel Manager Anti-Double-Booking Sync */}
      <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>PMS / CHANNEL MANAGER API</span>
            </p>
            <h3 className="font-serif text-2xl font-medium text-[var(--text)]">
              {isEn ? 'OTA Double-Booking Protection' : 'Sinkronisasi PMS & Proteksi Double-Booking OTA'}
            </h3>
          </div>
          {pmsConn && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handlePmsAction('outbound_push')}
                className="h-9 px-3.5 rounded-full border border-[var(--border-strong)] text-xs font-semibold"
              >
                {isEn ? 'Push Availability' : 'Kirim Inventori'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handlePmsAction('simulate_ota_block')}
                className="h-9 px-3.5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
              >
                {isEn ? 'Simulate Booking.com Block' : 'Simulasi Blok OTA'}
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSavePms} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select
            value={pmsProvider}
            onChange={(e) => setPmsProvider(e.target.value)}
            className="h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
          >
            <option value="siteminder">SiteMinder</option>
            <option value="cloudbeds">Cloudbeds</option>
            <option value="mews">Mews</option>
            <option value="channex">Channex</option>
            <option value="custom_ical">Custom iCal / Webhook</option>
          </select>
          <input
            value={pmsExternalId}
            onChange={(e) => setPmsExternalId(e.target.value)}
            placeholder="External Property ID"
            required
            className="h-11 px-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
          />
          <input
            value={pmsEndpoint}
            onChange={(e) => setPmsEndpoint(e.target.value)}
            placeholder="Outbound PMS API URL (optional)"
            className="h-11 px-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
          />
          <button
            type="submit"
            disabled={busy}
            className="h-11 px-4 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
          >
            {isEn ? 'Save PMS Connection' : 'Simpan Koneksi PMS'}
          </button>
        </form>

        {pmsConn && (
          <div className="p-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-[var(--text)]">
                Inbound Webhook: <code className="font-mono">POST /api/webhooks/pms</code>
              </p>
              <p className="text-[var(--text-muted)] font-mono text-[11px]">
                Header <code>x-pms-webhook-secret</code>: {pmsConn.webhook_secret}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(pmsConn.webhook_secret).catch(() => {})}
              className="h-8 px-3 rounded-full border border-[var(--border-strong)] text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <Copy className="w-3 h-3" />
              <span>Copy Secret</span>
            </button>
          </div>
        )}

        {pmsLogs.length > 0 && (
          <div className="space-y-1.5 max-h-44 overflow-y-auto pt-2 border-t border-[var(--border)]">
            {pmsLogs.slice(0, 8).map((l) => (
              <div key={l.id} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[var(--border)]/50">
                <span>
                  <strong className="uppercase text-[var(--bronze)]">[{l.channel_name}]</strong> {l.direction} ·{' '}
                  {l.external_reservation_id || '-'} ({l.check_in_date || 'all'} → {l.check_out_date || 'all'})
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                    l.status === 'conflict_prevented'
                      ? 'bg-[var(--danger)]/15 text-[var(--danger)]'
                      : 'bg-[var(--success)]/15 text-[var(--success)]'
                  }`}
                >
                  {l.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
