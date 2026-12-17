import { getAiConfig } from './env';
import { getSupabaseAdmin } from './supabase';

export interface ExtractedRoom {
  name: string;
  category: string;
  pricePerNight: number;
  capacity: number;
  totalUnits: number;
  sizeSqm: number;
  bedType: string;
  description: string;
}

export interface ExtractedService {
  category: 'spa' | 'dining' | 'facility';
  name: string;
  price: number;
  operatingHours: string;
  description: string;
}

export interface ExtractedHotelSummary {
  tagline: string;
  description: string;
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicy: string;
  amenities: string[];
  rooms: ExtractedRoom[];
  services: ExtractedService[];
}

export function chunkText(text: string, maxChars = 900, overlap = 120): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!cleaned) return [];

  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    let end = Math.min(cleaned.length, start + maxChars);
    if (end < cleaned.length) {
      const lastBreak = cleaned.lastIndexOf('\n', end);
      const lastPeriod = cleaned.lastIndexOf('. ', end);
      const splitAt = Math.max(lastBreak, lastPeriod);
      if (splitAt > start + Math.floor(maxChars * 0.4)) {
        end = splitAt + 1;
      }
    }
    const slice = cleaned.slice(start, end).trim();
    if (slice) chunks.push(slice);
    if (end >= cleaned.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

/**
 * Generates a normalized 128-dim deterministic vector embedding locally
 * (used when external embeddings endpoint is unavailable or as a fast fallback).
 */
export function generateLocalEmbedding(text: string, dims = 128): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    let hash = 2166136261;
    for (let c = 0; c < token.length; c++) {
      hash ^= token.charCodeAt(c);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % dims;
    vec[idx] += 1;

    if (i + 1 < tokens.length) {
      const bigram = `${token}_${tokens[i + 1]}`;
      let bHash = 2166136261;
      for (let c = 0; c < bigram.length; c++) {
        bHash ^= bigram.charCodeAt(c);
        bHash = Math.imul(bHash, 16777619);
      }
      vec[Math.abs(bHash) % dims] += 0.5;
    }
  }

  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  if (norm === 0) return vec;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const ai = getAiConfig();
  if (ai.netraApiKey && ai.netraApiKey !== 'YOUR_NETRA_API_KEY_HERE') {
    try {
      const res = await fetch(`${ai.netraApiUrl.replace(/\/+$/, '')}/embeddings`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ai.netraApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: process.env.NETRA_EMBEDDING_MODEL || 'text-embedding-3-small',
          input: text.slice(0, 4000),
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: { embedding?: number[] }[] };
        const emb = json?.data?.[0]?.embedding;
        if (Array.isArray(emb) && emb.length > 0) {
          return emb;
        }
      }
    } catch {
      // Fall back to deterministic local embedding
    }
  }
  return generateLocalEmbedding(text);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function computeMissingFields(summary: ExtractedHotelSummary): string[] {
  const missing: string[] = [];
  if (!summary.checkInTime.trim()) missing.push('checkInTime');
  if (!summary.checkOutTime.trim()) missing.push('checkOutTime');
  if (!summary.cancellationPolicy.trim()) missing.push('cancellationPolicy');
  if (summary.rooms.length === 0) missing.push('rooms');
  if (summary.services.length === 0) missing.push('services');
  return missing;
}

function deterministicExtractSummary(fullText: string, hotelName: string): ExtractedHotelSummary {
  const checkInMatch = fullText.match(/check[- ]?in[^0-9]*(\d{1,2}[:.]\d{2}(?:\s*(?:WIB|WITA|WIT|AM|PM|EET))?)/i);
  const checkOutMatch = fullText.match(/check[- ]?out[^0-9]*(\d{1,2}[:.]\d{2}(?:\s*(?:WIB|WITA|WIT|AM|PM|EET))?)/i);
  const cancelMatch = fullText.match(/(?:cancel(?:lation)?|pembatalan)[^\n.]{0,160}[.\n]/i);

  const rooms: ExtractedRoom[] = [];
  const roomLineRegex = /([A-Za-z0-9\s/&+-]{3,40}(?:Suite|Room|Villa|Kamar|Studio))[^\n]*?(?:IDR|Rp\.?)\s*([\d.,]+)/gi;
  let rm: RegExpExecArray | null;
  while ((rm = roomLineRegex.exec(fullText)) !== null && rooms.length < 10) {
    const name = rm[1].trim();
    const numeric = Number(rm[2].replace(/[.,]/g, ''));
    if (name && numeric > 10000 && !rooms.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      rooms.push({
        name,
        category: /suite|villa/i.test(name) ? 'suite' : 'deluxe',
        pricePerNight: numeric,
        capacity: 2,
        totalUnits: 5,
        sizeSqm: 36,
        bedType: '1 King Bed',
        description: `Extracted from ${hotelName} PDF.`,
      });
    }
  }

  const services: ExtractedService[] = [];
  const serviceLineRegex = /([A-Za-z0-9\s/&+-]{3,40}(?:Spa|Massage|Restaurant|Dining|Pool|Lounge|Breakfast|Dinner))[^\n]*?(?:IDR|Rp\.?)\s*([\d.,]+)/gi;
  let sm: RegExpExecArray | null;
  while ((sm = serviceLineRegex.exec(fullText)) !== null && services.length < 12) {
    const name = sm[1].trim();
    const numeric = Number(sm[2].replace(/[.,]/g, ''));
    if (name && !services.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      services.push({
        category: /spa|massage/i.test(name) ? 'spa' : /restaurant|dining|breakfast|dinner/i.test(name) ? 'dining' : 'facility',
        name,
        price: Number.isFinite(numeric) ? numeric : 0,
        operatingHours: '07:00 - 22:00',
        description: `Extracted from ${hotelName} PDF.`,
      });
    }
  }

  const amenities: string[] = [];
  for (const kw of ['Wi-Fi', 'Infinity Pool', 'Spa', 'Restaurant', 'Fitness Center', 'Airport Transfer', 'Club Lounge']) {
    if (fullText.toLowerCase().includes(kw.toLowerCase())) {
      amenities.push(kw);
    }
  }

  return {
    tagline: `${hotelName} Official Guide`,
    description: fullText.slice(0, 280).trim(),
    checkInTime: checkInMatch ? checkInMatch[1].trim() : '',
    checkOutTime: checkOutMatch ? checkOutMatch[1].trim() : '',
    cancellationPolicy: cancelMatch ? cancelMatch[0].trim() : '',
    amenities,
    rooms,
    services,
  };
}

