export interface ProvinceRegion {
  id: string;
  name: string;
  country: string;
  cities: string[];
}

export const INDONESIA_PROVINCES: ProvinceRegion[] = [
  {
    id: 'bali',
    name: 'Bali',
    country: 'Indonesia',
    cities: ['Uluwatu', 'Ubud', 'Seminyak', 'Canggu', 'Nusa Dua', 'Denpasar', 'Sanur', 'Jimbaran'],
  },
  {
    id: 'dki-jakarta',
    name: 'DKI Jakarta',
    country: 'Indonesia',
    cities: ['Jakarta Pusat', 'Jakarta Selatan', 'Jakarta Barat', 'Jakarta Utara', 'Jakarta Timur'],
  },
  {
    id: 'jawa-barat',
    name: 'Jawa Barat',
    country: 'Indonesia',
    cities: ['Bandung', 'Bogor', 'Puncak', 'Cirebon', 'Bekasi', 'Depok', 'Garut'],
  },
  {
    id: 'di-yogyakarta',
    name: 'DI Yogyakarta',
    country: 'Indonesia',
    cities: ['Yogyakarta', 'Sleman', 'Bantul', 'Gunungkidul', 'Kulon Progo'],
  },
  {
    id: 'jawa-tengah',
    name: 'Jawa Tengah',
    country: 'Indonesia',
    cities: ['Semarang', 'Solo', 'Magelang', 'Purwokerto', 'Pekalongan'],
  },
  {
    id: 'jawa-timur',
    name: 'Jawa Timur',
    country: 'Indonesia',
    cities: ['Surabaya', 'Malang', 'Batu', 'Banyuwangi', 'Bromo'],
  },
  {
    id: 'ntb',
    name: 'Nusa Tenggara Barat',
    country: 'Indonesia',
    cities: ['Lombok', 'Mataram', 'Mandalika', 'Senggigi', 'Gili Trawangan'],
  },
  {
    id: 'ntt',
    name: 'Nusa Tenggara Timur',
    country: 'Indonesia',
    cities: ['Labuan Bajo', 'Kupang', 'Sumba', 'Ende'],
  },
  {
    id: 'sumatera-utara',
    name: 'Sumatera Utara',
    country: 'Indonesia',
    cities: ['Medan', 'Danau Toba', 'Berastagi', 'Parapat'],
  },
  {
    id: 'kepulauan-riau',
    name: 'Kepulauan Riau',
    country: 'Indonesia',
    cities: ['Batam', 'Bintan', 'Tanjung Pinang'],
  },
  {
    id: 'sulawesi-utara',
    name: 'Sulawesi Utara',
    country: 'Indonesia',
    cities: ['Manado', 'Bunaken', 'Likupang', 'Tomohon'],
  },
  {
    id: 'internasional',
    name: 'Internasional',
    country: 'Global',
    cities: ['Santorini', 'Amalfi Coast', 'Singapore', 'Tokyo', 'Kyoto', 'Maldives'],
  },
];

export function inferProvinceForText(text: string): { province: string; city: string } {
  const low = text.toLowerCase();
  for (const prov of INDONESIA_PROVINCES) {
    for (const city of prov.cities) {
      if (low.includes(city.toLowerCase())) {
        return { province: prov.name, city };
      }
    }
    if (low.includes(prov.name.toLowerCase())) {
      return { province: prov.name, city: prov.cities[0] };
    }
  }
  if (low.includes('greece') || low.includes('italy')) {
    return { province: 'Internasional', city: text.split(',')[0].trim() };
  }
  return { province: 'Lainnya', city: text.split(',')[0].trim() || 'Umum' };
}
