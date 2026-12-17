# Analisis Arsitektur & Gap Analysis — PT-Aegora-assist-V3

Dokumen ini merupakan hasil audit awal (**Langkah 0**) terhadap repository `PT-Aegora-assist-V3` sebelum implementasi revisi **Level 3 (Poin 2 & Poin 5)** dan **Level 4 (Poin 7 & Poin 8)**.

---

## 1. Stack Teknologi Terdeteksi

| Lapisan | Teknologi / Library | Keterangan |
| :--- | :--- | :--- |
| **Framework Frontend & Backend** | Next.js `16.5.0` (App Router) + React `19.3.1` + TypeScript `5` | `cacheComponents: true`, `partialPrefetching: true`, Turbopack |
| **Styling & Ikon** | Tailwind CSS `4.3.3` + `lucide-react` `1.86.0` | CSS custom properties di `src/app/globals.css` (`--canvas`, `--surface`, `--ink`, `--bronze`, `--sand`, dll.) |
| **Database & SDK** | PostgreSQL (Supabase) via `@supabase/supabase-js` `2.120.0` | Runtime API memakai `getSupabaseAdmin()` di `src/lib/supabase.ts` |
| **Schema / ORM** | Prisma `6.19.3` (`prisma/schema.prisma`) & SQL manual (`supabase/schema.sql`) | **11 model / tabel database** (`users`, `conversations`, `messages`, `hotel_settings`, `rooms`, `hotel_knowledge`, `housekeeping_tickets`, `room_orders`, `guest_bookings`, `urgent_escalations`, `chat_documents`); `supabase/seed.ts` dijalankan dengan `tsx` (`^4.23.15`) |
| **Autentikasi** | Custom JWT Cookie (`jose` `6.2.19`, `bcryptjs` `3.0.3`) + `AuthContext` | Session tersimpan di HTTP-only cookie, verifikasi di `src/lib/auth.ts` |
| **AI Chat Engine** | Netra Runtime API (OpenAI-compatible `/chat/completions`, default `deepseek/deepseek-v4.1-flash`) | Diimplementasikan di `src/lib/netraChat.ts` dengan rule-based regex detector & fallback simulasi |
| **Voice AI** | Deepgram Agent (`src/lib/deepgram.ts`, `src/app/api/voice/*`) | Sudah punya pola `POST /api/voice/function-call` |
| **Testing & Linting** | ESLint `10` (`eslint-config-next`), TypeScript `tsc --noEmit` | **Belum ada test runner / folder `tests/`** — `tsx` + built-in `node:test` dapat dipakai langsung tanpa menambah dependency berat |

---

## 2. Struktur Folder & Routing Saat Ini

```text
src/
├── app/
│   ├── page.tsx                  # Landing / Beranda (render HomeClient)
│   ├── login/page.tsx            # Login Tamu & Portal Staf
│   ├── register/page.tsx         # Pendaftaran Tamu
│   ├── chat/page.tsx             # AI Concierge Chat + Voice + Modal Booking
│   ├── profile/page.tsx          # Profil Tamu, Wishlist, Riwayat Booking & Chat
│   ├── admin/page.tsx            # Dashboard Operasional Staf
│   └── api/
│       ├── auth/{login,logout,me,register}/route.ts
│       ├── chat/{send,history,booking,upload-pdf}/route.ts
│       ├── voice/{settings,function-call}/route.ts
│       ├── profile/route.ts
│       └── admin/route.ts
├── components/
│   ├── HomeClient.tsx            # Landing page + search bar + kartu destinasi (HARDCODE)
│   ├── PublicNavbar.tsx          # Header navigasi + auth reactive
│   ├── PublicFooter.tsx
│   ├── AuthContext.tsx           # State auth global
│   ├── LanguageContext.tsx       # Switcher ID / EN
│   ├── WishlistContext.tsx       # Wishlist (localStorage)
│   └── VoiceCallOverlay.tsx
└── lib/
    ├── supabase.ts               # Singleton Supabase admin & browser client
    ├── prisma.ts                 # Singleton Prisma client (belum dipakai di API routes)
    ├── auth.ts                   # JWT session helper
    ├── bookings.ts               # Query & serialisasi guest_bookings
    ├── netraChat.ts              # Orchestrator AI chat saat ini
    └── deepgram.ts
```

**Route yang belum ada:**
- `/hotels` (halaman daftar & pencarian hotel dengan sinkronisasi URL `?destination=...`)
- `/hotels/[slug]` (halaman detail hotel lengkap)
- `/api/hotels`, `/api/hotels/[idOrSlug]`, `/api/hotels/search`

---

## 3. Alur Data Saat Ini

### A. Alur Data Hotel / Destinasi -> UI
```text
HomeClient.tsx (konstanta lokal DESTINATIONS & CURATED_TOURS)
  └── Render 4 destinasi statis (Santorini, Uluwatu, Amalfi, Raja Ampat)
  └── Search bar hanya filter array lokal DESTINATIONS & scroll ke #destinations
  └── Klik kartu -> buka modal ringkas di HomeClient, bukan halaman /hotels/[slug]
```
- **Masalah:** Tidak ada tabel `hotels` di database. Data yang dilihat pengguna di UI sama sekali tidak bersumber dari database dan tidak mencerminkan hotel mitra di berbagai daerah Indonesia.

