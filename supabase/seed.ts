import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { getSupabaseAdmin } from '../src/lib/supabase';

async function main() {
  const supabase = getSupabaseAdmin();
  const nowIso = new Date().toISOString();
  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Seed Destinations
  const { data: destinations, error: destErr } = await supabase
    .from('destinations')
    .upsert(
      [
        {
          name: 'Uluwatu, Bali',
          slug: 'uluwatu-bali',
          country: 'Indonesia',
          category: 'Coastal Cliffs',
          description:
            'Sanctuary batu kapur di atas Samudra Hindia dengan akses pantai tersembunyi dan spa holistik Nusantara.',
          description_en:
            'Limestone cliff sanctuary perched above the Indian Ocean with hidden cove access and holistic Balinese spa.',
          image_url:
            'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80',
          center_lat: -8.8291,
          center_lng: 115.0849,
          updated_at: nowIso,
        },
        {
          name: 'Santorini, Greece',
          slug: 'santorini-greece',
          country: 'Aegean Sea',
          category: 'Coastal Cliffs',
          description: 'Tebing kapur putih menghadap kaldera biru keemasan dengan kolam infinity pribadi.',
          description_en: 'Whitewashed limestone cliffs overlooking the golden caldera with a private infinity pool.',
          image_url:
            'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1000&q=80',
          center_lat: 36.3932,
          center_lng: 25.4615,
          updated_at: nowIso,
        },
      ],
      { onConflict: 'slug' }
    )
    .select('id, slug');

  if (destErr || !destinations) throw destErr || new Error('Failed to seed destinations');
  const destBaliId = destinations.find((d) => d.slug === 'uluwatu-bali')?.id;
  const destSantoriniId = destinations.find((d) => d.slug === 'santorini-greece')?.id;
  if (!destBaliId || !destSantoriniId) throw new Error('Missing seeded destination IDs');

  // 2. Seed Hotels (#1 & #2)
  const { data: hotels, error: hotelErr } = await supabase
    .from('hotels')
    .upsert(
      [
        {
          destination_id: destBaliId,
          name: 'Aegora Sanctuary Uluwatu',
          slug: 'aegora-sanctuary-uluwatu',
          status: 'active',
          commission_percent: 10.0,
          midtrans_merchant_id: 'AEG-ULUWATU-01',
          lat: -8.8291,
          lng: 115.0849,
          contact_email: 'concierge@aegora-uluwatu.com',
          contact_phone: '+62 812-3456-7890',
          address: 'Jl. Karang Putih No. 8, Uluwatu, Bali',
          description: 'Resor tebing pesisir flagship Aegora di Uluwatu dengan AI Concierge 24/7.',
          description_en: 'Aegora flagship coastal cliff resort in Uluwatu with 24/7 AI Concierge.',
          image_url:
            'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80',
          updated_at: nowIso,
        },
        {
          destination_id: destSantoriniId,
          name: 'Aegora Cliffside Santorini',
          slug: 'aegora-cliffside-santorini',
          status: 'active',
          commission_percent: 12.0,
          midtrans_merchant_id: 'AEG-SANTORINI-02',
          lat: 36.3932,
          lng: 25.4615,
          contact_email: 'concierge@aegora-santorini.com',
          contact_phone: '+30 2286 071234',
          address: 'Oia Cliff Walk 14, Santorini, Greece',
          description: 'Suite kaldera putih menghadap Laut Aegea dengan teras senja privat.',
          description_en: 'Whitewashed caldera suites overlooking the Aegean Sea with private sunset terraces.',
          image_url:
            'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1000&q=80',
          updated_at: nowIso,
        },
      ],
      { onConflict: 'slug' }
    )
    .select('id, slug');

  if (hotelErr || !hotels) throw hotelErr || new Error('Failed to seed hotels');
  const hotel1Id = hotels.find((h) => h.slug === 'aegora-sanctuary-uluwatu')?.id;
  const hotel2Id = hotels.find((h) => h.slug === 'aegora-cliffside-santorini')?.id;
  if (!hotel1Id || !hotel2Id) throw new Error('Missing seeded hotel IDs');

  // 3. Seed Users with RBAC
  await supabase.from('users').upsert(
    [
      {
        name: 'Aegora Platform Superadmin',
        email: 'superadmin@aegora.com',
        login_id: 'SA-AEGORA-001',
        password: passwordHash,
        role: 'superadmin',
        hotel_id: null,
        must_change_password: false,
        phone: '+62 811-0000-0001',
        updated_at: nowIso,
      },
      {
        name: 'Duty Manager & Staff Aegora Uluwatu',
        email: 'admin@aegora.com',
        login_id: 'HTL1-ADMIN',
        password: passwordHash,
        role: 'hotel_admin',
        hotel_id: hotel1Id,
        must_change_password: false,
        phone: '+62 811-9876-5432',
        updated_at: nowIso,
      },
      {
        name: 'Duty Manager Aegora Santorini',
        email: 'admin.santorini@aegora.com',
        login_id: 'HTL2-ADMIN',
        password: passwordHash,
        role: 'hotel_admin',
        hotel_id: hotel2Id,
        must_change_password: false,
        phone: '+30 2286 071234',
        updated_at: nowIso,
      },
      {
        name: 'Bpk. Hendra Wijaya',
        email: 'tamu@aegora.com',
        password: passwordHash,
        role: 'guest',
        hotel_id: null,
        must_change_password: false,
        phone: '+62 812-3456-7890',
        updated_at: nowIso,
      },
    ],
    { onConflict: 'email' }
  );

  // 4. Per-Hotel Settings
  await supabase.from('hotel_settings').upsert(
    [
      { hotel_id: hotel1Id, key: 'hotel_name', value: 'Aegora Sanctuary Uluwatu', updated_at: nowIso },
      { hotel_id: hotel1Id, key: 'ai_persona', value: 'jakarta_business', updated_at: nowIso },
      { hotel_id: hotel1Id, key: 'hotel_phone', value: '+62 812-3456-7890', updated_at: nowIso },
      { hotel_id: hotel1Id, key: 'proactive_upsell', value: '1', updated_at: nowIso },
      { hotel_id: hotel2Id, key: 'hotel_name', value: 'Aegora Cliffside Santorini', updated_at: nowIso },
      { hotel_id: hotel2Id, key: 'ai_persona', value: 'mediterranean_luxury', updated_at: nowIso },
      { hotel_id: hotel2Id, key: 'hotel_phone', value: '+30 2286 071234', updated_at: nowIso },
      { hotel_id: hotel2Id, key: 'proactive_upsell', value: '1', updated_at: nowIso },
    ],
    { onConflict: 'hotel_id,key' }
  );

  // 5. Rooms (Hotel #1 & Hotel #2)
  await supabase.from('rooms').upsert(
    [
      {
        hotel_id: hotel1Id,
        name: 'Deluxe King / Twin Room',
        slug: 'deluxe-king-twin',
        category: 'deluxe',
        price_per_night: 1250000,
        tax_percent: 21,
        capacity: 2,
        size_sqm: 36,
        bed_type: 'King Koil / Twin',
        total_units: 12,
        is_available: true,
        facilities: ['Pemandangan Kota', 'Walk-in Rain Shower', 'Smart TV 55"', 'Wi-Fi Cepat'],
        description: 'Dirancang untuk kenyamanan istirahat maksimal dengan amenities artisanal.',
        updated_at: nowIso,
      },
      {
        hotel_id: hotel1Id,
        name: 'Executive Club Suite',
        slug: 'executive-club-suite',
        category: 'suite',
        price_per_night: 2450000,
        tax_percent: 21,
        capacity: 3,
        size_sqm: 58,
        bed_type: '1 King Bed + Living Room',
        total_units: 4,
        is_available: true,
        facilities: ['Akses Club Lounge Lt. 21', 'Bathtub Marmer', 'Mesin Kopi Nespresso', 'Personal Concierge'],
        description: 'Kemewahan tanpa kompromi dengan Evening Cocktails & Canapes gratis.',
        updated_at: nowIso,
      },
      {
        hotel_id: hotel2Id,
        name: 'Caldera Infinity Suite',
        slug: 'caldera-infinity-suite',
        category: 'suite',
        price_per_night: 2950000,
        tax_percent: 21,
        capacity: 2,
        size_sqm: 52,
        bed_type: '1 King Bed + Private Plunge Pool',
        total_units: 6,
        is_available: true,
        facilities: ['Private Plunge Pool', 'Caldera Sunset Terrace', 'Nespresso Bar', '24/7 Butler'],
        description: 'Suite tebing kaldera dengan kolam privat menghadap matahari terbenam Aegea.',
        updated_at: nowIso,
      },
    ],
    { onConflict: 'slug' }
  );

  // 6. Hotel Knowledge (Hotel #1 & Hotel #2)
  const { count } = await supabase.from('hotel_knowledge').select('*', { count: 'exact', head: true });
  if (!count || count === 0) {
    await supabase.from('hotel_knowledge').insert([
      {
        hotel_id: hotel1Id,
        category: 'policy',
        title: 'Waktu Check-in & Check-out',
        content: 'Check-in mulai pukul 14.00 WIB dan check-out maksimal pukul 12.00 WIB. Tersedia layanan check-out ekspres.',
        content_en: 'Check-in starts at 14:00 WIB and check-out is at 12:00 WIB. Express check-out available.',
        location: 'Front Desk Lobby',
        operating_hours: '24 Jam',
        sort_order: 1,
        updated_at: nowIso,
      },
      {
        hotel_id: hotel1Id,
        category: 'dining',
        title: 'The Verandah Restaurant',
        content:
          'Restoran all-day fine dining menyajikan hidangan Nusantara & kontinental (Nasi Goreng Truffle IDR 185.000++, Wagyu Ribeye IDR 640.000++, High Tea Set IDR 290.000++). Tagihan masuk ke folio kamar.',
        content_en: 'All-day fine dining restaurant serving Indonesian and continental cuisine. Room folio billing available.',
        location: 'Lantai Lobby',
        operating_hours: '06:00 - 23:00 WIB',
        sort_order: 2,
        updated_at: nowIso,
      },
      {
        hotel_id: hotel1Id,
        category: 'spa',
        title: 'Aegora Spa & Wellness',
        content:
          'Royal Balinese Massage 90 menit (IDR 750.000++), Javanese Lulur Ritual 120 menit (IDR 950.000++), Couples Serenity Retreat (IDR 1.450.000++).',
        content_en: 'Royal Balinese Massage 90 mins (IDR 750,000++), Javanese Lulur Ritual 120 mins (IDR 950,000++).',
        location: 'Lantai 5',
        operating_hours: '09:00 - 22:00 WIB',
        sort_order: 3,
        updated_at: nowIso,
      },
      {
        hotel_id: hotel1Id,
        category: 'facility',
        title: 'Infinity Pool, Sky Lounge & Fitness Center',
        content: 'Kolam renang air hangat Infinity Pool & Sky Lounge di Lantai 3 serta Fitness Center 24 jam gratis untuk tamu.',
        content_en: 'Heated Infinity Pool & Sky Lounge on 3rd floor and 24-hour Fitness Center complimentary for guests.',
        location: 'Lantai 3',
        operating_hours: '06:00 - 21:00 WIB',
        sort_order: 4,
        updated_at: nowIso,
      },
      {
        hotel_id: hotel2Id,
        category: 'policy',
        title: 'Santorini Check-in & Harbour Transfer',
        content: 'Check-in pukul 15.00 EET dan check-out pukul 11.00 EET. Tersedia antar-jemput privat Pelabuhan Athinios & Bandara JTR.',
        content_en: 'Check-in at 15:00 EET and check-out at 11:00 EET. Private Athinios Port & JTR Airport transfers available.',
        location: 'Cliff Reception',
        operating_hours: '24 Hours',
        sort_order: 1,
        updated_at: nowIso,
      },
      {
        hotel_id: hotel2Id,
        category: 'dining',
        title: 'Aegean Sunset Terrace',
        content: 'Hidangan Mediterania segar, seafood panggang kayu, dan kurasi wine Santorini di tepi tebing.',
        content_en: 'Fresh Mediterranean cuisine, wood-grilled seafood, and Santorini wine pairings on the cliff terrace.',
        location: 'Upper Caldera Deck',
        operating_hours: '07:00 - 23:00 EET',
        sort_order: 2,
        updated_at: nowIso,
      },
    ]);
  }

  // 7. Sample bookings for cross-tenant isolation testing
  await supabase.from('guest_bookings').upsert(
    [
      {
        hotel_id: hotel1Id,
        booking_code: 'AEG-BKG-H1DEMO',
        guest_name: 'Tamu Hotel 1 Demo',
        guest_phone: '+62 812-0000-0001',
        guest_email: 'tamu@aegora.com',
        room_type: 'Deluxe King / Twin Room',
        check_in_date: '2026-12-20',
        check_out_date: '2026-12-22',
        guest_count: 2,
        status: 'confirmed',
        updated_at: nowIso,
      },
      {
        hotel_id: hotel2Id,
        booking_code: 'AEG-BKG-H2DEMO',
        guest_name: 'Elena Papadopoulos',
        guest_phone: '+30 694 000 0002',
        guest_email: 'elena@example.com',
        room_type: 'Caldera Infinity Suite',
        check_in_date: '2026-12-21',
        check_out_date: '2026-12-24',
        guest_count: 2,
        status: 'confirmed',
        updated_at: nowIso,
      },
    ],
    { onConflict: 'booking_code' }
  );

  console.log('Seeded multi-tenant Aegora Assist database (Hotel #1 & Hotel #2) via Supabase SDK.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
