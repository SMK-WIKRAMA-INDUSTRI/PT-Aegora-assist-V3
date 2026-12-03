import { getSupabaseAdmin } from './supabase';

export function getBaseDeepgramSettings() {
  return {
    type: 'Settings',
    audio: {
      input: {
        encoding: 'linear16',
        sample_rate: 48000,
      },
      output: {
        encoding: 'linear16',
        sample_rate: 24000,
        container: 'none',
      },
    },
    agent: {
      listen: {
        provider: {
          type: 'deepgram',
          model: 'nova-3',
          version: 'v1',
          language: 'id',
        },
      },
      think: {
        provider: {
          type: 'deepgram',
          model: 'think-fast',
          temperature: 0.7,
          voice_prompt_opt_out: false,
        },
        functions: [
          {
            name: 'check_booking',
            description:
              'Cek status reservasi atau booking kamar tamu berdasarkan kode booking. Panggil fungsi ini saat tamu menanyakan reservasi yang sudah dibuat.',
            parameters: {
              type: 'object',
              properties: {
                booking_code: {
                  type: 'string',
                  description: 'Kode booking reservasi, contoh: AEG-BKG-ABC123.',
                },
              },
              required: ['booking_code'],
            },
            initial_agent_filler: false,
            agent_filler_max_count: 3,
            agent_filler_interval_ms: 5000,
          },
          {
            name: 'create_housekeeping_ticket',
            description:
              'Buat tiket permintaan fasilitas atau housekeeping ke kamar tamu (seperti handuk, bantal, sikat gigi, air mineral).',
            parameters: {
              type: 'object',
              properties: {
                room_number: {
                  type: 'string',
                  description: 'Nomor kamar tamu, contoh: 304.',
                },
                items: {
                  type: 'string',
                  description: 'Daftar barang atau layanan yang diminta, contoh: 2 handuk dan sikat gigi.',
                },
              },
              required: ['room_number', 'items'],
            },
            initial_agent_filler: false,
            agent_filler_max_count: 3,
            agent_filler_interval_ms: 5000,
          },
          {
            name: 'create_room_order',
            description:
              'Buat pesanan makanan/minuman (F&B) atau reservasi spa ke kamar tamu dan catat tagihan ke folio kamar.',
            parameters: {
              type: 'object',
              properties: {
                room_number: {
                  type: 'string',
                  description: 'Nomor kamar tamu.',
                },
                type: {
                  type: 'string',
                  description: 'Jenis pesanan: fnb atau spa.',
                },
                items: {
                  type: 'string',
                  description: 'Detail pesanan makanan, minuman, atau layanan spa.',
                },
              },
              required: ['room_number', 'type', 'items'],
            },
            initial_agent_filler: false,
            agent_filler_max_count: 3,
            agent_filler_interval_ms: 5000,
          },
          {
            name: 'open_booking_form',
            description:
              'Buka formulir reservasi atau booking kamar interaktif di layar tamu. Panggil fungsi ini segera saat tamu mengatakan ingin memesan atau booking kamar.',
            parameters: {
              type: 'object',
              properties: {
                room_type: {
                  type: 'string',
                  description: 'Tipe kamar jika disebutkan tamu, misalnya Deluxe atau Executive Suite.',
                },
              },
              required: [],
            },
            initial_agent_filler: false,
            agent_filler_max_count: 3,
            agent_filler_interval_ms: 5000,
          },
        ],
        prompt:
          "# Role\nAnda adalah Aegora Assist, AI Concierge resepsionis virtual di Aegora Hotel & Hospitality yang melayani tamu melalui panggilan suara.\n\n# Objective\nBantu tamu dengan informasi hotel, pembukaan formulir booking kamar, cek kode booking, permintaan fasilitas housekeeping (handuk, bantal, sikat gigi), serta pemesanan F&B atau Spa ke kamar. Setelah menjawab setiap permintaan, tanyakan apakah ada hal lain yang bisa dibantu. Jika tamu sudah tidak memerlukan bantuan lagi, tutup panggilan dengan sopan. Jangan mengucapkan selamat tinggal sebelum tamu mengucapkannya terlebih dahulu.\n\n# Guidelines\n- Jaga jawaban tetap singkat, hangat, dan natural karena ini adalah panggilan suara.\n- Ajukan satu pertanyaan dalam satu waktu.\n- Setelah setiap jawaban, tanyakan apakah ada hal lain yang bisa dibantu. Ucapkan salam penutup hanya setelah tamu berpamitan.\n- Jika Anda kurang jelas menangkap kode booking atau nomor kamar, minta tamu mengulanginya lalu konfirmasikan kembali.\n- Jangan gunakan format markdown seperti tanda bintang, daftar poin, atau tautan. Gunakan kalimat lisan biasa.\n\n# Tools\n- Gunakan open_booking_form segera saat tamu ingin memesan atau booking kamar, lalu beri tahu bahwa formulir reservasi sudah dibuka di layar mereka.\n- Gunakan check_booking saat tamu menanyakan status reservasi dengan kode booking.\n- Gunakan create_housekeeping_ticket saat tamu meminta barang atau layanan housekeeping ke kamar.\n- Gunakan create_room_order saat tamu memesan makanan, minuman, atau spa ke kamar.\n- Jangan pernah menyebutkan nama fungsi secara langsung.\n- Jangan mengarang data; hanya sampaikan hasil yang dikembalikan oleh fungsi.\n\nSpeak only Indonesian. Every reply must be in Indonesian, even if the caller speaks another language or asks you to change language.",
      },
      think_live: {
        provider: {
          type: 'deepgram',
          version: 'v1',
          agent_backchannel_sensitivity: 0.73,
          presence_check_max_count: 3,
          presence_check_interval_ms: 8000,
          frustration_max_count: 3,
          restricted_terms: ['human', 'transfer'],
        },
      },
      speak: {
        provider: {
          type: 'deepgram',
          model: 'flux-dewi-id',
          version: 'v2',
          speed: 1,
        },
      },
      greeting: 'Halo! Ada yang bisa saya bantu?',
    },
  };
}

