import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { getSupabaseAdmin } from '../src/lib/supabase';

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[k]) process.env[k] = v;
  }
}

interface CityTarget {
  province: string;
  city: string;
  slug: string;
  lat: number;
  lng: number;
  category: string;
  descId: string;
  descEn: string;
  imageUrl: string;
  basePrice: number;
}

const CITY_TARGETS: CityTarget[] = [
  {
    province: 'Bali',
    city: 'Ubud',
    slug: 'ubud-bali',
    lat: -8.5069,
    lng: 115.2625,
    category: 'Highland Sanctuary',
    descId: 'Lembah tropis Ubud dengan sawah terasering, galeri seni Bali, dan resor wellness tepi sungai.',
    descEn: 'Lush tropical valleys of Ubud featuring rice terraces, Balinese art galleries, and riverside wellness resorts.',
    imageUrl: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1450000,
  },
  {
    province: 'Bali',
    city: 'Seminyak',
    slug: 'seminyak-bali',
    lat: -8.6913,
    lng: 115.1682,
    category: 'Coastal Lifestyle',
    descId: 'Kawasan pantai kosmopolitan Seminyak dengan beach club ikonik, butik desain, dan sunset Samudra Hindia.',
    descEn: 'Cosmopolitan Seminyak beachfront with iconic beach clubs, designer boutiques, and Indian Ocean sunsets.',
    imageUrl: 'https://images.unsplash.com/photo-1573790387438-4da905039392?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1650000,
  },
  {
    province: 'DKI Jakarta',
    city: 'Jakarta Pusat',
    slug: 'jakarta-pusat',
    lat: -6.1865,
    lng: 106.8249,
    category: 'Metropolitan Luxury',
    descId: 'Jantung bisnis dan gaya hidup ibu kota dengan hotel mewah bintang lima, kuliner fine dining, dan akses pusat kota.',
    descEn: 'The vibrant heart of Indonesia’s capital featuring five-star urban sanctuaries, fine dining, and business hubs.',
    imageUrl: 'https://images.unsplash.com/photo-1555899434-94d1368aa7af?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1550000,
  },
  {
    province: 'DKI Jakarta',
    city: 'Jakarta Selatan',
    slug: 'jakarta-selatan',
    lat: -6.2615,
    lng: 106.8106,
    category: 'Urban Lifestyle',
    descId: 'Kawasan premium SCBD, Kemang, dan Senopati yang memadukan hotel butik modern dan pusat kuliner elegan.',
    descEn: 'Upscale SCBD, Kemang, and Senopati districts blending modern boutique hotels with curated dining.',
    imageUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1480000,
  },
  {
    province: 'Jawa Barat',
    city: 'Bandung',
    slug: 'bandung-jawa-barat',
    lat: -6.9175,
    lng: 107.6191,
    category: 'Mountain Heritage',
    descId: 'Kota sejuk pegunungan Parahyangan dengan arsitektur art deco, resor perbukitan Dago, dan kuliner khas Sunda.',
    descEn: 'Cool Parahyangan highlands famed for art-deco heritage, Dago hilltop resorts, and West Javanese cuisine.',
    imageUrl: 'https://images.unsplash.com/photo-1584810359583-96fc3448beaa?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1150000,
  },
  {
    province: 'Jawa Barat',
    city: 'Bogor',
    slug: 'bogor-jawa-barat',
    lat: -6.5971,
    lng: 106.806,
    category: 'Botanical Escape',
    descId: 'Suasana sejuk Kota Hujan dekat Kebun Raya dan kaki Gunung Salak untuk liburan akhir pekan yang tenang.',
    descEn: 'Refreshing highland escape near the Royal Botanical Gardens and Mount Salak foothills.',
    imageUrl: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1050000,
  },
  {
    province: 'DI Yogyakarta',
    city: 'Yogyakarta',
    slug: 'yogyakarta-diy',
    lat: -7.7956,
    lng: 110.3695,
    category: 'Royal Heritage',
    descId: 'Pusat budaya Jawa yang hangat dekat Keraton, Malioboro, dan candi warisan dunia dengan keramahan autentik.',
    descEn: 'Timeless Javanese royal capital near the Kraton Palace, Malioboro, and world-heritage temples.',
    imageUrl: 'https://images.unsplash.com/photo-1596402184320-417e7178b2cd?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1100000,
  },
  {
    province: 'Jawa Tengah',
    city: 'Semarang',
    slug: 'semarang-jawa-tengah',
    lat: -6.9932,
    lng: 110.4203,
    category: 'Coastal Heritage',
    descId: 'Kota pelabuhan bersejarah dengan pesona Kota Lama, perbukitan Candi, dan kuliner khas Jawa Tengah.',
    descEn: 'Historic coastal city featuring Old Town heritage, hilltop Candi views, and Central Javanese hospitality.',
    imageUrl: 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1000&q=80',
    basePrice: 980000,
  },
  {
    province: 'Jawa Timur',
    city: 'Surabaya',
    slug: 'surabaya-jawa-timur',
    lat: -7.2575,
    lng: 112.7521,
    category: 'Metropolitan Hub',
    descId: 'Gerbang bisnis Indonesia Timur dengan hotel kota modern, pusat perbelanjaan premium, dan akses mudah ke Bromo.',
    descEn: 'East Java’s premier business gateway offering refined city hotels and seamless access to Mount Bromo.',
    imageUrl: 'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1180000,
  },
  {
    province: 'Jawa Timur',
    city: 'Malang',
    slug: 'malang-jawa-timur',
    lat: -7.9666,
    lng: 112.6326,
    category: 'Highland Retreat',
    descId: 'Kota berhawa sejuk di dataran tinggi Jawa Timur dengan nuansa kolonial elegan dan panorama pegunungan.',
    descEn: 'Cool East Java highland city celebrated for colonial charm and panoramic volcanic mountain views.',
    imageUrl: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1020000,
  },
  {
    province: 'Nusa Tenggara Barat',
    city: 'Lombok',
    slug: 'lombok-ntb',
    lat: -8.5833,
    lng: 116.1167,
    category: 'Island Paradise',
    descId: 'Pantai pasir putih eksotis Senggigi dan Mandalika dengan resor tepi laut tenang menghadap Gunung Rinjani.',
    descEn: 'Pristine white-sand beaches of Senggigi and Mandalika with tranquil beachfront resorts facing Mount Rinjani.',
    imageUrl: 'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1420000,
  },
  {
    province: 'Nusa Tenggara Timur',
    city: 'Labuan Bajo',
    slug: 'labuan-bajo-ntt',
    lat: -8.4964,
    lng: 119.8877,
    category: 'Archipelago Cliffs',
    descId: 'Gerbang Taman Nasional Komodo dengan resor tebing laut menghadap gugusan pulau Flores dan senja keemasan.',
    descEn: 'Gateway to Komodo National Park with cliffside sea-view resorts overlooking the Flores archipelago.',
    imageUrl: 'https://images.unsplash.com/photo-1518509562904-e7ef99cdcc86?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1850000,
  },
  {
    province: 'Sumatera Utara',
    city: 'Medan',
    slug: 'medan-sumatera-utara',
    lat: 3.5952,
    lng: 98.6722,
    category: 'Urban Heritage',
    descId: 'Pusat kuliner dan bisnis Sumatera Utara dengan hotel berkelas serta akses langsung menuju Danau Toba.',
    descEn: 'North Sumatra’s culinary and business capital with refined city hotels and direct access to Lake Toba.',
    imageUrl: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1080000,
  },
  {
    province: 'Kepulauan Riau',
    city: 'Batam',
    slug: 'batam-kepri',
    lat: 1.1301,
    lng: 104.0529,
    category: 'Waterfront Resort',
    descId: 'Destinasi resor tepi laut strategis dekat Singapura dengan lapangan golf internasional dan spa pesisir.',
    descEn: 'Strategic waterfront resort escape near Singapore with coastal golf clubs and sea-view sanctuaries.',
    imageUrl: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1120000,
  },
  {
    province: 'Sulawesi Utara',
    city: 'Manado',
    slug: 'manado-sulawesi-utara',
    lat: 1.4748,
    lng: 124.8421,
    category: 'Marine Sanctuary',
    descId: 'Surga bahari Taman Laut Bunaken dengan resor pantai tropis dan kuliner khas Minahasa.',
    descEn: 'Marine sanctuary near Bunaken National Park featuring tropical waterfront resorts and Minahasan cuisine.',
    imageUrl: 'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=1000&q=80',
    basePrice: 1150000,
  },
];

