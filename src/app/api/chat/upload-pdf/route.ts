import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateChatResponse } from '@/lib/netraChat';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const sessionId = String(formData.get('session_id') || '');
    const locale = formData.get('locale') === 'en' ? 'en' : 'id';

    if (!file || !sessionId) {
      return NextResponse.json({ error: 'File PDF dan session_id wajib diisi.' }, { status: 422 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });
    const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    await fs.writeFile(path.join(uploadDir, safeName), buffer);

    let extractedText = '';
    try {
      const pdfMod = (await import('pdf-parse')) as unknown as
        | ((b: Buffer) => Promise<{ text?: string }>)
        | { default?: (b: Buffer) => Promise<{ text?: string }> };
      const parseFn = typeof pdfMod === 'function' ? pdfMod : pdfMod.default;
      const parsed = parseFn ? await parseFn(buffer) : null;
      extractedText = parsed?.text || '';
    } catch {
      extractedText = `Dokumen PDF ${file.name} berhasil diunggah.`;
    }

    await prisma.chatDocument.create({
      data: {
        sessionId,
        fileName: file.name,
        filePath: `/uploads/${safeName}`,
        extractedText: extractedText.slice(0, 5000),
      },
    });

    const conversation = await prisma.conversation.findUnique({ where: { sessionId } });
    if (conversation) {
      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          role: 'user',
          content: `[Mengunggah Dokumen PDF: ${file.name}]`,
        },
      });
    }

    const prompt = `Tamu telah mengunggah dokumen PDF bernama '${file.name}'. Isi teks terbaca:\n${extractedText.slice(0, 1500)}\nBerikan konfirmasi hangat dan ringkasannya.`;
    const aiResult = await generateChatResponse(prompt, [], locale, sessionId);

    if (conversation) {
      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          role: 'assistant',
          content: aiResult.content,
        },
      });
    }

    return NextResponse.json({
      status: 'success',
      data: {
        file_name: file.name,
        file_url: `/uploads/${safeName}`,
        assistant_reply: aiResult.content,
      },
    });
  } catch (err) {
    console.error('Upload PDF error:', err);
    return NextResponse.json({ error: 'Gagal mengunggah dokumen PDF.' }, { status: 500 });
  }
}
