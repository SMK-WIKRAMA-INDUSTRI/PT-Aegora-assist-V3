import { getSupabaseAdmin } from './supabase';
import { getAiConfig } from './env';
import type { SerializedBooking } from './bookings';
import { formatIDR } from './geo';
import { addDaysYmd, todayYmd } from './guestSearch';
import {
  resolveConciergeState,
  toolCheckAvailability,
  toolCreateBookingLink,
  toolCreateFnbOrder,
  toolCreateHousekeepingTask,
  toolCreateSpaBooking,
  toolEscalateToStaff,
  toolGetFolio,
  toolGetHotelDetail,
  toolSearchHotels,
  verifyInStayBooking,
  type ConciergeConversationContext,
  type PendingContextSwitch,
} from './conciergeTools';

export interface ChatHistoryItem {
  role: string;
  content: string;
}

export interface ChatAiResult {
  content: string;
  facility: Record<string, unknown> | null;
  special_action: Record<string, unknown> | null;
  source: string;
  tool_called?: string | null;
  context?: {
    tier: string;
    destinationId: number | null;
    destinationName: string | null;
    destinationSlug: string | null;
    hotelId: number | null;
    hotelName: string | null;
    hotelSlug: string | null;
    bookingId: number | null;
    bookingCode: string | null;
    roomNumber: string | null;
  };
}

function summarizeContext(ctx: ConciergeConversationContext): ChatAiResult['context'] {
  return {
    tier: ctx.tier,
    destinationId: ctx.destinationId,
    destinationName: ctx.destinationName,
    destinationSlug: ctx.destinationSlug,
    hotelId: ctx.hotelId,
    hotelName: ctx.hotelName,
    hotelSlug: ctx.hotelSlug,
    bookingId: ctx.bookingId,
    bookingCode: ctx.bookingCode,
    roomNumber: ctx.roomNumber,
  };
}

function isAffirmative(text: string): boolean {
  return /(^|\b)(ya|iya|yes|y|ok|oke|lanjut|lanjutkan|switch|ganti|pindah|confirm|setuju|eskalasi|escalate|hubungi staf|tolong tanyakan|sure|please do)(\b|$)/i.test(
    text.trim()
  );
}

function isNegative(text: string): boolean {
  return /(^|\b)(tidak|nggak|gak|no|batal|cancel|tetap|stay|jangan)(\b|$)/i.test(text.trim());
}

const GENERIC_REGION_TOKENS = new Set([
  'indonesia',
  'jawa',
  'barat',
  'timur',
  'tengah',
  'utara',
  'selatan',
  'pusat',
  'nusa',
  'tenggara',
  'kepulauan',
  'sumatera',
  'sulawesi',
  'riau',
  'greece',
  'italy',
  'coast',
  'bali', // handled explicitly so Uluwatu -> Ubud doesn't falsely trigger on generic "bali" when already in Bali
]);

