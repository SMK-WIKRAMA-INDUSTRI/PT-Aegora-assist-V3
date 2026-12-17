import { getSupabaseAdmin } from './supabase';

export interface StaleDataAlert {
  code: 'empty_next_month_rates' | 'missing_approved_pdf' | 'outdated_pdf' | 'unanswered_pdf_questions';
  severity: 'critical' | 'warning' | 'info';
  hotelId: number;
  hotelName: string;
  title: string;
  detail: string;
  recommendedAction: string;
}

export interface HotelAnalyticsReport {
  hotelId: number;
  hotelName: string;
  occupancyRatePercent: number;
  bookedRoomNights30d: number;
  totalRoomCapacityNights30d: number;
  grossRevenue: number;
  netHotelPayout: number;
  aegoraCommission: number;
  paidBookingsCount: number;
  totalBookingsCount: number;
  aiConversationsCount: number;
  inStayConversationsCount: number;
  escalationsCount: number;
  escalationRatePercent: number;
  averageRating: number | null;
  reviewCount: number;
  unansweredQuestionsCount: number;
  unansweredQuestions: {
    id: number;
    question: string;
    missingTopic: string | null;
    resolved: boolean;
    createdAt: string;
  }[];
  alerts: StaleDataAlert[];
}

function addDaysIso(base: Date, days: number): string {
  const d = new Date(base.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function computeHotelAnalytics(hotelId: number): Promise<HotelAnalyticsReport | null> {
  const supabase = getSupabaseAdmin();
  const { data: hotel } = await supabase
    .from('hotels')
    .select('id, name, slug, status')
    .eq('id', hotelId)
    .maybeSingle();

  if (!hotel) return null;

  const now = new Date();
  const todayYmd = now.toISOString().slice(0, 10);
  const window30End = addDaysIso(now, 30);

  // Next calendar month bounds
  const nextMonthStartDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const nextMonthEndDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 0));
  const nextMonthStart = nextMonthStartDate.toISOString().slice(0, 10);
  const nextMonthEnd = nextMonthEndDate.toISOString().slice(0, 10);

  const [
    roomsRes,
    bookingsRes,
    paymentsRes,
    convsRes,
    escalationsRes,
    tasksCompRes,
    reviewsRes,
    nextMonthRatesRes,
    docsRes,
    qualityRes,
  ] = await Promise.all([
    supabase.from('rooms').select('id, total_units').eq('hotel_id', hotelId).eq('is_available', true),
    supabase
      .from('guest_bookings')
      .select('id, check_in_date, check_out_date, status, total_amount')
      .eq('hotel_id', hotelId),
    supabase
      .from('payments')
      .select('gross_amount, hotel_share, aegora_commission, status')
      .eq('hotel_id', hotelId),
    supabase
      .from('conversations')
      .select('id, booking_id')
      .eq('hotel_id', hotelId),
    supabase
      .from('urgent_escalations')
      .select('id')
      .eq('hotel_id', hotelId),
    supabase
      .from('tasks')
      .select('id')
      .eq('hotel_id', hotelId)
      .eq('department', 'complaints'),
    supabase.from('reviews').select('rating').eq('hotel_id', hotelId),
    supabase
      .from('room_rates')
      .select('id')
      .eq('hotel_id', hotelId)
      .gte('date', nextMonthStart)
      .lte('date', nextMonthEnd)
      .limit(1),
    supabase
      .from('hotel_documents')
      .select('id, file_name, updated_at, approved_at, status, is_live')
      .eq('hotel_id', hotelId)
      .eq('status', 'approved')
      .eq('is_live', true)
      .order('updated_at', { ascending: false })
      .limit(1),
    supabase
      .from('ai_quality_events')
      .select('id, question, missing_topic, resolved, created_at')
      .eq('hotel_id', hotelId)
      .eq('event_type', 'unanswered_pdf')
      .order('created_at', { ascending: false })
      .limit(25),
  ]);

  const totalUnits = (roomsRes.data || []).reduce((sum, r) => sum + (Number(r.total_units) || 0), 0);
  const totalRoomCapacityNights30d = Math.max(1, totalUnits * 30);

  const activeBookings = (bookingsRes.data || []).filter((b) =>
    ['confirmed', 'checked_in', 'completed', 'checked_out'].includes(b.status)
  );

  let bookedRoomNights30d = 0;
  for (const b of activeBookings) {
    const bIn = String(b.check_in_date).slice(0, 10);
    const bOut = String(b.check_out_date).slice(0, 10);
    const overlapStart = bIn > todayYmd ? bIn : todayYmd;
    const overlapEnd = bOut < window30End ? bOut : window30End;
    if (overlapEnd > overlapStart) {
      const diffMs = new Date(overlapEnd).getTime() - new Date(overlapStart).getTime();
      bookedRoomNights30d += Math.max(0, Math.round(diffMs / 86_400_000));
    }
  }

  const occupancyRatePercent = Math.min(
    100,
    Math.round((bookedRoomNights30d / totalRoomCapacityNights30d) * 1000) / 10
  );

  const settledPayments = (paymentsRes.data || []).filter((p) => p.status === 'paid' || p.status === 'settlement');
  const grossRevenue = settledPayments.reduce((s, p) => s + (Number(p.gross_amount) || 0), 0);
  const netHotelPayout = settledPayments.reduce((s, p) => s + (Number(p.hotel_share) || 0), 0);
  const aegoraCommission = settledPayments.reduce((s, p) => s + (Number(p.aegora_commission) || 0), 0);

  const aiConversationsCount = (convsRes.data || []).length;
  const inStayConversationsCount = (convsRes.data || []).filter((c) => Boolean(c.booking_id)).length;
  const escalationsCount = Math.max((escalationsRes.data || []).length, (tasksCompRes.data || []).length);
  const escalationRatePercent =
    aiConversationsCount > 0
      ? Math.min(100, Math.round((escalationsCount / aiConversationsCount) * 1000) / 10)
      : 0;

  const reviews = reviewsRes.data || [];
  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? Math.round((reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviewCount) * 10) / 10
      : null;

  const unanswered = (qualityRes.data || []).map((q) => ({
    id: q.id,
    question: q.question,
    missingTopic: q.missing_topic,
    resolved: Boolean(q.resolved),
    createdAt: q.created_at,
  }));
  const unresolvedCount = unanswered.filter((u) => !u.resolved).length;

  // Proactive Stale-Data Alerts
  const alerts: StaleDataAlert[] = [];

  if ((nextMonthRatesRes.data || []).length === 0) {
    alerts.push({
      code: 'empty_next_month_rates',
      severity: 'warning',
      hotelId: hotel.id,
      hotelName: hotel.name,
      title: `Empty Next-Month Rate Calendar (${nextMonthStart.slice(0, 7)})`,
      detail: `No room rate overrides or verified availability entries configured for ${nextMonthStart} to ${nextMonthEnd}.`,
      recommendedAction: 'Open Rooms & Rates Calendar to verify or populate next month pricing and availability.',
    });
  }

  const liveDoc = (docsRes.data || [])[0];
  if (!liveDoc) {
    alerts.push({
      code: 'missing_approved_pdf',
      severity: 'critical',
      hotelId: hotel.id,
      hotelName: hotel.name,
      title: 'Missing Approved Hotel Knowledge PDF',
      detail: 'No live approved PDF guide is indexed for the AI Concierge.',
      recommendedAction: 'Upload and approve an updated Hotel Information PDF in PDF Context.',
    });
  } else {
    const docTs = new Date(liveDoc.approved_at || liveDoc.updated_at).getTime();
    const ageDays = Math.floor((now.getTime() - docTs) / 86_400_000);
    if (ageDays > 90) {
      alerts.push({
        code: 'outdated_pdf',
        severity: 'warning',
        hotelId: hotel.id,
        hotelName: hotel.name,
        title: `Outdated Hotel PDF (${ageDays} days old)`,
        detail: `Live PDF "${liveDoc.file_name}" has not been refreshed in over 90 days.`,
        recommendedAction: 'Upload a fresh PDF guide with current seasonal rates, policies, and services.',
      });
    }
  }

  if (unresolvedCount > 0) {
    alerts.push({
      code: 'unanswered_pdf_questions',
      severity: 'info',
      hotelId: hotel.id,
      hotelName: hotel.name,
      title: `${unresolvedCount} Unanswered Guest Question(s) Missing From PDF`,
      detail: 'Guests asked hotel-specific questions not covered in the current live PDF guide.',
      recommendedAction: 'Review the unanswered topics below and add them to your next PDF update.',
    });
  }

  return {
    hotelId: hotel.id,
    hotelName: hotel.name,
    occupancyRatePercent,
    bookedRoomNights30d,
    totalRoomCapacityNights30d,
    grossRevenue,
    netHotelPayout,
    aegoraCommission,
    paidBookingsCount: settledPayments.length,
    totalBookingsCount: (bookingsRes.data || []).length,
    aiConversationsCount,
    inStayConversationsCount,
    escalationsCount,
    escalationRatePercent,
    averageRating,
    reviewCount,
    unansweredQuestionsCount: unresolvedCount,
    unansweredQuestions: unanswered,
    alerts,
  };
}

