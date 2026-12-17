# Product Requirements Document (PRD) — Aegora Assist

**Version:** 1.0  
**Last Updated:** 2026-12-10  
**Product Name:** Aegora Assist (Coastal Luxury Journeys & AI Hotel Concierge)  
**Tech Stack:** Next.js 16.5.0 (App Router, Turbopack), React 19.3.1, TypeScript 5, Tailwind CSS 4.3.3, Prisma 6.19.3 + Supabase PostgreSQL, Netra Runtime API (`deepseek/deepseek-v4.1-flash`), Deepgram Voice Agent API (`nova-3` / `think-fast` / `flux-dewi-id`)

---

## 1. Executive Summary & Product Vision

**Aegora Assist** adalah platform digital hospitality & resort kuratorial yang menggabungkan **eksplorasi destinasi & reservasi kamar mewah** dengan **AI Hotel Concierge & Voice Assistant 24/7** serta **Operations Command Console** untuk staf hotel.

Sistem ini menyelesaikan tiga masalah utama operasional perhotelan:
1. **Respons Lambat Layanan Tamu:** Tamu harus menelepon resepsionis atau menunggu antrean untuk permintaan sederhana (handuk, F&B, jadwal fasilitas). Aegora Assist menyediakan AI Concierge berbasis teks & suara real-time yang langsung menerbitkan tiket operasional.
2. **Komplain Tidak Terdeteksi Cepat:** Keluhan darurat atau emosional (AC rusak, bocor, kebakaran/medis) langsung dideteksi oleh *sentiment & emergency detector* dan dieskalasikan ke Duty Manager secara otomatis.
3. **Fragmentasi Data Tamu & Staf:** Semua permintaan housekeeping (`HK-*`), pesanan F&B/Spa masuk folio kamar (`ORD-*`), reservasi (`AEG-BKG-*`), dan eskalasi tersimpan terpusat di PostgreSQL dan tampil langsung di dashboard staf (`/admin`).

---

## 2. Target Users & Roles

| Role | Identifier | Akses Utama | Tujuan Utama |
| :--- | :--- | :--- | :--- |
| **Tamu Publik (Guest / Visitor)** | Belum login | `/`, `/chat`, `/login`, `/register` | Eksplorasi destinasi & suite, simpan wishlist lokal, mencoba chat/voice concierge, mendaftar atau login. |
| **Tamu Terdaftar (`user`)** | `role: 'user'` (contoh: `tamu@aegora.com`) | `/`, `/chat`, `/profile` | Melakukan booking kamar, chat concierge dengan riwayat tersimpan, upload PDF tiket/voucher, voice call AI, melihat riwayat booking & percakapan. |
| **Staf / Duty Manager (`staff` / `admin`)** | `role: 'staff'` atau `'admin'` atau email mengandung `admin@` (contoh: `admin@aegora.com`) | `/admin`, `/chat`, `/profile` | Memantau & menyelesaikan eskalasi darurat, mengelola tiket housekeeping, memantau order F&B/Spa & booking, serta mengubah persona AI Concierge secara real-time. |

---

## 3. System Architecture & Tech Stack

### 3.1 Arsitektur Aplikasi
- **Frontend:** Next.js App Router (`src/app/*`) dengan React Client Components, Tailwind CSS v4 (`@tailwindcss/turbopack`), dan custom CSS design tokens di `src/app/globals.css`.
- **State Global (Client):**
  - `LanguageContext` (`aegora_lang` di `localStorage`) — mendukung bahasa Indonesia (`id`) dan Inggris (`en`).
  - `WishlistContext` (`aegora_wishlist_v1` di `localStorage`) — menyimpan destinasi favorit tamu.
- **Authentication & Session:**
  - JWT HS256 (`jose`) disimpan dalam HTTP-only cookie `aegora_session` (masa berlaku 7 hari).
  - Hashing password menggunakan `bcryptjs`.
  - Validasi role staf via `isStaffRole(role, email)`.
