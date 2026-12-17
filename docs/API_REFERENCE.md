# Aegora Assist — Complete API Reference

All API endpoints are served under `/api/*` with JSON request/response payloads unless otherwise noted (PDF stream / WhatsApp challenge).

---

## 1. Authentication & Profile

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new guest account |
| `POST` | `/api/auth/login` | Public | Sign in (supports guest, `hotel_admin`, `superadmin` + device token binding) |
| `POST` | `/api/auth/logout` | Authenticated | Clear session cookies |
| `GET` | `/api/auth/me` | Optional | Return current authenticated user, role, `hotelId`, and device status |
| `POST` | `/api/auth/change-password` | Authenticated | Update password & clear `mustChangePassword` flag |
| `POST` | `/api/auth/verify-device` | Partner | Verify new staff device via 6-digit code |
| `GET/PATCH` | `/api/profile` | Authenticated | Read or update guest profile details |

---

## 2. Guest Discovery, Search, Reviews, Wishlist & Newsletter

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/destinations` | Public | List active destinations (`≥1` active hotel); pass `?all=1` for all |
| `GET` | `/api/destinations/[slug]` | Public | Destination landing metadata + active hotel listings |
| `GET` | `/api/search` | Public | Multi-night room availability search (`destination`, `checkIn`, `checkOut`, `guests`, `minPrice`, `maxPrice`, `amenities`, `freeCancellation`) subtracting active holds & PMS OTA blocks |
| `GET` | `/api/hotels/[slug]` | Public | Full hotel detail, live room quotes, experiences, verified reviews, and dynamic average rating |
| `GET` | `/api/reviews` | Public | List verified post-checkout reviews (`?hotelId=` or `?hotelSlug=`) |
| `POST` | `/api/reviews` | Guest / Verified Email | Submit verified 1–5 star post-checkout review (`bookingCode`, `rating`, `comment`) |
| `GET/POST/DELETE` | `/api/wishlist` | Authenticated | Read, toggle (`{ hotelId }`), or remove saved hotels (`saved_hotels`) |
| `POST/DELETE` | `/api/newsletter` | Public | Subscribe (`{ email, locale }`) or unsubscribe (`?email=`) |

---

## 3. Bookings, Midtrans Split Payments & Receipts

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET/POST` | `/api/bookings` | Guest / Public lookup | List guest bookings by category (`upcoming`, `in_stay`, `completed`, `cancelled`) or create a `pending_payment` booking with 15-min hold |
| `GET/PATCH` | `/api/bookings/[code]` | Guest / Partner | Inspect booking or cancel & process Midtrans refund + inventory restore |
| `GET/POST` | `/api/cron/expire-bookings` | Cron Secret / Internal | Expire unpaid bookings past `payment_expires_at` (`pending_payment` → `expired`) |
| `POST` | `/api/payments/snap` | Public / Guest | Generate Midtrans Snap token with `transaction_split_settings` (hotel share vs. Aegora commission) |
| `POST` | `/api/webhooks/midtrans` | Midtrans Signature | SHA-512 verified, idempotent payment webhook (`pending_payment` → `confirmed`, inserts `Payment` & `Receipt`, decrements inventory) |
| `POST` | `/api/payments/sandbox-settle` | Dev / Sandbox | Trigger sandbox QRIS settlement through the exact webhook pipeline |
| `GET` | `/api/receipts/[code]` | Public / Guest | Receipt metadata & QR payload |
| `GET` | `/api/receipts/[code]/pdf` | Public / Guest | Stream server-generated PDF receipt with scannable check-in QR code |
| `POST` | `/api/receipts/[code]/email` | Public / Guest | Send receipt PDF link via email |

---

