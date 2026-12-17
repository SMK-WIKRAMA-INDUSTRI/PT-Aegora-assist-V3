# Aegora Assist — Release Changelog & Modular Ownership

All milestones are built modularly with explicit module ownership, verification suites, and production build gates (`tsc --noEmit`, `eslint`, `next build`).

---

## Module Ownership & Post-Launch Schedule (Level 10)

| Module | Owner | Primary Files | Cadence / Validation |
| :--- | :--- | :--- | :--- |
| **Verified Reviews & Saved Items** | Guest Experience Squad | `api/reviews`, `api/wishlist`, `api/newsletter`, `HotelResultCard`, `HotelDetailClient`, `my-bookings`, `PublicFooter` | Continuous post-checkout validation; dynamic ratings on every search |
| **Analytics, AI Quality & Stale Alerts** | Data & AI Platform Squad | `lib/analytics.ts`, `api/partner/analytics`, `api/superadmin/ai-quality`, `PartnerEcosystemPanel`, `SuperAdminAiQualityPanel` | Daily stale-calendar & PDF-age checks; weekly unanswered-PDF review |
| **Omnichannel (WhatsApp, Push, Voice)** | Communications Squad | `lib/notifications.ts`, `api/webhooks/whatsapp`, `api/partner/notifications`, `api/voice/function-call`, `lib/deepgram.ts` | Shared concierge eval suite (`npm run eval:concierge`) on every prompt/tool change |
| **Enterprise PMS & Multi-Property** | Partner Enterprise Squad | `lib/pms.ts`, `lib/multiProperty.ts`, `api/partner/pms`, `api/webhooks/pms`, `api/partner/properties`, `api/superadmin/groups` | Idempotent OTA webhook tests & cross-tenant isolation audits |

---

## Release History

### Level 10 — Advanced Features & Ecosystem Expansion (2026-12-17)
- **Verified Post-Checkout Reviews:** Added `reviews` table + `/api/reviews` enforcing completed stay ownership; dynamically computes hotel average rating & review count across `/search`, `/destinasi/[slug]`, and `/hotels/[slug]`, with review submission in `/my-bookings`.
- **Guest Wishlists & Newsletter:** Added `saved_hotels` (`/api/wishlist`) with interactive Heart toggles on hotel cards & detail pages, plus `newsletter_subscribers` (`/api/newsletter`) wired into `PublicFooter`.
- **Hotel Analytics & Proactive Stale-Data Alerts:** Added `src/lib/analytics.ts` and `/api/partner/analytics` computing 30-day occupancy, settled revenue, AI conversation volume, escalation rate, verified rating, and automatic alerts for empty next-month rate calendars or outdated/missing PDFs.
- **Super-Admin AI Quality Insights:** Added `ai_quality_events` logging on every missing-PDF question and `/api/superadmin/ai-quality` + **AI Quality, Alerts & Groups** dashboard tab to guide partner PDF updates.
- **Omnichannel Push/WhatsApp & Unified Voice Agent:** Added `notification_logs` + `src/lib/notifications.ts` dispatching WhatsApp/Push alerts on every new task; added Meta WhatsApp Cloud API webhook (`/api/webhooks/whatsapp`); upgraded `/api/voice/function-call` and `src/lib/deepgram.ts` to share the exact same concierge tools and `tier === 'in_stay'` verification guardrails.
- **Enterprise PMS / Channel Manager & Multi-Property Groups:** Added `pms_connections`, `pms_sync_logs`, `room_rates.ota_blocked_units`, `/api/partner/pms`, and `/api/webhooks/pms` to block OTA inventory and prevent double-bookings; added `hotel_groups` & `hotel_group_members` with `/api/partner/properties` and property switcher in `/partner`.
- **Full Documentation:** Added `docs/ARCHITECTURE.md`, `docs/API_REFERENCE.md`, `docs/PARTNER_ONBOARDING_GUIDE.md`, and `docs/CHANGELOG.md`.

### Level 9 — Context-Aware Multi-Tier AI Concierge (2026-12-17)
- Added `destination_id`, `booking_id`, `pending_context_switch` on `conversations` and `room_number` on `guest_bookings`.
- Enforced system-level `hotel_id` filtering in `retrieveHotelChunksScoped` (`src/lib/rag.ts`).
- Built 3-tier AI concierge (`discovery` → `hotel_view` → `in_stay`) with pre-stay tools, switch confirmation, `"General Information"` labeling, missing-PDF escalation, inline verification, department routing (`housekeeping`, `spa`, `restaurant`, `complaints`), automatic chat notifications when staff mark tasks `Complete`, and `/my-stay` (*Menginap Saya*) hub.
- Added automated 36-prompt evaluation benchmark suite (`scripts/eval-concierge.ts`, `36/36 PASSED`).

### Level 8 — Midtrans Split Payments & PDF Receipts (2026-12-16)
- Integrated Midtrans Snap with `transaction_split_settings`, SHA-512 verified idempotent webhook, `Payment` & `Receipt` tables, server-side PDF receipts with check-in QR codes, cancellation refunds, Hotel Admin Finance tab, Super-Admin monthly commission rollups, and manual fallback payout ledger mode.

### Level 7 — Guest-Facing Search, Maps, Hotel Details & Booking (2026-12-16)
- Replaced static placeholders with dynamic active destinations (`/destinasi/[slug]`), live multi-night search (`/search`) with PDF-powered filters, interactive Leaflet + OpenStreetMap price markers with bi-directional highlighting, 15-minute booking holds + expiry cron, and categorized `/my-bookings`.

### Levels 1–6 — Foundation, Multi-Tenant Auth, Partner Studio & Super-Admin
- Established Supabase PostgreSQL + Prisma schema, editorial Golden Hour Coastal Luxury UI (`DESIGN.md`, bilingual `ID`/`EN`), partner onboarding workflow, Primary Device + Step-Up security, multi-version PDF RAG ingestion, and live department dashboards.
