import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getDatabaseConfig } from '@/lib/env';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import { sendPartnerApplicationConfirmationEmail } from '@/lib/email';
import { recordAuditLog } from '@/lib/tenant';

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOC_MIME = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit(req, 'partner:apply', 5, 60_000);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.resetAt);
    }

    const contentType = req.headers.get('content-type') || '';
    let hotelName = '';
    let destinationId: number | null = null;
    let destinationName = '';
    let address = '';
    let picName = '';
    let email = '';
    let whatsapp = '';
    let bankName = '';
    let bankAccountNumber = '';
    let bankAccountHolder = '';
    let businessDocUrl: string | null = null;
    let businessDocName: string | null = null;
    let docFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      hotelName = String(formData.get('hotel_name') || '').trim();
      const rawDestId = Number(formData.get('destination_id'));
      destinationId = rawDestId > 0 ? rawDestId : null;
      destinationName = String(formData.get('destination_name') || '').trim();
      address = String(formData.get('address') || '').trim();
      picName = String(formData.get('pic_name') || '').trim();
      email = String(formData.get('email') || '').trim().toLowerCase();
      whatsapp = String(formData.get('whatsapp') || '').trim();
      bankName = String(formData.get('bank_name') || '').trim();
      bankAccountNumber = String(formData.get('bank_account_number') || '').trim();
      bankAccountHolder = String(formData.get('bank_account_holder') || '').trim();
      businessDocUrl = formData.get('business_doc_url') ? String(formData.get('business_doc_url')).trim() : null;
      docFile = formData.get('business_doc') as File | null;
    } else {
      const body = await req.json();
      hotelName = String(body.hotel_name || '').trim();
      const rawDestId = Number(body.destination_id);
      destinationId = rawDestId > 0 ? rawDestId : null;
      destinationName = String(body.destination_name || '').trim();
      address = String(body.address || '').trim();
      picName = String(body.pic_name || '').trim();
      email = String(body.email || '').trim().toLowerCase();
      whatsapp = String(body.whatsapp || '').trim();
      bankName = String(body.bank_name || '').trim();
      bankAccountNumber = String(body.bank_account_number || '').trim();
      bankAccountHolder = String(body.bank_account_holder || '').trim();
      businessDocUrl = body.business_doc_url ? String(body.business_doc_url).trim() : null;
      businessDocName = body.business_doc_name ? String(body.business_doc_name).trim() : null;
    }

    if (
      !hotelName ||
      !destinationName ||
      !address ||
      !picName ||
      !email ||
      !whatsapp ||
      !bankName ||
      !bankAccountNumber ||
      !bankAccountHolder
    ) {
      return NextResponse.json(
        { error: 'Semua data properti, PIC, dan rekening bank wajib diisi.' },
        { status: 422 }
      );
    }

    const supabase = getSupabaseAdmin();

    if (docFile && docFile.size > 0) {
      if (!ALLOWED_DOC_MIME.has(docFile.type)) {
        return NextResponse.json(
          { error: 'Dokumen bisnis harus berformat PDF, JPG, PNG, atau WEBP.' },
          { status: 422 }
        );
      }
      if (docFile.size > MAX_DOC_BYTES) {
        return NextResponse.json(
          { error: 'Ukuran dokumen bisnis maksimal 5 MB.' },
          { status: 413 }
        );
      }

      const bytes = await docFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const safeName = `${Date.now()}_${(docFile.name || 'business_doc').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const storagePath = `partner-applications/${safeName}`;
      const { supabaseStorageBucket } = getDatabaseConfig();

      const { error: uploadErr } = await supabase.storage
        .from(supabaseStorageBucket)
        .upload(storagePath, buffer, { contentType: docFile.type, upsert: false });

      if (uploadErr) {
        return NextResponse.json(
          { error: `Gagal mengunggah dokumen ke object storage: ${uploadErr.message}` },
          { status: 500 }
        );
      }

      const { data: pub } = supabase.storage.from(supabaseStorageBucket).getPublicUrl(storagePath);
      businessDocUrl = pub?.publicUrl || storagePath;
      businessDocName = docFile.name || safeName;
    }

    const nowIso = new Date().toISOString();
    const { data: appRow, error: insertErr } = await supabase
      .from('partner_applications')
      .insert({
        hotel_name: hotelName,
        destination_id: destinationId,
        destination_name: destinationName,
        address,
        pic_name: picName,
        email,
        whatsapp,
        business_doc_url: businessDocUrl,
        business_doc_name: businessDocName,
        bank_name: bankName,
        bank_account_number: bankAccountNumber,
        bank_account_holder: bankAccountHolder,
        status: 'pending',
        updated_at: nowIso,
      })
      .select('id, hotel_name, status, created_at')
      .single();

    if (insertErr || !appRow) {
      throw insertErr || new Error('Insert partner_applications gagal');
    }

    await recordAuditLog({
      action: 'submit_partner_application',
      entityType: 'partner_applications',
      entityId: appRow.id,
      metadata: { hotelName, destinationName, email },
      ipAddress: getClientIp(req),
    });

    await sendPartnerApplicationConfirmationEmail({
      to: email,
      hotelName,
      picName,
      applicationId: appRow.id,
    });

    return NextResponse.json(
      {
        status: 'success',
        application: {
          id: appRow.id,
          hotelName: appRow.hotel_name,
          status: appRow.status,
          createdAt: appRow.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/partner-applications error:', err);
    return NextResponse.json({ error: 'Gagal mengirim pengajuan mitra hotel.' }, { status: 500 });
  }
}