### B. Alur Data Chat -> AI Agent -> Booking
```text
chat/page.tsx -> POST /api/chat/send
  ├── Simpan pesan ke tabel conversations & messages
  └── generateChatResponse() di src/lib/netraChat.ts
        ├── 1. Regex detector (emergency, complaint, housekeeping, room order, booking intent)
        ├── 2. buildDatabaseKnowledgeContext() -> baca tabel `rooms` (2 kamar) & `hotel_knowledge` (4 baris) milik 1 hotel statis
        ├── 3. callNetraApi() -> kirim system prompt + history ke Netra (TANPA tool/function calling)
        └── 4. Fallback: generateSimulatedHotelResponse() (HARDCODE 2 kamar & fasilitas Aegora Hotel)
```
- **Booking saat ini:** Saat user mengetik "pesan kamar", regex detector langsung memicu `special_action: { type: 'booking_form' }` yang membuka modal form di `chat/page.tsx`, lalu `POST /api/chat/booking` menyimpan ke `guest_bookings` (tanpa `hotel_id`, `room_id`, `total_price`, `idempotency_key`, tanpa cek ketersediaan/stok kamar, dan tanpa state machine konfirmasi percakapan).

---

## 4. Gap Analysis Terhadap 4 Poin Revisi

### Poin 2 – Integrasi Daftar Hotel Berbagai Daerah ke Agent (Single Source of Truth)
| Aspek | Kondisi Saat Ini | Gap / Yang Harus Dibangun |
| :--- | :--- | :--- |
| **Skema DB Hotel** | Tidak ada tabel `hotels`. Tabel `rooms` hanya untuk 1 hotel tunggal tanpa FK `hotel_id`. | Tambah tabel `hotels` & relasi `hotel_rooms` (atau tambah `hotel_id` ke `rooms`) dengan seluruh field wajib: `id, slug, name, description, address, city, province, region, latitude, longitude, price_per_night, currency, star_rating, facilities[], images[], check_in_time, check_out_time, contact_phone, contact_email, policies, official_website, is_active, updated_at` + kamar (`rooms[]`: tipe, harga, kapasitas, stok). Sinkronkan `supabase/schema.sql` dan `prisma/schema.prisma`. |
| **Shared Data Layer** | UI pakai array hardcode `DESTINATIONS`; Agent baca `rooms`/`hotel_knowledge` terpisah + hardcode fallback. | Buat `src/lib/hotelService.ts` sebagai **satu-satunya data layer** yang dipakai oleh UI (SSR/API) dan seluruh tool AI Agent. |
| **Seed Multi-Daerah** | Hanya 2 kamar & 4 knowledge item untuk 1 hotel. | Buat script seed idempoten (`supabase/seed-hotels.ts` + integrasi ke `supabase/seed.ts`) berisi hotel mitra realistis dari minimal 10 kota/daerah Indonesia: **Jakarta, Bandung, Yogyakarta, Surabaya, Bali, Medan, Semarang, Malang, Makassar, Lombok** (2–3 hotel per daerah = ~25 hotel), tanpa menimpa data asli jika sudah ada. |
| **API Internal** | Tidak ada endpoint `/api/hotels`. | Buat `GET /api/hotels` (filter: `city, region, minPrice, maxPrice, stars, facilities, page, limit`) dan `GET /api/hotels/[idOrSlug]`. |
| **Agent Tools** | Tidak ada function calling di chat AI. | Daftarkan & implementasikan tool Agent: `list_hotels`, `get_hotel_detail`, `search_hotels_by_destination`, `check_availability` yang memanggil `hotelService`. |
| **Parity Test** | Belum ada test. | Tambah test otomatis yang memverifikasi jumlah & isi hotel dari API UI identik dengan hasil tool Agent. |

### Poin 5 – Searching Destinasi & Hotel Terdekat
| Aspek | Kondisi Saat Ini | Gap / Yang Harus Dibangun |
| :--- | :--- | :--- |
| **Search & Resolusi Destinasi** | Hanya `includes()` pada 4 nama destinasi di memori browser. | Buat `GET /api/hotels/search?q=&radius_km=&limit=&sort=distance` dengan: (a) resolusi lokal kota/provinsi/region/landmark + normalisasi + toleransi typo (Levenshtein/trigram), (b) fallback geocoding Nominatim/OpenStreetMap dengan cache DB/memori & rate-limit 1 req/detik, (c) perhitungan jarak **Haversine**, (d) auto-expand radius `10 -> 25 -> 50 -> 100 km` dengan flag `expanded_radius: true`, (e) validasi & sanitasi input (`q` max 100 karakter). |
| **Frontend Search & Hasil** | Search bar di `HomeClient.tsx` tidak ada autocomplete, tidak ada badge jarak, tidak sinkron URL. | Tambah autocomplete destinasi (debounce 300ms) di `HomeClient.tsx` & halaman baru `/hotels`, kartu hotel dengan badge jarak (`2,4 km dari pusat Jakarta`), filter harga/bintang/fasilitas, state loading/empty/error, dan sinkronisasi URL (`/hotels?destination=jakarta`). |
| **Agent Search Tool** | Tidak ada pencarian berbasis destinasi/jarak. | Sambungkan tool `search_hotels_by_destination(destination, radius_km?, filters?)` ke service search yang sama. |
| **Unit Test** | Tidak ada. | Unit test Haversine, urutan `distance_km ASC`, toleransi typo, query tidak ditemukan, query ambigu, dan perluasan radius. |

