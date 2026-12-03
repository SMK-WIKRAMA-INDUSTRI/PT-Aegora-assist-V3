import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSupabaseAdmin } from '@/lib/supabase';
import { isStaffRole, setSessionCookie } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email dan password wajib diisi.' }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    const { data: user, error } = await supabase
      .from('users')
      .select('id, name, email, role, password')
      .eq('email', String(email).trim().toLowerCase())
      .maybeSingle();

    if (error) throw error;
    if (!user || !(await bcrypt.compare(String(password), user.password))) {
      return NextResponse.json(
        { error: 'Kombinasi email dan password yang Anda masukkan tidak sesuai.' },
        { status: 401 }
      );
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    const redirectTo = isStaffRole(user.role, user.email) ? '/admin' : '/chat';
    return NextResponse.json({
      status: 'success',
      redirectTo,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan saat memproses login.' }, { status: 500 });
  }
}
