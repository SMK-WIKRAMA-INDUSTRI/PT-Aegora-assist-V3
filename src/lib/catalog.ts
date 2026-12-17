export interface DestinationItem {
  id: string;
  name: string;
  country: string;
  category: 'Coastal Cliffs' | 'Island Villas' | 'Heritage';
  priceId: string;
  priceEn: string;
  priceTier: 'essential' | 'signature' | 'luxury';
  durationId: string;
  durationEn: string;
  descriptionId: string;
  descriptionEn: string;
  image: string;
  highlightsId: string[];
  highlightsEn: string[];
}

export interface CuratedHotelSuiteItem {
  id: string;
  titleId: string;
  titleEn: string;
  subtitleId: string;
  subtitleEn: string;
  durationId: string;
  durationEn: string;
  priceId: string;
  priceEn: string;
  descriptionId: string;
  descriptionEn: string;
  image: string;
  promptId: string;
  promptEn: string;
}

export const DESTINATIONS: DestinationItem[] = [
  {
    id: 'santorini',
    name: 'Santorini, Greece',
    country: 'Aegean Sea',
    category: 'Coastal Cliffs',
    priceId: 'IDR 2.450.000 / malam (belum termasuk pajak & layanan)',
    priceEn: 'IDR 2,450,000 / night (excl. tax & service)',
    priceTier: 'luxury',
    durationId: '4 Malam',
    durationEn: '4 Nights',
    descriptionId:
      'Tebing kapur putih menghadap kaldera biru keemasan dengan kolam infinity pribadi dan sarapan teras senja.',
    descriptionEn:
      'Whitewashed limestone cliffs overlooking the golden caldera with a private infinity pool and sunset terrace dining.',
    image: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1000&q=80',
    highlightsId: ['Kolam Infinity Tebing Privat', 'Santap Senja Kaldera', 'AI Concierge Aegora 24/7'],
    highlightsEn: ['Private Cliff Infinity Pool', 'Sunset Caldera Dining', '24/7 Aegora Concierge'],
  },
  {
    id: 'uluwatu',
    name: 'Uluwatu, Bali',
    country: 'Indonesia',
    category: 'Coastal Cliffs',
    priceId: 'IDR 1.850.000 / malam (belum termasuk pajak & layanan)',
    priceEn: 'IDR 1,850,000 / night (excl. tax & service)',
    priceTier: 'signature',
    durationId: '3 Malam',
    durationEn: '3 Nights',
    descriptionId:
      'Sanctuary batu kapur di atas Samudra Hindia dengan akses pantai tersembunyi dan spa holistik Nusantara.',
    descriptionEn:
      'Limestone cliff sanctuary perched above the Indian Ocean with hidden cove access and holistic Balinese spa.',
    image: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=80',
    highlightsId: ['Suite Tebing Samudra', 'Royal Balinese Spa', 'Folio Dining The Verandah'],
    highlightsEn: ['Ocean Cliff Suite', 'Royal Balinese Spa', 'Folio Dining The Verandah'],
  },
  {
    id: 'amalfi',
    name: 'Amalfi Coast, Italy',
    country: 'Tyrrhenian Coast',
    category: 'Heritage',
    priceId: 'IDR 2.950.000 / malam (belum termasuk pajak & layanan)',
    priceEn: 'IDR 2,950,000 / night (excl. tax & service)',
    priceTier: 'luxury',
    durationId: '5 Malam',
    durationEn: '5 Nights',
    descriptionId:
      'Kebun lemon bertingkat, arsitektur klasik pesisir, dan pelayaran privat menyusuri teluk Ravello hingga Positano.',
    descriptionEn:
      'Terraced lemon groves, timeless coastal architecture, and private wooden boat voyages from Ravello to Positano.',
    image: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1000&q=80',
    highlightsId: ['Sewa Perahu Kayu Privat', 'Teras Kebun Lemon', 'Kurasi Sommelier'],
    highlightsEn: ['Private Wooden Boat Charter', 'Lemon Grove Terrace', 'Sommelier Pairing'],
  },
  {
    id: 'raja-ampat',
    name: 'Raja Ampat, Papua',
    country: 'Indonesia',
    category: 'Island Villas',
    priceId: 'IDR 1.250.000 / malam (belum termasuk pajak & layanan)',
    priceEn: 'IDR 1,250,000 / night (excl. tax & service)',
    priceTier: 'essential',
    durationId: '4 Malam',
    durationEn: '4 Nights',
    descriptionId:
      'Vila kayu di atas laguna sebening kristal dengan terumbu karang terjaga dan langit senja keemasan tanpa batas.',
    descriptionEn:
      'Overwater timber villas above crystal lagoons with pristine coral reefs and endless golden-hour horizons.',
    image: 'https://images.unsplash.com/photo-1540202404-a2f29016b523?auto=format&fit=crop&w=1000&q=80',
    highlightsId: ['Vila Atas Air', 'Pemandu Snorkeling Privat', 'Antar-Jemput Bandara Laut'],
    highlightsEn: ['Overwater Bungalow', 'Private Snorkel Guide', 'Airport Sea Transfer'],
  },
];

