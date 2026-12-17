import { getSupabaseAdmin } from './supabase';
import { getAiConfig } from './env';
import { resolveConversationContext } from './tenant';
import type { SerializedBooking } from './bookings';

export interface ChatHistoryItem {
  role: string;
  content: string;
}

export interface ChatAiResult {
  content: string;
  facility: Record<string, unknown> | null;
  special_action: Record<string, unknown> | null;
  source: string;
}

function randomCode(prefix: string, len = 5): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${out}`;
}

function extractRoomNumber(message: string): string | null {
  const match = message.match(/(?:kamar|room|no\.?|nomor)\s*#?\s*(\d{2,4})/i);
  if (match) return match[1];
  const standalone = message.match(/\b([1-9]\d{2})\b/);
  return standalone ? standalone[1] : null;
}

async function detectEmergencySituation(
  message: string,
  sessionId?: string | null,
  locale = 'id'
): Promise<ChatAiResult | null> {
  if (!/(kebakaran|api|asap|pingsan|sesak|serangan jantung|darurat|emergency|pencuri|maling|darah|ambulan)/i.test(message)) {
    return null;
  }

  const room = extractRoomNumber(message);
  const { conversationId, hotelId } = await resolveConversationContext(sessionId);
  const supabase = getSupabaseAdmin();
  await supabase.from('urgent_escalations').insert({
    hotel_id: hotelId,
    conversation_id: conversationId,
    room_number: room || 'Tidak disebut',
    guest_message: message,
    sentiment: 'emergency',
    priority: 'critical',
    status: 'open',
    updated_at: new Date().toISOString(),
  });
  await supabase.from('tasks').insert({
    hotel_id: hotelId,
    conversation_id: conversationId,
    task_code: randomCode('CMP'),
    department: 'complaints',
    title: 'Emergency Safety Alert',
    description: message,
    room_number: room || 'Tidak disebut',
    priority: 'critical',
    status: 'pending',
    updated_at: new Date().toISOString(),
  });

  const content =
    locale === 'en'
      ? `URGENT SAFETY ALERT: Our Duty Manager and Security/Medical team have been alerted immediately${room ? ` for Room ${room}` : ''}. Please dial ext. 0 from your room phone or call +62 812-3456-7890 right away.`
      : `PERINGATAN DARURAT: Tim Duty Manager, Keamanan, dan Medis kami telah menerima peringatan prioritas tinggi${room ? ` untuk Kamar ${room}` : ''}. Mohon segera tekan angka 0 pada telepon kamar atau hubungi +62 812-3456-7890.`;

  return {
    content,
    facility: null,
    special_action: { type: 'emergency_escalation', room },
    source: 'emergency_detector',
  };
}

async function detectUrgentComplaint(
  message: string,
  sessionId?: string | null,
  locale = 'id'
): Promise<ChatAiResult | null> {
  if (!/(bocor|berisik|rusak|bau|kotor|kecewa|marah|parah|komplain|protes|mati lampu|air mati|tidak dingin|panas banget)/i.test(message)) {
    return null;
  }

  const room = extractRoomNumber(message);
  const { conversationId, hotelId } = await resolveConversationContext(sessionId);
  const supabase = getSupabaseAdmin();
  await supabase.from('urgent_escalations').insert({
    hotel_id: hotelId,
    conversation_id: conversationId,
    room_number: room || 'Tidak disebut',
    guest_message: message,
    sentiment: 'angry',
    priority: 'critical',
    status: 'open',
    updated_at: new Date().toISOString(),
  });
  await supabase.from('tasks').insert({
    hotel_id: hotelId,
    conversation_id: conversationId,
    task_code: randomCode('CMP'),
    department: 'complaints',
    title: 'Urgent Guest Complaint',
    description: message,
    room_number: room || 'Tidak disebut',
    priority: 'critical',
    status: 'pending',
    updated_at: new Date().toISOString(),
  });

  const content =
    locale === 'en'
      ? `I sincerely apologize for the inconvenience you are experiencing${room ? ` in Room ${room}` : ''}. I have immediately escalated this to our Duty Manager & Engineering Team for priority handling. A staff member will reach out or visit shortly.`
      : `Kami mohon maaf sebesar-besarnya atas ketidaknyamanan yang Anda alami${room ? ` di Kamar ${room}` : ''}. Keluhan Anda telah langsung kami eskalasikan ke Duty Manager & Tim Engineering sebagai prioritas utama. Staf kami akan segera menghubungi dan menanganinya.`;

  return {
    content,
    facility: null,
    special_action: { type: 'urgent_escalation', room },
    source: 'sentiment_escalation',
  };
}

async function detectHousekeepingRequest(
  message: string,
  sessionId?: string | null,
  locale = 'id'
): Promise<ChatAiResult | null> {
  if (!/(handuk|towel|sikat gigi|pasta gigi|sabun|shampoo|bantal|selimut|air mineral|housekeeping|bersihkan kamar|ganti sprei|setrika)/i.test(message)) {
    return null;
  }

  const room = extractRoomNumber(message) || 'Belum disebut';
  const ticketCode = randomCode('HK');
  const { conversationId, hotelId } = await resolveConversationContext(sessionId);
  const supabase = getSupabaseAdmin();

  await supabase.from('housekeeping_tickets').insert({
    hotel_id: hotelId,
    conversation_id: conversationId,
    ticket_code: ticketCode,
    room_number: room,
    items: message,
    status: 'pending',
    updated_at: new Date().toISOString(),
  });
  await supabase.from('tasks').insert({
    hotel_id: hotelId,
    conversation_id: conversationId,
    task_code: ticketCode,
    department: 'housekeeping',
    title: 'Housekeeping Request',
    description: message,
    room_number: room,
    priority: 'normal',
    status: 'pending',
    updated_at: new Date().toISOString(),
  });

  const content =
    locale === 'en'
      ? `Housekeeping Ticket Created (${ticketCode})\n\nYour request for ${room === 'Belum disebut' ? 'your room' : `Room ${room}`} has been forwarded to our Housekeeping team. Estimated delivery: 10–15 minutes.`
      : `Tiket Housekeeping Berhasil Dibuat (${ticketCode})\n\nPermintaan Anda untuk ${room === 'Belum disebut' ? 'kamar Anda' : `Kamar ${room}`} telah diteruskan ke tim Housekeeping. Petugas kami akan mengantarkannya dalam estimasi 10–15 menit.`;

  return {
    content,
    facility: null,
    special_action: { type: 'housekeeping_ticket', ticket_code: ticketCode, room },
    source: 'housekeeping_dispatch',
  };
}

async function detectRoomOrderRequest(
  message: string,
  _sessionId?: string | null,
  locale = 'id'
): Promise<ChatAiResult | null> {
  if (!/(pesan|order|mau makan|nasi goreng|kopi|teh|jus|wagyu|spa|pijat|massage|lulur)/i.test(message)) {
    return null;
  }
  if (/(pesan kamar|booking kamar|book room|reservasi kamar)/i.test(message)) {
    return null;
  }

  // Guardrail: block folio orders originating from public chat until guest check-in verification is implemented.
  const content =
    locale === 'en'
      ? 'Room folio orders via public chat are currently unavailable until in-house check-in verification is active. Please contact our Front Desk or hotel staff directly to place an F&B or Spa order to your room folio.'
      : 'Pesanan ke folio kamar melalui chat publik saat ini dinonaktifkan sementara hingga verifikasi check-in tamu aktif. Silakan hubungi Front Desk atau staf hotel secara langsung untuk memesan layanan F&B atau Spa ke folio kamar Anda.';

  return {
    content,
    facility: null,
    special_action: { type: 'folio_order_blocked' },
    source: 'folio_order_guardrail',
  };
}

function detectBookingIntent(
  message: string,
  locale = 'id',
  existingBookings: SerializedBooking[] = [],
  history: ChatHistoryItem[] = []
): ChatAiResult | null {
  const prevAssistant = [...history].reverse().find((h) => h.role === 'assistant');
  const askedRepeatConfirm = Boolean(
    prevAssistant &&
      /(sudah memiliki reservasi kamar|already has the following room reservation)/i.test(prevAssistant.content)
  );

  if (
    askedRepeatConfirm &&
    /(^|\b)(ya|iya|yes|lanjut|lanjutkan|tetap pesan|pesan lagi|betul|ok|oke|confirm|yakin|mau)(\b|$)/i.test(
      message.trim()
    )
  ) {
    const content =
      locale === 'en'
        ? 'Understood! Please complete the Interactive Room Reservation Form below for your additional room reservation.'
        : 'Baik! Silakan lengkapi Formulir Reservasi Kamar Interaktif di bawah ini untuk pemesanan kamar tambahan Anda.';
    return {
      content,
      facility: null,
      special_action: { type: 'booking_form' },
      source: 'booking_intent_confirmed',
    };
  }

  if (!/(pesan kamar|booking kamar|book a room|reservasi kamar|ingin menginap|mau menginap|book room|pesan lagi)/i.test(message)) {
    return null;
  }

  if (existingBookings.length > 0) {
    const listLines = existingBookings
      .map(
        (b) =>
          `• ${b.roomType} (Kode: ${b.bookingCode} | ${b.checkInFormatted} - ${b.checkOutFormatted} | Status: ${b.statusLabel})`
      )
      .join('\n');

    const content =
      locale === 'en'
        ? `Your account already has the following room reservation(s):\n${listLines}\n\nWould you like to confirm that you want to book another room?`
        : `Akun Anda tercatat sudah memiliki reservasi kamar berikut:\n${listLines}\n\nApakah Anda ingin mengonfirmasi untuk memesan kamar lagi?`;

    return {
      content,
      facility: null,
      special_action: { type: 'booking_confirm_repeat', bookings: existingBookings },
      source: 'booking_repeat_confirm',
    };
  }

  const content =
    locale === 'en'
      ? 'With pleasure! Please complete our Interactive Room Reservation Form below so our team can confirm your stay immediately.'
      : 'Dengan senang hati! Silakan lengkapi Formulir Reservasi Kamar Interaktif di bawah ini agar tim kami dapat segera memproses pemesanan kamar Anda.';

  return {
    content,
    facility: null,
    special_action: { type: 'booking_form' },
    source: 'booking_intent',
  };
}

async function buildDatabaseKnowledgeContext(): Promise<string> {
  const lines: string[] = [];
  try {
    const supabase = getSupabaseAdmin();
    const [roomsRes, knowledgeRes] = await Promise.all([
      supabase
        .from('rooms')
        .select('name, size_sqm, capacity, bed_type, price_per_night, tax_percent, facilities, description')
        .eq('is_available', true)
        .order('price_per_night', { ascending: true }),
      supabase
        .from('hotel_knowledge')
        .select('category, title, content')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
    ]);

    const rooms = roomsRes.data || [];
    const knowledge = knowledgeRes.data || [];

    if (rooms.length > 0) {
      lines.push('=== DAFTAR KAMAR RESMI AEGORA HOTEL ===');
      for (const r of rooms) {
        const price = 'IDR ' + Number(r.price_per_night).toLocaleString('id-ID');
        const fac = Array.isArray(r.facilities) ? r.facilities.join(', ') : '';
        lines.push(
          `- ${r.name} (${r.size_sqm} m², maks ${r.capacity} tamu, ${r.bed_type}): ${price}/malam (+${r.tax_percent}% pajak). Fasilitas: ${fac}. ${r.description || ''}`
        );
      }
    }

    if (knowledge.length > 0) {
      lines.push('\n=== FASILITAS, JAM OPERASIONAL & KEBIJAKAN RESMI ===');
      for (const k of knowledge) {
        lines.push(`- [${k.category}] ${k.title}: ${k.content}`);
      }
    }
  } catch {
    // ignore if db not ready
  }
  return lines.join('\n');
}

async function callNetraApi(
  message: string,
  history: ChatHistoryItem[],
  locale: string,
  docContext: string | null,
  existingBookings: SerializedBooking[] = [],
  hotelId = 1
): Promise<string | null> {
  const aiConfig = getAiConfig();
  const apiKey = aiConfig.netraApiKey;
  if (!apiKey || apiKey === 'YOUR_NETRA_API_KEY_HERE') {
    return null;
  }

  const baseUrl = aiConfig.netraApiUrl.replace(/\/+$/, '');
  const model = aiConfig.netraModel;
  const temperature = Number(process.env.NETRA_TEMPERATURE || 0.7);
  const maxTokens = Number(process.env.NETRA_MAX_TOKENS || 1500);

  const supabase = getSupabaseAdmin();
  const [hotelNameRes, personaRes] = await Promise.all([
    supabase.from('hotel_settings').select('value').eq('hotel_id', hotelId).eq('key', 'hotel_name').maybeSingle(),
    supabase.from('hotel_settings').select('value').eq('hotel_id', hotelId).eq('key', 'ai_persona').maybeSingle(),
  ]);
  const hotelName = hotelNameRes.data?.value || 'Aegora Hotel & Hospitality';
  const persona = personaRes.data?.value || 'jakarta_business';

  const dbKnowledge = await buildDatabaseKnowledgeContext();
  const isFollowUp = history.length > 0;

  let systemContent =
    locale === 'en'
      ? `You are 'Aegora Assist', the 5-star virtual front-office concierge of ${hotelName}. Persona: ${persona}. ${isFollowUp ? 'Do NOT repeat formal introductions.' : 'Greet warmly and help directly.'} Mirror the guest's language. Do NOT use markdown formatting such as **, *, #, or backticks; write clean, natural plain text. Ground answers strictly in official hotel data:\n${dbKnowledge}`
      : `Anda adalah 'Aegora Assist', AI Concierge Front Office resmi ${hotelName}. Gaya bahasa: ${persona}. ${isFollowUp ? 'JANGAN mengulang salam perkenalan lagi, langsung jawab inti pertanyaan.' : 'Sapa hangat lalu bantu tamu.'} Balas dalam bahasa yang sama dengan tamu. JANGAN gunakan simbol markdown seperti **, *, #, atau backtick; tulis dengan kalimat biasa yang rapi dan natural. Jawab berdasarkan data resmi hotel:\n${dbKnowledge}`;

  if (existingBookings.length > 0) {
    const bList = existingBookings
      .map((b) => `- ${b.roomType} (Kode: ${b.bookingCode}, ${b.checkInFormatted} s/d ${b.checkOutFormatted}, Status: ${b.statusLabel})`)
      .join('\n');
    systemContent += `\n\nRiwayat Reservasi Kamar Tamu Saat Ini:\n${bList}\nJika tamu berniat memesan kamar lagi, sebutkan kamar yang sudah dipesan dan konfirmasi terlebih dahulu apakah tamu yakin ingin memesan kamar tambahan.`;
  }

  if (docContext) {
    systemContent += `\n\nKonteks Dokumen PDF Tamu:\n${docContext.slice(0, 3000)}`;
  }

  const messages = [
    { role: 'system', content: systemContent },
    ...history.map((h) => ({ role: h.role === 'assistant' ? 'assistant' : 'user', content: h.content })),
    { role: 'user', content: message },
  ];

  const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, stream: false }),
    signal: AbortSignal.timeout(Number(process.env.NETRA_TIMEOUT || 30) * 1000),
  });

  if (!res.ok) return null;
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || null;
}