- **Database & Data Access:**
  - **Prisma (`prisma/schema.prisma`):** Mendefinisikan skema PostgreSQL (11 tabel) dan script seeding (`prisma/seed.ts`).
  - **Supabase Client (`src/lib/supabase.ts`):** Runtime query di API routes menggunakan `getSupabaseAdmin()`.
- **AI & Voice Pipeline:**
  - **Text Chat AI (`src/lib/netraChat.ts`):** Hybrid deterministic intent router + LLM (`NETRA_API_URL` / `deepseek/deepseek-v4.1-flash`) + grounded database knowledge (`rooms` & `hotel_knowledge`) + fallback simulator.
  - **Voice Call AI (`src/lib/deepgram.ts` & `src/components/VoiceCallOverlay.tsx`):** WebSocket ke Deepgram Voice Agent (`wss://agent.deepgram.com/v1/agent/converse`), audio PCM 48kHz input / 24kHz output, mendukung function calling real-time ke `/api/voice/function-call`, dengan fallback Web Speech API (`SpeechRecognition`).
  - **Document Parsing:** `pdf-parse` untuk mengekstrak teks dari file PDF yang diunggah tamu di `/api/chat/upload-pdf` dan menyimpannya ke `public/uploads/` serta tabel `chat_documents`.

---

## 4. Database Schema (`prisma/schema.prisma`)

Sistem menggunakan 11 model PostgreSQL:

1. **`users`** (`User`): `id`, `name`, `email` (unique), `role` (`user`/`staff`), `phone`, `password`, timestamps. Relasi ke `conversations` dan `guest_bookings`.
2. **`conversations`** (`Conversation`): `id`, `user_id`, `session_id` (unique), `title`, timestamps. Relasi ke `messages`.
3. **`messages`** (`Message`): `id`, `conversation_id`, `role` (`user`/`assistant`), `content`, `facility_data` (Json), timestamps.
4. **`hotel_settings`** (`HotelSetting`): `id`, `key` (unique, mis. `hotel_name`, `ai_persona`, `hotel_phone`, `proactive_upsell`), `value`.
5. **`rooms`** (`Room`): `id`, `name`, `slug` (unique), `category`, `price_per_night`, `tax_percent`, `capacity`, `size_sqm`, `bed_type`, `total_units`, `is_available`, `facilities` (Json), `description`.
6. **`hotel_knowledge`** (`HotelKnowledge`): `id`, `category` (`policy`, `dining`, `spa`, `facility`), `title`, `content`, `content_en`, `location`, `operating_hours`, `extra_fee`, `is_active`, `sort_order`.
7. **`housekeeping_tickets`** (`HousekeepingTicket`): `id`, `ticket_code` (unique, format `HK-XXXXX`), `session_id`, `room_number`, `items`, `status` (`pending`, dll), `notes`.
8. **`room_orders`** (`RoomOrder`): `id`, `order_code` (unique, format `ORD-XXXXX`), `session_id`, `room_number`, `type` (`fnb` / `spa`), `items_json` (Json), `total_amount`, `billed_to_folio` (boolean, default `true`), `status` (`confirmed`).
9. **`guest_bookings`** (`GuestBooking`): `id`, `user_id`, `booking_code` (unique, format `AEG-BKG-XXXXXX`), `session_id`, `guest_name`, `guest_phone`, `guest_email`, `room_type`, `check_in_date`, `check_out_date`, `guest_count`, `special_requests`, `status` (`pending_hotel_contact`, `confirmed`, `checked_in`, `completed`, `cancelled`).
10. **`urgent_escalations`** (`UrgentEscalation`): `id`, `session_id`, `room_number`, `guest_message`, `sentiment` (`emergency` / `angry`), `priority` (`critical` / `high`), `status` (`open` / `resolved`).
11. **`chat_documents`** (`ChatDocument`): `id`, `session_id`, `file_name`, `file_path`, `extracted_text`.