export const CURATED_TOURS: CuratedHotelSuiteItem[] = [
  {
    id: 'tide-suite',
    titleId: 'Tide Suite & Suaka Pesisir',
    titleEn: 'Tide Suite & Coastal Sanctuary',
    subtitleId: 'Executive Club Suite · 2 Malam · Folio All-Inclusive',
    subtitleEn: 'Executive Club Suite · 2 Nights · Folio All-Inclusive',
    durationId: '3 Hari / 2 Malam',
    durationEn: '3 Days / 2 Nights',
    priceId: 'IDR 2.450.000 / malam (belum termasuk pajak & layanan)',
    priceEn: 'IDR 2,450,000 / night (excl. tax & service)',
    descriptionId:
      'Suite menghadap laut dengan akses Club Lounge lantai 21, bathtub marmer hangat, dan layanan personal concierge 24 jam.',
    descriptionEn:
      'Ocean-facing suite with 21st-floor Club Lounge access, warm marble soaking tub, and 24-hour personal concierge.',
    image: 'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=900&q=80',
    promptId: 'Saya ingin memesan Executive Club Suite (Tide Suite & Suaka Pesisir)',
    promptEn: 'I would like to book the Executive Club Suite (Tide Suite & Coastal Sanctuary)',
  },
  {
    id: 'deluxe-horizon',
    titleId: 'Pelarian Horizon Keemasan Deluxe',
    titleEn: 'Golden Horizon Deluxe Escape',
    subtitleId: 'Deluxe King / Twin Room · 1 Malam · Sarapan The Verandah',
    subtitleEn: 'Deluxe King / Twin Room · 1 Night · The Verandah Breakfast',
    durationId: '2 Hari / 1 Malam',
    durationEn: '2 Days / 1 Night',
    priceId: 'IDR 1.250.000 / malam (belum termasuk pajak & layanan)',
    priceEn: 'IDR 1,250,000 / night (excl. tax & service)',
    descriptionId:
      'Kamar 36 m² bernuansa batu krem hangat, tempat tidur King Koil, walk-in rain shower, serta check-out ekspres.',
    descriptionEn:
      'Warm cream-stone 36 m² sanctuary with King Koil bedding, walk-in rain shower, and effortless express check-out.',
    image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80',
    promptId: 'Saya ingin memesan Deluxe King Room (Pelarian Horizon Keemasan)',
    promptEn: 'I would like to book the Deluxe King Room (Golden Horizon Deluxe Escape)',
  },
  {
    id: 'cliff-wellness',
    titleId: 'Retret Kebugaran Aegea & Nusantara',
    titleEn: 'Aegean & Nusantara Wellness Retreat',
    subtitleId: 'Aegora Spa Lantai 5 · 3 Malam · Cabana Kolam Privat · Transfer Bandara',
    subtitleEn: '5th Floor Aegora Spa · 3 Nights · Private Pool Cabana · Airport Transfer',
    durationId: '4 Hari / 3 Malam',
    durationEn: '4 Days / 3 Nights',
    priceId: 'IDR 1.050.000 / malam (belum termasuk pajak & layanan)',
    priceEn: 'IDR 1,050,000 / night (excl. tax & service)',
    descriptionId:
      'Gabungan terapi Royal Balinese Massage 90 menit, Afternoon High Tea di Sky Lounge, dan penjemputan sedan privat.',
    descriptionEn:
      'Combines a 90-minute Royal Balinese Massage, Afternoon High Tea at the Sky Lounge, and private sedan transfer.',
    image: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80',
    promptId: 'Saya ingin memesan paket Retret Kebugaran dan Aegora Spa',
    promptEn: 'I would like to book the Wellness Retreat package and Aegora Spa',
  },
];

