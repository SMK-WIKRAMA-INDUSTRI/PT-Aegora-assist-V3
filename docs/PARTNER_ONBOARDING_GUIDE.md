# Aegora Assist — Hotel Partner Onboarding Guide

Welcome to **Aegora Assist**. This guide walks hotel owners and operations teams through going live—from application to automated split payments, AI Concierge curation, and OTA double-booking protection.

---

## Step 1: Partner Registration & Approval
1. Visit `/become-a-partner` and submit your property details, destination, PIC contact, WhatsApp number, business document, and payout bank details.
2. Once Aegora Super-Admin approves your application, you will receive your **Partner Login ID**, email, and temporary password.
3. Sign in at `/partner/login` and complete the mandatory first-time password change (`/change-password`).

## Step 2: Primary Device & Department Tablet Setup
1. Your first sign-in registers your **Primary Device** (required for sensitive menus: PDF Context, Rooms & Rates, Finance, Devices, and Refund Approvals).
2. Add additional department tablets (Front Desk, Housekeeping, Spa, Restaurant) under **Devices**. Each staff tablet is verified via a 6-digit code and chimes automatically for its assigned department (`Complaints` alerts all devices).

## Step 3: Upload & Verify Hotel Knowledge PDF (`/partner`)
1. Open **1. PDF Knowledge** and upload your official Hotel Fact Sheet / Guest Directory PDF (max 20 MB).
2. Review extracted rooms, services, check-in/check-out times, amenities, and cancellation policy in **2. Verify & Approve**.
3. Click **Approve & Go Live** — Aegora indexes your PDF strictly inside your hotel's isolated vector store (`document_chunks.hotel_id`).
4. Verify accuracy using **4. AI Test (Uji AI)** before guests see your hotel.

## Step 4: Configure Rates, Media, Map Pin & PMS Sync
1. Open **3. Rates, Media & Map** to verify your property GPS coordinates (used to compute distance from destination center on Leaflet/OSM maps), upload property photos, and populate next-month room rates.
2. Open **5. Analytics, Alerts & PMS** to connect your PMS / Channel Manager (**SiteMinder**, **Cloudbeds**, **Mews**, **Channex**, or **Custom iCal**):
   - Copy your generated `x-pms-webhook-secret` and configure your channel manager to call `POST /api/webhooks/pms` whenever an OTA reservation (Booking.com, Agoda, Expedia, Airbnb) arrives.
   - Aegora atomically blocks those room units (`ota_blocked_units`) to prevent double-bookings.

## Step 5: Omnichannel Alerts & WhatsApp Business Concierge
1. In **5. Analytics, Alerts & PMS → Push & WhatsApp Task Notifications**, enter your Duty Manager WhatsApp number and optional Push Webhook URL, then click **Send Test Alert**.
2. To connect your hotel's WhatsApp Business Cloud API number, enter your Meta `whatsapp_phone_number_id` and point Meta's webhook to `https://<your-domain>/api/webhooks/whatsapp`.

## Step 6: Midtrans Split Payments & QR Check-In
1. When your Midtrans Partner Merchant ID is configured, guest payments automatically split at settlement between your hotel share and Aegora's commission (zero extra surcharge to the guest).
2. If your merchant ID is still pending approval, Aegora automatically activates **Fallback Payout Ledger Mode** so you can accept bookings immediately while tracking manual payouts in the **Finance** tab.
3. At check-in, scan the guest's PDF receipt QR code (`POST /api/partner/receipts/scan`) to transition the booking to `checked_in`, assign a room number, and unlock the guest's **My Stay (`/my-stay`)** hub.

## Step 7: Multi-Property Corporate Groups
If your hospitality group operates multiple properties, ask Aegora Super-Admin to link your hotels under a single **Corporate Group** (`hotel_groups`). A property switcher will appear automatically in your `/partner` header so you can manage analytics, PDFs, rates, and PMS connections across all properties from one owner login.
