import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@aegora.com' },
    update: { role: 'staff', name: 'Duty Manager & Staff Aegora', phone: '+62 811-9876-5432' },
    create: {
      name: 'Duty Manager & Staff Aegora',
      email: 'admin@aegora.com',
      password: passwordHash,
      role: 'staff',
      phone: '+62 811-9876-5432',
    },
  });

  await prisma.user.upsert({
    where: { email: 'tamu@aegora.com' },
    update: { role: 'user', name: 'Bpk. Hendra Wijaya', phone: '+62 812-3456-7890' },
    create: {
      name: 'Bpk. Hendra Wijaya',
      email: 'tamu@aegora.com',
      password: passwordHash,
      role: 'user',
      phone: '+62 812-3456-7890',
    },
  });

  const settings = [
    { key: 'hotel_name', value: 'Aegora Hotel & Hospitality' },
    { key: 'ai_persona', value: 'jakarta_business' },
    { key: 'hotel_phone', value: '+62 812-3456-7890' },
    { key: 'proactive_upsell', value: '1' },
  ];

  for (const s of settings) {
    await prisma.hotelSetting.upsert({
      where: { key: s.key },
      update: { value: s.value },
      create: s,
    });
  }

  await prisma.room.upsert({
    where: { slug: 'deluxe-king-twin' },
    update: {},
    create: {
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
    update: {},
    create: {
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

  const knowledgeItems = [
    {
      category: 'policy',
      title: 'Waktu Check-in & Check-out',
      content: 'Check-in mulai pukul 14.00 WIB dan check-out maksimal pukul 12.00 WIB. Tersedia layanan check-out ekspres.',
      contentEn: 'Check-in starts at 14:00 WIB and check-out is at 12:00 WIB. Express check-out available.',
      location: 'Front Desk Lobby',
      operatingHours: '24 Jam',
      sortOrder: 1,
    },
    {
      category: 'dining',
      title: 'The Verandah Restaurant',
      content: 'Restoran all-day fine dining menyajikan hidangan Nusantara & kontinental (Nasi Goreng Truffle IDR 185.000++, Wagyu Ribeye IDR 640.000++, High Tea Set IDR 290.000++). Tagihan masuk ke folio kamar.',
      contentEn: 'All-day fine dining restaurant serving Indonesian and continental cuisine. Room folio billing available.',
      location: 'Lantai Lobby',
      operatingHours: '06:00 - 23:00 WIB',
      sortOrder: 2,
    },
    {
      category: 'spa',
      title: 'Aegora Spa & Wellness',
      content: 'Royal Balinese Massage 90 menit (IDR 750.000++), Javanese Lulur Ritual 120 menit (IDR 950.000++), Couples Serenity Retreat (IDR 1.450.000++).',
      contentEn: 'Royal Balinese Massage 90 mins (IDR 750,000++), Javanese Lulur Ritual 120 mins (IDR 950,000++).',
      location: 'Lantai 5',
      operatingHours: '09:00 - 22:00 WIB',
      sortOrder: 3,
    },
    {
      category: 'facility',
      title: 'Infinity Pool, Sky Lounge & Fitness Center',
      content: 'Kolam renang air hangat Infinity Pool & Sky Lounge di Lantai 3 serta Fitness Center 24 jam gratis untuk tamu.',
      contentEn: 'Heated Infinity Pool & Sky Lounge on 3rd floor and 24-hour Fitness Center complimentary for guests.',
      location: 'Lantai 3',
      operatingHours: '06:00 - 21:00 WIB',
      sortOrder: 4,
    },
  ];

  const existingKnowledge = await prisma.hotelKnowledge.count();
  if (existingKnowledge === 0) {
    await prisma.hotelKnowledge.createMany({ data: knowledgeItems });
  }

  console.log('Seeded Aegora Assist PostgreSQL database successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
