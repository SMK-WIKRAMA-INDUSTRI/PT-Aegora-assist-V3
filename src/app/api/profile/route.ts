import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSessionUser, setSessionCookie } from '@/lib/auth';
import { getBookingsForUser, serializeBooking } from '@/lib/bookings';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  const [convRes, rawBookings] = await Promise.all([
    supabase
      .from('conversations')
      .select('id, session_id, title, created_at, updated_at, messages(content, created_at)')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(25),
    getBookingsForUser(user),
  ]);

  const conversations = (convRes.data || []).map((c) => {
    const msgs = Array.isArray(c.messages) ? [...c.messages] : [];
    msgs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return {
      id: c.id,
      sessionId: c.session_id,
      title: c.title,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      _count: { messages: msgs.length },
      messages: msgs.length > 0 ? [{ content: msgs[0].content }] : [],
    };
  });

  const bookings = rawBookings.map((b) => serializeBooking(b));

  return NextResponse.json({ status: 'success', user, conversations, bookings });
}

async function handleUpdate(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const name = String(body.name || '').trim();
  const phone = body.phone ? String(body.phone).trim() : null;
  const email = String(body.email || '').trim().toLowerCase();
  const password = body.password ? String(body.password) : '';
  const passwordConfirmation = body.password_confirmation ? String(body.password_confirmation) : '';

  if (!name || !email) {
    return NextResponse.json({ error: 'Nama dan email wajib diisi.' }, { status: 422 });
  }

  const supabase = getSupabaseAdmin();
  const { data: duplicate } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .neq('id', user.id)
    .maybeSingle();

  if (duplicate) {
    return NextResponse.json({ error: 'Email tersebut sudah digunakan akun lain.' }, { status: 422 });
  }

  const updateData: { name: string; phone: string | null; email: string; password?: string; updated_at: string } = {
    name,
    phone,
    email,
    updated_at: new Date().toISOString(),
  };

  if (password.length > 0) {
    if (password.length < 6) {
      return NextResponse.json({ error: 'Kata sandi baru minimal 6 karakter.' }, { status: 422 });
    }
    if (password !== passwordConfirmation) {
      return NextResponse.json({ error: 'Konfirmasi kata sandi baru tidak cocok.' }, { status: 422 });
    }
    updateData.password = await bcrypt.hash(password, 10);
  }

  const { data: updatedRow, error: updateErr } = await supabase
    .from('users')
    .update(updateData)
    .eq('id', user.id)
    .select('id, name, email, role, phone, created_at')
    .single();

  if (updateErr || !updatedRow) {
    return NextResponse.json({ error: 'Gagal memperbarui profil.' }, { status: 500 });
  }

  const updated = {
    id: updatedRow.id,
    name: updatedRow.name,
    email: updatedRow.email,
    role: updatedRow.role,
    phone: updatedRow.phone,
    createdAt: updatedRow.created_at,
  };

  await setSessionCookie({
    userId: updated.id,
    email: updated.email,
    role: updated.role,
    name: updated.name,
  });

  return NextResponse.json({
    status: 'success',
    message: 'Profil Anda berhasil diperbarui!',
    user: updated,
  });
}

export async function PUT(req: Request) {
  return handleUpdate(req);
}

export async function PATCH(req: Request) {
  return handleUpdate(req);
}
