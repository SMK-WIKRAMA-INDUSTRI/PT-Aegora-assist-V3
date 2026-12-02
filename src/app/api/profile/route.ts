import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getSessionUser, setSessionCookie } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const conversations = await prisma.conversation.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: 'desc' },
    take: 25,
    include: {
      _count: { select: { messages: true } },
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  return NextResponse.json({ status: 'success', user, conversations });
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

  const duplicate = await prisma.user.findFirst({
    where: { email, NOT: { id: user.id } },
  });
  if (duplicate) {
    return NextResponse.json({ error: 'Email tersebut sudah digunakan akun lain.' }, { status: 422 });
  }

  const updateData: { name: string; phone: string | null; email: string; password?: string } = {
    name,
    phone,
    email,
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

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: updateData,
    select: { id: true, name: true, email: true, role: true, phone: true, createdAt: true },
  });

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