## 4. Context-Aware Multi-Tier AI Concierge, My Stay & Omnichannel

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/chat/send` | Public / Guest | Send chat message with `session_id`, optional `destination_id`, `hotel_id`, `booking_id`; returns reply, `context`, `tool_called`, `special_action` |
| `GET` | `/api/chat/history` | Public / Guest | Load message history (including automatic staff task completion notifications) & live conversation context |
| `POST` | `/api/stay/verify` | Public / Guest | Verify checked-in guest via `bookingCode` + `whatsapp` (`status === 'checked_in'`), auto-resolving `roomNumber` |
| `GET` | `/api/stay/hub` | Verified In-Stay | Load My Stay hub data: running folio, hotel active spa/dining services, live service tasks, and chat messages |
| `POST` | `/api/stay/action` | Verified In-Stay | Dispatch `housekeeping`, `spa`, `fnb`, or `escalate` task directly to hotel department dashboard |
| `GET/POST` | `/api/webhooks/whatsapp` | Meta Verify Token | WhatsApp Business Cloud API webhook backed by the exact same `generateChatResponse` and in-stay verification guardrails |
| `GET` | `/api/voice/settings` | Public | Deepgram Voice Agent configuration with unified concierge tool declarations |
| `POST` | `/api/voice/function-call` | Rate-Limited | Unified Voice Agent tool execution (`searchHotels`, `checkAvailability`, `getHotelDetail`, `createBookingLink`, `verifyInStay`, `createHousekeepingTask`, `createSpaBooking`, `createFnbOrder`, `getFolio`, `escalate`) enforcing `tier === 'in_stay'` guardrails |

---

## 5. Hotel Partner Operations, Analytics, Notifications, PMS & Multi-Property

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/partner-applications` | Public | Submit hotel partner onboarding application |
| `GET/POST` | `/api/partner/documents` | Partner (Primary/Step-Up) | List PDF versions or upload & extract a new hotel fact sheet PDF |
| `POST` | `/api/partner/documents/[id]/approve` | Partner (Primary/Step-Up) | Approve PDF version to go live (`is_live=true`, updates `document_chunks`, rooms, services) |
| `GET/PUT/POST` | `/api/partner/inventory` | Partner (Primary/Step-Up) | Manage rooms, nightly `room_rates`, photos, and GPS map pin |
| `POST` | `/api/partner/ai-test` | Partner | Test hotel-scoped RAG answers in isolation before going live |
| `GET/PATCH` | `/api/partner/tasks` | Partner | View department tasks, claim, or mark `complete` (auto-notifies guest in chat) |
| `POST` | `/api/partner/receipts/scan` | Partner | Scan guest QR receipt at check-in (`confirmed` → `checked_in`, assigns `room_number`) |
| `GET` | `/api/partner/finance` | Partner (Primary/Step-Up) | Net hotel payouts, commissions, and payout ledger |
| `GET` | `/api/partner/analytics` | Partner | 30-day occupancy, revenue, AI volume, escalation rate, verified rating & stale-data alerts |
| `GET/PATCH/POST` | `/api/partner/notifications` | Partner | Configure WhatsApp / Push webhook channels, send test alert, and inspect `notification_logs` |
| `GET/PUT/POST` | `/api/partner/pms` | Partner | Configure PMS / Channel Manager connection, push availability, or simulate OTA block |
| `POST` | `/api/webhooks/pms` | `x-pms-webhook-secret` | Inbound OTA reservation block/release preventing double-bookings (`room_rates.ota_blocked_units`) |
| `GET/POST` | `/api/partner/properties` | Partner / Group Owner | List properties in managed corporate group & switch active property (`aegora_active_hotel` cookie) |

---

## 6. Super-Admin Governance

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/superadmin/applications` | Super-Admin | List partner applications |
| `POST` | `/api/superadmin/applications/[id]/approve` | Super-Admin | Approve partner, create hotel & partner admin credentials |
| `POST` | `/api/superadmin/applications/[id]/reject` | Super-Admin | Reject partner application with reason |
| `GET/POST/PATCH` | `/api/superadmin/hotels` | Super-Admin | Manage hotels, commission rates, and active/suspended status |
| `GET/POST/DELETE` | `/api/superadmin/destinations` | Super-Admin | Manage destinations and map center coordinates |
| `GET/POST` | `/api/superadmin/finance` | Super-Admin | Monthly commission rollups per hotel & manual payout settlement |
| `GET/PATCH` | `/api/superadmin/ai-quality` | Super-Admin | Platform-wide stale-data alerts & unanswered guest questions per hotel (`resolved` toggle) |
| `GET/POST` | `/api/superadmin/groups` | Super-Admin | Manage multi-property corporate hotel groups & owner assignments |
| `GET` | `/api/superadmin/audit-logs` | Super-Admin | Platform audit trail |