---

## 5. Functional Requirements & User Flows

### 5.1 Landing Page & Discovery (`/`)
- **Komponen:** `HomeClient.tsx`, `PublicNavbar.tsx`, `PublicFooter.tsx`.
- **Fitur Utama:**
  - **Bilingual Navbar (`ID / EN`):** Navigasi ke `Beranda`, `Destinasi` (`#destinations`), `Tur & Suite` (`#tours`), `Pengalaman` (`#experiences`), `Tentang` (`#about`), `Kontak` (`#contact`), Quick Search, serta tautan ke `/login`, `/profile`, `/chat`, atau `/admin` (sesuai status login).
  - **Hero & Search Bar Interaktif:** Input destinasi, `check-in`, `check-out`, jumlah tamu, tombol Wishlist (simpan ke `localStorage`), dan CTA menuju `/chat`.
  - **Filter Destinasi (`#destinations`):** Filter kategori (`Coastal Cliffs`, `Island Villas`, `Heritage`) untuk destinasi kurasi (*Santorini*, *Uluwatu*, *Amalfi Coast*, *Raja Ampat*), modal detail destinasi dengan tombol **"Pesan via AI Concierge"** yang mengarahkan ke `/chat` beserta konteks prompt.
  - **Curated Tours & Suites (`#tours`):** Daftar paket suite (mis. *Tide Suite & Suaka Pesisir / Executive Club Suite*) yang terhubung langsung ke `/chat`.
  - **Experiences & Live Concierge CTA (`#experiences`):** Highlight kemampuan Voice & Chat Concierge 24/7.

### 5.2 Authentication & Profile (`/login`, `/register`, `/profile`)
- **Login (`/login` -> `POST /api/auth/login`):**
  - Menyediakan tab switcher cepat antara mode **Tamu Hotel** (`tamu@aegora.com`) dan **Portal Staf** (`admin@aegora.com`).
  - Redirect otomatis: staff diarahkan ke `/admin`, tamu ke `/chat`.
- **Register (`/register` -> `POST /api/auth/register`):**
  - Validasi nama, telepon, email unik, password minimal 6 karakter, dan konfirmasi password. Membuat user dengan `role: 'user'` dan langsung login.
- **Profile (`/profile` -> `GET/PUT/PATCH /api/profile`):**
  - Menampilkan data akun, daftar **Wishlist** tersimpan, **Riwayat Percakapan** (klik untuk melanjutkan sesi di `/chat?session_id=...`), dan **Riwayat Reservasi Kamar** (`getBookingsForUser` mencocokkan `user_id`, `guest_email`, atau `session_id` milik user).
  - Modal edit profil untuk mengubah nama, telepon, email, dan password opsional.

