import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { setSessionCookie } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const { name, phone, email, password, password_confirmation } = await req.json();

    if (!name || !phone || !email || !password) {
      return NextResponse.json({ error: 'Semua kolom wajib diisi.' }, { status: 422 });
    }
    if (String(password).length < 6) {
      return NextResponse.json({ error: 'Kata sandi minimal 6 karakter.' }, { status: 422 });
    }
    if (password !== password_confirmation) {
      return NextResponse.json({ error: 'Konfirmasi kata sandi tidak cocok.' }, { status: 422 });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: 'Email sudah terdaftar. Silakan masuk.' }, { status: 422 });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await prisma.user.create({
      data: {
        name: String(name).trim(),
        phone: String(phone).trim(),
        email: normalizedEmail,
        password: passwordHash,
        role: 'user',
      },
    });

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    return NextResponse.json({
      status: 'success',
      redirectTo: '/chat',
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Gagal mendaftarkan akun.' }, { status: 500 });
  }
}
