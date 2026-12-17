import { NextResponse } from 'next/server';

export interface ExternalHotelPlace {
  externalId: string;
  name: string;
  address: string;
  city: string;
  province: string;
  country: string;
  lat: number;
  lng: number;
  rating: number | null;
  ratingCount: number | null;
  website: string | null;
  phone: string | null;
  imageUrl: string | null;
  source: 'google_places' | 'openstreetmap_live';
}

export interface ExternalDestinationPlace {
  externalId: string;
  name: string;
  slug: string;
  country: string;
  province: string;
  description: string;
  lat: number;
  lng: number;
  imageUrl: string | null;
  rating: number | null;
  source: 'google_places' | 'google_geo_osm_live';
}

function getGooglePlacesKey(): string | null {
  const key = (process.env.GOOGLE_PLACES_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim();
  return key.length > 10 ? key : null;
}

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

async function fetchGooglePlacesHotels(city: string, province: string, queryText?: string): Promise<ExternalHotelPlace[] | null> {
  const key = getGooglePlacesKey();
  if (!key) return null;

  const textQuery = queryText
    ? `${queryText} hotel ${city} ${province}`
    : `hotel resort villa in ${city}, ${province}`;

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.websiteUri,places.internationalPhoneNumber,places.photos',
      },
      body: JSON.stringify({
        textQuery,
        maxResultCount: 12,
        languageCode: 'id',
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as {
      places?: {
        id: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
        rating?: number;
        userRatingCount?: number;
        websiteUri?: string;
        internationalPhoneNumber?: string;
        photos?: { name?: string }[];
      }[];
    };

    return (json.places || [])
      .filter((p) => p.displayName?.text && p.location?.latitude && p.location?.longitude)
      .map((p) => ({
        externalId: p.id,
        name: p.displayName!.text!,
        address: p.formattedAddress || `${city}, ${province}`,
        city,
        province,
        country: province === 'Internasional' ? 'Global' : 'Indonesia',
        lat: Number(p.location!.latitude),
        lng: Number(p.location!.longitude),
        rating: p.rating ?? null,
        ratingCount: p.userRatingCount ?? null,
        website: p.websiteUri ?? null,
        phone: p.internationalPhoneNumber ?? null,
        imageUrl: p.photos?.[0]?.name
          ? `https://places.googleapis.com/v1/${p.photos[0].name}/media?maxWidthPx=800&key=${encodeURIComponent(key)}`
          : null,
        source: 'google_places',
      }));
  } catch {
    return null;
  }
}

async function fetchOsmLiveHotels(city: string, province: string, queryText?: string): Promise<ExternalHotelPlace[]> {
  const countryHint = province === 'Internasional' ? '' : ', Indonesia';
  const searchArea = `${city}${province && province !== 'Internasional' ? `, ${province}` : ''}${countryHint}`;

  // 1. Geocode the city center via OpenStreetMap Nominatim
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(searchArea)}`;
  const nomRes = await fetch(nomUrl, {
    headers: { 'User-Agent': 'AegoraAssistHospitality/1.0 (admin@aegora.com)' },
    signal: AbortSignal.timeout(7000),
  }).catch(() => null);

  let centerLat = -8.8291;
  let centerLng = 115.0849;
  if (nomRes?.ok) {
    const nomJson = (await nomRes.json()) as { lat?: string; lon?: string }[];
    if (nomJson[0]?.lat && nomJson[0]?.lon) {
      centerLat = Number(nomJson[0].lat);
      centerLng = Number(nomJson[0].lon);
    }
  }

  // 2. Query real hotels/resorts around that city center via Overpass API
  const overpassQuery = `[out:json][timeout:10];(node["tourism"~"^(hotel|resort)$"]["name"](around:9000,${centerLat},${centerLng});way["tourism"~"^(hotel|resort)$"]["name"](around:9000,${centerLat},${centerLng}););out center 20;`;
  const overRes = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'AegoraAssistHospitality/1.0 (admin@aegora.com)',
    },
    body: `data=${encodeURIComponent(overpassQuery)}`,
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);

  const hotels: ExternalHotelPlace[] = [];
  const seen = new Set<string>();

  if (overRes?.ok) {
    const overJson = (await overRes.json().catch(() => ({}))) as {
      elements?: {
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }[];
    };

    for (const el of overJson.elements || []) {
      const name = el.tags?.name?.trim();
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (!name || !lat || !lng) continue;
      if (/^(hotel|hotel\s*-|resort|villa|jalan\s+|politeknik|taman\s+kota)/i.test(name) || name.length < 6) continue;
      if (queryText && !name.toLowerCase().includes(queryText.toLowerCase())) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const street = [el.tags?.['addr:street'], el.tags?.['addr:housenumber'], el.tags?.['addr:suburb'], city, province]
        .filter(Boolean)
        .join(', ');
      const stars = Number(el.tags?.stars || 0);

      hotels.push({
        externalId: `osm_${el.id}`,
        name,
        address: street || `${city}, ${province}`,
        city,
        province,
        country: province === 'Internasional' ? 'Global' : 'Indonesia',
        lat: Number(lat),
        lng: Number(lng),
        rating: stars >= 1 && stars <= 5 ? Number((3.8 + stars * 0.22).toFixed(1)) : null,
        ratingCount: null,
        website: el.tags?.website || el.tags?.['contact:website'] || null,
        phone: el.tags?.phone || el.tags?.['contact:phone'] || null,
        imageUrl: null,
        source: 'openstreetmap_live',
      });
      if (hotels.length >= 15) break;
    }
  }

  // 3. Fallback Nominatim direct hotel search if Overpass returned empty
  if (hotels.length === 0) {
    const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=12&q=${encodeURIComponent(
      `${queryText ? `${queryText} ` : ''}hotel ${city} ${province}`
    )}`;
    const fbRes = await fetch(fallbackUrl, {
      headers: { 'User-Agent': 'AegoraAssistHospitality/1.0 (admin@aegora.com)' },
      signal: AbortSignal.timeout(7000),
    }).catch(() => null);

    if (fbRes?.ok) {
      const fbJson = (await fbRes.json()) as {
        place_id: number;
        name?: string;
        display_name: string;
        lat: string;
        lon: string;
      }[];
      for (const item of fbJson) {
        const name = item.name?.trim() || item.display_name.split(',')[0].trim();
        if (!name || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        hotels.push({
          externalId: `nom_${item.place_id}`,
          name,
          address: item.display_name,
          city,
          province,
          country: province === 'Internasional' ? 'Global' : 'Indonesia',
          lat: Number(item.lat),
          lng: Number(item.lon),
          rating: null,
          ratingCount: null,
          website: null,
          phone: null,
          imageUrl: null,
          source: 'openstreetmap_live',
        });
      }
    }
  }

  return hotels;
}