export async function extractStructuredHotelData(
  fullText: string,
  hotelName: string
): Promise<{ summary: ExtractedHotelSummary; missingFields: string[] }> {
  const fallback = deterministicExtractSummary(fullText, hotelName);
  const ai = getAiConfig();

  if (ai.netraApiKey && ai.netraApiKey !== 'YOUR_NETRA_API_KEY_HERE') {
    try {
      const prompt = `Extract structured hotel data from the following PDF text for "${hotelName}". Return ONLY valid JSON with keys: tagline (string), description (string), checkInTime (string), checkOutTime (string), cancellationPolicy (string), amenities (string[]), rooms (array of {name, category, pricePerNight, capacity, totalUnits, sizeSqm, bedType, description}), services (array of {category: "spa"|"dining"|"facility", name, price, operatingHours, description}).\n\nPDF TEXT:\n${fullText.slice(0, 14000)}`;

      const res = await fetch(`${ai.netraApiUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ai.netraApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: ai.netraModel,
          messages: [
            { role: 'system', content: 'You are a precise JSON extraction engine for hotel fact sheets.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.1,
          max_tokens: 1800,
        }),
      });

      if (res.ok) {
        const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
        const raw = json?.choices?.[0]?.message?.content || '';
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as Partial<ExtractedHotelSummary>;
          const merged: ExtractedHotelSummary = {
            tagline: parsed.tagline || fallback.tagline,
            description: parsed.description || fallback.description,
            checkInTime: parsed.checkInTime || fallback.checkInTime,
            checkOutTime: parsed.checkOutTime || fallback.checkOutTime,
            cancellationPolicy: parsed.cancellationPolicy || fallback.cancellationPolicy,
            amenities: Array.isArray(parsed.amenities) ? parsed.amenities : fallback.amenities,
            rooms: Array.isArray(parsed.rooms) && parsed.rooms.length > 0 ? parsed.rooms : fallback.rooms,
            services: Array.isArray(parsed.services) && parsed.services.length > 0 ? parsed.services : fallback.services,
          };
          return { summary: merged, missingFields: computeMissingFields(merged) };
        }
      }
    } catch {
      // Fallback to deterministic extractor
    }
  }

  return { summary: fallback, missingFields: computeMissingFields(fallback) };
}

/**
 * System-level tenant-isolated vector retrieval on `document_chunks`.
 * ALWAYS enforces `.eq('hotel_id', hotelId)` at the database query layer —
 * never relies on LLM prompt instructions alone for tenant isolation.
 */
export async function retrieveHotelChunksScoped(
  hotelId: number,
  query: string,
  topK = 4
): Promise<{ chunkIndex: number; score: number; content: string; hotelId: number }[]> {
  if (!Number.isInteger(hotelId) || hotelId <= 0) {
    return [];
  }
  const supabase = getSupabaseAdmin();
  const { data: liveDocs } = await supabase
    .from('hotel_documents')
    .select('id')
    .eq('hotel_id', hotelId)
    .eq('is_live', true)
    .eq('status', 'approved');

  const liveDocIds = (liveDocs || []).map((d) => d.id);
  if (liveDocIds.length === 0) {
    return [];
  }

  const { data: chunks } = await supabase
    .from('document_chunks')
    .select('hotel_id, chunk_index, content, embedding')
    .eq('hotel_id', hotelId)
    .in('document_id', liveDocIds);

  if (!chunks || chunks.length === 0) {
    return [];
  }

  const qEmb = await generateEmbedding(query);
  return chunks
    .filter((c) => Number(c.hotel_id) === hotelId)
    .map((c) => ({
      hotelId: Number(c.hotel_id),
      chunkIndex: c.chunk_index,
      content: c.content,
      score: cosineSimilarity(qEmb, Array.isArray(c.embedding) ? (c.embedding as number[]) : []),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/**
 * Queries RAG strictly scoped to a single `hotelId` and its live approved PDF chunks,
 * plus committed `HotelProfile`, `Room`, and `Service` records.
 */
export async function queryHotelRag(
  hotelId: number,
  query: string,
  locale: 'id' | 'en' = 'id'
): Promise<{
  answer: string;
  matchedChunks: { chunkIndex: number; score: number; content: string }[];
  hotelName: string;
}> {
  const supabase = getSupabaseAdmin();

  const [hotelRes, profileRes, roomsRes, servicesRes, matchedChunks] = await Promise.all([
    supabase.from('hotels').select('id, name').eq('id', hotelId).maybeSingle(),
    supabase.from('hotel_profiles').select('*').eq('hotel_id', hotelId).maybeSingle(),
    supabase.from('rooms').select('name, category, price_per_night, capacity, total_units, bed_type').eq('hotel_id', hotelId),
    supabase.from('services').select('category, name, price, operating_hours, description').eq('hotel_id', hotelId).eq('is_active', true),
    retrieveHotelChunksScoped(hotelId, query, 4),
  ]);

  const hotelName = hotelRes.data?.name || `Hotel #${hotelId}`;

  const profile = profileRes.data;
  const rooms = roomsRes.data || [];
  const services = servicesRes.data || [];

  const contextLines: string[] = [
    `Hotel: ${hotelName}`,
    profile?.check_in_time ? `Check-in: ${profile.check_in_time}` : '',
    profile?.check_out_time ? `Check-out: ${profile.check_out_time}` : '',
    profile?.cancellation_policy ? `Cancellation Policy: ${profile.cancellation_policy}` : '',
    rooms.length > 0
      ? `Rooms:\n${rooms.map((r) => `- ${r.name} (${r.category}): IDR ${Number(r.price_per_night).toLocaleString('id-ID')}/night, ${r.total_units} units, cap ${r.capacity}`).join('\n')}`
      : '',
    services.length > 0
      ? `Services:\n${services.map((s) => `- [${s.category}] ${s.name}: IDR ${Number(s.price).toLocaleString('id-ID')} (${s.operating_hours || '-'})`).join('\n')}`
      : '',
    matchedChunks.length > 0
      ? `Approved PDF Excerpts:\n${matchedChunks.map((c) => `[Chunk ${c.chunkIndex}] ${c.content}`).join('\n\n')}`
      : '',
  ].filter(Boolean);

  const ai = getAiConfig();
  if (ai.netraApiKey && ai.netraApiKey !== 'YOUR_NETRA_API_KEY_HERE' && contextLines.length > 1) {
    try {
      const res = await fetch(`${ai.netraApiUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ai.netraApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: ai.netraModel,
          messages: [
            {
              role: 'system',
              content:
                locale === 'en'
                  ? `You are the official AI Concierge for ${hotelName}. Answer strictly using ONLY the provided hotel context. Do not invent facts or reference other hotels.\n\n${contextLines.join('\n\n')}`
                  : `Anda adalah AI Concierge resmi ${hotelName}. Jawab HANYA berdasarkan konteks hotel berikut ini. Jangan mengarang informasi atau menyebut hotel lain.\n\n${contextLines.join('\n\n')}`,
            },
            { role: 'user', content: query },
          ],
          temperature: 0.3,
          max_tokens: 800,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
        const reply = json?.choices?.[0]?.message?.content?.trim();
        if (reply) {
          return { answer: reply, matchedChunks, hotelName };
        }
      }
    } catch {
      // Fall through to grounded deterministic response
    }
  }

  if (matchedChunks.length === 0 && rooms.length === 0 && services.length === 0) {
    return {
      answer:
        locale === 'en'
          ? `No approved PDF knowledge or profile has been published yet for ${hotelName}. Please upload and approve a hotel PDF first.`
          : `Belum ada dokumen PDF yang disetujui untuk ${hotelName}. Silakan unggah dan setujui PDF hotel terlebih dahulu.`,
      matchedChunks,
      hotelName,
    };
  }

  const groundedSummary = [
    locale === 'en' ? `Grounded answer for ${hotelName}:` : `Jawaban resmi berdasarkan data ${hotelName}:`,
    matchedChunks[0]?.content ? matchedChunks[0].content : '',
    rooms.length > 0
      ? `${locale === 'en' ? 'Available room types' : 'Tipe kamar'}: ${rooms.map((r) => `${r.name} (IDR ${Number(r.price_per_night).toLocaleString('id-ID')})`).join(', ')}.`
      : '',
    services.length > 0
      ? `${locale === 'en' ? 'Services' : 'Layanan'}: ${services.map((s) => s.name).join(', ')}.`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return { answer: groundedSummary, matchedChunks, hotelName };
}