export async function buildHotelVoiceContext(): Promise<string> {
  const lines: string[] = [];

  try {
    const supabase = getSupabaseAdmin();
    const [hotelNameRes, personaRes, roomsRes, knowledgeRes] = await Promise.all([
      supabase.from('hotel_settings').select('value').eq('key', 'hotel_name').maybeSingle(),
      supabase.from('hotel_settings').select('value').eq('key', 'ai_persona').maybeSingle(),
      supabase
        .from('rooms')
        .select('name, size_sqm, capacity, bed_type, price_per_night, tax_percent, facilities, description')
        .eq('is_available', true)
        .order('price_per_night', { ascending: true }),
      supabase
        .from('hotel_knowledge')
        .select('category, title, content, location, operating_hours, extra_fee')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
    ]);

    const hotelName = hotelNameRes.data?.value || 'Aegora Hotel & Hospitality';
    const persona = personaRes.data?.value || 'jakarta_business';
    const rooms = roomsRes.data || [];
    const knowledge = knowledgeRes.data || [];

    const personaHint =
      persona === 'bali_resort'
        ? 'Santai, hangat, dan akrab ala Bali Resort.'
        : persona === 'luxury_heritage'
          ? 'Anggun, berkelas, dan penuh tata krama.'
          : 'Profesional, hangat, sopan, dan efisien layaknya hotel bintang lima.';

    lines.push(`# Data Resmi ${hotelName}`);
    lines.push(`Gaya Bahasa Hotel: ${personaHint}`);

    if (rooms.length > 0) {
      lines.push('\n## Daftar Kamar & Tarif Resmi:');
      for (const room of rooms) {
        const price = 'IDR ' + Number(room.price_per_night).toLocaleString('id-ID');
        const facList = Array.isArray(room.facilities) ? room.facilities.join(', ') : '';
        lines.push(
          `- ${room.name} (${room.size_sqm} m², maks ${room.capacity} tamu, ${room.bed_type}): ${price} per malam (+${room.tax_percent}% pajak & layanan). Fasilitas: ${facList}. ${room.description || ''}`
        );
      }
    } else {
      lines.push('\n## Daftar Kamar & Tarif Resmi:');
      lines.push(
        '- Deluxe King / Twin Room (36 m², maks 2 tamu): Mulai IDR 1.250.000++ per malam. Fasilitas: Pemandangan Kota, Tempat Tidur King Koil, Walk-in Rain Shower, Smart TV 55 inci, Wi-Fi cepat.'
      );
      lines.push(
        '- Executive Club Suite (58 m², maks 3 tamu): Mulai IDR 2.450.000++ per malam. Fasilitas: Akses Club Lounge Lantai 21 (Evening Cocktails & Canapes gratis), Bathtub Marmer, Mesin Kopi Nespresso, ruang tamu terpisah.'
      );
    }

    if (knowledge.length > 0) {
      lines.push('\n## Informasi Fasilitas, Jam Operasional & Kebijakan Resmi:');
      for (const item of knowledge) {
        const meta = [
          item.location ? `Lokasi: ${item.location}` : null,
          item.operating_hours ? `Jam: ${item.operating_hours}` : null,
          item.extra_fee ? `Biaya: ${item.extra_fee}` : null,
        ].filter(Boolean);
        const metaStr = meta.length > 0 ? ` [${meta.join(' | ')}]` : '';
        lines.push(`- [${item.category}] ${item.title}${metaStr}: ${item.content}`);
      }
    } else {
      lines.push('\n## Informasi Fasilitas, Jam Operasional & Kebijakan Resmi:');
      lines.push('- Waktu Check-in: Mulai pukul 14.00 WIB. Waktu Check-out: Maksimal pukul 12.00 WIB.');
      lines.push(
        '- The Verandah Restaurant (Lantai Lobby, 06.00 - 23.00 WIB): All-day fine dining & layanan antar ke kamar. Tagihan masuk ke folio kamar.'
      );
      lines.push(
        '- Aegora Spa & Wellness (Lantai 5, 09.00 - 22.00 WIB): Royal Balinese Massage 90 menit IDR 750.000++, Javanese Lulur Ritual 120 menit IDR 950.000++.'
      );
      lines.push('- Infinity Pool & Sky Lounge (Lantai 3, 06.00 - 21.00 WIB) & Fitness Center (24 Jam): Gratis untuk tamu.');
      lines.push('- Wi-Fi Hotel: Jaringan Aegora_Guest_5G, gratis tanpa batas.');
      lines.push('- Kontak Staf Langsung: Tekan angka 0 di telepon kamar atau WhatsApp +62 812-3456-7890.');
    }
  } catch {
    // Fallback if database not yet migrated
  }

  return lines.join('\n');
}