### Poin 7 – Halaman Detail Hotel & Pemesanan via AI Agent
| Aspek | Kondisi Saat Ini | Gap / Yang Harus Dibangun |
| :--- | :--- | :--- |
| **Route Detail Hotel** | Tidak ada `/hotels/[slug]`. Klik kartu hanya buka modal di `HomeClient`. | Buat `/hotels/[slug]` lengkap (galeri foto, bintang, alamat + peta embed, deskripsi, fasilitas, daftar tipe kamar & harga, jam check-in/out, kebijakan, kontak, hotel terdekat/serupa), `not-found.tsx` (404), `loading.tsx` (skeleton), serta `generateMetadata` SEO. Arahkan semua klik kartu hotel ke `/hotels/[slug]`. |
| **Tombol "Pesan via AI Agent"** | Link ke `/chat?prompt=...` (hanya teks mentah di URL). | Kirim konteks hotel (`hotel_id`, `slug`, `name`, tanggal/tamu bila dipilih) secara aman via `sessionStorage` + route param non-sensitif (`hotel=<slug>`), dan Agent otomatis membuka percakapan dengan sapaan kontekstual hotel tersebut. |
| **Booking State Machine** | Regex langsung buka modal form tanpa percakapan terstruktur. | Implementasikan state machine percakapan booking di Agent: `COLLECT_DETAILS -> CHECK_AVAILABILITY -> CONFIRM_SUMMARY -> COLLECT_GUEST_INFO -> CREATE_BOOKING -> DONE`, lengkap dengan validasi tanggal (tidak lampau, check-out > check-in), kapasitas, stok, ringkasan + konfirmasi eksplisit user, serta tool `check_availability`, `calculate_price`, `create_booking` dengan `idempotency_key`. |
| **Skema Bookings** | `guest_bookings` belum punya `hotel_id`, `room_id`, `total_amount`, `currency`, `idempotency_key`, dan status default masih `pending_hotel_contact`. | Tambah kolom `hotel_id`, `room_id`, `hotel_name`, `total_amount`, `currency`, `idempotency_key` (UNIQUE) ke `guest_bookings` (backward-compatible) dan simpan booking baru dari Agent dengan status `PENDING`. |

### Poin 8 – Pengambilan Data Valid Hotel Menggunakan AI (Grounding & Guardrail)
| Aspek | Kondisi Saat Ini | Gap / Yang Harus Dibangun |
| :--- | :--- | :--- |
| **Grounding & Function Calling** | LLM menerima dump teks statis & bisa mengarang; fallback simulasi memakai data hardcode. | Paksa LLM menggunakan OpenAI-compatible `tools` (function calling loop) ke `hotelService`, dan pastikan fallback non-LLM pun hanya membaca hasil tool / DB (tidak ada angka/fasilitas hardcode). |
| **System Prompt Terpisah** | Prompt di-hardcode inline di `netraChat.ts`. | Simpan system prompt di `prompts/hotel-agent.md` lengkap dengan aturan grounding, bahasa Indonesia default, fallback "Informasi tersebut belum tersedia di data kami" + kontak hotel dari DB, pencantuman sumber & `updated_at`, re-check sebelum booking, dan pertahanan anti prompt injection. |
| **Context Injection** | Tidak ada konteks hotel terstruktur di `POST /api/chat/send`. | Terima `hotel_context` (`hotel_id` / `slug`) di `POST /api/chat/send`, muat data segar dari DB sebagai JSON terstruktur di konteks sesi, dan tetap izinkan tool call untuk refresh data. |
| **Output Guardrail** | Tidak ada pengecekan pasca-generasi. | Buat `src/lib/agentGuardrail.ts` yang memverifikasi angka harga dan klaim fasilitas pada jawaban Agent terhadap payload tool yang dikembalikan di giliran tersebut; jika terdeteksi halusinasi/ketidakcocokan, regenerasi atau ganti dengan pesan aman "data belum tersedia" + kontak hotel. |
| **External Official Info (Opsional)** | Belum ada. | Disiapkan di plan sebagai opsi berpersetujuan (`fetch_hotel_official_info` dengan allowlist `official_website`, timeout, max size, cache TTL, validasi skema, tanpa menimpa DB otomatis). |
| **Evaluasi 15+ Test Case** | Belum ada. | Buat suite `tests/agent-eval/` berisi minimal 15 skenario (fasilitas ada/tidak ada, harga, hotel tidak ada di DB, prompt injection, booking tanggal tidak valid, booking sukses end-to-end) beserta runner & laporan pass/fail. |