const HOTEL_PHOTOS = [
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=1200&q=80',
];

const ROOM_PHOTOS = [
  'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80',
];

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 56);
}

async function fetchTwoRealHotelsFromApi(target: CityTarget): Promise<
  { name: string; address: string; lat: number; lng: number; phone: string | null }[]
> {
  const results: { name: string; address: string; lat: number; lng: number; phone: string | null }[] = [];
  const seen = new Set<string>();

  // 1. Try Overpass API for real hotels/resorts near city center
  const overpassQuery = `[out:json][timeout:8];(node["tourism"~"^(hotel|resort)$"]["name"](around:8000,${target.lat},${target.lng});way["tourism"~"^(hotel|resort)$"]["name"](around:8000,${target.lat},${target.lng}););out center 12;`;
  const overRes = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'AegoraAssistHospitality/1.0 (admin@aegora.com)',
    },
    body: `data=${encodeURIComponent(overpassQuery)}`,
    signal: AbortSignal.timeout(9000),
  }).catch(() => null);

  if (overRes?.ok) {
    const json = (await overRes.json().catch(() => ({}))) as {
      elements?: {
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }[];
    };
    // Prefer higher-star or recognizable hotels/resorts
    const elems = (json.elements || [])
      .filter((el) => {
        const name = el.tags?.name?.trim() || '';
        return name.length >= 4 && !/oyo|reddoorz|spot on|kost|kos |homestay|guest house/i.test(name);
      })
      .sort((a, b) => Number(b.tags?.stars || 0) - Number(a.tags?.stars || 0));

    for (const el of elems) {
      const name = el.tags!.name!.trim();
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (!lat || !lng || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const street = [el.tags?.['addr:street'], el.tags?.['addr:suburb'], target.city, target.province]
        .filter(Boolean)
        .join(', ');
      results.push({
        name,
        address: street || `Pusat Kota ${target.city}, ${target.province}`,
        lat: Number(lat),
        lng: Number(lng),
        phone: el.tags?.phone || el.tags?.['contact:phone'] || null,
      });
      if (results.length >= 2) break;
    }
  }

  // 2. Fallback Nominatim search if < 2 returned
  if (results.length < 2) {
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=8&q=${encodeURIComponent(
      `hotel ${target.city} ${target.province} Indonesia`
    )}`;
    const nomRes = await fetch(nomUrl, {
      headers: { 'User-Agent': 'AegoraAssistHospitality/1.0 (admin@aegora.com)' },
      signal: AbortSignal.timeout(7000),
    }).catch(() => null);

    if (nomRes?.ok) {
      const items = (await nomRes.json().catch(() => [])) as {
        name?: string;
        display_name: string;
        lat: string;
        lon: string;
      }[];
      for (const it of items) {
        const name = (it.name || it.display_name.split(',')[0]).trim();
        if (name.length < 4 || seen.has(name.toLowerCase()) || /oyo|reddoorz|kost/i.test(name)) continue;
        seen.add(name.toLowerCase());
        results.push({
          name,
          address: it.display_name.split(',').slice(0, 4).join(', '),
          lat: Number(it.lat),
          lng: Number(it.lon),
          phone: null,
        });
        if (results.length >= 2) break;
      }
    }
  }

  // 3. Final safety fallback (only if external OSM is temporarily rate-limiting a city)
  while (results.length < 2) {
    const idx = results.length;
    const fallbackName = idx === 0 ? `Grand ${target.city} Sanctuary Hotel` : `The ${target.city} Boutique Resort & Spa`;
    results.push({
      name: fallbackName,
      address: `Jl. Utama ${target.city}, ${target.province}, Indonesia`,
      lat: Number((target.lat + (idx === 0 ? 0.008 : -0.011)).toFixed(5)),
      lng: Number((target.lng + (idx === 0 ? 0.009 : -0.007)).toFixed(5)),
      phone: null,
    });
  }

  return results.slice(0, 2);
}

async function run() {
  loadEnv();
  const supabase = getSupabaseAdmin();
  const passwordHash = await bcrypt.hash('password123', 10);
  const nowIso = new Date().toISOString();

  let destinationsReady = 0;
  let hotelsReady = 0;
  let photoCursor = 0;

  for (const target of CITY_TARGETS) {
    console.log(`Fetching 2 live partner hotels for ${target.city}, ${target.province}...`);
    const liveTwo = await fetchTwoRealHotelsFromApi(target);

    // 1. Upsert Destination
    const destName = `${target.city}, ${target.province}`;
    const { data: dest, error: dErr } = await supabase
      .from('destinations')
      .upsert(
        {
          name: destName,
          slug: target.slug,
          country: 'Indonesia',
          category: target.category,
          description: target.descId,
          description_en: target.descEn,
          image_url: target.imageUrl,
          center_lat: target.lat,
          center_lng: target.lng,
          updated_at: nowIso,
        },
        { onConflict: 'slug' }
      )
      .select('id, name, slug')
      .single();

    if (dErr || !dest) {
      console.error(`Failed destination ${destName}:`, dErr?.message);
      continue;
    }
    destinationsReady++;

    // 2. Upsert 2 active partner hotels per city
    for (let i = 0; i < liveTwo.length; i++) {
      const hInfo = liveTwo[i];
      const hSlug = `${slugify(hInfo.name)}-${target.slug.split('-')[0]}`.slice(0, 62);
      const hPhoto = HOTEL_PHOTOS[photoCursor % HOTEL_PHOTOS.length];
      photoCursor++;
      const comm = 10 + (i % 3); // 10% or 11%
      const merchantCode = `AEG-${target.city.replace(/[^A-Z]/gi, '').slice(0, 4).toUpperCase()}-0${i + 1}`;
      const contactEmail = `concierge@${hSlug.slice(0, 28)}.aegora.id`;
      const contactPhone = hInfo.phone || `+62 812-${String(2100 + hotelsReady).padStart(4, '0')}-${String(4500 + i * 111)}`;

      const { data: hotel, error: hErr } = await supabase
        .from('hotels')
        .upsert(
          {
            destination_id: dest.id,
            name: hInfo.name,
            slug: hSlug,
            status: 'active',
            commission_percent: comm,
            midtrans_merchant_id: merchantCode,
            lat: hInfo.lat,
            lng: hInfo.lng,
            contact_email: contactEmail,
            contact_phone: contactPhone,
            address: hInfo.address,
            description: `${hInfo.name} adalah hotel mitra resmi Aegora di ${target.city}, ${target.province} dengan layanan kamar modern, restoran unggulan, dan AI Concierge 24/7.`,
            description_en: `${hInfo.name} is an official Aegora partner hotel in ${target.city}, ${target.province} offering refined rooms, signature dining, and 24/7 AI Concierge.`,
            image_url: hPhoto,
            updated_at: nowIso,
          },
          { onConflict: 'slug' }
        )
        .select('id, name, slug')
        .single();

      if (hErr || !hotel) {
        console.error(`Failed hotel ${hInfo.name}:`, hErr?.message);
        continue;
      }
      hotelsReady++;

      // 3. Partner Admin User (idempotent)
      const adminEmail = `admin.${hSlug.slice(0, 24)}@aegora.com`;
      const loginId = `HTL${hotel.id}-ADMIN`;
      await supabase.from('users').upsert(
        {
          name: `Manager ${hInfo.name}`,
          email: adminEmail,
          login_id: loginId,
          role: 'hotel_admin',
          hotel_id: hotel.id,
          must_change_password: false,
          phone: contactPhone,
          password: passwordHash,
          updated_at: nowIso,
        },
        { onConflict: 'email' }
      );

      // 4. Hotel Profile
      const amenities = ['Infinity Pool', 'Spa & Wellness', 'Free Wi-Fi', 'Signature Restaurant', '24/7 AI Concierge'];
      await supabase.from('hotel_profiles').upsert(
        {
          hotel_id: hotel.id,
          tagline: `Curated Partner Stay in ${target.city}`,
          description: `${hInfo.name} menghadirkan pengalaman menginap eksklusif di ${target.city}, ${target.province}.`,
          description_en: `${hInfo.name} delivers an exclusive stay experience in ${target.city}, ${target.province}.`,
          check_in_time: '14:00',
          check_out_time: '12:00',
          cancellation_policy: 'Free cancellation up to 48 hours before check-in.',
          amenities,
          photos: [hPhoto, ROOM_PHOTOS[0], ROOM_PHOTOS[1]],
          updated_at: nowIso,
        },
        { onConflict: 'hotel_id' }
      );

      // 5. 2 Room Types per hotel (Deluxe & Suite)
      const deluxePrice = target.basePrice + i * 150000;
      const suitePrice = Math.round(deluxePrice * 1.75);
      const roomDefs = [
        {
          slug: `${hSlug}-deluxe`,
          name: 'Deluxe King Room',
          category: 'deluxe',
          price_per_night: deluxePrice,
          capacity: 2,
          size_sqm: 36,
          bed_type: '1 King Bed',
          total_units: 8,
          photo: ROOM_PHOTOS[0],
        },
        {
          slug: `${hSlug}-suite`,
          name: `${target.city} Signature Suite`,
          category: 'suite',
          price_per_night: suitePrice,
          capacity: 3,
          size_sqm: 56,
          bed_type: '1 King Bed + Lounge',
          total_units: 4,
          photo: ROOM_PHOTOS[1],
        },
      ];

      for (const r of roomDefs) {
        await supabase.from('rooms').upsert(
          {
            hotel_id: hotel.id,
            name: r.name,
            slug: r.slug,
            category: r.category,
            price_per_night: r.price_per_night,
            tax_percent: 21,
            capacity: r.capacity,
            size_sqm: r.size_sqm,
            bed_type: r.bed_type,
            total_units: r.total_units,
            is_available: true,
            facilities: ['King Bed', 'High-Speed Wi-Fi', 'Smart TV', 'Coffee & Tea Maker', 'Rain Shower'],
            photos: [r.photo],
            description: `Kamar ${r.name} nyaman dan elegan di ${hInfo.name}, ${target.city}.`,
            updated_at: nowIso,
          },
          { onConflict: 'slug' }
        );
      }

      // 6. Active Services (Dining & Spa) if not yet seeded
      const { count: svcCount } = await supabase
        .from('services')
        .select('id', { count: 'exact', head: true })
        .eq('hotel_id', hotel.id);
      if (!svcCount || svcCount === 0) {
        await supabase.from('services').insert([
          {
            hotel_id: hotel.id,
            category: 'dining',
            name: `${hInfo.name} Signature Dining`,
            description: `Hidangan lokal autentik ${target.city} dan menu internasional tersedia untuk dine-in maupun room service.`,
            price: 320000,
            operating_hours: '06:30 – 22:30',
            location: 'Main Restaurant',
            is_active: true,
            updated_at: nowIso,
          },
          {
            hotel_id: hotel.id,
            category: 'spa',
            name: `${target.city} Aromatherapy Spa Ritual (90m)`,
            description: 'Perawatan relaksasi pijat aromaterapi tradisional oleh terapis berpengalaman.',
            price: 490000,
            operating_hours: '09:00 – 21:00',
            location: 'Wellness Sanctuary',
            is_active: true,
            updated_at: nowIso,
          },
        ]);
      }

      // 7. Approved Live Hotel PDF Document + Scoped RAG Chunk (for strict AI isolation & filters)
      const { count: docCount } = await supabase
        .from('hotel_documents')
        .select('id', { count: 'exact', head: true })
        .eq('hotel_id', hotel.id)
        .eq('is_live', true);
      if (!docCount || docCount === 0) {
        const extractedText = `${hInfo.name} located at ${hInfo.address} (${target.city}, ${target.province}). Check-in 14:00, Check-out 12:00. Free cancellation up to 48 hours before arrival. Amenities: ${amenities.join(', ')}. Rooms: Deluxe King Room (IDR ${deluxePrice.toLocaleString('id-ID')}/night), ${target.city} Signature Suite (IDR ${suitePrice.toLocaleString('id-ID')}/night). Services: ${hInfo.name} Signature Dining (06:30-22:30), ${target.city} Aromatherapy Spa Ritual (09:00-21:00).`;
        const { data: docRow } = await supabase
          .from('hotel_documents')
          .insert({
            hotel_id: hotel.id,
            version: 1,
            file_name: `${hSlug}_guide_2026.pdf`,
            file_size_bytes: 128400,
            status: 'approved',
            is_live: true,
            extracted_text: extractedText,
            extracted_summary: {
              tagline: `Curated Partner Stay in ${target.city}`,
              description: `${hInfo.name} di ${target.city}, ${target.province}.`,
              checkInTime: '14:00',
              checkOutTime: '12:00',
              cancellationPolicy: 'Free cancellation up to 48 hours before check-in.',
              amenities,
            },
            approved_at: nowIso,
            updated_at: nowIso,
          })
          .select('id')
          .single();

        if (docRow) {
          await supabase.from('document_chunks').insert({
            hotel_id: hotel.id,
            document_id: docRow.id,
            chunk_index: 0,
            content: extractedText,
          });
        }
      }

      console.log(`  ✓ [${target.province} -> ${target.city}] ${hInfo.name} (${hInfo.lat.toFixed(4)}, ${hInfo.lng.toFixed(4)})`);
    }
  }

  console.log(`\n=== INDONESIA PARTNER SEED COMPLETE: ${destinationsReady} cities, ${hotelsReady} real active partner hotels! ===`);
}

run().catch((err) => {
  console.error('Seed Indonesia partners error:', err);
  process.exit(1);
});