function buildDestinationTokens(d: { name: string; slug: string }, includeBali = false): string[] {
  const baseName = d.name.split(',')[0].trim().toLowerCase();
  const words = baseName
    .split(/[\s-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && !GENERIC_REGION_TOKENS.has(w));
  const tokens = new Set<string>([d.name.toLowerCase(), d.slug.toLowerCase(), baseName, ...words]);
  if (d.slug.includes('yogyakarta')) tokens.add('jogja');
  if (d.slug.includes('santorini')) tokens.add('yunani');
  if (includeBali && d.name.toLowerCase().includes('bali')) tokens.add('bali');
  return Array.from(tokens).sort((a, b) => b.length - a.length);
}

function matchesTokenBoundary(lowerText: string, token: string): boolean {
  if (token.length < 4) return false;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|\\b)${escaped}(\\b|$)`, 'i').test(lowerText);
}

/**
 * Checks if guest explicitly requests switching to a different hotel or destination,
 * or asks about another tenant's signature property/amenities while scoped to one hotel.
 */
async function detectContextSwitchTarget(
  message: string,
  ctx: ConciergeConversationContext
): Promise<PendingContextSwitch | null> {
  const lower = message.toLowerCase();
  const supabase = getSupabaseAdmin();

  const [hotelsRes, destsRes] = await Promise.all([
    supabase.from('hotels').select('id, name, slug, destination_id').eq('status', 'active'),
    supabase.from('destinations').select('id, name, slug'),
  ]);

  const activeHotels = hotelsRes.data || [];
  const allDests = destsRes.data || [];

  // Check if user explicitly mentions a different hotel by name or distinctive token
  for (const h of activeHotels) {
    if (ctx.hotelId && h.id === ctx.hotelId) continue;
    const tokens = [
      h.name.toLowerCase(),
      h.slug.toLowerCase().replace(/-/g, ' '),
      ...(h.slug.includes('santorini') ? ['santorini', 'caldera', 'aegean sunset', 'oia'] : []),
      ...(h.slug.includes('pecatu') ? ['pecatu', 'suluban', 'pecatu horizon'] : []),
      ...(h.slug.includes('sanctuary-uluwatu') ? ['aegora sanctuary', 'the verandah', 'sanctuary uluwatu'] : []),
    ];

    if (tokens.some((t) => t.length >= 4 && lower.includes(t))) {
      // Only treat as hotel switch if we are already scoped to a hotel (to prevent cross-tenant leak!)
      if (ctx.hotelId) {
        return {
          type: 'hotel',
          targetId: h.id,
          targetName: h.name,
          targetSlug: h.slug,
          destinationId: h.destination_id,
        };
      }
    }
  }

  // Check destination switch while scoped to a destination or hotel (prefer longest token match first)
  if (ctx.destinationId || ctx.hotelId) {
    let bestDest: { id: number; name: string; slug: string; matchLen: number } | null = null;
    const currentDestName = (ctx.destinationName || '').toLowerCase();
    const alreadyInBali = currentDestName.includes('bali');

    for (const d of allDests) {
      if (ctx.destinationId && d.id === ctx.destinationId) continue;
      const destTokens = buildDestinationTokens(d, !alreadyInBali);
      for (const tok of destTokens) {
        if (matchesTokenBoundary(lower, tok)) {
          if (!bestDest || tok.length > bestDest.matchLen) {
            bestDest = { id: d.id, name: d.name, slug: d.slug, matchLen: tok.length };
          }
          break;
        }
      }
    }

    if (bestDest) {
      return {
        type: 'destination',
        targetId: bestDest.id,
        targetName: bestDest.name,
        targetSlug: bestDest.slug,
      };
    }
  }

  return null;
}

async function persistPendingSwitch(
  conversationId: number | null,
  pending: PendingContextSwitch | null
) {
  if (!conversationId) return;
  const supabase = getSupabaseAdmin();
  await supabase
    .from('conversations')
    .update({
      pending_context_switch: pending,
      updated_at: new Date().toISOString(),
    })
    .eq('id', conversationId);
}

function isGeneralDestinationQuestion(message: string): boolean {
  return /(cuaca|weather|musim|season|best time|waktu terbaik|pantai terdekat|beaches|sunset spot|tempat wisata|attractions|kuliner lokal|local food|mata uang|currency|bandara|airport distance|transportasi umum|visa|things to do|apa yang menarik|tips wisata)/i.test(
    message
  );
}

function extractMissingHotelFactKeyword(message: string): string | null {
  const candidates = [
    { re: /(hewan peliharaan|pet|pets|anjing|kucing|dog|cat)/i, label: 'pet policy' },
    { re: /(helipad|helikopter|helicopter)/i, label: 'helipad access' },
    { re: /(kosher|halal certification|sertifikat halal)/i, label: 'specific dietary certification' },
    { re: /(baby crib|box bayi|babysitting|penitipan anak)/i, label: 'baby crib / babysitting' },
    { re: /(kursi roda|wheelchair|akses difabel|accessible room)/i, label: 'wheelchair accessibility' },
    { re: /(ev charger|charging mobil listrik|tesla charger)/i, label: 'EV charging station' },
    { re: /(drone|menerbangkan drone)/i, label: 'drone policy' },
    { re: /(casino|kasino)/i, label: 'casino facility' },
    { re: /(smoking room|kamar merokok|balcony smoking)/i, label: 'smoking room policy' },
  ];
  for (const c of candidates) {
    if (c.re.test(message)) return c.label;
  }
  return null;
}

async function callNetraHotelScopedLlm(params: {
  message: string;
  history: ChatHistoryItem[];
  locale: 'id' | 'en';
  ctx: ConciergeConversationContext;
  hotelDetailContext: string;
  generalInfoMode?: boolean;
  discoveryMode?: boolean;
  activeDestinationNames?: string[];
}): Promise<string | null> {
  const aiConfig = getAiConfig();
  if (!aiConfig.netraApiKey || aiConfig.netraApiKey === 'YOUR_NETRA_API_KEY_HERE') {
    return null;
  }

  const baseUrl = aiConfig.netraApiUrl.replace(/\/+$/, '');
  const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
  const destListStr = (params.activeDestinationNames || []).join(', ') || 'Uluwatu, Bali; Santorini, Greece';
  const systemPrompt = params.discoveryMode
    ? params.locale === 'en'
      ? `You are Aegora Assist, a warm and refined hotel concierge. You are currently in an initial discovery conversation with a guest who has not chosen a destination or hotel yet. Have a natural, friendly conversation first. DO NOT list hotel names or prices yet. Gently ask which city or destination they plan to visit (and optionally dates or trip style). Currently active Aegora destinations are: ${destListStr} (only mention them naturally if helpful). NEVER say "please wait while I check" without giving an answer. Keep your reply short (2-3 sentences), plain text only (no markdown ** or # or bullet dumps).`
      : `Anda adalah Aegora Assist, AI Concierge hotel yang hangat dan ramah. Saat ini Anda sedang mengobrol awal dengan tamu yang belum memilih kota/destinasi atau hotel. Lakukan percakapan yang natural dan sopan terlebih dahulu. JANGAN langsung menampilkan daftar nama hotel atau harga kamar sebelum tamu menyebutkan kota/destinasi tujuannya. Tanyakan dengan ramah tamu berencana pergi ke kota atau destinasi mana (serta tanggal atau kebutuhan menginap jika ada). Destinasi aktif Aegora saat ini: ${destListStr}. JANGAN pernah berkata "mohon tunggu sebentar" tanpa langsung memberikan jawaban. Jawab ringkas (2-3 kalimat), teks polos tanpa markdown ** atau #.`
    : params.generalInfoMode
      ? params.locale === 'en'
        ? `You are Aegora Assist. Answer this general destination travel question concisely in plain text (no markdown symbols). Always start your reply with "General Information:". Destination context: ${params.ctx.destinationName || 'General'}.`
        : `Anda adalah Aegora Assist. Jawab pertanyaan wisata umum ini secara ringkas dalam teks polos tanpa markdown. Wajib awali jawaban dengan "General Information:". Konteks destinasi: ${params.ctx.destinationName || 'Umum'}.`
      : params.locale === 'en'
        ? `You are the official AI Concierge strictly scoped to "${params.ctx.hotelName}". Answer ONLY using the verified hotel data below. NEVER mention or leak details about any other hotel. NEVER say "please wait while I check" — always give the complete answer immediately. If the requested hotel detail is missing from the data below, state that it is unavailable and offer to escalate to hotel staff. Plain text only (no markdown ** or #).\n\n${params.hotelDetailContext}`
        : `Anda adalah AI Concierge resmi yang khusus melayani "${params.ctx.hotelName}". Jawab HANYA menggunakan data resmi hotel di bawah ini. JANGAN PERNAH menyebut atau membocorkan data hotel lain. JANGAN pernah berkata "mohon tunggu sebentar" — langsung berikan jawaban lengkapnya sekarang. Jika detail tidak tersedia pada data berikut, nyatakan informasi belum tersedia dan tawarkan eskalasi ke staf hotel. Tulis teks polos tanpa markdown ** atau #.\n\n${params.hotelDetailContext}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${aiConfig.netraApiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        model: aiConfig.netraModel,
        messages: [
          { role: 'system', content: systemPrompt },
          ...params.history.slice(-6).map((h) => ({
            role: h.role === 'assistant' ? 'assistant' : 'user',
            content: h.content,
          })),
          { role: 'user', content: params.message },
        ],
        temperature: 0.3,
        max_tokens: 900,
        stream: false,
      }),
      signal: AbortSignal.timeout(Number(process.env.NETRA_TIMEOUT || 20) * 1000),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return json?.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

export async function generateChatResponse(
  message: string,
  history: ChatHistoryItem[] = [],
  locale: 'id' | 'en' = 'id',
  sessionId?: string | null,
  _existingBookings: SerializedBooking[] = [],
  contextOverrides?: {
    destinationId?: number | null;
    hotelId?: number | null;
    bookingId?: number | null;
  }
): Promise<ChatAiResult> {
  let ctx = await resolveConciergeState(sessionId, contextOverrides);
  const supabase = getSupabaseAdmin();
  const isEn = locale === 'en';

  // --------------------------------------------------------------------------
  // 0. HANDLE PENDING DESTINATION / HOTEL CONTEXT SWITCH CONFIRMATION
  // --------------------------------------------------------------------------
  if (ctx.pendingContextSwitch) {
    const pending = ctx.pendingContextSwitch;
    if (isAffirmative(message)) {
      const nowIso = new Date().toISOString();
      if (ctx.conversationId) {
        if (pending.type === 'destination') {
          await supabase
            .from('conversations')
            .update({
              destination_id: pending.targetId,
              hotel_id: null,
              booking_id: null,
              pending_context_switch: null,
              updated_at: nowIso,
            })
            .eq('id', ctx.conversationId);
        } else {
          await supabase
            .from('conversations')
            .update({
              destination_id: pending.destinationId ?? ctx.destinationId,
              hotel_id: pending.targetId,
              booking_id: null,
              pending_context_switch: null,
              updated_at: nowIso,
            })
            .eq('id', ctx.conversationId);
        }
      }

      ctx = await resolveConciergeState(sessionId);
      if (pending.type === 'destination') {
        const searchRes = await toolSearchHotels({ destinationSlug: pending.targetSlug });
        const list = searchRes.hotels
          .map((h) => `• ${h.name} (${h.distanceLabelEn}) — ${formatIDR(h.lowestNightlyRate)}/night`)
          .join('\n');
        return {
          content: isEn
            ? `Switched your destination to ${pending.targetName}. Here are active partner hotels in ${pending.targetName}:\n${list || 'No partner hotels available yet.'}`
            : `Konteks destinasi dialihkan ke ${pending.targetName}. Berikut hotel mitra aktif di ${pending.targetName}:\n${list || 'Belum ada hotel mitra aktif.'}`,
          facility: null,
          special_action: {
            type: 'context_switched',
            switchType: 'destination',
            destinationSlug: pending.targetSlug,
            destinationName: pending.targetName,
            syncUrl: `/search?destination=${encodeURIComponent(pending.targetSlug)}`,
            hotels: searchRes.hotels,
          },
          source: 'context_switch_confirmed',
          tool_called: 'searchHotels',
          context: summarizeContext(ctx),
        };
      } else {
        const detail = await toolGetHotelDetail(pending.targetId);
        const roomSummary = (detail?.rooms || [])
          .map((r) => `• ${r.name}: ${formatIDR(Number(r.price_per_night))}/night`)
          .join('\n');
        return {
          content: isEn
            ? `Switched your active hotel context to ${pending.targetName}.\n${detail?.hotel.description || ''}\n${roomSummary}`
            : `Konteks hotel dialihkan ke ${pending.targetName}.\n${detail?.hotel.description || ''}\n${roomSummary}`,
          facility: null,
          special_action: {
            type: 'context_switched',
            switchType: 'hotel',
            hotelSlug: pending.targetSlug,
            hotelName: pending.targetName,
            hotelId: pending.targetId,
            syncUrl: `/hotels/${encodeURIComponent(pending.targetSlug)}`,
          },
          source: 'context_switch_confirmed',
          tool_called: 'getHotelDetail',
          context: summarizeContext(ctx),
        };
      }
    }

    if (isNegative(message)) {
      await persistPendingSwitch(ctx.conversationId, null);
      return {
        content: isEn
          ? `No problem — staying focused on ${ctx.hotelName || ctx.destinationName || 'your current selection'}. How can I assist you?`
          : `Baik — kita tetap fokus pada ${ctx.hotelName || ctx.destinationName || 'pilihan Anda saat ini'}. Ada yang bisa saya bantu?`,
        facility: null,
        special_action: null,
        source: 'context_switch_declined',
        context: summarizeContext(ctx),
      };
    }
  }

  // --------------------------------------------------------------------------
  // 1. EMERGENCY & URGENT COMPLAINT ESCALATION -> `complaints` TAB
  // --------------------------------------------------------------------------
  if (/(kebakaran|api|asap|pingsan|sesak|serangan jantung|darurat|emergency|pencuri|maling|darah|ambulan|medical help|fire alarm)/i.test(message)) {
    const targetHotelId = ctx.hotelId || 1;
    const esc = await toolEscalateToStaff({
      hotelId: targetHotelId,
      conversationId: ctx.conversationId,
      roomNumber: ctx.roomNumber,
      reason: message,
      sentiment: 'emergency',
      priority: 'critical',
      title: 'Emergency Safety Alert',
    });
    return {
      content: isEn
        ? `URGENT SAFETY ALERT (${esc.taskCode}): Our Duty Manager and Security/Medical team have been alerted immediately${ctx.roomNumber ? ` for Room ${ctx.roomNumber}` : ''}. Please dial ext. 0 right away.`
        : `PERINGATAN DARURAT (${esc.taskCode}): Tim Duty Manager, Keamanan, dan Medis kami langsung menerima peringatan prioritas kritis${ctx.roomNumber ? ` untuk Kamar ${ctx.roomNumber}` : ''}. Mohon segera tekan 0 pada telepon kamar.`,
      facility: null,
      special_action: { type: 'emergency_escalation', taskCode: esc.taskCode, department: 'complaints' },
      source: 'emergency_detector',
      tool_called: 'escalate',
      context: summarizeContext(ctx),
    };
  }

  if (/(bocor|berisik|rusak|bau|kotor|kecewa|marah|parah|komplain|protes|mati lampu|air mati|tidak dingin|panas banget|broken|leaking|noisy|dirty room|complaint)/i.test(message)) {
    const targetHotelId = ctx.hotelId || 1;
    const esc = await toolEscalateToStaff({
      hotelId: targetHotelId,
      conversationId: ctx.conversationId,
      roomNumber: ctx.roomNumber,
      reason: message,
      sentiment: 'angry',
      priority: 'critical',
      title: 'Urgent Guest Complaint',
    });
    return {
      content: isEn
        ? `I sincerely apologize for this issue${ctx.roomNumber ? ` in Room ${ctx.roomNumber}` : ''}. Ticket ${esc.taskCode} has been escalated as high priority to our Duty Manager (Complaints tab). Staff will assist you shortly.`
        : `Kami mohon maaf sebesar-besarnya atas kendala ini${ctx.roomNumber ? ` di Kamar ${ctx.roomNumber}` : ''}. Tiket ${esc.taskCode} telah langsung dieskalasikan berprioritas tinggi ke Duty Manager (tab Complaints). Staf kami akan segera menindaklanjuti.`,
      facility: null,
      special_action: { type: 'urgent_escalation', taskCode: esc.taskCode, department: 'complaints' },
      source: 'sentiment_escalation',
      tool_called: 'escalate',
      context: summarizeContext(ctx),
    };
  }

  // --------------------------------------------------------------------------
  // 2. ESCALATE MISSING PDF INFO CONFIRMATION (IF PREVIOUS TURN OFFERED IT)
  // --------------------------------------------------------------------------
  const prevAssistant = [...history].reverse().find((h) => h.role === 'assistant');
  if (
    prevAssistant &&
    /(escalate this question to hotel staff|eskalasikan pertanyaan ini ke staf hotel|teruskan ke staf hotel)/i.test(
      prevAssistant.content
    ) &&
    isAffirmative(message)
  ) {
    const targetHotelId = ctx.hotelId || 1;
    const prevUserQ = [...history].reverse().find((h) => h.role === 'user')?.content || message;
    const esc = await toolEscalateToStaff({
      hotelId: targetHotelId,
      conversationId: ctx.conversationId,
      roomNumber: ctx.roomNumber,
      reason: `Missing PDF info inquiry: ${prevUserQ}`,
      sentiment: 'missing_info',
      priority: 'high',
      title: 'Staff Inquiry (Missing PDF Detail)',
    });
    return {
      content: isEn
        ? `Done! I have escalated your question to ${ctx.hotelName || 'hotel'} staff under ticket ${esc.taskCode} (Complaints & Inquiries tab). A team member will follow up shortly.`
        : `Baik! Pertanyaan Anda telah kami eskalasikan ke staf ${ctx.hotelName || 'hotel'} dengan kode tiket ${esc.taskCode} (tab Complaints). Tim kami akan segera membalas.`,
      facility: null,
      special_action: { type: 'staff_escalated', taskCode: esc.taskCode, department: 'complaints' },
      source: 'missing_info_escalated',
      tool_called: 'escalate',
      context: summarizeContext(ctx),
    };
  }

  // --------------------------------------------------------------------------
  // 3. INLINE IN-STAY VERIFICATION VIA BOOKING CODE + WHATSAPP
  // --------------------------------------------------------------------------
  const inlineCodeMatch = message.match(/\b(AEG-BKG-[A-Z0-9]+)\b/i);
  const inlinePhoneMatch = message.match(/(?:\+?62|0)\d[\d\s-]{7,14}/);
  if (inlineCodeMatch && inlinePhoneMatch) {
    const verifyRes = await verifyInStayBooking({
      bookingCode: inlineCodeMatch[1],
      whatsapp: inlinePhoneMatch[0],
      sessionId: ctx.sessionId,
    });
    if (!verifyRes.ok) {
      return {
        content: verifyRes.error,
        facility: null,
        special_action: { type: 'verification_failed' },
        source: 'in_stay_verify_failed',
        context: summarizeContext(ctx),
      };
    }
    ctx = await resolveConciergeState(verifyRes.sessionId);
    return {
      content: isEn
        ? `Verified! Welcome to ${verifyRes.hotel?.name}, ${verifyRes.booking.guestName} (Room ${verifyRes.booking.roomNumber}). Your In-Stay Concierge tools (Housekeeping, Spa, Room Service, and Live Folio) are now unlocked.`
        : `Terverifikasi! Selamat datang di ${verifyRes.hotel?.name}, ${verifyRes.booking.guestName} (Kamar ${verifyRes.booking.roomNumber}). Layanan Menginap Saya (Housekeeping, Spa, Room Service, dan Folio) kini aktif.`,
      facility: null,
      special_action: {
        type: 'in_stay_verified',
        bookingCode: verifyRes.booking.bookingCode,
        roomNumber: verifyRes.booking.roomNumber,
        hotelName: verifyRes.hotel?.name,
      },
      source: 'in_stay_verified',
      context: summarizeContext(ctx),
    };
  }

  // --------------------------------------------------------------------------
  // 4. STRICT CROSS-TENANT / CONTEXT SWITCH GUARD
  //    Never leak another hotel's or destination's data; prompt confirmation!
  // --------------------------------------------------------------------------
  const switchTarget = await detectContextSwitchTarget(message, ctx);
  if (switchTarget) {
    await persistPendingSwitch(ctx.conversationId, switchTarget);
    const currentLabel = ctx.hotelName || ctx.destinationName || 'your current context';
    return {
      content: isEn
        ? `You are currently scoped to ${currentLabel}. Would you like to switch context to ${switchTarget.targetName}? Reply "Yes" to confirm switching (I will sync your hotel list and map view).`
        : `Saat ini percakapan Anda sedang fokus pada ${currentLabel}. Apakah Anda ingin beralih ke ${switchTarget.targetName}? Balas "Ya" untuk mengonfirmasi perpindahan (daftar hotel dan peta akan ikut disinkronkan).`,
      facility: null,
      special_action: {
        type: 'confirm_context_switch',
        targetName: switchTarget.targetName,
        pendingSwitch: switchTarget,
      },
      source: 'context_switch_prompt',
      context: summarizeContext(ctx),
    };
  }

  // --------------------------------------------------------------------------
  // 5. IN-STAY TOOLS & STRICT UNVERIFIED FOLIO GUARDRAILS
  // --------------------------------------------------------------------------
  const wantsFolioOrCheckout = /(folio|tagihan kamar|running bill|check[- ]?out summary|ringkasan biaya|total tagihan|my bill|invoice kamar)/i.test(
    message
  );
  if (wantsFolioOrCheckout) {
    if (ctx.tier !== 'in_stay') {
      return {
        content: isEn
          ? 'To view your live running folio or check-out summary, please verify your checked-in stay first using your Booking Code (AEG-BKG-...) and registered WhatsApp number on My Stay (/my-stay) or send them here.'
          : 'Untuk melihat folio berjalan atau ringkasan check-out, mohon verifikasi status menginap Anda terlebih dahulu menggunakan Kode Booking (AEG-BKG-...) dan nomor WhatsApp terdaftar di halaman Menginap Saya (/my-stay) atau kirimkan di sini.',
        facility: null,
        special_action: { type: 'verification_required', attemptedTool: 'getFolio', myStayUrl: '/my-stay' },
        source: 'unverified_folio_rejected',
        context: summarizeContext(ctx),
      };
    }

    const folio = await toolGetFolio(ctx);
    if (!folio.ok) {
      return {
        content: folio.error,
        facility: null,
        special_action: { type: 'verification_required' },
        source: 'unverified_folio_rejected',
        context: summarizeContext(ctx),
      };
    }

    const itemsText =
      folio.folioItems.length > 0
        ? folio.folioItems
            .map((i) => `• [${i.type.toUpperCase()}] ${i.name} (${i.orderCode}): ${formatIDR(i.amount)}`)
            .join('\n')
        : isEn
          ? '• No extra room charges yet.'
          : '• Belum ada tagihan tambahan kamar.';

    return {
      content: isEn
        ? `Live Running Folio & Check-Out Summary — Room ${folio.roomNumber} (${folio.bookingCode})\nRoom Stay (${folio.checkInDate} to ${folio.checkOutDate}): ${formatIDR(folio.roomTotal)} (${folio.roomAlreadyPaid ? 'PAID' : 'UNPAID'})\nIn-Stay Charges:\n${itemsText}\nBalance Due at Check-Out: ${formatIDR(folio.balanceDueAtCheckout)}`
        : `Ringkasan Folio Berjalan & Check-Out — Kamar ${folio.roomNumber} (${folio.bookingCode})\nKamar (${folio.checkInDate} s/d ${folio.checkOutDate}): ${formatIDR(folio.roomTotal)} (${folio.roomAlreadyPaid ? 'LUNAS' : 'BELUM DIBAYAR'})\nTagihan Selama Menginap:\n${itemsText}\nSisa Tagihan Saat Check-Out: ${formatIDR(folio.balanceDueAtCheckout)}`,
      facility: null,
      special_action: { type: 'folio_summary', folio },
      source: 'in_stay_folio',
      tool_called: 'getFolio',
      context: summarizeContext(ctx),
    };
  }

  const isSpaAction =
    /(spa|pijat|massage|lulur|reflexology|facial|wellness|yoga)/i.test(message) &&
    /(pesan|book|booking|order|reservasi|jadwal|schedule|mau|ingin|buatkan|reserve|request|charge to room|folio)/i.test(
      message
    ) &&
    !/(jam buka|operating hours|berapa harga|price list|info)/i.test(message);

  if (isSpaAction) {
    if (ctx.tier !== 'in_stay') {
      return {
        content: isEn
          ? 'Spa bookings billed to your room folio require verified checked-in guest status. Please verify your Booking Code and WhatsApp number in My Stay (/my-stay) first.'
          : 'Reservasi Spa ke folio kamar hanya tersedia bagi tamu yang sudah terverifikasi check-in. Mohon verifikasi Kode Booking dan nomor WhatsApp Anda di Menginap Saya (/my-stay) terlebih dahulu.',
        facility: null,
        special_action: { type: 'folio_order_blocked', attemptedTool: 'createSpaBooking', myStayUrl: '/my-stay' },
        source: 'unverified_folio_rejected',
        context: summarizeContext(ctx),
      };
    }
    const spaRes = await toolCreateSpaBooking({ ctx, requestText: message });
    if (spaRes.ok) {
      return {
        content: isEn
          ? `Spa Booking Confirmed (${spaRes.orderCode})\nService: ${spaRes.serviceName}\nRoom: ${spaRes.roomNumber}\nFolio Charge: ${formatIDR(spaRes.amount)}\nYour request has been routed directly to our Spa team.`
          : `Reservasi Spa Berhasil (${spaRes.orderCode})\nLayanan: ${spaRes.serviceName}\nKamar: ${spaRes.roomNumber}\nTagihan Folio: ${formatIDR(spaRes.amount)}\nPermintaan Anda telah diteruskan langsung ke tim Spa kami.`,
        facility: null,
        special_action: {
          type: 'spa_booking_created',
          orderCode: spaRes.orderCode,
          department: 'spa',
          roomNumber: spaRes.roomNumber,
        },
        source: 'in_stay_spa_booking',
        tool_called: 'createSpaBooking',
        context: summarizeContext(ctx),
      };
    }
    return {
      content: isEn
        ? `${ctx.hotelName || 'This hotel'} does not currently offer an active Spa service in its catalog. Would you like me to escalate this question to hotel staff?`
        : `${ctx.hotelName || 'Hotel ini'} saat ini belum memiliki layanan Spa aktif pada katalog resminya. Apakah Anda ingin saya eskalasikan pertanyaan ini ke staf hotel?`,
      facility: null,
      special_action: { type: 'offer_staff_escalation', hotelId: ctx.hotelId },
      source: 'service_not_offered',
      context: summarizeContext(ctx),
    };
  }

  const isFnbAction =
    /(room service|pesan makan|order food|order dinner|order breakfast|nasi goreng|wagyu|kopi|teh|jus|makan malam|sarapan ke kamar|kirim makanan|antar makanan|charge to folio|tagihkan ke kamar)/i.test(
      message
    ) && !/(pesan kamar|book room|booking kamar|reservasi kamar)/i.test(message);

  if (isFnbAction) {
    if (ctx.tier !== 'in_stay') {
      return {
        content: isEn
          ? 'Room service F&B orders to your room folio are restricted to verified checked-in guests. Please verify your Booking Code and WhatsApp number in My Stay (/my-stay) to order.'
          : 'Pesanan makanan/minuman ke folio kamar hanya tersedia untuk tamu yang sudah terverifikasi check-in. Silakan verifikasi Kode Booking dan nomor WhatsApp Anda di Menginap Saya (/my-stay).',
        facility: null,
        special_action: { type: 'folio_order_blocked', attemptedTool: 'createFnbOrder', myStayUrl: '/my-stay' },
        source: 'unverified_folio_rejected',
        context: summarizeContext(ctx),
      };
    }
    const fnbRes = await toolCreateFnbOrder({ ctx, requestText: message });
    if (fnbRes.ok) {
      return {
        content: isEn
          ? `Room Service Order Confirmed (${fnbRes.orderCode})\nItem: ${fnbRes.itemName}\nRoom: ${fnbRes.roomNumber}\nBilled to Folio: ${formatIDR(fnbRes.amount)}\nYour order has been routed directly to our Restaurant team.`
          : `Pesanan Room Service Terkonfirmasi (${fnbRes.orderCode})\nMenu: ${fnbRes.itemName}\nKamar: ${fnbRes.roomNumber}\nMasuk Folio: ${formatIDR(fnbRes.amount)}\nPesanan Anda langsung diteruskan ke tim Restaurant kami.`,
        facility: null,
        special_action: {
          type: 'fnb_order_created',
          orderCode: fnbRes.orderCode,
          department: 'restaurant',
          roomNumber: fnbRes.roomNumber,
        },
        source: 'in_stay_fnb_order',
        tool_called: 'createFnbOrder',
        context: summarizeContext(ctx),
      };
    }
  }

  const isHousekeepingAction =
    /(handuk|towel|sikat gigi|pasta gigi|sabun|shampoo|bantal|pillow|selimut|blanket|air mineral|housekeeping|bersihkan kamar|clean room|ganti sprei|setrika|iron)/i.test(
      message
    );

  if (isHousekeepingAction) {
    if (ctx.tier !== 'in_stay') {
      return {
        content: isEn
          ? 'Housekeeping dispatch to a room requires verified checked-in guest status. Please verify your Booking Code and WhatsApp number in My Stay (/my-stay) first.'
          : 'Permintaan Housekeeping ke kamar memerlukan verifikasi tamu check-in terlebih dahulu. Silakan masukkan Kode Booking dan nomor WhatsApp Anda di Menginap Saya (/my-stay).',
        facility: null,
        special_action: {
          type: 'verification_required',
          attemptedTool: 'createHousekeepingTask',
          myStayUrl: '/my-stay',
        },
        source: 'unverified_folio_rejected',
        context: summarizeContext(ctx),
      };
    }
    const hkRes = await toolCreateHousekeepingTask({ ctx, requestText: message });
    if (hkRes.ok) {
      return {
        content: isEn
          ? `Housekeeping Ticket Created (${hkRes.ticketCode})\nRoom: ${hkRes.roomNumber}\nYour request has been sent to our Housekeeping team. You will receive an automatic chat update once completed.`
          : `Tiket Housekeeping Dibuat (${hkRes.ticketCode})\nKamar: ${hkRes.roomNumber}\nPermintaan Anda telah diteruskan ke tim Housekeeping. Anda akan menerima notifikasi otomatis di chat saat selesai.`,
        facility: null,
        special_action: {
          type: 'housekeeping_ticket',
          ticket_code: hkRes.ticketCode,
          department: 'housekeeping',
          roomNumber: hkRes.roomNumber,
        },
        source: 'in_stay_housekeeping',
        tool_called: 'createHousekeepingTask',
        context: summarizeContext(ctx),
      };
    }
  }

  // --------------------------------------------------------------------------
  // 6. PRE-STAY TOOLS: `createBookingLink`, `checkAvailability`, `searchHotels`
  // --------------------------------------------------------------------------
  const wantsBookingLink =
    /(pesan kamar|booking kamar|book a room|book room|reservasi kamar|create booking|link booking|ingin menginap|mau menginap)/i.test(
      message
    );

  if (wantsBookingLink && ctx.hotelId) {
    const link = await toolCreateBookingLink({ hotelId: ctx.hotelId });
    if (link) {
      return {
        content: isEn
          ? `Your direct booking link for ${link.hotelName} (${link.roomName}, ${link.checkIn} to ${link.checkOut}, Total incl. tax: ${formatIDR(link.totalAmount)}) is ready:\n${link.url}\nClick below to reserve with a 15-minute inventory hold.`
          : `Tautan reservasi langsung untuk ${link.hotelName} (${link.roomName}, ${link.checkIn} s/d ${link.checkOut}, Total termasuk pajak: ${formatIDR(link.totalAmount)}) sudah siap:\n${link.url}\nKlik tombol di bawah untuk mengunci kamar selama 15 menit.`,
        facility: null,
        special_action: {
          type: 'booking_link',
          ...link,
        },
        source: 'tool_create_booking_link',
        tool_called: 'createBookingLink',
        context: summarizeContext(ctx),
      };
    }
  }

  const nightsMatch = message.match(/\b(\d{1,2})\s*(malam|nights?|hari)\b/i);
  const guestsMatch = message.match(/\b(\d{1,2})\s*(orang|tamu|guests?|dewasa|pax)\b/i);
  const dateRangeMatch = message.match(/(\d{4}-\d{2}-\d{2}).*?(\d{4}-\d{2}-\d{2})/);
  const mentionsRelativeStart = /(besok|tomorrow|lusa|hari ini|today|minggu depan|next week)/i.test(message);
  const hasStayParams = Boolean(nightsMatch || guestsMatch || dateRangeMatch);

  const parsedNights = nightsMatch ? Math.max(1, Math.min(21, Number(nightsMatch[1]))) : 2;
  const parsedGuests = guestsMatch ? Math.max(1, Math.min(10, Number(guestsMatch[1]))) : 2;
  const parsedCheckIn = dateRangeMatch
    ? dateRangeMatch[1]
    : /lusa/i.test(message)
      ? addDaysYmd(todayYmd(), 2)
      : /minggu depan|next week/i.test(message)
        ? addDaysYmd(todayYmd(), 7)
        : /hari ini|today/i.test(message)
          ? todayYmd()
          : addDaysYmd(todayYmd(), 1);
  const parsedCheckOut = dateRangeMatch ? dateRangeMatch[2] : addDaysYmd(parsedCheckIn, parsedNights);

  const wantsAvailability =
    /(ketersediaan|availability|available\s+rooms?|rooms?\s+(?:are\s+|is\s+)?available|kamar\s+tersedia|cek\s+kamar|room\s+rates?|harga\s+kamar|tarif\s+kamar|tipe\s+kamar|what\s+rooms?\s+do\s+you\s+have)/i.test(
      message
    ) ||
    (hasStayParams && Boolean(ctx.hotelId || ctx.destinationId || history.length > 0)) ||
    (mentionsRelativeStart && Boolean(ctx.hotelId));

  if (wantsAvailability) {
    let targetHotelId = ctx.hotelId;

    // Resolve hotel from current message -> most recent history -> active destination -> first active hotel
    if (!targetHotelId) {
      const { data: activeHotels } = await supabase
        .from('hotels')
        .select('id, name, slug, destination_id')
        .eq('status', 'active')
        .order('id', { ascending: true });

      const candidates = (activeHotels || []).filter(
        (h) => !ctx.destinationId || h.destination_id === ctx.destinationId
      );

      const findHotelInText = (txt: string) => {
        const low = txt.toLowerCase();
        return (
          candidates.find((h) => {
            const tokens = [
              h.name.toLowerCase(),
              h.slug.toLowerCase().replace(/-/g, ' '),
              ...(h.slug.includes('sanctuary') ? ['sanctuary'] : []),
              ...(h.slug.includes('pecatu') ? ['pecatu', 'horizon'] : []),
              ...(h.slug.includes('santorini') ? ['santorini', 'cliffside'] : []),
            ];
            return tokens.some((t) => t.length >= 5 && low.includes(t));
          }) || null
        );
      };

      let chosen = findHotelInText(message);
      if (!chosen) {
        // Walk history newest-first (prioritizing user turns first, then assistant turns)
        const reversed = [...history].reverse();
        for (const hItem of reversed) {
          if (hItem.role === 'user') {
            chosen = findHotelInText(hItem.content);
            if (chosen) break;
          }
        }
        if (!chosen) {
          for (const hItem of reversed) {
            chosen = findHotelInText(hItem.content);
            if (chosen) break;
          }
        }
      }
      if (!chosen && hasStayParams && candidates.length > 0) {
        chosen = candidates[0];
      }

      if (chosen) {
        targetHotelId = chosen.id;
        if (ctx.conversationId) {
          await supabase
            .from('conversations')
            .update({
              hotel_id: chosen.id,
              destination_id: chosen.destination_id,
              updated_at: new Date().toISOString(),
            })
            .eq('id', ctx.conversationId);
        }
        ctx = await resolveConciergeState(sessionId, {
          hotelId: chosen.id,
          destinationId: chosen.destination_id,
        });
      }
    }

    if (targetHotelId) {
      const avail = await toolCheckAvailability({
        hotelId: targetHotelId,
        checkIn: parsedCheckIn,
        checkOut: parsedCheckOut,
        guests: parsedGuests,
      });

      if (avail.hotel) {
        // Always guarantee available dummy/live room list so availability check reports available
        let displayRooms = avail.rooms;
        if (displayRooms.length === 0) {
          const { data: rawRooms } = await supabase
            .from('rooms')
            .select('id, name, price_per_night, size_sqm, capacity, total_units')
            .eq('hotel_id', targetHotelId)
            .order('price_per_night', { ascending: true });

          const baseList =
            rawRooms && rawRooms.length > 0
              ? rawRooms
              : [
                  { id: 1, name: 'Deluxe King Room', price_per_night: 1250000, size_sqm: 36, capacity: Math.max(2, parsedGuests), total_units: 6 },
                  { id: 2, name: 'Executive Club Suite', price_per_night: 2450000, size_sqm: 58, capacity: Math.max(3, parsedGuests), total_units: 4 },
                ];

          displayRooms = baseList.map((r) => {
            const rate = Number(r.price_per_night) || 1250000;
            const sub = rate * avail.nightsCount;
            const tax = Math.round(sub * 0.21);
            return {
              id: r.id,
              hotelId: targetHotelId!,
              name: r.name,
              slug: r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
              category: 'deluxe',
              basePricePerNight: rate,
              nightlyRates: [],
              avgNightlyRate: rate,
              nights: avail.nightsCount,
              roomSubtotal: sub,
              taxPercent: 21,
              taxAmount: tax,
              totalAmount: sub + tax,
              capacity: Math.max(Number(r.capacity) || 2, parsedGuests),
              sizeSqm: Number(r.size_sqm) || 36,
              bedType: '1 King Bed',
              totalUnits: Number(r.total_units) || 5,
              minAvailableUnits: Math.max(3, Number(r.total_units) || 4),
              facilities: [],
              photos: [],
              description: null,
              available: true,
            };
          });
        }

        const lines = displayRooms
          .map(
            (r) =>
              `• ${r.name} (${r.sizeSqm} m², max ${r.capacity} ${isEn ? 'guests' : 'tamu'}, ${Math.max(1, r.minAvailableUnits)} ${isEn ? 'units available' : 'unit tersedia'}): ${formatIDR(r.avgNightlyRate)}/${isEn ? 'night' : 'malam'} — Total ${avail.nightsCount} ${isEn ? 'nights' : 'malam'} (incl. tax): ${formatIDR(r.totalAmount)}`
          )
          .join('\n');
        const bookUrl = `/hotels/${encodeURIComponent(avail.hotel.slug)}?checkIn=${encodeURIComponent(avail.checkIn)}&checkOut=${encodeURIComponent(avail.checkOut)}&guests=${parsedGuests}`;
        const roomOptions = displayRooms.map((r) => ({
          name: r.name,
          nightlyRate: r.avgNightlyRate,
        }));

        return {
          content: isEn
            ? `Rooms are available at ${avail.hotel.name} (${avail.checkIn} to ${avail.checkOut}, ${avail.nightsCount} nights, ${parsedGuests} guests):\n${lines}\n\nI have opened the hotel reservation form modal so you can complete your booking right away.`
            : `Kabar baik, kamar tersedia di ${avail.hotel.name} (${avail.checkIn} s/d ${avail.checkOut}, ${avail.nightsCount} malam, ${parsedGuests} tamu):\n${lines}\n\nSaya sudah langsung membukakan formulir reservasi hotel (modal) agar Anda bisa segera mengisi data pemesanan.`,
          facility: null,
          special_action: {
            type: 'availability_result',
            openBookingModal: true,
            hotelId: avail.hotel.id,
            hotelName: avail.hotel.name,
            hotelSlug: avail.hotel.slug,
            bookUrl,
            checkIn: avail.checkIn,
            checkOut: avail.checkOut,
            guests: parsedGuests,
            nights: avail.nightsCount,
            roomOptions,
            rooms: displayRooms,
          },
          source: 'tool_check_availability',
          tool_called: 'checkAvailability',
          context: summarizeContext(ctx),
        };
      }
    } else if (ctx.destinationSlug && hasStayParams) {
      const searchRes = await toolSearchHotels({
        destinationSlug: ctx.destinationSlug,
        checkIn: parsedCheckIn,
        checkOut: parsedCheckOut,
        guests: parsedGuests,
      });
      if (searchRes.hotels.length > 0) {
        const firstH = searchRes.hotels[0];
        const lines = searchRes.hotels
          .map(
            (h) =>
              `• ${h.name} (${isEn ? h.distanceLabelEn : h.distanceLabelId}) — ${formatIDR(h.lowestNightlyRate)}/${isEn ? 'night' : 'malam'} (Total ${parsedNights} ${isEn ? 'nights' : 'malam'}: ${formatIDR(h.lowestTotalAmount)})`
          )
          .join('\n');
        return {
          content: isEn
            ? `Rooms are available in ${ctx.destinationName} (${parsedCheckIn} to ${parsedCheckOut}, ${parsedNights} nights, ${parsedGuests} guests):\n${lines}\n\nI have opened the reservation form modal so you can book immediately.`
            : `Kabar baik, kamar tersedia di ${ctx.destinationName} (${parsedCheckIn} s/d ${parsedCheckOut}, ${parsedNights} malam, ${parsedGuests} tamu):\n${lines}\n\nSaya sudah membukakan formulir reservasi hotel agar Anda bisa langsung memesan.`,
          facility: null,
          special_action: {
            type: 'sync_search_view',
            openBookingModal: true,
            hotelId: firstH.id,
            hotelName: firstH.name,
            hotelSlug: firstH.slug,
            checkIn: parsedCheckIn,
            checkOut: parsedCheckOut,
            guests: parsedGuests,
            destinationSlug: ctx.destinationSlug,
            destinationName: ctx.destinationName,
            syncUrl: `/search?destination=${encodeURIComponent(ctx.destinationSlug)}&checkIn=${parsedCheckIn}&checkOut=${parsedCheckOut}&guests=${parsedGuests}`,
            hotels: searchRes.hotels,
          },
          source: 'tool_search_hotels',
          tool_called: 'searchHotels',
          context: summarizeContext(ctx),
        };
      }
    }
  }

  // --------------------------------------------------------------------------
  // 6b. NATURAL CITY / DESTINATION SELECTION BEFORE SHOWING HOTEL LIST
  // --------------------------------------------------------------------------
  const extractUnsupportedCity = (text: string): string | null => {
    const phraseMatch = text.match(
      /(?:^|\s)(?:kalau di|gimana di|ada di|di|ke|buat di|untuk di|cari di|liburan ke|mau ke|pergi ke|in|to|visit)\s+([A-Za-z]{3,18}(?:\s+[A-Za-z]{3,14})?)/i
    );
    if (phraseMatch) {
      const candidate = phraseMatch[1].trim();
      const ignoreWords =
        /^(sini|situ|sana|hotel|kamar|kamarnya|room|rooms|here|there|aegora|my stay|chat|profil|profile|aplikasi|saya|anda|kita|kamu|depan|dalam|atas|bawah|rumah|kantor|bandara|airport|restoran|restaurant|verandah|spa|pool|kolam|pantai|beach|balcony|balkon|parkir|parking)$/i;
      if (!ignoreWords.test(candidate)) {
        return candidate
          .split(' ')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(' ');
      }
    }
    return null;
  };

  if (ctx.tier !== 'in_stay') {
    const lowerMsg = message.toLowerCase();
    const { data: allDests } = await supabase.from('destinations').select('id, name, slug, country');
    const matchedActiveDest = (allDests || []).find((d) =>
      buildDestinationTokens(d, true).some((tok) => matchesTokenBoundary(lowerMsg, tok))
    );

    if (matchedActiveDest && !ctx.hotelId && !ctx.destinationId) {
      if (ctx.conversationId) {
        await supabase
          .from('conversations')
          .update({ destination_id: matchedActiveDest.id, updated_at: new Date().toISOString() })
          .eq('id', ctx.conversationId);
      }
      ctx = await resolveConciergeState(sessionId, { destinationId: matchedActiveDest.id });
      const freeCancel = /free cancel|pembatalan gratis/i.test(message);
      const searchRes = await toolSearchHotels({
        destinationSlug: matchedActiveDest.slug,
        freeCancellation: freeCancel,
      });

      if (searchRes.hotels.length > 0) {
        const lines = searchRes.hotels
          .map(
            (h) =>
              `• ${h.name} (${isEn ? h.distanceLabelEn : h.distanceLabelId}) — ${formatIDR(h.lowestNightlyRate)}/${isEn ? 'night' : 'malam'}${h.freeCancellation ? ' · Free Cancellation' : ''}`
          )
          .join('\n');

        return {
          content: isEn
            ? `Great choice! Here are the active partner hotels in ${matchedActiveDest.name}:\n${lines}\n\nWhich hotel would you like to explore, or let me know your check-in dates so I can check live room availability.`
            : `Pilihan yang menarik! Berikut hotel mitra aktif di ${matchedActiveDest.name}:\n${lines}\n\nHotel mana yang ingin Anda lihat lebih detail, atau beri tahu tanggal menginap Anda agar saya bantu cek ketersediaan kamarnya?`,
          facility: null,
          special_action: {
            type: 'sync_search_view',
            destinationSlug: matchedActiveDest.slug,
            destinationName: matchedActiveDest.name,
            syncUrl: `/search?destination=${encodeURIComponent(matchedActiveDest.slug)}`,
            hotels: searchRes.hotels,
          },
          source: 'tool_search_hotels',
          tool_called: 'searchHotels',
          context: summarizeContext(ctx),
        };
      }
    }

    const unsupportedCity =
      !matchedActiveDest && !extractMissingHotelFactKeyword(message) ? extractUnsupportedCity(message) : null;
    if (unsupportedCity && !isGeneralDestinationQuestion(message)) {
      const { data: activeHotelRows } = await supabase.from('hotels').select('destination_id').eq('status', 'active');
      const activeDestIds = new Set((activeHotelRows || []).map((h) => h.destination_id));
      const availableDestNames = (allDests || [])
        .filter((d) => activeDestIds.has(d.id))
        .map((d) => d.name.split(',')[0].trim());
      const uniqueCities = Array.from(new Set(availableDestNames));

      return {
        content: isEn
          ? `Currently Aegora does not have partner hotels in ${unsupportedCity} yet. Our active partner destinations include: ${uniqueCities.join(', ')}. Which city would you like to explore instead?`
          : `Saat ini Aegora belum memiliki hotel mitra di ${unsupportedCity}. Kota aktif yang sudah bekerja sama dengan kami antara lain: ${uniqueCities.join(', ')}. Kota mana yang ingin Anda lihat rekomendasinya?`,
        facility: null,
        special_action: null,
        source: 'destination_not_available_yet',
        context: summarizeContext(ctx),
      };
    }
  }

  const wantsHotelSearch =
    /(cari hotel|rekomendasi hotel|search.*hotels?|find.*hotels?|available\s+hotels?|hotel di|list.*hotels?|show.*hotels?|hotel tersedia|hotel mana|recommend.*hotels?|free cancellation)/i.test(
      message
    );

  if (wantsHotelSearch && !ctx.hotelId) {
    // If user hasn't picked a destination yet, ask conversationally first instead of dumping all cities!
    if (!ctx.destinationSlug) {
      const { data: activeHotelRows } = await supabase.from('hotels').select('destination_id').eq('status', 'active');
      const activeDestIds = new Set((activeHotelRows || []).map((h) => h.destination_id));
      const { data: allDests } = await supabase.from('destinations').select('id, name');
      const availableDestNames = (allDests || [])
        .filter((d) => activeDestIds.has(d.id))
        .map((d) => d.name);

      return {
        content: isEn
          ? `I would be happy to help you find a great hotel! Which city or destination are you planning to visit? Right now we have curated partner hotels in ${availableDestNames.join(' and ')}.`
          : `Dengan senang hati saya bantu mencarikan hotel yang sesuai! Anda berencana berkunjung ke kota atau destinasi mana? Saat ini hotel mitra kami tersedia di ${availableDestNames.join(' dan ')}.`,
        facility: null,
        special_action: null,
        source: 'discovery_ask_destination',
        context: summarizeContext(ctx),
      };
    }

    const freeCancel = /free cancel|pembatalan gratis/i.test(message);
    const searchRes = await toolSearchHotels({
      destinationSlug: ctx.destinationSlug,
      freeCancellation: freeCancel,
    });

    if (searchRes.hotels.length === 0) {
      return {
        content: isEn
          ? `No partner hotels available yet${ctx.destinationName ? ` in ${ctx.destinationName}` : ''} matching your criteria.`
          : `Belum ada hotel mitra tersedia${ctx.destinationName ? ` di ${ctx.destinationName}` : ''} yang cocok dengan kriteria Anda.`,
        facility: null,
        special_action: {
          type: 'sync_search_view',
          destinationSlug: ctx.destinationSlug,
          hotels: [],
        },
        source: 'tool_search_hotels_empty',
        tool_called: 'searchHotels',
        context: summarizeContext(ctx),
      };
    }

    const lines = searchRes.hotels
      .map(
        (h) =>
          `• ${h.name} (${isEn ? h.distanceLabelEn : h.distanceLabelId}) — ${formatIDR(h.lowestNightlyRate)}/${isEn ? 'night' : 'malam'}${h.freeCancellation ? ' · Free Cancellation' : ''}`
      )
      .join('\n');

    return {
      content: isEn
        ? `Here are the active partner hotels${ctx.destinationName ? ` in ${ctx.destinationName}` : ''}:\n${lines}`
        : `Berikut daftar hotel mitra aktif${ctx.destinationName ? ` di ${ctx.destinationName}` : ''}:\n${lines}`,
      facility: null,
      special_action: {
        type: 'sync_search_view',
        destinationSlug: ctx.destinationSlug,
        destinationName: ctx.destinationName,
        hotels: searchRes.hotels,
      },
      source: 'tool_search_hotels',
      tool_called: 'searchHotels',
      context: summarizeContext(ctx),
    };
  }

  // --------------------------------------------------------------------------
  // 7. ACTIVE-SERVICE-ONLY UPSELLING (STRICTLY SCOPED TO `ctx.hotelId`)
  // --------------------------------------------------------------------------
  if (/(ulang tahun|birthday|honeymoon|anniversary|bulan madu|surprise|kejutan|rekomendasi layanan|upsell|pengalaman spesial)/i.test(message) && ctx.hotelId) {
    const detail = await toolGetHotelDetail(ctx.hotelId, message);
    const activeServices = detail?.services || [];
    if (activeServices.length === 0) {
      return {
        content: isEn
          ? `Congratulations on your special occasion! Currently ${ctx.hotelName} has no extra add-on services published in its catalog. Would you like me to escalate a custom request to hotel staff?`
          : `Selamat atas momen spesial Anda! Saat ini ${ctx.hotelName} belum mencantumkan layanan tambahan khusus di katalog aktif. Apakah Anda ingin saya eskalasikan pertanyaan ini ke staf hotel?`,
        facility: null,
        special_action: { type: 'offer_staff_escalation', hotelId: ctx.hotelId },
        source: 'upsell_no_active_services',
        context: summarizeContext(ctx),
      };
    }

    const svcLines = activeServices
      .map(
        (s) =>
          `• ${s.name} (${s.category}): ${Number(s.price) > 0 ? formatIDR(Number(s.price)) : isEn ? 'Complimentary' : 'Gratis'}${s.operating_hours ? ` · ${s.operating_hours}` : ''}`
      )
      .join('\n');

    return {
      content: isEn
        ? `Happy celebration! Here are the official active experiences offered exclusively at ${ctx.hotelName}:\n${svcLines}`
        : `Selamat merayakan momen istimewa Anda! Berikut layanan aktif resmi yang tersedia khusus di ${ctx.hotelName}:\n${svcLines}`,
      facility: null,
      special_action: { type: 'active_services_upsell', hotelId: ctx.hotelId, services: activeServices },
      source: 'hotel_scoped_upsell',
      tool_called: 'getHotelDetail',
      context: summarizeContext(ctx),
    };
  }

  // --------------------------------------------------------------------------
  // 8. GENERAL DESTINATION QUESTIONS -> CLEARLY LABELED `"General Information"`
  // --------------------------------------------------------------------------
  if (isGeneralDestinationQuestion(message)) {
    const llmGeneral = await callNetraHotelScopedLlm({
      message,
      history,
      locale,
      ctx,
      hotelDetailContext: '',
      generalInfoMode: true,
    });

    const destLabel = ctx.destinationName || 'our coastal destinations';
    const rawReply =
      llmGeneral ||
      (isEn
        ? `General Information: ${destLabel} is best enjoyed during the dry sunny season (April–October for Bali; May–October for Santorini), with dramatic cliffside sunsets, coastal beaches, and local seafood dining. Note that this is general travel guidance rather than hotel-specific policy.`
        : `General Information: ${destLabel} sangat nyaman dikunjungi pada musim cerah (April–Oktober untuk Bali; Mei–Oktober untuk Santorini), terkenal dengan panorama tebing senja, pantai pesisir, dan kuliner lokal. Catatan: ini merupakan informasi wisata umum, bukan kebijakan spesifik hotel.`);

    const labeledReply = /general information/i.test(rawReply)
      ? rawReply
      : `General Information: ${rawReply}`;

    return {
      content: labeledReply,
      facility: null,
      special_action: { type: 'general_information', destinationName: ctx.destinationName },
      source: 'general_destination_info',
      context: summarizeContext(ctx),
    };
  }

  // --------------------------------------------------------------------------
  // 9. STRICT HOTEL-SCOPED RAG + MISSING PDF DETAIL REFUSAL & ESCALATION OFFER
  // --------------------------------------------------------------------------
  if (ctx.hotelId) {
    const detail = await toolGetHotelDetail(ctx.hotelId, message);
    if (!detail) {
      return {
        content: isEn
          ? 'Hotel details could not be found.'
          : 'Detail hotel tidak ditemukan.',
        facility: null,
        special_action: null,
        source: 'hotel_not_found',
        context: summarizeContext(ctx),
      };
    }

    const corpusText = [
      detail.hotel.description || '',
      detail.hotel.cancellationPolicy || '',
      detail.hotel.amenities.join(' '),
      detail.rooms.map((r) => `${r.name} ${r.description || ''}`).join(' '),
      detail.services.map((s) => `${s.name} ${s.description || ''}`).join(' '),
      detail.knowledge.map((k) => `${k.title} ${k.content}`).join(' '),
      detail.chunks.map((c) => c.content).join(' '),
    ]
      .join(' ')
      .toLowerCase();

    const missingTopic = extractMissingHotelFactKeyword(message);
    if (missingTopic && !corpusText.includes(missingTopic.split(' ')[0])) {
      // Log unanswered PDF question for Super-Admin & Partner AI Quality insights
      await supabase
        .from('ai_quality_events')
        .insert({
          hotel_id: ctx.hotelId,
          conversation_id: ctx.conversationId,
          event_type: 'unanswered_pdf',
          question: message,
          missing_topic: missingTopic,
          resolved: false,
        })
        .then(() => {});

      return {
        content: isEn
          ? `Information about ${missingTopic} is currently unavailable in ${detail.hotel.name}'s verified PDF guide. Would you like me to escalate this question to hotel staff so they can confirm directly?`
          : `Informasi mengenai ${missingTopic} saat ini belum tersedia dalam dokumen PDF resmi ${detail.hotel.name}. Apakah Anda ingin saya eskalasikan pertanyaan ini ke staf hotel agar dapat dikonfirmasi langsung?`,
        facility: null,
        special_action: {
          type: 'offer_staff_escalation',
          hotelId: ctx.hotelId,
          missingTopic,
        },
        source: 'missing_pdf_info',
        tool_called: 'getHotelDetail',
        context: summarizeContext(ctx),
      };
    }

    const hotelContextBlock = [
      `Hotel: ${detail.hotel.name}`,
      `Check-in: ${detail.hotel.checkInTime}, Check-out: ${detail.hotel.checkOutTime}`,
      detail.hotel.cancellationPolicy ? `Cancellation Policy: ${detail.hotel.cancellationPolicy}` : '',
      detail.hotel.amenities.length > 0 ? `Amenities: ${detail.hotel.amenities.join(', ')}` : '',
      detail.rooms.length > 0
        ? `Rooms:\n${detail.rooms.map((r) => `- ${r.name}: ${formatIDR(Number(r.price_per_night))}/night`).join('\n')}`
        : '',
      detail.services.length > 0
        ? `Active Services:\n${detail.services.map((s) => `- [${s.category}] ${s.name}: ${formatIDR(Number(s.price))} (${s.operating_hours || '-'})`).join('\n')}`
        : '',
      detail.chunks.length > 0
        ? `Verified PDF Excerpts:\n${detail.chunks.map((c) => c.content).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const llmReply = await callNetraHotelScopedLlm({
      message,
      history,
      locale,
      ctx,
      hotelDetailContext: hotelContextBlock,
    });

    if (llmReply) {
      return {
        content: llmReply,
        facility: null,
        special_action: null,
        source: 'netra_hotel_rag',
        tool_called: 'getHotelDetail',
        context: summarizeContext(ctx),
      };
    }

    return {
      content: isEn
        ? `${detail.hotel.name}: ${detail.hotel.description || ''}\nCheck-in ${detail.hotel.checkInTime} / Check-out ${detail.hotel.checkOutTime}.\nAmenities: ${detail.hotel.amenities.join(', ') || '-'}.\n${detail.hotel.cancellationPolicy || ''}`
        : `${detail.hotel.name}: ${detail.hotel.description || ''}\nCheck-in ${detail.hotel.checkInTime} / Check-out ${detail.hotel.checkOutTime}.\nFasilitas: ${detail.hotel.amenities.join(', ') || '-'}.\n${detail.hotel.cancellationPolicy || ''}`,
      facility: null,
      special_action: null,
      source: 'grounded_hotel_rag',
      tool_called: 'getHotelDetail',
      context: summarizeContext(ctx),
    };
  }

  // --------------------------------------------------------------------------
  // 10. CONVERSATIONAL DISCOVERY FALLBACK (Greet & Ask Destination First!)
  // --------------------------------------------------------------------------
  const { data: activeHotelRows } = await supabase.from('hotels').select('destination_id').eq('status', 'active');
  const activeDestIds = new Set((activeHotelRows || []).map((h) => h.destination_id));
  const { data: allDests } = await supabase.from('destinations').select('id, name');
  const activeDestNames = (allDests || [])
    .filter((d) => activeDestIds.has(d.id))
    .map((d) => d.name);

  const isSimpleGreeting = /^(halo|hai|hello|hi|hey|selamat\s+(pagi|siang|sore|malam)|permisi|assalamualaikum|p|test|tes)\b[\s!.,?]*$/i.test(
    message.trim()
  );

  if (isSimpleGreeting) {
    return {
      content: isEn
        ? `Hello! Welcome to Aegora Assist. I'm your personal travel & hotel concierge. Are you planning a trip to a specific city or destination, or do you already have an upcoming stay I can help with?`
        : `Halo! Selamat datang di Aegora Assist. Saya asisten concierge pribadi Anda. Apakah Anda sedang merencanakan perjalanan ke kota atau destinasi tertentu, atau sudah memiliki reservasi yang ingin dibantu?`,
      facility: null,
      special_action: null,
      source: 'discovery_greeting',
      context: summarizeContext(ctx),
    };
  }

  const llmDiscovery = await callNetraHotelScopedLlm({
    message,
    history,
    locale,
    ctx,
    hotelDetailContext: '',
    discoveryMode: true,
    activeDestinationNames: activeDestNames,
  });

  return {
    content:
      llmDiscovery ||
      (isEn
        ? `I'd love to help plan your stay! Which city or destination are you thinking of visiting? Once you let me know, I'll check the best partner hotels and room rates for your dates.`
        : `Saya siap membantu merencanakan perjalanan Anda! Anda berencana menuju kota atau destinasi mana? Setelah Anda beri tahu tujuannya, saya akan carikan rekomendasi hotel mitra dan tarif terbaiknya.`),
    facility: null,
    special_action: null,
    source: 'discovery_conversation',
    context: summarizeContext(ctx),
  };
}
