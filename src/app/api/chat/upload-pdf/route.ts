import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getDatabaseConfig } from '@/lib/env';
import { generateChatResponse } from '@/lib/netraChat';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rateLimit';

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['application/pdf']);

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit(req, 'chat:upload-pdf', 5, 60_000);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.resetAt);
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const sessionId = String(formData.get('session_id') || '').trim();
    const locale = formData.get('locale') === 'en' ? 'en' : 'id';

    if (!file || !sessionId) {
      return NextResponse.json(
        {
          error:
            locale === 'en'
              ? 'PDF file and session_id are required.'
              : 'File PDF dan session_id wajib diisi.',
        },
        { status: 422 }
      );
    }

    const fileName = file.name || 'document.pdf';
    if (!ALLOWED_MIME_TYPES.has(file.type) || !fileName.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json(
        {
          error:
            locale === 'en'
              ? 'Invalid file type. Only PDF files are allowed.'
              : 'Tipe file tidak valid. Hanya dokumen PDF yang diizinkan.',
        },
        { status: 422 }
      );
    }

    if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        {
          error:
            locale === 'en'
              ? 'PDF file size must be between 1 byte and 5 MB.'
              : 'Ukuran file PDF maksimal 5 MB.',
        },
        { status: 413 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Verify PDF magic header (%PDF-)
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return NextResponse.json(
        {
          error:
            locale === 'en'
              ? 'Invalid PDF content signature.'
              : 'Format isi file PDF tidak valid.',
        },
        { status: 422 }
      );
    }

    const safeSession = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeName = `${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const storagePath = `chat-pdfs/${safeSession}/${safeName}`;

    const supabase = getSupabaseAdmin();
    const { supabaseStorageBucket } = getDatabaseConfig();

    const { error: uploadErr } = await supabase.storage
      .from(supabaseStorageBucket)
      .upload(storagePath, buffer, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (uploadErr) {
      throw new Error(`Object storage upload failed: ${uploadErr.message}`);
    }

    const { data: publicUrlData } = supabase.storage.from(supabaseStorageBucket).getPublicUrl(storagePath);
    const storedUrl = publicUrlData?.publicUrl || storagePath;

    let extractedText = '';
    try {
      const pdfMod = (await import('pdf-parse')) as unknown as
        | ((b: Buffer) => Promise<{ text?: string }>)
        | { default?: (b: Buffer) => Promise<{ text?: string }> };
      const parseFn = typeof pdfMod === 'function' ? pdfMod : pdfMod.default;
      const parsed = parseFn ? await parseFn(buffer) : null;
      extractedText = parsed?.text || '';
    } catch {
      extractedText = `Dokumen PDF ${fileName} berhasil diunggah.`;
    }

    const nowIso = new Date().toISOString();

    const { data: conversation } = await supabase
      .from('conversations')
      .select('id, hotel_id')
      .eq('session_id', sessionId)
      .maybeSingle();

    await supabase.from('chat_documents').insert({
      hotel_id: conversation?.hotel_id ?? 1,
      conversation_id: conversation?.id ?? null,
      file_name: fileName,
      file_path: storedUrl,
      extracted_text: extractedText.slice(0, 5000),
      updated_at: nowIso,
    });

    if (conversation) {
      await supabase.from('messages').insert({
        conversation_id: conversation.id,
        role: 'user',
        content: `[Mengunggah Dokumen PDF: ${fileName}]`,
        updated_at: nowIso,
      });
    }

    const prompt = `Tamu telah mengunggah dokumen PDF bernama '${fileName}'. Isi teks terbaca:\n${extractedText.slice(0, 1500)}\nBerikan konfirmasi hangat dan ringkasannya.`;
    const aiResult = await generateChatResponse(prompt, [], locale, sessionId);

    if (conversation) {
      await supabase.from('messages').insert({
        conversation_id: conversation.id,
        role: 'assistant',
        content: aiResult.content,
        updated_at: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      status: 'success',
      data: {
        file_name: fileName,
        file_url: storedUrl,
        assistant_reply: aiResult.content,
      },
    });
  } catch (err) {
    console.error('Upload PDF error:', err);
    return NextResponse.json({ error: 'Gagal mengunggah dokumen PDF.' }, { status: 500 });
  }
}
