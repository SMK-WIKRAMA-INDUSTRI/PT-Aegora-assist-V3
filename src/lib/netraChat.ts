import { prisma } from './prisma';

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
  await prisma.urgentEscalation.create({
    data: {
      sessionId: sessionId || null,
      roomNumber: room || 'Tidak disebut',
      guestMessage: message,
      sentiment: 'emergency',
      priority: 'critical',
      status: 'open',
    },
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
  await prisma.urgentEscalation.create({
    data: {
      sessionId: sessionId || null,
      roomNumber: room || 'Tidak disebut',
      guestMessage: message,
      sentiment: 'angry',
      priority: 'critical',
      status: 'open',
    },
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

  await prisma.housekeepingTicket.create({
    data: {
      ticketCode,
      sessionId: sessionId || null,
      roomNumber: room,
      items: message,
      status: 'pending',
    },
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
  sessionId?: string | null,
  locale = 'id'
): Promise<ChatAiResult | null> {
  if (!/(pesan|order|mau makan|nasi goreng|kopi|teh|jus|wagyu|spa|pijat|massage|lulur)/i.test(message)) {
    return null;
  }
  if (/(pesan kamar|booking kamar|book room|reservasi kamar)/i.test(message)) {
    return null;
  }

  const isSpa = /(spa|pijat|massage|lulur|aromaterapi)/i.test(message);
  const type = isSpa ? 'spa' : 'fnb';
  const room = extractRoomNumber(message) || 'Belum disebut';
  const orderCode = randomCode('ORD');

  await prisma.roomOrder.create({
    data: {
      orderCode,
      sessionId: sessionId || null,
      roomNumber: room,
      type,
      itemsJson: { request_text: message },
      totalAmount: 0,
      billedToFolio: true,
      status: 'confirmed',
    },
  });

  const content =
    locale === 'en'
      ? `${isSpa ? 'Spa Reservation' : 'F&B Order'} Confirmed (${orderCode})\n\nYour ${isSpa ? 'spa session' : 'dining order'} for ${room === 'Belum disebut' ? 'your room' : `Room ${room}`} has been logged and billed directly to your Room Folio.`
      : `${isSpa ? 'Reservasi Aegora Spa' : 'Pesanan F&B The Verandah'} Dikonfirmasi (${orderCode})\n\nPesanan Anda untuk ${room === 'Belum disebut' ? 'kamar Anda' : `Kamar ${room}`} telah diproses dan tagihannya otomatis dicatat ke Folio Kamar Anda.`;

  return {
    content,
    facility: null,
    special_action: { type: 'room_order', order_code: orderCode, order_type: type, room },
    source: 'folio_order_dispatch',
  };
}

function detectBookingIntent(message: string, locale = 'id'): ChatAiResult | null {
  if (!/(pesan kamar|booking kamar|book a room|reservasi kamar|ingin menginap|mau menginap|book room)/i.test(message)) {
    return null;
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
    const [rooms, knowledge] = await Promise.all([
      prisma.room.findMany({ where: { isAvailable: true }, orderBy: { pricePerNight: 'asc' } }),
      prisma.hotelKnowledge.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
    ]);

    if (rooms.length > 0) {
      lines.push('=== DAFTAR KAMAR RESMI AEGORA HOTEL ===');
      for (const r of rooms) {
        const price = 'IDR ' + Number(r.pricePerNight).toLocaleString('id-ID');
        const fac = Array.isArray(r.facilities) ? r.facilities.join(', ') : '';
        lines.push(
          `- ${r.name} (${r.sizeSqm} m², maks ${r.capacity} tamu, ${r.bedType}): ${price}/malam (+${r.taxPercent}% pajak). Fasilitas: ${fac}. ${r.description || ''}`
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
  docContext: string | null
): Promise<string | null> {
  const apiKey = (process.env.NETRA_API_KEY || '').trim();
  if (!apiKey || apiKey === 'YOUR_NETRA_API_KEY_HERE') {
    return null;
  }

  const baseUrl = (process.env.NETRA_API_URL || 'https://api.netraruntime.com/v1').replace(/\/+$/, '');
  const model = process.env.NETRA_MODEL || 'deepseek/deepseek-v4.1-flash';
  const temperature = Number(process.env.NETRA_TEMPERATURE || 0.7);
  const maxTokens = Number(process.env.NETRA_MAX_TOKENS || 1500);

  const hotelNameSetting = await prisma.hotelSetting.findUnique({ where: { key: 'hotel_name' } }).catch(() => null);
  const personaSetting = await prisma.hotelSetting.findUnique({ where: { key: 'ai_persona' } }).catch(() => null);
  const hotelName = hotelNameSetting?.value || 'Aegora Hotel & Hospitality';
  const persona = personaSetting?.value || 'jakarta_business';

  const dbKnowledge = await buildDatabaseKnowledgeContext();
  const isFollowUp = history.length > 0;

  let systemContent =
    locale === 'en'
      ? `You are 'Aegora Assist', the 5-star virtual front-office concierge of ${hotelName}. Persona: ${persona}. ${isFollowUp ? 'Do NOT repeat formal introductions.' : 'Greet warmly and help directly.'} Mirror the guest's language. Do NOT use markdown formatting such as **, *, #, or backticks; write clean, natural plain text. Ground answers strictly in official hotel data:\n${dbKnowledge}`
      : `Anda adalah 'Aegora Assist', AI Concierge Front Office resmi ${hotelName}. Gaya bahasa: ${persona}. ${isFollowUp ? 'JANGAN mengulang salam perkenalan lagi, langsung jawab inti pertanyaan.' : 'Sapa hangat lalu bantu tamu.'} Balas dalam bahasa yang sama dengan tamu. JANGAN gunakan simbol markdown seperti **, *, #, atau backtick; tulis dengan kalimat biasa yang rapi dan natural. Jawab berdasarkan data resmi hotel:\n${dbKnowledge}`;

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
  sessionId?: string | null
): Promise<ChatAiResult> {
  const emergency = await detectEmergencySituation(message, sessionId, locale);
  if (emergency) return emergency;

  const complaint = await detectUrgentComplaint(message, sessionId, locale);
  if (complaint) return complaint;

  const hk = await detectHousekeepingRequest(message, sessionId, locale);
  if (hk) return hk;

  const order = await detectRoomOrderRequest(message, sessionId, locale);
  if (order) return order;

  const booking = detectBookingIntent(message, locale);
  if (booking) return booking;

  let docContext: string | null = null;
  if (sessionId) {
    const docs = await prisma.chatDocument
      .findMany({ where: { sessionId }, orderBy: { createdAt: 'desc' }, take: 3 })
      .catch(() => []);
    if (docs.length > 0) {
      docContext = docs.map((d) => `[${d.fileName}]: ${d.extractedText || ''}`).join('\n');
    }
  }

  try {
    const aiReply = await callNetraApi(message, history, locale, docContext);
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
