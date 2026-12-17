import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Destinations
  const destBali = await prisma.destination.upsert({
    where: { slug: 'uluwatu-bali' },
    update: { centerLat: -8.8291, centerLng: 115.0849 },
    create: {
      name: 'Uluwatu, Bali',
      slug: 'uluwatu-bali',
      country: 'Indonesia',
      category: 'Coastal Cliffs',
      description: 'Sanctuary batu kapur di atas Samudra Hindia dengan akses pantai tersembunyi dan spa holistik Nusantara.',
      descriptionEn: 'Limestone cliff sanctuary perched above the Indian Ocean with hidden cove access and holistic Balinese spa.',
      imageUrl: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80',
      centerLat: -8.8291,
      centerLng: 115.0849,
    },
  });

  const destSantorini = await prisma.destination.upsert({
    where: { slug: 'santorini-greece' },
    update: { centerLat: 36.3932, centerLng: 25.4615 },
    create: {
      name: 'Santorini, Greece',
      slug: 'santorini-greece',
      country: 'Aegean Sea',
      category: 'Coastal Cliffs',
      description: 'Tebing kapur putih menghadap kaldera biru keemasan dengan kolam infinity pribadi.',
      descriptionEn: 'Whitewashed limestone cliffs overlooking the golden caldera with a private infinity pool.',
      imageUrl: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1000&q=80',
      centerLat: 36.3932,
      centerLng: 25.4615,
    },
  });

  // 2. Hotels (#1 Uluwatu, #2 Santorini)
  const hotel1 = await prisma.hotel.upsert({
    where: { slug: 'aegora-sanctuary-uluwatu' },
    update: { destinationId: destBali.id, status: 'active' },
    create: {
      destinationId: destBali.id,
      name: 'Aegora Sanctuary Uluwatu',
      slug: 'aegora-sanctuary-uluwatu',
      status: 'active',
      commissionPercent: 10.0,
      midtransMerchantId: 'AEG-ULUWATU-01',
      lat: -8.8291,
      lng: 115.0849,
      contactEmail: 'concierge@aegora-uluwatu.com',
      contactPhone: '+62 812-3456-7890',
      address: 'Jl. Karang Putih No. 8, Uluwatu, Bali',
      description: 'Resor tebing pesisir flagship Aegora di Uluwatu dengan AI Concierge 24/7.',
      descriptionEn: 'Aegora flagship coastal cliff resort in Uluwatu with 24/7 AI Concierge.',
      imageUrl: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80',
    },
  });

  const hotel2 = await prisma.hotel.upsert({
    where: { slug: 'aegora-cliffside-santorini' },
    update: { destinationId: destSantorini.id, status: 'active' },
    create: {
      destinationId: destSantorini.id,
      name: 'Aegora Cliffside Santorini',
      slug: 'aegora-cliffside-santorini',
      status: 'active',
      commissionPercent: 12.0,
      midtransMerchantId: 'AEG-SANTORINI-02',
      lat: 36.3932,
      lng: 25.4615,
      contactEmail: 'concierge@aegora-santorini.com',
      contactPhone: '+30 2286 071234',
      address: 'Oia Cliff Walk 14, Santorini, Greece',
      description: 'Suite kaldera putih menghadap Laut Aegea dengan teras senja privat.',
      descriptionEn: 'Whitewashed caldera suites overlooking the Aegean Sea with private sunset terraces.',
      imageUrl: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1000&q=80',
    },
  });

  // 3. Users & RBAC
  await prisma.user.upsert({
    where: { email: 'superadmin@aegora.com' },
    update: { role: 'superadmin', hotelId: null, loginId: 'SA-AEGORA-001', mustChangePassword: false },
    create: {
      name: 'Aegora Platform Superadmin',
      email: 'superadmin@aegora.com',
      loginId: 'SA-AEGORA-001',
      password: passwordHash,
      role: 'superadmin',
      hotelId: null,
      mustChangePassword: false,
      phone: '+62 811-0000-0001',
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin@aegora.com' },
    update: {
      role: 'hotel_admin',
      hotelId: hotel1.id,
      loginId: 'HTL1-ADMIN',
      name: 'Duty Manager & Staff Aegora Uluwatu',
      phone: '+62 811-9876-5432',
    },
    create: {
      name: 'Duty Manager & Staff Aegora Uluwatu',
      email: 'admin@aegora.com',
      loginId: 'HTL1-ADMIN',
      password: passwordHash,
      role: 'hotel_admin',
      hotelId: hotel1.id,
      mustChangePassword: false,
      phone: '+62 811-9876-5432',
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin.santorini@aegora.com' },
    update: {
      role: 'hotel_admin',
      hotelId: hotel2.id,
      loginId: 'HTL2-ADMIN',
      name: 'Duty Manager Aegora Santorini',
      phone: '+30 2286 071234',
    },
    create: {
      name: 'Duty Manager Aegora Santorini',
      email: 'admin.santorini@aegora.com',
      loginId: 'HTL2-ADMIN',
      password: passwordHash,
      role: 'hotel_admin',
      hotelId: hotel2.id,
      mustChangePassword: false,
      phone: '+30 2286 071234',
    },
  });

  await prisma.user.upsert({
    where: { email: 'tamu@aegora.com' },
    update: { role: 'guest', name: 'Bpk. Hendra Wijaya', phone: '+62 812-3456-7890' },
    create: {
      name: 'Bpk. Hendra Wijaya',
      email: 'tamu@aegora.com',
      password: passwordHash,
      role: 'guest',
      hotelId: null,
      phone: '+62 812-3456-7890',
    },
  });

  // 4. Per-Hotel Settings (Hotel #1 & Hotel #2)
  const settings = [
    { hotelId: hotel1.id, key: 'hotel_name', value: hotel1.name },
    { hotelId: hotel1.id, key: 'ai_persona', value: 'jakarta_business' },
    { hotelId: hotel1.id, key: 'hotel_phone', value: '+62 812-3456-7890' },
    { hotelId: hotel1.id, key: 'proactive_upsell', value: '1' },
    { hotelId: hotel2.id, key: 'hotel_name', value: hotel2.name },
    { hotelId: hotel2.id, key: 'ai_persona', value: 'mediterranean_luxury' },
    { hotelId: hotel2.id, key: 'hotel_phone', value: '+30 2286 071234' },
    { hotelId: hotel2.id, key: 'proactive_upsell', value: '1' },
  ];

  for (const s of settings) {
    await prisma.hotelSetting.upsert({
      where: { hotelId_key: { hotelId: s.hotelId, key: s.key } },
      update: { value: s.value },
      create: s,
    });
  }

  // 5. Rooms (Hotel #1 & Hotel #2)
  const room1 = await prisma.room.upsert({
    where: { slug: 'deluxe-king-twin' },
    update: { hotelId: hotel1.id },
    create: {
      hotelId: hotel1.id,
      name: 'Deluxe King / Twin Room',
      slug: 'deluxe-king-twin',
      category: 'deluxe',
      pricePerNight: 1250000,
      taxPercent: 21,
      capacity: 2,
      sizeSqm: 36,
      bedType: 'King Koil / Twin',
      totalUnits: 12,
      isAvailable: true,
      facilities: ['Pemandangan Kota', 'Walk-in Rain Shower', 'Smart TV 55"', 'Wi-Fi Cepat'],
      description: 'Dirancang untuk kenyamanan istirahat maksimal dengan amenities artisanal.',
    },
  });

  await prisma.room.upsert({
    where: { slug: 'executive-club-suite' },
    update: { hotelId: hotel1.id },
    create: {
      hotelId: hotel1.id,
      name: 'Executive Club Suite',
      slug: 'executive-club-suite',
      category: 'suite',
      pricePerNight: 2450000,
      taxPercent: 21,
      capacity: 3,
      sizeSqm: 58,
      bedType: '1 King Bed + Living Room',
      totalUnits: 4,
      isAvailable: true,
      facilities: ['Akses Club Lounge Lt. 21', 'Bathtub Marmer', 'Mesin Kopi Nespresso', 'Personal Concierge'],
      description: 'Kemewahan tanpa kompromi dengan Evening Cocktails & Canapes gratis.',
    },
  });

  const room2 = await prisma.room.upsert({
    where: { slug: 'caldera-infinity-suite' },
    update: { hotelId: hotel2.id },
    create: {
      hotelId: hotel2.id,
      name: 'Caldera Infinity Suite',
      slug: 'caldera-infinity-suite',
      category: 'suite',
      pricePerNight: 2950000,
      taxPercent: 21,
      capacity: 2,
      sizeSqm: 52,
      bedType: '1 King Bed + Private Plunge Pool',
      totalUnits: 6,
      isAvailable: true,
      facilities: ['Private Plunge Pool', 'Caldera Sunset Terrace', 'Nespresso Bar', '24/7 Butler'],
      description: 'Suite tebing kaldera dengan kolam privat menghadap matahari terbenam Aegea.',
    },
  });

  // 6. Hotel Knowledge (Hotel #1 & Hotel #2)
  const existingKnowledge = await prisma.hotelKnowledge.count();
  if (existingKnowledge === 0) {
    await prisma.hotelKnowledge.createMany({
      data: [
        {
          hotelId: hotel1.id,
          category: 'policy',
          title: 'Waktu Check-in & Check-out',
          content: 'Check-in mulai pukul 14.00 WIB dan check-out maksimal pukul 12.00 WIB. Tersedia layanan check-out ekspres.',
          contentEn: 'Check-in starts at 14:00 WIB and check-out is at 12:00 WIB. Express check-out available.',
          location: 'Front Desk Lobby',
          operatingHours: '24 Jam',
          sortOrder: 1,
        },
        {
          hotelId: hotel1.id,
          category: 'dining',
          title: 'The Verandah Restaurant',
          content:
            'Restoran all-day fine dining menyajikan hidangan Nusantara & kontinental (Nasi Goreng Truffle IDR 185.000++, Wagyu Ribeye IDR 640.000++, High Tea Set IDR 290.000++). Tagihan masuk ke folio kamar.',
          contentEn: 'All-day fine dining restaurant serving Indonesian and continental cuisine. Room folio billing available.',
          location: 'Lantai Lobby',
          operatingHours: '06:00 - 23:00 WIB',
          sortOrder: 2,
        },
        {
          hotelId: hotel1.id,
          category: 'spa',
          title: 'Aegora Spa & Wellness',
          content:
            'Royal Balinese Massage 90 menit (IDR 750.000++), Javanese Lulur Ritual 120 menit (IDR 950.000++), Couples Serenity Retreat (IDR 1.450.000++).',
          contentEn: 'Royal Balinese Massage 90 mins (IDR 750,000++), Javanese Lulur Ritual 120 mins (IDR 950,000++).',
          location: 'Lantai 5',
          operatingHours: '09:00 - 22:00 WIB',
          sortOrder: 3,
        },
        {
          hotelId: hotel1.id,
          category: 'facility',
          title: 'Infinity Pool, Sky Lounge & Fitness Center',
          content: 'Kolam renang air hangat Infinity Pool & Sky Lounge di Lantai 3 serta Fitness Center 24 jam gratis untuk tamu.',
          contentEn: 'Heated Infinity Pool & Sky Lounge on 3rd floor and 24-hour Fitness Center complimentary for guests.',
          location: 'Lantai 3',
          operatingHours: '06:00 - 21:00 WIB',
          sortOrder: 4,
        },
        {
          hotelId: hotel2.id,
          category: 'policy',
          title: 'Santorini Check-in & Harbour Transfer',
          content: 'Check-in pukul 15.00 EET dan check-out pukul 11.00 EET. Tersedia antar-jemput privat Pelabuhan Athinios & Bandara JTR.',
          contentEn: 'Check-in at 15:00 EET and check-out at 11:00 EET. Private Athinios Port & JTR Airport transfers available.',
          location: 'Cliff Reception',
          operatingHours: '24 Hours',
          sortOrder: 1,
        },
        {
          hotelId: hotel2.id,
          category: 'dining',
          title: 'Aegean Sunset Terrace',
          content: 'Hidangan Mediterania segar, seafood panggang kayu, dan kurasi wine Santorini di tepi tebing.',
          contentEn: 'Fresh Mediterranean cuisine, wood-grilled seafood, and Santorini wine pairings on the cliff terrace.',
          location: 'Upper Caldera Deck',
          operatingHours: '07:00 - 23:00 EET',
          sortOrder: 2,
        },
      ],
    });
  }

  // 7. Sample operational records for Hotel #1 & Hotel #2 to test isolation
  await prisma.guestBooking.upsert({
    where: { bookingCode: 'AEG-BKG-H1DEMO' },
    update: {},
    create: {
      hotelId: hotel1.id,
      roomId: room1.id,
      bookingCode: 'AEG-BKG-H1DEMO',
      guestName: 'Tamu Hotel 1 Demo',
      guestPhone: '+62 812-0000-0001',
      guestEmail: 'tamu@aegora.com',
      roomType: room1.name,
      checkInDate: new Date('2026-12-20'),
      checkOutDate: new Date('2026-12-22'),
      guestCount: 2,
      status: 'confirmed',
    },
  });

  await prisma.guestBooking.upsert({
    where: { bookingCode: 'AEG-BKG-H2DEMO' },
    update: {},
    create: {
      hotelId: hotel2.id,
      roomId: room2.id,
      bookingCode: 'AEG-BKG-H2DEMO',
      guestName: 'Elena Papadopoulos',
      guestPhone: '+30 694 000 0002',
      guestEmail: 'elena@example.com',
      roomType: room2.name,
      checkInDate: new Date('2026-12-21'),
      checkOutDate: new Date('2026-12-24'),
      guestCount: 2,
      status: 'confirmed',
    },
  });

  console.log('Seeded multi-tenant Aegora Assist PostgreSQL database (Hotel #1 & Hotel #2) successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
