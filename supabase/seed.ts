import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { getSupabaseAdmin } from '../src/lib/supabase';

async function main() {
  const supabase = getSupabaseAdmin();
  const nowIso = new Date().toISOString();
  const passwordHash = await bcrypt.hash('password123', 10);

  await supabase.from('users').upsert(
    [
      {
        name: 'Duty Manager & Staff Aegora',
        email: 'admin@aegora.com',
        password: passwordHash,
        role: 'staff',
        phone: '+62 811-9876-5432',
        updated_at: nowIso,
      },
      {
        name: 'Bpk. Hendra Wijaya',
        email: 'tamu@aegora.com',
        password: passwordHash,
        role: 'user',
        phone: '+62 812-3456-7890',
        updated_at: nowIso,
      },
    ],
    { onConflict: 'email' }
  );

  await supabase.from('hotel_settings').upsert(
    [
      { key: 'hotel_name', value: 'Aegora Hotel & Hospitality', updated_at: nowIso },
      { key: 'ai_persona', value: 'jakarta_business', updated_at: nowIso },
      { key: 'hotel_phone', value: '+62 812-3456-7890', updated_at: nowIso },
      { key: 'proactive_upsell', value: '1', updated_at: nowIso },
    ],
    { onConflict: 'key' }
  );

  await supabase.from('rooms').upsert(
    [
      {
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
    ],
    { onConflict: 'slug' }
  );

  const { count } = await supabase.from('hotel_knowledge').select('*', { count: 'exact', head: true });
  if (!count || count === 0) {
    await supabase.from('hotel_knowledge').insert([
      {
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
        category: 'facility',
        title: 'Infinity Pool, Sky Lounge & Fitness Center',
        content: 'Kolam renang air hangat Infinity Pool & Sky Lounge di Lantai 3 serta Fitness Center 24 jam gratis untuk tamu.',
        content_en: 'Heated Infinity Pool & Sky Lounge on 3rd floor and 24-hour Fitness Center complimentary for guests.',
        location: 'Lantai 3',
        operating_hours: '06:00 - 21:00 WIB',
        sort_order: 4,
        updated_at: nowIso,
      },
    ]);
  }

  console.log('Seeded Aegora Assist database via Supabase SDK successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
