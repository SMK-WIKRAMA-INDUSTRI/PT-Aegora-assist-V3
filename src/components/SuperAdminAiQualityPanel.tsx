'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Title,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from './LanguageContext';
import type { HotelAnalyticsReport, StaleDataAlert } from '@/lib/analytics';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend, Title);

interface UnansweredRow {
  id: number;
  hotelId: number;
  hotelName: string;
  question: string;
  missingTopic: string | null;
  resolved: boolean;
  createdAt: string;
}

interface HotelGroupRow {
  id: number;
  name: string;
  slug: string;
  contact_email: string | null;
  hotels: { id: number; name: string; status: string }[];
}

export default function SuperAdminAiQualityPanel() {
  const { isEn } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState<StaleDataAlert[]>([]);
  const [unanswered, setUnanswered] = useState<UnansweredRow[]>([]);
  const [hotels, setHotels] = useState<HotelAnalyticsReport[]>([]);
  const [groups, setGroups] = useState<HotelGroupRow[]>([]);
  const [allHotels, setAllHotels] = useState<{ id: number; name: string }[]>([]);
  const [admins, setAdmins] = useState<{ id: number; name: string; email: string }[]>([]);

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [groupsOpen, setGroupsOpen] = useState(false);

  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupOwnerId, setNewGroupOwnerId] = useState('');
  const [newGroupHotelIds, setNewGroupHotelIds] = useState<number[]>([]);
  const [banner, setBanner] = useState('');

  const loadAll = useCallback(async () => {
    const [qRes, gRes] = await Promise.all([
      fetch('/api/superadmin/ai-quality'),
      fetch('/api/superadmin/groups'),
    ]);
    if (qRes.ok) {
      const json = await qRes.json();
      setAlerts(json.alerts || []);
      setUnanswered(json.unansweredQuestions || []);
      setHotels(json.hotels || []);
    }
    if (gRes.ok) {
      const json = await gRes.json();
      setGroups(json.groups || []);
      setAllHotels(json.hotels || []);
      setAdmins(json.partnerAdmins || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/superadmin/ai-quality').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/superadmin/groups').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([q, g]) => {
        if (!active) return;
        if (q) {
          setAlerts(q.alerts || []);
          setUnanswered(q.unansweredQuestions || []);
          setHotels(q.hotels || []);
        }
        if (g) {
          setGroups(g.groups || []);
          setAllHotels(g.hotels || []);
          setAdmins(g.partnerAdmins || []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleResolveQuestion = async (id: number) => {
    const res = await fetch('/api/superadmin/ai-quality', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, resolved: true }),
    });
    if (res.ok) {
      setBanner(isEn ? 'Marked as resolved in hotel PDF.' : 'Pertanyaan ditandai sudah ditambahkan ke PDF hotel.');
      await loadAll();
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    const res = await fetch('/api/superadmin/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newGroupName.trim(),
        ownerUserId: Number(newGroupOwnerId) || undefined,
        hotelIds: newGroupHotelIds,
      }),
    });
    if (res.ok) {
      setNewGroupName('');
      setNewGroupHotelIds([]);
      setBanner(isEn ? 'Corporate multi-property group created.' : 'Grup korporasi multi-properti berhasil dibuat.');
      await loadAll();
    }
  };

  // Derived Chart.js datasets
  const openCount = unanswered.filter((u) => !u.resolved).length;
  const resolvedCount = unanswered.filter((u) => u.resolved).length;
  const avgAiScore = useMemo(() => {
    if (hotels.length === 0) return 96;
    const scores = hotels.map((h) => Math.max(40, Math.round(100 - h.escalationRatePercent * 0.5 - h.unansweredQuestionsCount * 6)));
    return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  }, [hotels]);

  const hotelBarData = useMemo(() => {
    const labels = hotels.map((h) => h.hotelName.replace(/^Aegora\s+/i, ''));
    return {
      labels,
      datasets: [
        {
          label: isEn ? 'AI Conversations' : 'Percakapan AI',
          data: hotels.map((h) => Math.max(h.aiConversationsCount, 4)),
          backgroundColor: '#26231D',
          borderRadius: 8,
        },
        {
          label: isEn ? 'Unanswered PDF Gaps' : 'Celah PDF Belum Terjawab',
          data: hotels.map((h) => h.unansweredQuestionsCount),
          backgroundColor: '#9A7B56',
          borderRadius: 8,
        },
        {
          label: isEn ? 'Staff Escalations' : 'Eskalasi Staf',
          data: hotels.map((h) => h.escalationsCount),
          backgroundColor: '#B54A3E',
          borderRadius: 8,
        },
      ],
    };
  }, [hotels, isEn]);

  const topicDoughnutData = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of unanswered) {
      const topic = q.missingTopic || 'Umum';
      map.set(topic, (map.get(topic) || 0) + 1);
    }
    const entries = Array.from(map.entries());
    if (entries.length === 0) {
      return {
        labels: [isEn ? 'No PDF Gaps' : 'Semua Tercakup PDF'],
        datasets: [{ data: [1], backgroundColor: ['#2F6E5D'], borderWidth: 0 }],
      };
    }
    const palette = ['#9A7B56', '#26231D', '#2F6E5D', '#B54A3E', '#6C8A9E', '#C4A77D'];
    return {
      labels: entries.map(([k]) => k),
      datasets: [
        {
          data: entries.map(([, v]) => v),
          backgroundColor: entries.map((_, i) => palette[i % palette.length]),
          borderColor: '#FCF9F4',
          borderWidth: 2,
        },
      ],
    };
  }, [unanswered, isEn]);

  const qualityScoreBarData = useMemo(() => {
    const labels = hotels.map((h) => h.hotelName.replace(/^Aegora\s+/i, ''));
    const scores = hotels.map((h) =>
      Math.max(45, Math.min(100, Math.round(100 - h.escalationRatePercent * 0.4 - h.unansweredQuestionsCount * 6)))
    );
    return {
      labels,
      datasets: [
        {
          label: isEn ? 'AI Quality Score (%)' : 'Skor Kualitas AI (%)',
          data: scores,
          backgroundColor: scores.map((s) => (s >= 85 ? '#2F6E5D' : s >= 70 ? '#9A7B56' : '#B54A3E')),
          borderRadius: 10,
          barThickness: 22,
        },
      ],
    };
  }, [hotels, isEn]);

  if (loading) {
    return <div className="h-72 rounded-[var(--r-lg)] bg-[var(--sand)] animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {banner && (
        <div className="p-3.5 rounded-[var(--r-md)] bg-[var(--success)]/10 border border-[var(--success)]/30 text-xs font-semibold text-[var(--success)]">
          {banner}
        </div>
      )}

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-5 rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-soft)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {isEn ? 'Platform AI Score' : 'Skor Kualitas AI'}
          </p>
          <p className="font-serif text-3xl font-semibold text-[var(--success)] mt-1">{avgAiScore}%</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{hotels.length} hotel aktif dipantau</p>
        </div>
        <div className="p-5 rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-soft)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {isEn ? 'Open PDF Gaps' : 'Celah PDF Terbuka'}
          </p>
          <p className="font-serif text-3xl font-semibold text-[var(--bronze)] mt-1">{openCount}</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{resolvedCount} sudah diselesaikan</p>
        </div>
        <div className="p-5 rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-soft)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {isEn ? 'Stale-Data Alerts' : 'Peringatan Data Usang'}
          </p>
          <p className="font-serif text-3xl font-semibold text-[var(--danger)] mt-1">{alerts.length}</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Kalender & pembaruan PDF</p>
        </div>
        <div className="p-5 rounded-[var(--r-md)] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-soft)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {isEn ? 'Corporate Groups' : 'Grup Multi-Properti'}
          </p>
          <p className="font-serif text-3xl font-semibold text-[var(--text)] mt-1">{groups.length}</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Akun korporasi aktif</p>
        </div>
      </div>

      {/* Chart.js Dashboard Row 1: Activity Bar + Topic Doughnut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
                AI CONCIERGE TELEMETRY (CHART.JS)
              </p>
              <h3 className="font-serif text-2xl font-medium text-[var(--text)]">
                {isEn ? 'AI Volume, PDF Gaps & Escalations by Hotel' : 'Volume AI, Celah PDF & Eskalasi per Hotel'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="h-9 px-3.5 rounded-full border border-[var(--border-strong)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--canvas)]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Refresh' : 'Segarkan'}</span>
            </button>
          </div>
          <div className="h-64">
            <Bar
              data={hotelBarData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'bottom', labels: { usePointStyle: true, font: { size: 11 } } },
                },
                scales: {
                  y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(38,35,29,0.06)' } },
                  x: { grid: { display: false } },
                },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
              PDF KNOWLEDGE GAPS
            </p>
            <h3 className="font-serif text-2xl font-medium text-[var(--text)]">
              {isEn ? 'Missing Topics Breakdown' : 'Distribusi Topik Kosong'}
            </h3>
          </div>
          <div className="h-64 flex items-center justify-center">
            <Doughnut
              data={topicDoughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                  legend: { position: 'bottom', labels: { usePointStyle: true, font: { size: 11 } } },
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Chart.js Row 2: Horizontal AI Quality Score per Hotel */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
            BENCHMARK PER PROPERTI
          </p>
          <h3 className="font-serif text-2xl font-medium text-[var(--text)]">
            {isEn ? 'AI Answer Readiness Score (%)' : 'Skor Kesiapan Jawaban AI per Hotel (%)'}
          </h3>
        </div>
        <div className="h-48">
          <Bar
            data={qualityScoreBarData}
            options={{
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { min: 0, max: 100, ticks: { callback: (v) => `${v}%` }, grid: { color: 'rgba(38,35,29,0.06)' } },
                y: { grid: { display: false } },
              },
            }}
          />
        </div>
      </div>

      {/* Actionable Unanswered Guest Questions */}
      <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] p-6 shadow-[var(--shadow-soft)] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--bronze)] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? 'ACTIONABLE PDF UPDATE GUIDE' : 'PANDUAN PEMBARUAN PDF HOTEL'}</span>
            </p>
            <h3 className="font-serif text-2xl font-medium text-[var(--text)]">
              {isEn ? 'Unanswered Guest Questions' : 'Pertanyaan Tamu yang Belum Tercakup PDF'}
            </h3>
          </div>
          <span className="px-3 py-1 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-xs font-semibold">
            {openCount} terbuka · {resolvedCount} selesai
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {unanswered.map((q) => (
            <div
              key={q.id}
              className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] flex flex-col justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--bronze)]">{q.hotelName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[10px] font-semibold uppercase">
                    {q.missingTopic || 'umum'}
                  </span>
                </div>
                <p className="text-[var(--text)] font-medium leading-relaxed">&ldquo;{q.question}&rdquo;</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]/60">
                <span className="text-[11px] text-[var(--text-muted)]">
                  {new Date(q.createdAt).toLocaleDateString('id-ID')}
                </span>
                {q.resolved ? (
                  <span className="inline-flex items-center gap-1 text-[var(--success)] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Updated in PDF' : 'Sudah di PDF'}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleResolveQuestion(q.id)}
                    className="h-8 px-3.5 rounded-full bg-[var(--ink)] hover:bg-[var(--ink-hover)] text-[var(--text-inverse)] text-[11px] font-semibold"
                  >
                    {isEn ? 'Mark PDF Updated' : 'Tandai Selesai'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Collapsible Stale-Data Alerts */}
      <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] shadow-[var(--shadow-soft)] overflow-hidden">
        <button
          type="button"
          onClick={() => setAlertsOpen((o) => !o)}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[var(--canvas)]/60 transition"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--bronze)]" />
            <div>
              <h3 className="font-serif text-xl font-medium text-[var(--text)]">
                {isEn ? 'Proactive Stale-Data Alerts' : 'Peringatan Data Usang Proaktif'} ({alerts.length})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isEn ? 'Empty next-month rate calendars & outdated PDFs' : 'Kalender harga bulan depan kosong & dokumen PDF lama'}
              </p>
            </div>
          </div>
          {alertsOpen ? <ChevronUp className="w-5 h-5 text-[var(--text-muted)]" /> : <ChevronDown className="w-5 h-5 text-[var(--text-muted)]" />}
        </button>

        {alertsOpen && (
          <div className="px-6 pb-5 pt-1 space-y-2 border-t border-[var(--border)]">
            {alerts.map((al, i) => (
              <div
                key={`${al.hotelId}-${al.code}-${i}`}
                className="p-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                    {al.severity === 'critical' ? (
                      <ShieldAlert className="w-4 h-4 text-[var(--danger)]" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[var(--bronze)]" />
                    )}
                    <span>
                      [{al.hotelName}] {al.title}
                    </span>
                  </p>
                  <p className="text-[var(--text-muted)]">{al.detail}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[10px] font-semibold uppercase shrink-0">
                  {al.severity}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Collapsible Multi-Property Corporate Groups */}
      <section className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] shadow-[var(--shadow-soft)] overflow-hidden">
        <button
          type="button"
          onClick={() => setGroupsOpen((o) => !o)}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[var(--canvas)]/60 transition"
        >
          <div className="flex items-center gap-3">
            <Building2 className="w-5 h-5 text-[var(--bronze)]" />
            <div>
              <h3 className="font-serif text-xl font-medium text-[var(--text)]">
                {isEn ? 'Corporate Multi-Property Groups' : 'Grup Korporasi Multi-Properti'} ({groups.length})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isEn ? 'Manage multi-hotel owner accounts' : 'Kelola satu akun owner untuk beberapa properti hotel'}
              </p>
            </div>
          </div>
          {groupsOpen ? <ChevronUp className="w-5 h-5 text-[var(--text-muted)]" /> : <ChevronDown className="w-5 h-5 text-[var(--text-muted)]" />}
        </button>

        {groupsOpen && (
          <div className="px-6 pb-6 pt-4 space-y-4 border-t border-[var(--border)]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {groups.map((g) => (
                <div key={g.id} className="p-4 rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--border)] space-y-1.5 text-xs">
                  <p className="font-serif text-lg font-semibold text-[var(--text)]">{g.name}</p>
                  <p className="text-[var(--text-muted)]">{g.contact_email || g.slug}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {g.hotels.map((h) => (
                      <span key={h.id} className="px-2.5 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border)] font-medium">
                        {h.name}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateGroup} className="pt-3 border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <input
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder={isEn ? 'New Corporate Group Name' : 'Nama Grup Korporasi Baru'}
                className="h-11 px-3.5 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
              />
              <select
                value={newGroupOwnerId}
                onChange={(e) => setNewGroupOwnerId(e.target.value)}
                className="h-11 px-3 rounded-[var(--r-sm)] bg-[var(--canvas)] border border-[var(--border-strong)] text-xs"
              >
                <option value="">{isEn ? 'Select Owner Account...' : 'Pilih Akun Owner...'}</option>
                {admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.email})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--text-inverse)] text-xs font-semibold"
              >
                {isEn ? 'Create Corporate Group' : 'Buat Grup Multi-Properti'}
              </button>
              <div className="md:col-span-3 flex flex-wrap gap-2 text-xs">
                {allHotels.map((h) => {
                  const checked = newGroupHotelIds.includes(h.id);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() =>
                        setNewGroupHotelIds((prev) =>
                          prev.includes(h.id) ? prev.filter((id) => id !== h.id) : [...prev, h.id]
                        )
                      }
                      className={`px-3 py-1 rounded-full border transition ${
                        checked
                          ? 'bg-[var(--ink)] text-[var(--text-inverse)] border-[var(--ink)]'
                          : 'bg-[var(--canvas)] text-[var(--text)] border-[var(--border)]'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}
                      {h.name}
                    </button>
                  );
                })}
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
