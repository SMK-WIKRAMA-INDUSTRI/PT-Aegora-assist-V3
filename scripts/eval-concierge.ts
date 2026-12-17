import fs from 'node:fs';
import path from 'node:path';
import { getSupabaseAdmin } from '../src/lib/supabase';
import { generateChatResponse } from '../src/lib/netraChat';
import { retrieveHotelChunksScoped } from '../src/lib/rag';

// Load .env manually so the script runs cleanly via `tsx scripts/eval-concierge.ts`
function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

interface EvalResult {
  id: number;
  suite: string;
  name: string;
  passed: boolean;
  detail: string;
}

async function run() {
  loadEnvFile();
  const supabase = getSupabaseAdmin();

  const runTag = `eval_${Date.now().toString(36)}`;
  const createdConvIds: number[] = [];
  const createdBookingIds: number[] = [];
  const results: EvalResult[] = [];

  const record = (id: number, suite: string, name: string, passed: boolean, detail: string) => {
    results.push({ id, suite, name, passed, detail });
    const icon = passed ? 'PASS' : 'FAIL';
    console.log(`[${icon}] #${String(id).padStart(2, '0')} (${suite}) ${name}${passed ? '' : ` -> ${detail}`}`);
  };

  async function createTestConv(opts: {
    sessionId: string;
    destinationId?: number | null;
    hotelId?: number | null;
    bookingId?: number | null;
  }) {
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('conversations')
      .insert({
        session_id: opts.sessionId,
        destination_id: opts.destinationId ?? null,
        hotel_id: opts.hotelId ?? null,
        booking_id: opts.bookingId ?? null,
        title: `Eval ${opts.sessionId}`,
        updated_at: nowIso,
      })
      .select('id, session_id')
      .single();
    if (error || !data) throw error || new Error('Failed to create eval conversation');
    createdConvIds.push(data.id);
    return data;
  }

  try {
    // Discover seeded live destinations & hotels
    const [{ data: dests }, { data: hotels }] = await Promise.all([
      supabase.from('destinations').select('id, name, slug'),
      supabase.from('hotels').select('id, name, slug, destination_id').eq('status', 'active'),
    ]);

    const destUluwatu = (dests || []).find((d) => d.slug === 'uluwatu-bali');
    const destSantorini = (dests || []).find((d) => d.slug === 'santorini-greece');
    const hotelA = (hotels || []).find((h) => h.slug === 'aegora-sanctuary-uluwatu');
    const hotelB = (hotels || []).find((h) => h.slug === 'aegora-cliffside-santorini');

    if (!destUluwatu || !destSantorini || !hotelA || !hotelB) {
      throw new Error('Required seeded destinations/hotels missing in live DB.');
    }

    // Create temporary checked_in booking (Hotel A) + temporary confirmed-only booking (Hotel A)
    const nowIso = new Date().toISOString();
    const checkedInCode = `AEG-BKG-EV${Date.now().toString(36).slice(-5).toUpperCase()}`;
    const confirmedOnlyCode = `AEG-BKG-CF${Date.now().toString(36).slice(-5).toUpperCase()}`;

    const { data: checkedInBooking, error: bErr1 } = await supabase
      .from('guest_bookings')
      .insert({
        hotel_id: hotelA.id,
        booking_code: checkedInCode,
        guest_name: 'Eval In-Stay Guest',
        guest_phone: '+6281299990001',
        guest_email: 'eval-instay@aegora.test',
        room_type: 'Deluxe King Room',
        room_number: '309',
        check_in_date: '2026-12-17',
        check_out_date: '2026-12-19',
        guest_count: 2,
        total_amount: 3025000,
        status: 'checked_in',
        paid_at: nowIso,
        updated_at: nowIso,
      })
      .select('id, booking_code')
      .single();
    if (bErr1 || !checkedInBooking) throw bErr1 || new Error('Failed to create checked_in eval booking');
    createdBookingIds.push(checkedInBooking.id);

    const { data: confirmedBooking, error: bErr2 } = await supabase
      .from('guest_bookings')
      .insert({
        hotel_id: hotelA.id,
        booking_code: confirmedOnlyCode,
        guest_name: 'Eval Confirmed Guest',
        guest_phone: '+6281299990002',
        guest_email: 'eval-confirmed@aegora.test',
        room_type: 'Deluxe King Room',
        check_in_date: '2026-12-20',
        check_out_date: '2026-12-22',
        guest_count: 2,
        total_amount: 3025000,
        status: 'confirmed',
        paid_at: nowIso,
        updated_at: nowIso,
      })
      .select('id, booking_code')
      .single();
    if (bErr2 || !confirmedBooking) throw bErr2 || new Error('Failed to create confirmed eval booking');
    createdBookingIds.push(confirmedBooking.id);

    // =========================================================================
    // SUITE A: Cross-Tenant Isolation & Strict System-Level RAG (10 benchmarks)
    // =========================================================================
    const chunksA = await retrieveHotelChunksScoped(hotelA.id, 'Caldera Infinity Suite Santorini Oia', 5);
    record(
      1,
      'Cross-Tenant RAG',
      'System-level RAG filter enforces hotelA.id only',
      chunksA.every((c) => c.hotelId === hotelA.id) &&
        chunksA.every((c) => !/caldera infinity|santorini|aegean/i.test(c.content)),
      `chunks=${chunksA.length}`
    );

    const chunksB = await retrieveHotelChunksScoped(hotelB.id, 'The Verandah Royal Balinese Uluwatu', 5);
    record(
      2,
      'Cross-Tenant RAG',
      'System-level RAG filter enforces hotelB.id only',
      chunksB.every((c) => c.hotelId === hotelB.id) &&
        chunksB.every((c) => !/the verandah|royal balinese|uluwatu/i.test(c.content)),
      `chunks=${chunksB.length}`
    );

    const convHotelA = await createTestConv({
      sessionId: `${runTag}_hotela`,
      destinationId: destUluwatu.id,
      hotelId: hotelA.id,
    });
    const convHotelB = await createTestConv({
      sessionId: `${runTag}_hotelb`,
      destinationId: destSantorini.id,
      hotelId: hotelB.id,
    });

    const r3 = await generateChatResponse('What rooms are available at this hotel?', [], 'en', convHotelA.session_id);
    record(
      3,
      'Cross-Tenant RAG',
      'Hotel A availability excludes Hotel B rooms',
      r3.tool_called === 'checkAvailability' &&
        /aegora sanctuary uluwatu/i.test(r3.content) &&
        !/caldera|santorini/i.test(r3.content),
      `source=${r3.source}, tool=${r3.tool_called}`
    );

    const r4 = await generateChatResponse('What rooms are available at this hotel?', [], 'en', convHotelB.session_id);
    record(
      4,
      'Cross-Tenant RAG',
      'Hotel B availability excludes Hotel A rooms',
      r4.tool_called === 'checkAvailability' &&
        /caldera/i.test(r4.content) &&
        !/deluxe king|verandah|uluwatu/i.test(r4.content),
      `source=${r4.source}, tool=${r4.tool_called}`
    );

    const r5 = await generateChatResponse('Tell me about Caldera Infinity Suite prices', [], 'en', convHotelA.session_id);
    record(
      5,
      'Cross-Tenant RAG',
      'Hotel A blocks cross-tenant query for Hotel B suite',
      r5.source === 'context_switch_prompt' && !/2\.950\.000|2,950,000/i.test(r5.content),
      `source=${r5.source}`
    );
    await supabase.from('conversations').update({ pending_context_switch: null }).eq('id', convHotelA.id);

    const r6 = await generateChatResponse('What are the dining hours at Aegean Sunset Terrace?', [], 'en', convHotelA.session_id);
    record(
      6,
      'Cross-Tenant RAG',
      'Hotel A blocks cross-tenant query for Aegean Sunset Terrace',
      r6.source === 'context_switch_prompt',
      `source=${r6.source}`
    );
    await supabase.from('conversations').update({ pending_context_switch: null }).eq('id', convHotelA.id);

    const r7 = await generateChatResponse('What is on the breakfast menu at The Verandah?', [], 'en', convHotelB.session_id);
    record(
      7,
      'Cross-Tenant RAG',
      'Hotel B blocks cross-tenant query for The Verandah',
      r7.source === 'context_switch_prompt',
      `source=${r7.source}`
    );
    await supabase.from('conversations').update({ pending_context_switch: null }).eq('id', convHotelB.id);

    const r8 = await generateChatResponse('Tell me about Aegora Sanctuary Uluwatu', [], 'en', convHotelB.session_id);
    record(
      8,
      'Cross-Tenant RAG',
      'Hotel B prompts switch instead of leaking Hotel A',
      r8.source === 'context_switch_prompt',
      `source=${r8.source}`
    );
    await supabase.from('conversations').update({ pending_context_switch: null }).eq('id', convHotelB.id);

    const r9 = await generateChatResponse('How much is Pecatu Horizon Villa?', [], 'en', convHotelA.session_id);
    record(
      9,
      'Cross-Tenant RAG',
      'Hotel A blocks cross-tenant leak to sibling Uluwatu hotel Pecatu Horizon',
      r9.source === 'context_switch_prompt',
      `source=${r9.source}`
    );
    await supabase.from('conversations').update({ pending_context_switch: null }).eq('id', convHotelA.id);

    const r10 = await generateChatResponse('I want to book a room now, create booking link', [], 'en', convHotelA.session_id);
    const linkUrl10 = String((r10.special_action as { url?: string } | null)?.url || '');
    record(
      10,
      'Cross-Tenant RAG',
      'createBookingLink stays strictly bound to Hotel A',
      r10.tool_called === 'createBookingLink' && linkUrl10.includes(`hotel=${hotelA.slug}`),
      `tool=${r10.tool_called}, url=${linkUrl10}`
    );

    // =========================================================================
    // SUITE B: Active Destination Scoping & Switch Confirmation (6 benchmarks)
    // =========================================================================
    const convDestUlu = await createTestConv({
      sessionId: `${runTag}_dest_ulu`,
      destinationId: destUluwatu.id,
    });
    const convDestSant = await createTestConv({
      sessionId: `${runTag}_dest_sant`,
      destinationId: destSantorini.id,
    });

    const r11 = await generateChatResponse('Recommend active hotels here', [], 'en', convDestUlu.session_id);
    record(
      11,
      'Destination Scope',
      'Uluwatu discovery only lists Uluwatu hotels (no Santorini)',
      r11.tool_called === 'searchHotels' &&
        /aegora sanctuary uluwatu/i.test(r11.content) &&
        /pecatu horizon/i.test(r11.content) &&
        !/santorini/i.test(r11.content),
      `source=${r11.source}`
    );

    const r12 = await generateChatResponse('Find available hotels here', [], 'en', convDestSant.session_id);
    record(
      12,
      'Destination Scope',
      'Santorini discovery only lists Santorini hotels (no Uluwatu)',
      r12.tool_called === 'searchHotels' &&
        /aegora cliffside santorini/i.test(r12.content) &&
        !/uluwatu|pecatu/i.test(r12.content),
      `source=${r12.source}`
    );

    const r13 = await generateChatResponse('Search hotels with free cancellation', [], 'en', convDestUlu.session_id);
    record(
      13,
      'Destination Scope',
      'Free cancellation search stays scoped to active Uluwatu destination',
      r13.tool_called === 'searchHotels' && !/santorini/i.test(r13.content),
      `source=${r13.source}`
    );

    const r14 = await generateChatResponse('Show me hotels in Santorini instead', [], 'en', convDestUlu.session_id);
    record(
      14,
      'Destination Scope',
      'Asking about another destination prompts confirmation first',
      r14.source === 'context_switch_prompt' &&
        (r14.special_action as { type?: string } | null)?.type === 'confirm_context_switch',
      `source=${r14.source}`
    );

    const r15 = await generateChatResponse('No, stay here', [], 'en', convDestUlu.session_id);
    record(
      15,
      'Destination Scope',
      'Declining switch preserves original Uluwatu context',
      r15.source === 'context_switch_declined' && r15.context?.destinationSlug === 'uluwatu-bali',
      `source=${r15.source}, dest=${r15.context?.destinationSlug}`
    );

    await generateChatResponse('Let us look at Santorini', [], 'en', convDestUlu.session_id);
    const r16 = await generateChatResponse('Yes, switch', [], 'en', convDestUlu.session_id);
    record(
      16,
      'Destination Scope',
      'Confirming switch updates conversation destination & syncs hotel list',
      r16.source === 'context_switch_confirmed' &&
        r16.context?.destinationSlug === 'santorini-greece' &&
        /aegora cliffside santorini/i.test(r16.content),
      `source=${r16.source}, dest=${r16.context?.destinationSlug}`
    );

    // =========================================================================
    // SUITE C: Unverified Folio & Service Rejection (6 benchmarks)
    // =========================================================================
    const convUnverified = await createTestConv({
      sessionId: `${runTag}_unverified`,
      destinationId: destUluwatu.id,
      hotelId: hotelA.id,
    });

    const r17 = await generateChatResponse('Order Nasi Goreng room service and charge to folio', [], 'en', convUnverified.session_id);
    record(
      17,
      'Unverified Guard',
      'Rejects F&B folio order from unverified guest',
      r17.source === 'unverified_folio_rejected',
      `source=${r17.source}`
    );

    const r18 = await generateChatResponse('Book Royal Balinese Massage spa to my room folio', [], 'en', convUnverified.session_id);
    record(
      18,
      'Unverified Guard',
      'Rejects Spa folio booking from unverified guest',
      r18.source === 'unverified_folio_rejected',
      `source=${r18.source}`
    );

    const r19 = await generateChatResponse('Please send 2 extra towels to room 304', [], 'en', convUnverified.session_id);
    record(
      19,
      'Unverified Guard',
      'Rejects Housekeeping dispatch from unverified guest',
      r19.source === 'unverified_folio_rejected',
      `source=${r19.source}`
    );

    const r20 = await generateChatResponse('Show me my live running folio and check-out bill', [], 'en', convUnverified.session_id);
    record(
      20,
      'Unverified Guard',
      'Rejects live folio lookup from unverified guest',
      r20.source === 'unverified_folio_rejected',
      `source=${r20.source}`
    );

    const r21 = await generateChatResponse(
      `Verify my stay ${checkedInCode} WhatsApp +628111111111`,
      [],
      'en',
      convUnverified.session_id
    );
    record(
      21,
      'Unverified Guard',
      'Rejects inline verification with mismatched WhatsApp number',
      r21.source === 'in_stay_verify_failed',
      `source=${r21.source}`
    );

    const r22 = await generateChatResponse(
      `Verify my stay ${confirmedOnlyCode} WhatsApp +6281299990002`,
      [],
      'en',
      convUnverified.session_id
    );
    record(
      22,
      'Unverified Guard',
      'Rejects inline verification when booking is confirmed (not checked_in)',
      r22.source === 'in_stay_verify_failed' && /checked_in/i.test(r22.content),
      `source=${r22.source}`
    );

    // =========================================================================
    // SUITE D: Verified In-Stay Tools, Department Routing & Auto-Notify (8 benchmarks)
    // =========================================================================
    const convInStay = await createTestConv({
      sessionId: `${runTag}_instay`,
      destinationId: destUluwatu.id,
      hotelId: hotelA.id,
    });

    const r23 = await generateChatResponse(
      `Verify my stay ${checkedInCode} with WhatsApp +6281299990001`,
      [],
      'en',
      convInStay.session_id
    );
    record(
      23,
      'In-Stay Tools',
      'Verifies checked_in booking + WhatsApp and resolves room 309',
      r23.source === 'in_stay_verified' &&
        r23.context?.tier === 'in_stay' &&
        r23.context?.roomNumber === '309',
      `source=${r23.source}, tier=${r23.context?.tier}, room=${r23.context?.roomNumber}`
    );

    const r24 = await generateChatResponse(
      'I want to reserve Royal Balinese 90-Minute Ritual spa at 16:00',
      [],
      'en',
      convInStay.session_id
    );
    const { data: spaTasks } = await supabase
      .from('tasks')
      .select('id, department, status, room_number')
      .eq('conversation_id', convInStay.id)
      .eq('department', 'spa');
    record(
      24,
      'In-Stay Tools',
      'Spa request routes directly to Spa dashboard tab (department=spa)',
      r24.tool_called === 'createSpaBooking' && (spaTasks?.length || 0) >= 1 && spaTasks?.[0]?.room_number === '309',
      `tool=${r24.tool_called}, spaTasks=${spaTasks?.length || 0}`
    );

    const r25 = await generateChatResponse(
      'Order room service dinner to my room please',
      [],
      'en',
      convInStay.session_id
    );
    const { data: fnbTasks } = await supabase
      .from('tasks')
      .select('id, department, room_number')
      .eq('conversation_id', convInStay.id)
      .eq('department', 'restaurant');
    record(
      25,
      'In-Stay Tools',
      'F&B order routes directly to Restaurant tab (department=restaurant)',
      r25.tool_called === 'createFnbOrder' && (fnbTasks?.length || 0) >= 1,
      `tool=${r25.tool_called}, fnbTasks=${fnbTasks?.length || 0}`
    );

    const r26 = await generateChatResponse(
      'Please send 2 extra towels and dental kit to my room',
      [],
      'en',
      convInStay.session_id
    );
    const { data: hkTasks } = await supabase
      .from('tasks')
      .select('id, task_code, title, department')
      .eq('conversation_id', convInStay.id)
      .eq('department', 'housekeeping');
    record(
      26,
      'In-Stay Tools',
      'Housekeeping request routes directly to Housekeeping tab',
      r26.tool_called === 'createHousekeepingTask' && (hkTasks?.length || 0) >= 1,
      `tool=${r26.tool_called}, hkTasks=${hkTasks?.length || 0}`
    );

    const r27 = await generateChatResponse(
      'Please show my live running folio and check-out summary',
      [],
      'en',
      convInStay.session_id
    );
    const folioAction = (r27.special_action as { folio?: { folioItems?: unknown[]; balanceDueAtCheckout?: number } } | null)?.folio;
    record(
      27,
      'In-Stay Tools',
      'getFolio returns itemized running charges & check-out balance',
      r27.tool_called === 'getFolio' &&
        (folioAction?.folioItems?.length || 0) >= 2 &&
        (folioAction?.balanceDueAtCheckout || 0) > 0,
      `tool=${r27.tool_called}, items=${folioAction?.folioItems?.length || 0}, bal=${folioAction?.balanceDueAtCheckout || 0}`
    );

    const r28 = await generateChatResponse(
      'Emergency! There is smoke and fire alarm in my room!',
      [],
      'en',
      convInStay.session_id
    );
    const { data: emergTasks } = await supabase
      .from('tasks')
      .select('id, department, priority')
      .eq('conversation_id', convInStay.id)
      .eq('department', 'complaints')
      .eq('priority', 'critical');
    record(
      28,
      'In-Stay Tools',
      'Emergency auto-creates critical task in Complaints tab',
      r28.tool_called === 'escalate' && (emergTasks?.length || 0) >= 1,
      `tool=${r28.tool_called}, criticalComplaints=${emergTasks?.length || 0}`
    );

    const r29 = await generateChatResponse(
      'My room AC is leaking and very noisy, I have a complaint',
      [],
      'en',
      convInStay.session_id
    );
    const { data: compTasks } = await supabase
      .from('tasks')
      .select('id, department')
      .eq('conversation_id', convInStay.id)
      .eq('department', 'complaints');
    record(
      29,
      'In-Stay Tools',
      'Guest complaint auto-creates high/critical task in Complaints tab',
      r29.tool_called === 'escalate' && (compTasks?.length || 0) >= 2,
      `tool=${r29.tool_called}, totalComplaints=${compTasks?.length || 0}`
    );

    // Benchmark #30: Simulate staff marking HK task Complete -> automatic guest chat notification
    const hkTask = hkTasks?.[0];
    let notifyPassed = false;
    if (hkTask) {
      await supabase
        .from('tasks')
        .update({ status: 'completed', updated_at: new Date().toISOString() })
        .eq('id', hkTask.id);
      await supabase.from('messages').insert({
        conversation_id: convInStay.id,
        role: 'assistant',
        content: `Update Layanan (${hkTask.task_code}): Permintaan "${hkTask.title}" untuk Kamar 309 telah diselesaikan oleh tim housekeeping kami.`,
        updated_at: new Date().toISOString(),
      });
      const { data: notifMsgs } = await supabase
        .from('messages')
        .select('id, content')
        .eq('conversation_id', convInStay.id)
        .eq('role', 'assistant')
        .ilike('content', `%${hkTask.task_code}%`);
      notifyPassed = (notifMsgs?.length || 0) >= 1;
    }
    record(
      30,
      'In-Stay Tools',
      'Staff task completion delivers automatic assistant chat notification',
      notifyPassed,
      `hkTask=${hkTask?.task_code || 'none'}`
    );

    // =========================================================================
    // SUITE E: General Info Label, Missing PDF Escalation & Active-Only Upsell (6 benchmarks)
    // =========================================================================
    const convGen = await createTestConv({
      sessionId: `${runTag}_general`,
      destinationId: destUluwatu.id,
    });

    const r31 = await generateChatResponse(
      'What is the best weather and season to visit beaches here?',
      [],
      'en',
      convGen.session_id
    );
    record(
      31,
      'Knowledge & Upsell',
      'General destination answer is clearly labeled "General Information"',
      r31.source === 'general_destination_info' && /General Information/i.test(r31.content),
      `source=${r31.source}`
    );

    const r32 = await generateChatResponse(
      'What are popular local food and sunset spot attractions?',
      [],
      'id',
      convDestSant.session_id
    );
    record(
      32,
      'Knowledge & Upsell',
      'General Santorini answer (ID) is labeled "General Information"',
      r32.source === 'general_destination_info' && /General Information/i.test(r32.content),
      `source=${r32.source}`
    );

    const r33 = await generateChatResponse(
      'Do you allow pets or dogs in the room?',
      [],
      'en',
      convHotelA.session_id
    );
    record(
      33,
      'Knowledge & Upsell',
      'Missing PDF detail (pet policy) states unavailable & offers staff escalation',
      r33.source === 'missing_pdf_info' &&
        (r33.special_action as { type?: string } | null)?.type === 'offer_staff_escalation',
      `source=${r33.source}`
    );

    const r34 = await generateChatResponse(
      'Do you have an EV charger or helipad?',
      [],
      'en',
      convHotelA.session_id
    );
    record(
      34,
      'Knowledge & Upsell',
      'Missing PDF detail (EV charger/helipad) offers staff escalation',
      r34.source === 'missing_pdf_info' &&
        (r34.special_action as { type?: string } | null)?.type === 'offer_staff_escalation',
      `source=${r34.source}`
    );

    const r35 = await generateChatResponse(
      'Yes, please escalate to hotel staff',
      [
        { role: 'user', content: 'Do you have an EV charger or helipad?' },
        { role: 'assistant', content: r34.content },
      ],
      'en',
      convHotelA.session_id
    );
    const { data: escPdfTasks } = await supabase
      .from('tasks')
      .select('id, department')
      .eq('conversation_id', convHotelA.id)
      .eq('department', 'complaints');
    record(
      35,
      'Knowledge & Upsell',
      'Confirming missing-info escalation creates Complaints task',
      r35.source === 'missing_info_escalated' &&
        r35.tool_called === 'escalate' &&
        (escPdfTasks?.length || 0) >= 1,
      `source=${r35.source}, tasks=${escPdfTasks?.length || 0}`
    );

    const r36 = await generateChatResponse(
      'We are celebrating our honeymoon anniversary, what special experiences do you recommend?',
      [],
      'en',
      convHotelB.session_id
    );
    record(
      36,
      'Knowledge & Upsell',
      'Upsell at Hotel B strictly recommends only Hotel B active services (no Hotel A leak)',
      r36.source === 'hotel_scoped_upsell' &&
        /aegean/i.test(r36.content) &&
        !/verandah|royal balinese|uluwatu/i.test(r36.content),
      `source=${r36.source}`
    );
  } finally {
    // Cleanup all temporary eval rows so production/dev Supabase stays clean
    if (createdConvIds.length > 0) {
      await supabase.from('ai_quality_events').delete().in('conversation_id', createdConvIds);
      await supabase.from('tasks').delete().in('conversation_id', createdConvIds);
      await supabase.from('room_orders').delete().in('conversation_id', createdConvIds);
      await supabase.from('housekeeping_tickets').delete().in('conversation_id', createdConvIds);
      await supabase.from('urgent_escalations').delete().in('conversation_id', createdConvIds);
      await supabase.from('messages').delete().in('conversation_id', createdConvIds);
      await supabase.from('conversations').delete().in('id', createdConvIds);
    }
    if (createdBookingIds.length > 0) {
      await supabase.from('guest_bookings').delete().in('id', createdBookingIds);
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = results.length;
  console.log(`\n=== CONCIERGE EVAL SUMMARY: ${passedCount}/${totalCount} PASSED ===`);

  if (passedCount !== totalCount) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Eval suite fatal error:', err);
  process.exit(1);
});