### 5.3 AI Concierge Chat (`/chat`)
- **Alur Pengiriman Pesan (`POST /api/chat/send`):**
  1. Membuat atau mengambil `Conversation` berdasarkan `session_id` (dan mengaitkan `user_id` jika user sudah login).
  2. Menyimpan pesan user ke tabel `messages`.
  3. Mengambil hingga 12 pesan terakhir sebagai `history` dan daftar booking aktif user (`existingBookings`).
  4. Menjalankan pipeline `generateChatResponse()` secara berurutan:
     - **Priority 1 — Emergency Detector:** Mendeteksi kata kunci darurat (*kebakaran, api, asap, pingsan, sesak, serangan jantung, darurat, pencuri, darah, ambulan*). Otomatis insert ke `urgent_escalations` (`sentiment: 'emergency'`, `priority: 'critical'`) dan mengembalikan instruksi darurat (tekan `0` atau `+62 812-3456-7890`).
     - **Priority 2 — Urgent Complaint / Sentiment Escalation:** Mendeteksi keluhan berat (*bocor, berisik, rusak, bau, kotor, kecewa, marah, komplain, mati lampu, tidak dingin*). Insert ke `urgent_escalations` (`sentiment: 'angry'`, `priority: 'critical'`) dan membalas secara empatik.
     - **Priority 3 — Housekeeping Dispatch:** Mendeteksi permintaan barang/layanan kamar (*handuk, sikat gigi, sabun, bantal, selimut, air mineral, bersihkan kamar, setrika*). Mengekstrak nomor kamar dan membuat tiket `HK-XXXXX` di `housekeeping_tickets`.
     - **Priority 4 — Room Order (F&B / Spa Folio Billing):** Mendeteksi pesanan makanan/minuman atau spa (selain booking kamar). Membuat order `ORD-XXXXX` di `room_orders` dengan `billed_to_folio: true`.
     - **Priority 5 — Booking Intent & Repeat Booking Guard:**
       - Jika tamu ingin pesan kamar dan **belum** punya booking aktif → memicu `special_action: { type: 'booking_form' }` untuk membuka Modal Formulir Reservasi.
       - Jika tamu **sudah** memiliki booking aktif → memicu `booking_confirm_repeat` dan meminta konfirmasi terlebih dahulu sebelum membuka formulir booking tambahan.
     - **Priority 6 — Netra LLM + Grounded Knowledge + PDF Context:**
       - Mengambil `hotel_settings` (`hotel_name`, `ai_persona`), daftar `rooms`, `hotel_knowledge`, `existingBookings`, serta hingga 3 dokumen PDF terbaru dari `chat_documents`.
       - Memanggil `NETRA_API_URL/chat/completions` (`deepseek/deepseek-v4.1-flash`).
     - **Priority 7 — Simulated Fallback:** Jika API Netra tidak tersedia/gagal, memberikan respons terstruktur untuk *proactive upsell* (ulang tahun/honeymoon), info tarif kamar, atau jadwal fasilitas.
  5. Menyimpan balasan assistant ke `messages` dan mengembalikan JSON ke client.

- **Interactive Room Booking (`POST /api/chat/booking`):**
  - Validasi field wajib (`guest_name`, `guest_phone`, `room_type`, `check_in_date`, `check_out_date`).
  - Proteksi duplikasi: mengembalikan HTTP `409` (`needs_confirmation: true`) jika user sudah memiliki booking aktif dan `confirm_repeat !== true`.
  - Menghasilkan kode booking `AEG-BKG-XXXXXX`, menyimpan ke `guest_bookings` (`status: 'pending_hotel_contact'`), dan menyisipkan pesan konfirmasi ke `messages`.

- **Upload Dokumen PDF (`POST /api/chat/upload-pdf`):**
  - Menyimpan file ke `public/uploads/`, mengekstrak teks menggunakan `pdf-parse`, menyimpan ke `chat_documents`, lalu meminta AI merangkum dan mengonfirmasi dokumen tersebut.

- **Voice-to-Text & Real-time Voice Call:**
  - **Mic STT Button:** Menggunakan browser `SpeechRecognition` / `webkitSpeechRecognition` untuk dikte ke input chat.
  - **Voice Call Overlay (`VoiceCallOverlay.tsx`):**
    - Mengambil konfigurasi dari `GET /api/voice/settings` (menyertakan `buildHotelVoiceContext()` dari database).
    - Membuka WebSocket ke Deepgram Agent (`nova-3` STT, `think-fast`, `flux-dewi-id` TTS) dengan 4 tool functions yang dieksekusi lewat `POST /api/voice/function-call`:
      1. `check_booking(booking_code)`
      2. `create_housekeeping_ticket(room_number, items)`
      3. `create_room_order(room_number, type, items)`
      4. `open_booking_form(room_type?)` — memicu modal booking di layar chat tamu.
    - Jika Deepgram tidak aktif/gagal, otomatis fallback ke mode browser Speech Recognition + `/api/chat/send`.

