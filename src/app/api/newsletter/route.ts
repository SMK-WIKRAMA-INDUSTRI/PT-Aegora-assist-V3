import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; locale?: string };
    const email = String(body.email || '').trim().toLowerCase();
    const locale = body.locale === 'en' ? 'en' : 'id';

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: locale === 'en' ? 'Please enter a valid email address.' : 'Mohon masukkan alamat email yang valid.' },
        { status: 422 }
      );
    }

    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    const { data, error } = await supabase
      .from('newsletter_subscribers')
      .upsert(
        {
          email,
          locale,
          status: 'subscribed',
          subscribed_at: nowIso,
          unsubscribed_at: null,
        },
        { onConflict: 'email' }
      )
      .select('id, email, status, locale')
      .single();

    if (error) throw error;

    return NextResponse.json({
      status: 'success',
      subscriber: data,
      message:
        locale === 'en'
          ? 'Thank you for subscribing to Aegora curated escapes & partner offers.'
          : 'Terima kasih telah berlangganan kabar destinasi kurasi & penawaran eksklusif Aegora.',
    });
  } catch (err) {
    console.error('POST /api/newsletter error:', err);
    return NextResponse.json({ error: 'Failed to subscribe to newsletter.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const email = String(url.searchParams.get('email') || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: 'Valid email is required.' }, { status: 422 });
    }
    const supabase = getSupabaseAdmin();
    await supabase
      .from('newsletter_subscribers')
      .update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() })
      .eq('email', email);

    return NextResponse.json({ status: 'success', unsubscribed: true });
  } catch (err) {
    console.error('DELETE /api/newsletter error:', err);
    return NextResponse.json({ error: 'Failed to unsubscribe.' }, { status: 500 });
  }
}
