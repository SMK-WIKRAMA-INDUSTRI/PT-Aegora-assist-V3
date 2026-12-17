# Aegora Assist — Product Concepts & System Architecture

> **Version:** 1.0 (Levels 1–10 Complete)  
> **Stack:** Next.js 16 (App Router, `cacheComponents: true`), TypeScript, Prisma ORM, Supabase PostgreSQL, Leaflet + OpenStreetMap, Midtrans Snap Split Payments, Netra LLM + Scoped RAG, Deepgram Voice Agent, Meta WhatsApp Cloud API.

---

## 1. Core Product Concepts

Aegora Assist is a **multi-tenant direct hospitality booking marketplace and context-aware AI Concierge platform** designed around three core personas:

1. **Guests (Pre-Stay → In-Stay → Post-Checkout):**
   - **Pre-Stay Discovery:** Explore active destinations (only destinations with ≥1 `active` partner hotel), compare real-time nightly rates and distances on an interactive Leaflet/OSM map, save wishlists, and chat with a destination/hotel-scoped AI Concierge.
   - **Direct Booking & Split Payment:** Reserve rooms with a 15-minute inventory hold (`pending_payment`), pay via Midtrans Snap (Dynamic QRIS, VA, E-Wallets, Credit Cards) with zero extra gateway surcharge to the guest, and receive a server-generated PDF receipt with a scannable check-in QR code.
   - **Verified In-Stay Hub (`/my-stay`):** Once checked in at the hotel front desk (`status = 'checked_in'`), verify via Booking Code + WhatsApp number to unlock room service, spa bookings, housekeeping dispatch, live running folio, and automatic chat notifications when staff complete tasks.
   - **Post-Checkout Reviews:** Submit verified 1–5 star ratings and comments that dynamically power hotel search card ratings.

2. **Hotel Partners (`/partner` & `/admin`):**
   - Manage multi-version Hotel Fact Sheet PDFs with automated text extraction, chunking, and strict per-hotel vector indexing.
   - Operate department-routed live task boards (`Bookings`, `Housekeeping`, `Spa`, `Restaurant`, `Complaints`, `Guest Chat`) with Primary Device / Step-Up security for sensitive menus.
   - Monitor 30-day occupancy, net payouts, AI conversation volume, escalation rates, proactive stale-data alerts, Push/WhatsApp task notifications, PMS / Channel Manager anti-double-booking sync, and multi-property corporate groups.

3. **Platform Super-Admin (`/superadmin`):**
   - Review and approve partner onboarding applications, configure commissions, manage destinations, audit system events, monitor monthly commission rollups & manual fallback payout ledgers, track unanswered AI questions per hotel (PDF gap guide), and assign multi-property corporate groups.

---

## 2. Multi-Tenant & Strict RAG Isolation Architecture

Tenant isolation is enforced **at the database query layer**, never via prompt instructions alone:

- **Partner Queries:** `resolveTenantScope()` (`src/lib/tenant.ts`) and `resolveActivePartnerHotelId()` (`src/lib/multiProperty.ts`) lock every query to authorized `hotel_id`s (single assigned property or verified `hotel_groups` membership).
- **AI Concierge RAG (`src/lib/rag.ts`):** `retrieveHotelChunksScoped(hotelId, query, topK)` strictly filters both `hotel_documents` (`hotel_id = hotelId AND is_live = true AND status = 'approved'`) and `document_chunks` (`hotel_id = hotelId`).
- **Cross-Tenant Context Switching (`src/lib/netraChat.ts`):** Asking about another hotel or destination while scoped triggers a `confirm_context_switch` prompt instead of leaking sibling hotel data.

```mermaid
flowchart TD
    Guest["Guest (Web Chat / My Stay / WhatsApp / Voice)"] --> Router["Multi-Tier Concierge Router (netraChat.ts)"]
    Router --> State["Conversation State (destination_id, hotel_id, booking_id)"]
    State --> T1["Tier 1: Discovery (Destination Scoped)"]
    State --> T2["Tier 2: Hotel View (Single Hotel RAG)"]
    State --> T3["Tier 3: Verified In-Stay (checked_in + WhatsApp)"]

    T1 --> Search["searchHotels (reuses /search)"]
    T1 --> GenInfo["General Destination Info (Labeled)"]
    T2 --> RAG["retrieveHotelChunksScoped(hotelId)"]
    T2 --> Avail["checkAvailability & createBookingLink"]
    T2 --> Gap["Missing PDF -> log ai_quality_events + offer escalate"]
    T3 --> Ops["Housekeeping / Spa / F&B / Folio / Escalate"]
    Ops --> Dept["tasks (housekeeping | spa | restaurant | complaints)"]
    Dept --> Notify["Push / WhatsApp Device Notifications"]
    Dept --> Complete["Staff Marks Complete -> Auto Chat Notification"]
```

---

## 3. Booking, Midtrans Split Settlement & Anti-Double-Booking Flow

```mermaid
sequenceDiagram
    participant G as Guest
    participant API as Aegora API
    participant PMS as PMS / Channel Manager
    participant MT as Midtrans Snap
    participant DB as Supabase PostgreSQL

    PMS->>API: POST /api/webhooks/pms (OTA reservation)
    API->>DB: Increment room_rates.ota_blocked_units (prevent double-booking)
    G->>API: POST /api/bookings (15-minute hold)
    API->>DB: Create GuestBooking (status=pending_payment, payment_expires_at=+15m)
    G->>API: POST /api/payments/snap
    API->>MT: Create Snap token with transaction_split_settings
    MT-->>API: POST /api/webhooks/midtrans (SHA-512 verified, idempotent)
    API->>DB: Transition pending_payment -> confirmed, insert Payment + Receipt, decrement inventory
    API-->>G: PDF Receipt + Scannable Check-In QR + Email / WhatsApp Link
```

---

## 4. Omnichannel Architecture

All three guest channels share a **single source of truth** for tools, tenant isolation, and in-stay verification guardrails:

| Channel | Entry Point | State Key | Verification & Guardrails |
| :--- | :--- | :--- | :--- |
| **Web Chat & My Stay** | `POST /api/chat/send`, `/api/stay/*` | `conversations.session_id` | `bookingCode` + `WhatsApp` (`status = 'checked_in'`) |
| **WhatsApp Business API** | `POST /api/webhooks/whatsapp` | `wa_<phone_digits>` | Auto-pairs sender WhatsApp phone with `AEG-BKG-...` code |
| **Voice Agent (Deepgram)** | `POST /api/voice/function-call` | `session_id` | Shared `conciergeTools.ts` + HTTP 403 `unverified_folio_rejected` |

---

## 5. Proactive Monitoring & Data Freshness

- **Booking Hold Expiry Cron:** `GET/POST /api/cron/expire-bookings` releases unpaid holds past 15 minutes (`pending_payment` → `expired`).
- **Stale-Data Alerts (`src/lib/analytics.ts`):** Flags active hotels with:
  1. Empty next-month `room_rates` calendar (`empty_next_month_rates`).
  2. Missing or >90-day-old approved live PDF (`missing_approved_pdf` / `outdated_pdf`).
  3. Open unanswered guest questions (`ai_quality_events.event_type = 'unanswered_pdf'`).