### 5.4 Staff Operations Console (`/admin`)
- **Akses:** Hanya `staff` / `admin` (`GET/POST /api/admin`, selain itu mengembalikan `403 Forbidden` dan redirect ke `/login`).
- **Fitur Utama:**
  - **AI Persona Switcher:** Mengubah `ai_persona` di `hotel_settings` antara `jakarta_business` (*Jakarta Luxury Business*), `bali_resort` (*Bali Resort Hangat*), dan `luxury_heritage` (*Luxury Heritage*).
  - **Eskalasi Darurat & Komplain:** Menampilkan daftar eskalasi terbaru dengan toggle status `open` ↔ `resolved`.
  - **Tiket Housekeeping:** Menampilkan daftar tiket `HK-*` beserta nomor kamar & item, dengan tombol pembaruan status.
  - **Pesanan F&B / Spa (`room_orders`) & Reservasi Kamar (`guest_bookings`):** Menampilkan daftar order folio dan booking tamu terbaru.

---

## 6. API Endpoints Summary

| Endpoint | Method | Auth | Fungsi |
| :--- | :--- | :--- | :--- |
| `/api/auth/login` | `POST` | Public | Verifikasi email & password, set cookie `aegora_session`, return `redirectTo`. |
| `/api/auth/register` | `POST` | Public | Registrasi akun tamu (`role: 'user'`), set cookie session. |
| `/api/auth/logout` | `POST` | Public | Menghapus cookie `aegora_session`. |
| `/api/auth/me` | `GET` | Optional | Mengembalikan status autentikasi & profil user saat ini. |
| `/api/profile` | `GET`, `PUT`, `PATCH` | User | Mengambil profil + riwayat chat + booking user; update profil & password. |
| `/api/chat/send` | `POST` | Optional | Memproses pesan chat melalui pipeline deteksi intent + Netra LLM. |
| `/api/chat/history` | `GET` | Optional | Mengambil riwayat pesan berdasarkan `session_id`. |
| `/api/chat/booking` | `GET`, `POST` | Optional/User | Mengambil booking user; membuat reservasi baru dengan proteksi repeat booking. |
| `/api/chat/upload-pdf` | `POST` | Optional | Upload & parsing teks PDF ke `chat_documents` + ringkasan AI. |
| `/api/voice/settings` | `GET` | Public | Mengembalikan token & konfigurasi Deepgram Agent + konteks hotel dari DB. |
| `/api/voice/function-call` | `POST` | Optional | Eksekusi fungsi suara (`open_booking_form`, `check_booking`, `create_housekeeping_ticket`, `create_room_order`). |
| `/api/admin` | `GET`, `POST` | Staff/Admin | Mengambil data operasional (maks 30 per kategori) & update persona/tiket/eskalasi. |

---

## 7. Design System & Non-Functional Requirements

- **Visual Theme (`src/app/globals.css`):**
  - Palette *Coastal Luxury*: `--canvas: #F6EFE4`, `--surface: #FFFBF4`, `--sand: #E4D5C1`, `--ink: #2F2C25`, `--bronze: #7E5C34`, `--sea: #2F5E73`.
  - Typography: `Cormorant Garamond` (`--font-display`) untuk heading serif dan `DM Sans` (`--font-body`) untuk body UI.
  - Accessibility: Skip-link `#main-content` di `layout.tsx`, focus ring kontras tinggi (`:focus-visible`), `aria-label` bilingual.
- **Next.js Configuration (`next.config.ts`):**
  - Menggunakan `cacheComponents: true` dan `partialPrefetching: true` (Next.js 16.5.0) serta Turbopack CSS loader (`@tailwindcss/turbopack`).
- **Security & Reliability:**
  - HTTP-only JWT cookie (`SameSite=Lax`, `Secure` di production).
  - Fallback otomatis apabila Netra API atau Deepgram WebSocket tidak tersedia agar demo dan operasional tamu tetap berjalan tanpa error fatal.