function generateSimulatedHotelResponse(message: string, locale = 'id'): ChatAiResult {
  const lower = message.toLowerCase();

  if (/(ulang tahun|birthday|honeymoon|anniversary|bulan madu)/.test(lower)) {
    return {
      content:
        locale === 'en'
          ? 'Happy celebration! We offer a **Romantic Rose & Artisanal Cake Package** (IDR 350.000) or **30% Off Executive Club Suite Upgrade**. Would you like us to prepare this surprise?'
          : 'Selamat merayakan momen spesial Anda! Kami menyediakan **Paket Dekorasi Mawar Romantis & Artisanal Cake** (IDR 350.000) atau **Upgrade Executive Club Suite (Diskon 30%)**. Apakah Anda ingin kami siapkan kejutan ini?',
      facility: null,
      special_action: { type: 'proactive_upsell' },
      source: 'simulated_upsell',
    };
  }

  if (/(kamar|room|deluxe|suite|tarif|harga)/.test(lower)) {
    return {
      content:
        locale === 'en'
          ? 'We offer two signature room types:\n• **Deluxe King / Twin Room (36 m²):** Starting from **IDR 1.250.000++/night**\n• **Executive Club Suite (58 m²):** Starting from **IDR 2.450.000++/night** (includes Club Lounge Lt. 21 access)\n\nType *"Book room"* if you would like to open our reservation form.'
          : 'Kami memiliki dua pilihan kamar unggulan:\n• **Deluxe King / Twin Room (36 m²):** Mulai **IDR 1.250.000++/malam**\n• **Executive Club Suite (58 m²):** Mulai **IDR 2.450.000++/malam** (termasuk akses Club Lounge Lt. 21)\n\nKetik *"Pesan kamar"* jika Anda ingin membuka formulir reservasi instan.',
      facility: null,
      special_action: null,
      source: 'simulated',
    };
  }

  if (/(sarapan|breakfast|restoran|verandah|fasilitas|kolam|pool|gym|wifi|wi-fi|shuttle)/.test(lower)) {
    return {
      content:
        locale === 'en'
          ? 'Here are our hotel facilities & schedules:\n• **The Verandah Restaurant (Lobby):** 06:00 – 23:00 WIB\n• **Infinity Pool & Sky Lounge (3rd Fl):** 06:00 – 21:00 WIB\n• **Aegora Spa (5th Fl):** 09:00 – 22:00 WIB\n• **Fitness Center:** Open 24 Hours\n• **Guest Wi-Fi:** `Aegora_Guest_5G` (complimentary)'
          : 'Berikut informasi fasilitas & jadwal operasional hotel:\n• **The Verandah Restaurant (Lobby):** 06.00 – 23.00 WIB\n• **Infinity Pool & Sky Lounge (Lt. 3):** 06.00 – 21.00 WIB\n• **Aegora Spa & Wellness (Lt. 5):** 09.00 – 22.00 WIB\n• **Fitness Center:** Buka 24 Jam\n• **Wi-Fi Tamu:** `Aegora_Guest_5G` (gratis tanpa batas)',
      facility: null,
      special_action: null,
      source: 'simulated',
    };
  }

  return {
    content:
      locale === 'en'
        ? 'Thank you for contacting **Aegora Assist**. I can help with room reservations, The Verandah dining orders, Aegora Spa schedules, or housekeeping requests. How may I assist you today?'
        : 'Terima kasih telah menghubungi **Aegora Assist**. Saya siap membantu reservasi kamar, pemesanan menu The Verandah, jadwal Aegora Spa, maupun permintaan housekeeping ke kamar Anda. Ada yang bisa dibantu?',
    facility: null,
    special_action: null,
    source: 'simulated',
  };
}

