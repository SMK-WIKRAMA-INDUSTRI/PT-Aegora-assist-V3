import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { requirePrimaryOrStepUp } from '@/lib/device';
import { getDatabaseConfig } from '@/lib/env';
import { getSupabaseAdmin } from '@/lib/supabase';
import { chunkText, extractStructuredHotelData, generateEmbedding } from '@/lib/rag';
import { recordAuditLog, resolveTenantScope, scopedSelect, TenantIsolationError } from '@/lib/tenant';

const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB

export async function GET() {
  try {
    const user = await getSessionUser();
    await requirePrimaryOrStepUp(user);
    const docs = await scopedSelect(
      'hotel_documents',
      user,
      'id, hotel_id, version, file_name, file_url, file_size_bytes, status, is_live, extracted_summary, missing_fields, approved_at, created_at',
      { orderBy: 'version', ascending: false, limit: 20 }
    );
    return NextResponse.json({ status: 'success', documents: docs });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/partner/documents error:', err);
    return NextResponse.json({ error: 'Failed to load documents.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    await requirePrimaryOrStepUp(user);

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'File PDF wajib diunggah.' }, { status: 422 });
    }

    const fileName = file.name || 'hotel-guide.pdf';
    if (file.type !== 'application/pdf' || !fileName.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json({ error: 'Hanya file PDF yang diizinkan.' }, { status: 422 });
    }
    if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: 'Ukuran file PDF maksimal 20 MB.' }, { status: 413 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return NextResponse.json({ error: 'Signature file PDF tidak valid.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    const [{ data: hotel }, { data: latestDoc }] = await Promise.all([
      supabase.from('hotels').select('id, name').eq('id', where.hotelId).single(),
      supabase
        .from('hotel_documents')
        .select('version')
        .eq('hotel_id', where.hotelId)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const nextVersion = (latestDoc?.version || 0) + 1;
    const safeName = `${Date.now()}_v${nextVersion}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const storagePath = `hotel-pdfs/hotel-${where.hotelId}/${safeName}`;
    const { supabaseStorageBucket } = getDatabaseConfig();

    let fileUrl = storagePath;
    const { error: uploadErr } = await supabase.storage
      .from(supabaseStorageBucket)
      .upload(storagePath, buffer, { contentType: 'application/pdf', upsert: false });

    if (!uploadErr) {
      const { data: pub } = supabase.storage.from(supabaseStorageBucket).getPublicUrl(storagePath);
      if (pub?.publicUrl) fileUrl = pub.publicUrl;
    }

    // Extract full PDF text without 5,000-char truncation
    let fullText = '';
    try {
      const pdfMod = (await import('pdf-parse')) as unknown as
        | ((b: Buffer) => Promise<{ text?: string }>)
        | { default?: (b: Buffer) => Promise<{ text?: string }> };
      const parseFn = typeof pdfMod === 'function' ? pdfMod : pdfMod.default;
      const parsed = parseFn ? await parseFn(buffer) : null;
      fullText = (parsed?.text || '').trim();
    } catch {
      fullText = '';
    }

    if (!fullText) {
      return NextResponse.json(
        { error: 'Tidak dapat mengekstrak teks dari PDF ini. Pastikan PDF tidak terenkripsi atau berupa scan gambar kosong.' },
        { status: 422 }
      );
    }

    const nowIso = new Date().toISOString();
    const { data: docRow, error: insertErr } = await supabase
      .from('hotel_documents')
      .insert({
        hotel_id: where.hotelId,
        version: nextVersion,
        file_name: fileName,
        file_url: fileUrl,
        file_size_bytes: file.size,
        status: 'processing',
        is_live: false,
        full_text: fullText,
        updated_at: nowIso,
      })
      .select('*')
      .single();

    if (insertErr || !docRow) throw insertErr || new Error('Insert hotel_documents failed');

    // Chunk & embed full text
    const chunks = chunkText(fullText, 900, 120);
    const chunkRows = [];
    for (let i = 0; i < chunks.length; i++) {
      const embedding = await generateEmbedding(chunks[i]);
      chunkRows.push({
        hotel_id: where.hotelId,
        document_id: docRow.id,
        chunk_index: i,
        content: chunks[i],
        embedding,
        token_count: chunks[i].split(/\s+/).length,
      });
    }

    if (chunkRows.length > 0) {
      const { error: chunkErr } = await supabase.from('document_chunks').insert(chunkRows);
      if (chunkErr) throw chunkErr;
    }

    // Run AI structured extraction
    const { summary, missingFields } = await extractStructuredHotelData(fullText, hotel?.name || `Hotel #${where.hotelId}`);

    const { data: updatedDoc, error: updErr } = await supabase
      .from('hotel_documents')
      .update({
        status: 'pending_review',
        extracted_summary: summary,
        missing_fields: missingFields,
        updated_at: new Date().toISOString(),
      })
      .eq('id', docRow.id)
      .eq('hotel_id', where.hotelId)
      .select('id, hotel_id, version, file_name, file_url, file_size_bytes, status, is_live, extracted_summary, missing_fields, created_at')
      .single();

    if (updErr) throw updErr;

    await recordAuditLog({
      hotelId: where.hotelId,
      userId: user?.id,
      action: 'upload_hotel_pdf',
      entityType: 'hotel_documents',
      entityId: docRow.id,
      metadata: { version: nextVersion, fileName, chunkCount: chunkRows.length, textLength: fullText.length },
    });

    return NextResponse.json({ status: 'success', document: updatedDoc }, { status: 201 });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/documents error:', err);
    return NextResponse.json({ error: 'Gagal memproses PDF hotel.' }, { status: 500 });
  }
}