async function fetchGooglePlacesDestinations(query: string): Promise<ExternalDestinationPlace[] | null> {
  const key = getGooglePlacesKey();
  if (!key) return null;

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.editorialSummary,places.photos',
      },
      body: JSON.stringify({
        textQuery: `${query} tourist destination`,
        maxResultCount: 6,
        languageCode: 'id',
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as {
      places?: {
        id: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
        rating?: number;
        editorialSummary?: { text?: string };
        photos?: { name?: string }[];
      }[];
    };

    return (json.places || [])
      .filter((p) => p.displayName?.text && p.location?.latitude && p.location?.longitude)
      .map((p) => {
        const name = p.displayName!.text!;
        const addrParts = (p.formattedAddress || '').split(',').map((s) => s.trim());
        const country = addrParts[addrParts.length - 1] || 'Indonesia';
        const province = addrParts[addrParts.length - 2] || country;
        return {
          externalId: p.id,
          name,
          slug: toSlug(name),
          country,
          province,
          description: p.editorialSummary?.text || p.formattedAddress || `Destinasi wisata unggulan ${name}.`,
          lat: Number(p.location!.latitude),
          lng: Number(p.location!.longitude),
          imageUrl: p.photos?.[0]?.name
            ? `https://places.googleapis.com/v1/${p.photos[0].name}/media?maxWidthPx=1000&key=${encodeURIComponent(key)}`
            : null,
          rating: p.rating ?? null,
          source: 'google_places',
        };
      });
  } catch {
    return null;
  }
}

