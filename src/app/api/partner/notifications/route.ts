import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { resolveActivePartnerHotelId } from '@/lib/multiProperty';
import { notifyHotelDevicesForNewTask } from '@/lib/notifications';
import { TenantIsolationError } from '@/lib/tenant';

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    const url = new URL(req.url);
    const requestedHotelId = Number(url.searchParams.get('hotelId') || 0) || null;
    const hotelId = await resolveActivePartnerHotelId(user, requestedHotelId);

    const supabase = getSupabaseAdmin();
    const [hotelRes, logsRes] = await Promise.all([
      supabase
        .from('hotels')
        .select('id, name, contact_phone, notification_whatsapp, push_webhook_url, whatsapp_phone_number_id')
        .eq('id', hotelId)
        .single(),
      supabase
        .from('notification_logs')
        .select('id, task_id, channel, recipient, department, title, body, status, created_at')
        .eq('hotel_id', hotelId)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    return NextResponse.json({
      status: 'success',
      config: {
        hotelId,
        hotelName: hotelRes.data?.name || '',
        notificationWhatsapp: hotelRes.data?.notification_whatsapp || hotelRes.data?.contact_phone || '',
        pushWebhookUrl: hotelRes.data?.push_webhook_url || '',
        whatsappPhoneNumberId: hotelRes.data?.whatsapp_phone_number_id || '',
      },
      logs: logsRes.data || [],
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('GET /api/partner/notifications error:', err);
    return NextResponse.json({ error: 'Failed to load notification settings.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    const body = (await req.json()) as {
      hotelId?: number;
      notificationWhatsapp?: string;
      pushWebhookUrl?: string;
      whatsappPhoneNumberId?: string;
    };
    const hotelId = await resolveActivePartnerHotelId(user, body.hotelId || null);

    const supabase = getSupabaseAdmin();
    await supabase
      .from('hotels')
      .update({
        notification_whatsapp: body.notificationWhatsapp?.trim() || null,
        push_webhook_url: body.pushWebhookUrl?.trim() || null,
        whatsapp_phone_number_id: body.whatsappPhoneNumberId?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', hotelId);

    return NextResponse.json({ status: 'success', hotelId });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('PATCH /api/partner/notifications error:', err);
    return NextResponse.json({ error: 'Failed to update notification settings.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const body = (await req.json()) as { hotelId?: number; department?: string };
    const hotelId = await resolveActivePartnerHotelId(user, body.hotelId || null);

    const res = await notifyHotelDevicesForNewTask({
      hotelId,
      taskCode: `TEST-${Date.now().toString(36).slice(-4).toUpperCase()}`,
      department: body.department || 'housekeeping',
      title: 'Test Device Notification',
      description: 'Verification alert from Aegora Partner Dashboard.',
      roomNumber: 'TEST',
      priority: 'normal',
    });

    return NextResponse.json({ status: 'success', ...res });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('POST /api/partner/notifications error:', err);
    return NextResponse.json({ error: 'Failed to dispatch test notification.' }, { status: 500 });
  }
}
