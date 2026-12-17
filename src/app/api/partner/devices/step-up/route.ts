import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { generateSixDigitCode, setStepUpCookie } from '@/lib/device';
import { sendDeviceVerificationCodeEmail } from '@/lib/email';
import { recordAuditLog, resolveTenantScope, TenantIsolationError } from '@/lib/tenant';

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    const deviceId = user?.deviceId;
    if (!deviceId) {
      return NextResponse.json({ error: 'No bound device found for this session.' }, { status: 400 });
    }

    const body = await req.json();
    const supabase = getSupabaseAdmin();

    if (body.action === 'request') {
      const code = generateSixDigitCode();
      const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();

      await supabase
        .from('devices')
        .update({
          verification_code: code,
          verification_expires_at: expiresAt,
          updated_at: new Date().toISOString(),
        })
        .eq('id', deviceId)
        .eq('hotel_id', where.hotelId);

      const { data: hotel } = await supabase
        .from('hotels')
        .select('name, contact_email')
        .eq('id', where.hotelId)
        .single();

      const targetEmail = hotel?.contact_email || user?.email || '';
      await sendDeviceVerificationCodeEmail({
        to: targetEmail,
        hotelId: where.hotelId,
        hotelName: hotel?.name || `Hotel #${where.hotelId}`,
        code,
        purpose: 'step_up',
      });

      return NextResponse.json({
        status: 'code_sent',
        maskedContact: targetEmail.replace(/(^.{2}).*(@.*$)/, '$1***$2'),
      });
    }

    if (body.action === 'verify') {
      const code = String(body.code || '').trim();
      const { data: dev } = await supabase
        .from('devices')
        .select('id, verification_code, verification_expires_at')
        .eq('id', deviceId)
        .eq('hotel_id', where.hotelId)
        .single();

      if (!dev || !dev.verification_code || dev.verification_code !== code) {
        return NextResponse.json({ error: 'Kode verifikasi tidak valid.' }, { status: 401 });
      }
      if (dev.verification_expires_at && new Date(dev.verification_expires_at).getTime() < Date.now()) {
        return NextResponse.json({ error: 'Kode verifikasi telah kedaluwarsa.' }, { status: 401 });
      }

      await supabase
        .from('devices')
        .update({ verification_code: null, verification_expires_at: null })
        .eq('id', deviceId);

      await setStepUpCookie(deviceId, where.hotelId);

      await recordAuditLog({
        hotelId: where.hotelId,
        userId: user?.id,
        deviceId,
        action: 'step_up_verification_granted',
        entityType: 'devices',
        entityId: deviceId,
      });

      return NextResponse.json({ status: 'unlocked' });
    }

    return NextResponse.json({ error: 'Invalid step-up action.' }, { status: 400 });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/devices/step-up error:', err);
    return NextResponse.json({ error: 'Step-up verification failed.' }, { status: 500 });
  }
}
