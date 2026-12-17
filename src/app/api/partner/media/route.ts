import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getDatabaseConfig } from '@/lib/env';
import { getSupabaseAdmin } from '@/lib/supabase';
import { resolveTenantScope, TenantIsolationError } from '@/lib/tenant';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'File gambar wajib diisi.' }, { status: 422 });
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json({ error: 'Format gambar harus JPG, PNG, atau WEBP.' }, { status: 422 });
    }
    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Ukuran gambar maksimal 5 MB.' }, { status: 413 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const safeName = `${Date.now()}_${(file.name || 'photo.jpg').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const storagePath = `hotel-media/hotel-${where.hotelId}/${safeName}`;
    const { supabaseStorageBucket } = getDatabaseConfig();

    const supabase = getSupabaseAdmin();
    const { error: uploadErr } = await supabase.storage
      .from(supabaseStorageBucket)
      .upload(storagePath, buffer, { contentType: file.type, upsert: false });

    if (uploadErr) {
      return NextResponse.json({ error: `Storage upload failed: ${uploadErr.message}` }, { status: 500 });
    }

    const { data: pub } = supabase.storage.from(supabaseStorageBucket).getPublicUrl(storagePath);
    return NextResponse.json({ status: 'success', url: pub?.publicUrl || storagePath });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/media error:', err);
    return NextResponse.json({ error: 'Failed to upload image.' }, { status: 500 });
  }
}
