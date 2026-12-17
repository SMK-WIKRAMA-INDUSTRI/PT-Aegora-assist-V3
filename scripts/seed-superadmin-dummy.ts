import fs from 'node:fs';
import path from 'node:path';
import { getSupabaseAdmin } from '../src/lib/supabase';

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[k]) process.env[k] = v;
  }
}

async function seedSuperAdminDummy() {
  loadEnv();
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const nowIso = now.toISOString();
  const ym = nowIso.slice(0, 7); // Current month YYYY-MM so Finance monthly filter immediately shows it!

  const [{ data: superAdmin }, { data: admins }, { data: hotels }, { data: dests }] = await Promise.all([
    supabase.from('users').select('id, email').eq('role', 'superadmin').limit(1).maybeSingle(),
    supabase.from('users').select('id, email, hotel_id').eq('role', 'hotel_admin'),
    supabase.from('hotels').select('id, name, slug, commission_percent, destination_id').order('id', { ascending: true }),
    supabase.from('destinations').select('id, name, slug'),
  ]);

  const saId = superAdmin?.id ?? null;
  const hUluwatu = hotels?.find((h) => h.slug === 'aegora-sanctuary-uluwatu');
  const hSantorini = hotels?.find((h) => h.slug === 'aegora-cliffside-santorini');
  const hPecatu = hotels?.find((h) => h.slug === 'pecatu-horizon-villa-uluwatu');

  const dUlu = dests?.find((d) => d.slug === 'uluwatu-bali');
  const dAmalfi = dests?.find((d) => d.slug === 'amalfi-coast');

  if (!hUluwatu || !hSantorini || !hPecatu) {
    throw new Error('Seeded active hotels not found.');
  }

  // ---------------------------------------------------------------------------
  // 1. PARTNER APPLICATIONS (2 pending, 2 approved, 1 rejected)
  // ---------------------------------------------------------------------------
  const appsSeed = [
    {
      hotel_name: 'Amalfi Azure Cliff Resort',
      destination_id: dAmalfi?.id ?? null,
      destination_name: 'Amalfi Coast, Italy',
      address: 'Via Laurito 42, Positano, Salerno 84017, Italy',
      pic_name: 'Elena Conti',
      email: 'elena.conti@amalfiazure.example.com',
      whatsapp: '+393481122334',
      business_doc_name: 'Amalfi_Azure_Hospitality_License_2026.pdf',
      bank_name: 'UniCredit S.p.A.',
      bank_account_number: 'IT60X0542811101000000123456',
      bank_account_holder: 'PT Amalfi Azure Resorts',
      status: 'pending',
      rejection_reason: null,
      reviewed_by_user_id: null,
      reviewed_at: null,
    },
    {
      hotel_name: 'Jimbaran Sunset Cove Villas',
      destination_id: dUlu?.id ?? null,
      destination_name: 'Uluwatu, Bali',
      address: 'Jl. Pantai Balangan No. 88, Jimbaran, Badung, Bali',
      pic_name: 'I Made Mahendra',
      email: 'made@jimbaransunsetcove.example.com',
      whatsapp: '+6281239988776',
      business_doc_name: 'NIB_TDUP_Jimbaran_Sunset_Cove.pdf',
      bank_name: 'Bank Central Asia (BCA)',
      bank_account_number: '7720918273',
      bank_account_holder: 'PT Jimbaran Sunset Hospitality',
      status: 'pending',
      rejection_reason: null,
      reviewed_by_user_id: null,
      reviewed_at: null,
    },
    {
      hotel_name: 'Aegora Sanctuary Uluwatu',
      destination_id: dUlu?.id ?? null,
      destination_name: 'Uluwatu, Bali',
      address: 'Jl. Goa Lempeh, Pecatu, Uluwatu, Bali',
      pic_name: 'Budi Santoso',
      email: 'admin@aegora.com',
      whatsapp: '+6281234567890',
      business_doc_name: 'NIB_Aegora_Sanctuary_Uluwatu.pdf',
      bank_name: 'Bank Mandiri',
      bank_account_number: '1450009911223',
      bank_account_holder: 'PT Aegora Sanctuary Bali',
      status: 'approved',
      rejection_reason: null,
      reviewed_by_user_id: saId,
      reviewed_at: nowIso,
    },
    {
      hotel_name: 'Pecatu Horizon Villa & Suites',
      destination_id: dUlu?.id ?? null,
      destination_name: 'Uluwatu, Bali',
      address: 'Jl. Pantai Suluban No. 19, Pecatu, Bali',
      pic_name: 'Nadia Kusuma',
      email: 'ops@pecatuhorizon.example.com',
      whatsapp: '+6281338811220',
      business_doc_name: 'TDUP_Pecatu_Horizon_2026.pdf',
      bank_name: 'Bank BNI',
      bank_account_number: '0891122334',
      bank_account_holder: 'CV Pecatu Horizon Villas',
      status: 'approved',
      rejection_reason: null,
      reviewed_by_user_id: saId,
      reviewed_at: nowIso,
    },
    {
      hotel_name: 'Canggu Budget Hostel & Surf',
      destination_id: dUlu?.id ?? null,
      destination_name: 'Uluwatu, Bali',
      address: 'Jl. Batu Bolong Gang 4, Badung, Bali',
      pic_name: 'Raka Pratama',
      email: 'raka@canggusurfhostel.example.com',
      whatsapp: '+6281776655443',
      business_doc_name: 'Draft_Surat_Domisili.pdf',
      bank_name: 'Bank BRI',
      bank_account_number: '00510100223344',
      bank_account_holder: 'Raka Pratama',
      status: 'rejected',
      rejection_reason: 'Dokumen NIB & TDUP belum lengkap serta properti belum memenuhi standar kurasi hotel butik Aegora.',
      reviewed_by_user_id: saId,
      reviewed_at: nowIso,
    },
  ];

  const { data: existingApps } = await supabase.from('partner_applications').select('email');
  const existingAppEmails = new Set((existingApps || []).map((a) => a.email.toLowerCase()));
  let appsInserted = 0;
  for (const app of appsSeed) {
    if (!existingAppEmails.has(app.email.toLowerCase())) {
      await supabase.from('partner_applications').insert({ ...app, updated_at: nowIso });
      appsInserted++;
    }
  }

  // ---------------------------------------------------------------------------
  // 2. FINANCE & COMMISSIONS (6 current-month bookings + Midtrans split & manual ledger payments)
  // ---------------------------------------------------------------------------
  const financeSeed = [
    {
      bookingCode: 'AEG-BKG-SA001',
      hotel: hUluwatu,
      guestName: 'Ayu Lestari',
      guestEmail: 'ayu.lestari@example.com',
      guestPhone: '+6281211002201',
      roomType: 'Deluxe King / Twin Room',
      checkIn: `${ym}-04`,
      checkOut: `${ym}-06`,
      grossAmount: 3025000,
      commissionPercent: 10,
      mdrFee: 21175,
      method: 'qris',
      payoutMode: 'midtrans_split',
      manualPayoutStatus: null,
      bookingStatus: 'completed',
      paymentStatus: 'paid',
      refundAmount: null,
      refundReason: null,
    },
    {
      bookingCode: 'AEG-BKG-SA002',
      hotel: hUluwatu,
      guestName: 'Daniel Tanuwijaya',
      guestEmail: 'daniel.t@example.com',
      guestPhone: '+6281211002202',
      roomType: 'Executive Club Suite',
      checkIn: `${ym}-09`,
      checkOut: `${ym}-11`,
      grossAmount: 5929000,
      commissionPercent: 10,
      mdrFee: 4000,
      method: 'bca_va',
      payoutMode: 'midtrans_split',
      manualPayoutStatus: null,
      bookingStatus: 'confirmed',
      paymentStatus: 'paid',
      refundAmount: null,
      refundReason: null,
    },
    {
      bookingCode: 'AEG-BKG-SA003',
      hotel: hUluwatu,
      guestName: 'Siti Rahmawati',
      guestEmail: 'siti.r@example.com',
      guestPhone: '+6281211002203',
      roomType: 'Deluxe King / Twin Room',
      checkIn: `${ym}-12`,
      checkOut: `${ym}-13`,
      grossAmount: 1512500,
      commissionPercent: 10,
      mdrFee: 10588,
      method: 'qris',
      payoutMode: 'midtrans_split',
      manualPayoutStatus: null,
      bookingStatus: 'cancelled',
      paymentStatus: 'refunded',
      refundAmount: 1512500,
      refundReason: 'Guest cancelled 72h prior under Free Cancellation policy',
    },
    {
      bookingCode: 'AEG-BKG-SA004',
      hotel: hSantorini,
      guestName: 'Sophia Laurent',
      guestEmail: 'sophia.laurent@example.com',
      guestPhone: '+33612345678',
      roomType: 'Caldera Infinity Suite',
      checkIn: `${ym}-07`,
      checkOut: `${ym}-09`,
      grossAmount: 7139000,
      commissionPercent: 12,
      mdrFee: 207031,
      method: 'credit_card',
      payoutMode: 'midtrans_split',
      manualPayoutStatus: null,
      bookingStatus: 'completed',
      paymentStatus: 'paid',
      refundAmount: null,
      refundReason: null,
    },
    {
      bookingCode: 'AEG-BKG-SA005',
      hotel: hPecatu,
      guestName: 'Hendra Wijaya',
      guestEmail: 'hendra.w@example.com',
      guestPhone: '+6281211002205',
      roomType: 'Horizon Ocean Villa',
      checkIn: `${ym}-10`,
      checkOut: `${ym}-12`,
      grossAmount: 4477000,
      commissionPercent: 11,
      mdrFee: 31339,
      method: 'qris',
      payoutMode: 'manual_ledger',
      manualPayoutStatus: 'pending',
      bookingStatus: 'confirmed',
      paymentStatus: 'paid',
      refundAmount: null,
      refundReason: null,
    },
    {
      bookingCode: 'AEG-BKG-SA006',
      hotel: hPecatu,
      guestName: 'Rina Permata',
      guestEmail: 'rina.p@example.com',
      guestPhone: '+6281211002206',
      roomType: 'Horizon Ocean Villa',
      checkIn: `${ym}-14`,
      checkOut: `${ym}-15`,
      grossAmount: 2238500,
      commissionPercent: 11,
      mdrFee: 4000,
      method: 'mandiri_va',
      payoutMode: 'manual_ledger',
      manualPayoutStatus: 'pending',
      bookingStatus: 'confirmed',
      paymentStatus: 'paid',
      refundAmount: null,
      refundReason: null,
    },
  ];

  let paymentsUpserted = 0;
  for (const tx of financeSeed) {
    const aegoraComm = Math.round((tx.grossAmount * tx.commissionPercent) / 100);
    const hotelShare = tx.grossAmount - aegoraComm;
    const midtransOrderId = `MT-${tx.bookingCode}`;

    const { data: bkg } = await supabase
      .from('guest_bookings')
      .upsert(
        {
          hotel_id: tx.hotel.id,
          booking_code: tx.bookingCode,
          guest_name: tx.guestName,
          guest_phone: tx.guestPhone,
          guest_email: tx.guestEmail,
          room_type: tx.roomType,
          check_in_date: tx.checkIn,
          check_out_date: tx.checkOut,
          guest_count: 2,
          total_amount: tx.grossAmount,
          status: tx.bookingStatus,
          midtrans_order_id: midtransOrderId,
          paid_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: 'booking_code' }
      )
      .select('id')
      .single();

    if (bkg) {
      await supabase.from('payments').upsert(
        {
          booking_id: bkg.id,
          hotel_id: tx.hotel.id,
          midtrans_order_id: midtransOrderId,
          midtrans_transaction_id: `TRX-${tx.bookingCode}`,
          method: tx.method,
          gross_amount: tx.grossAmount,
          hotel_share: hotelShare,
          aegora_commission: aegoraComm,
          mdr_fee: tx.mdrFee,
          commission_percent: tx.commissionPercent,
          payout_mode: tx.payoutMode,
          manual_payout_status: tx.manualPayoutStatus,
          status: tx.paymentStatus,
          paid_at: nowIso,
          refunded_at: tx.paymentStatus === 'refunded' ? nowIso : null,
          refund_amount: tx.refundAmount,
          refund_reason: tx.refundReason,
          updated_at: nowIso,
        },
        { onConflict: 'midtrans_order_id' }
      );
      paymentsUpserted++;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. AI QUALITY EVENTS (6 unanswered guest PDF gap questions across hotels)
  // ---------------------------------------------------------------------------
  const aiQualitySeed = [
    {
      hotel_id: hUluwatu.id,
      event_type: 'unanswered_pdf',
      question: 'Apakah diperbolehkan membawa hewan peliharaan (anjing kecil) ke dalam kamar?',
      missing_topic: 'pet policy',
      resolved: false,
    },
    {
      hotel_id: hUluwatu.id,
      event_type: 'unanswered_pdf',
      question: 'Apakah hotel menyediakan stasiun EV charger untuk mobil listrik di area parkir?',
      missing_topic: 'EV charging station',
      resolved: false,
    },
    {
      hotel_id: hUluwatu.id,
      event_type: 'unanswered_pdf',
      question: 'Apakah tersedia baby crib gratis untuk bayi usia 1 tahun di Deluxe King?',
      missing_topic: 'baby crib / babysitting',
      resolved: true,
    },
    {
      hotel_id: hSantorini.id,
      event_type: 'unanswered_pdf',
      question: 'Do you offer private helipad access or helicopter arrival from Athens?',
      missing_topic: 'helipad access',
      resolved: false,
    },
    {
      hotel_id: hSantorini.id,
      event_type: 'unanswered_pdf',
      question: 'Is smoking allowed on the Caldera Infinity Suite private balcony?',
      missing_topic: 'smoking room policy',
      resolved: true,
    },
    {
      hotel_id: hPecatu.id,
      event_type: 'unanswered_pdf',
      question: 'Apakah tamu boleh menerbangkan drone di area cliffside villa saat sunset?',
      missing_topic: 'drone policy',
      resolved: false,
    },
  ];

  const { data: existingAiQ } = await supabase.from('ai_quality_events').select('question');
  const existingQSet = new Set((existingAiQ || []).map((q) => q.question));
  let aiQInserted = 0;
  for (const item of aiQualitySeed) {
    if (!existingQSet.has(item.question)) {
      await supabase.from('ai_quality_events').insert(item);
      aiQInserted++;
    }
  }

  // ---------------------------------------------------------------------------
  // 4. SECOND CORPORATE MULTI-PROPERTY GROUP
  // ---------------------------------------------------------------------------
  const santAdmin = admins?.find((a) => a.hotel_id === hSantorini.id);
  const { data: medGrp } = await supabase
    .from('hotel_groups')
    .upsert(
      {
        name: 'Mediterranean Cliffside Collection',
        slug: 'mediterranean-cliffside-collection',
        owner_user_id: santAdmin?.id ?? saId,
        contact_email: santAdmin?.email || 'corporate@santorini-collection.example.com',
        updated_at: nowIso,
      },
      { onConflict: 'slug' }
    )
    .select('id')
    .single();

  if (medGrp) {
    if (santAdmin?.id) {
      await supabase
        .from('hotel_group_members')
        .upsert({ group_id: medGrp.id, user_id: santAdmin.id, role: 'owner' }, { onConflict: 'group_id,user_id' });
    }
    await supabase.from('hotels').update({ group_id: medGrp.id }).eq('id', hSantorini.id);
  }

  // ---------------------------------------------------------------------------
  // 5. AUDIT LOGS (8 governance & operational records)
  // ---------------------------------------------------------------------------
  const { count: existingAuditCount } = await supabase.from('audit_logs').select('id', { count: 'exact', head: true });
  let auditsInserted = 0;
  if (!existingAuditCount || existingAuditCount < 5) {
    const audits = [
      {
        hotel_id: hUluwatu.id,
        user_id: saId,
        action: 'partner_application.approved',
        entity_type: 'hotel',
        entity_id: String(hUluwatu.id),
        metadata: { hotelName: hUluwatu.name, commissionPercent: 10 },
      },
      {
        hotel_id: hSantorini.id,
        user_id: saId,
        action: 'hotel.commission_updated',
        entity_type: 'hotel',
        entity_id: String(hSantorini.id),
        metadata: { previousPercent: 10, newPercent: 12 },
      },
      {
        hotel_id: hUluwatu.id,
        user_id: admins?.[0]?.id ?? saId,
        action: 'pdf_document.approved_live',
        entity_type: 'hotel_document',
        entity_id: 'v1',
        metadata: { fileName: 'Aegora_Sanctuary_Uluwatu_Guide_2026.pdf', chunksIndexed: 14 },
      },
      {
        hotel_id: hUluwatu.id,
        user_id: null,
        action: 'payment.midtrans_settled',
        entity_type: 'payment',
        entity_id: 'MT-AEG-BKG-SA002',
        metadata: { method: 'bca_va', grossAmount: 5929000, hotelShare: 5336100, aegoraCommission: 592900 },
      },
      {
        hotel_id: hUluwatu.id,
        user_id: saId,
        action: 'payment.refund_processed',
        entity_type: 'payment',
        entity_id: 'MT-AEG-BKG-SA003',
        metadata: { refundAmount: 1512500, policy: 'Free Cancellation 72h' },
      },
      {
        hotel_id: hPecatu.id,
        user_id: null,
        action: 'pms.ota_double_booking_prevented',
        entity_type: 'pms_sync',
        entity_id: 'BDC-99281',
        metadata: { channel: 'booking_com', unitsBlocked: 1 },
      },
      {
        hotel_id: hSantorini.id,
        user_id: saId,
        action: 'corporate_group.created',
        entity_type: 'hotel_group',
        entity_id: String(medGrp?.id ?? 2),
        metadata: { groupName: 'Mediterranean Cliffside Collection' },
      },
      {
        hotel_id: hUluwatu.id,
        user_id: saId,
        action: 'ai_quality.pdf_gap_resolved',
        entity_type: 'ai_quality_event',
        entity_id: 'baby_crib',
        metadata: { topic: 'baby crib / babysitting', note: 'Added to Hotel PDF v2' },
      },
    ];
    await supabase.from('audit_logs').insert(audits);
    auditsInserted = audits.length;
  }

  console.log('=== SUPER-ADMIN DUMMY SEED COMPLETE ===');
  console.log({
    superAdminAccount: superAdmin?.email || 'superadmin@aegora.com',
    partnerApplicationsAdded: appsInserted,
    financePaymentsUpserted: paymentsUpserted,
    aiQualityQuestionsAdded: aiQInserted,
    corporateGroupsActive: 2,
    auditLogsAdded: auditsInserted,
  });
}

seedSuperAdminDummy().catch((err) => {
  console.error('Seed superadmin dummy error:', err);
  process.exit(1);
});