export async function generateChatResponse(
  message: string,
  history: ChatHistoryItem[] = [],
  locale = 'id',
  sessionId?: string | null,
  existingBookings: SerializedBooking[] = []
): Promise<ChatAiResult> {
  const emergency = await detectEmergencySituation(message, sessionId, locale);
  if (emergency) return emergency;

  const complaint = await detectUrgentComplaint(message, sessionId, locale);
  if (complaint) return complaint;

  const hk = await detectHousekeepingRequest(message, sessionId, locale);
  if (hk) return hk;

  const order = await detectRoomOrderRequest(message, sessionId, locale);
  if (order) return order;

  const booking = detectBookingIntent(message, locale, existingBookings, history);
  if (booking) return booking;

  let docContext: string | null = null;
  const { conversationId, hotelId } = await resolveConversationContext(sessionId);
  if (conversationId) {
    const supabase = getSupabaseAdmin();
    const { data: docs } = await supabase
      .from('chat_documents')
      .select('file_name, extracted_text')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(3);
    if (docs && docs.length > 0) {
      docContext = docs.map((d) => `[${d.file_name}]: ${d.extracted_text || ''}`).join('\n');
    }
  }

  try {
    const aiReply = await callNetraApi(message, history, locale, docContext, existingBookings, hotelId);
    if (aiReply) {
      return {
        content: aiReply,
        facility: null,
        special_action: null,
        source: 'netra_deepseek',
      };
    }
  } catch {
    // Fallback to simulated response
  }

  return generateSimulatedHotelResponse(message, locale);
}