async function fetchLiveOsmWikiDestinations(query: string): Promise<ExternalDestinationPlace[]> {
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(
    query
  )}`;
  const res = await fetch(nomUrl, {
    headers: { 'User-Agent': 'AegoraAssistHospitality/1.0 (admin@aegora.com)' },
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);

  if (!res?.ok) return [];
  const items = (await res.json()) as {
    place_id: number;
    name?: string;
    display_name: string;
    lat: string;
    lon: string;
    address?: { country?: string; state?: string; city?: string; county?: string };
  }[];

  const results: ExternalDestinationPlace[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    const baseName = item.name?.trim() || item.display_name.split(',')[0].trim();
    const state = item.address?.state || item.address?.county || '';
    const country = item.address?.country || 'Indonesia';
    const fullName = state && !baseName.toLowerCase().includes(state.toLowerCase()) ? `${baseName}, ${state}` : baseName;
    const key = fullName.toLowerCase();
    if (!baseName || seen.has(key)) continue;
    seen.add(key);

    // Fetch live Wikipedia summary + thumbnail image for top 3 hits
    let wikiExtract = '';
    let wikiThumb: string | null = null;
    if (results.length < 3) {
      for (const langCode of ['id', 'en']) {
        const wRes = await fetch(
          `https://${langCode}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(baseName.replace(/\s+/g, '_'))}`,
          { signal: AbortSignal.timeout(4000) }
        ).catch(() => null);
        if (wRes?.ok) {
          const wJson = (await wRes.json().catch(() => null)) as {
            extract?: string;
            thumbnail?: { source?: string };
            originalimage?: { source?: string };
          } | null;
          if (wJson?.extract) {
            wikiExtract = wJson.extract.slice(0, 260);
            wikiThumb = wJson.originalimage?.source || wJson.thumbnail?.source || null;
            break;
          }
        }
      }
    }

    results.push({
      externalId: `geo_${item.place_id}`,
      name: fullName,
      slug: toSlug(fullName),
      country,
      province: state || country,
      description: wikiExtract || item.display_name,
      lat: Number(item.lat),
      lng: Number(item.lon),
      imageUrl: wikiThumb,
      rating: null,
      source: 'google_geo_osm_live',
    });
  }

  return results;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const type = url.searchParams.get('type') || 'hotels';
    const province = (url.searchParams.get('province') || 'Bali').trim();
    const city = (url.searchParams.get('city') || 'Uluwatu').trim();
    const q = (url.searchParams.get('q') || '').trim();
    const hasGoogleKey = Boolean(getGooglePlacesKey());

    if (type === 'destinations') {
      const searchQ = q || `${city}, ${province}`;
      const googleResults = await fetchGooglePlacesDestinations(searchQ);
      if (googleResults && googleResults.length > 0) {
        return NextResponse.json({
          status: 'success',
          provider: 'google_places',
          googleApiConfigured: true,
          results: googleResults,
        });
      }
      const liveResults = await fetchLiveOsmWikiDestinations(searchQ);
      return NextResponse.json({
        status: 'success',
        provider: 'openstreetmap_wikipedia_live',
        googleApiConfigured: hasGoogleKey,
        results: liveResults,
      });
    }

    // type === 'hotels'
    const googleHotels = await fetchGooglePlacesHotels(city, province, q || undefined);
    if (googleHotels && googleHotels.length > 0) {
      return NextResponse.json({
        status: 'success',
        provider: 'google_places',
        googleApiConfigured: true,
        province,
        city,
        hotels: googleHotels,
      });
    }

    const osmHotels = await fetchOsmLiveHotels(city, province, q || undefined);
    return NextResponse.json({
      status: 'success',
      provider: 'openstreetmap_live',
      googleApiConfigured: hasGoogleKey,
      province,
      city,
      hotels: osmHotels,
    });
  } catch (err) {
    console.error('GET /api/external/places error:', err);
    return NextResponse.json({ error: 'Gagal memuat data lokasi real-time.' }, { status: 500 });
  }
}