export async function computeSuperAdminAiQualityAndAlerts() {
  const supabase = getSupabaseAdmin();
  const { data: hotels } = await supabase
    .from('hotels')
    .select('id, name, slug, status')
    .eq('status', 'active')
    .order('id', { ascending: true });

  const reports = (
    await Promise.all((hotels || []).map((h) => computeHotelAnalytics(h.id)))
  ).filter((r): r is HotelAnalyticsReport => Boolean(r));

  const allAlerts = reports.flatMap((r) => r.alerts);
  const allUnanswered = reports.flatMap((r) =>
    r.unansweredQuestions.map((q) => ({
      ...q,
      hotelId: r.hotelId,
      hotelName: r.hotelName,
    }))
  );

  // Aggregate top missing topics across platform
  const topicCounts = new Map<string, { topic: string; count: number; hotelIds: Set<number> }>();
  for (const item of allUnanswered) {
    if (item.resolved) continue;
    const key = (item.missingTopic || 'unspecified').toLowerCase();
    const cur = topicCounts.get(key) || { topic: item.missingTopic || 'Other', count: 0, hotelIds: new Set<number>() };
    cur.count += 1;
    cur.hotelIds.add(item.hotelId);
    topicCounts.set(key, cur);
  }

  return {
    hotelCount: reports.length,
    totalUnansweredOpen: allUnanswered.filter((u) => !u.resolved).length,
    totalStaleAlerts: allAlerts.length,
    topMissingTopics: Array.from(topicCounts.values())
      .map((t) => ({ topic: t.topic, count: t.count, affectedHotels: t.hotelIds.size }))
      .sort((a, b) => b.count - a.count),
    hotels: reports,
    alerts: allAlerts,
    unansweredQuestions: allUnanswered,
  };
}
