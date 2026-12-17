import { getSupabaseAdmin } from './supabase';

export interface TaskNotificationPayload {
  hotelId: number;
  taskId?: number | null;
  taskCode: string;
  department: string;
  title: string;
  description: string;
  roomNumber?: string | null;
  priority?: string;
}

/**
 * Dispatches Push Webhook and/or WhatsApp Business notifications when a new task arrives
 * for a hotel department device. Logs all deliveries in `notification_logs`.
 */
export async function notifyHotelDevicesForNewTask(payload: TaskNotificationPayload) {
  try {
    const supabase = getSupabaseAdmin();
    const { data: hotel } = await supabase
      .from('hotels')
      .select('id, name, contact_phone, notification_whatsapp, push_webhook_url, whatsapp_phone_number_id')
      .eq('id', payload.hotelId)
      .maybeSingle();

    if (!hotel) return { dispatched: 0 };

    const waRecipient = hotel.notification_whatsapp || hotel.contact_phone || null;
    const pushUrl = hotel.push_webhook_url || null;
    const messageBody = `[Aegora ${payload.department.toUpperCase()} · ${payload.priority?.toUpperCase() || 'NORMAL'}] ${payload.title}${
      payload.roomNumber ? ` (Room ${payload.roomNumber})` : ''
    } — ${payload.description} [${payload.taskCode}]`;

    let dispatched = 0;

    // 1. WhatsApp Cloud API notification (live when token configured, else logged as simulated)
    if (waRecipient) {
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
      const waPhoneId = hotel.whatsapp_phone_number_id || process.env.WHATSAPP_PHONE_NUMBER_ID;
      let status: 'sent' | 'simulated' | 'failed' = 'simulated';
      let providerResponse: Record<string, unknown> = { mode: 'sandbox_simulated' };

      if (waToken && waPhoneId) {
        try {
          const cleanTo = waRecipient.replace(/\D/g, '');
          const res = await fetch(`https://graph.facebook.com/v20.0/${waPhoneId}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${waToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: cleanTo,
              type: 'text',
              text: { body: messageBody },
            }),
            signal: AbortSignal.timeout(6000),
          });
          const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
          status = res.ok ? 'sent' : 'failed';
          providerResponse = { httpStatus: res.status, ...json };
        } catch (err) {
          status = 'failed';
          providerResponse = { error: err instanceof Error ? err.message : 'WhatsApp network error' };
        }
      }

      await supabase.from('notification_logs').insert({
        hotel_id: payload.hotelId,
        task_id: payload.taskId ?? null,
        channel: 'whatsapp',
        recipient: waRecipient,
        department: payload.department,
        title: payload.title,
        body: messageBody,
        status,
        provider_response: providerResponse,
      });
      dispatched += 1;
    }

    // 2. Push / Webhook notification to hotel devices or mobile push gateway
    if (pushUrl) {
      let status: 'sent' | 'failed' = 'sent';
      let providerResponse: Record<string, unknown> = {};
      try {
        const res = await fetch(pushUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'task.created',
            hotelId: payload.hotelId,
            hotelName: hotel.name,
            taskCode: payload.taskCode,
            department: payload.department,
            priority: payload.priority || 'normal',
            roomNumber: payload.roomNumber || null,
            title: payload.title,
            body: messageBody,
            timestamp: new Date().toISOString(),
          }),
          signal: AbortSignal.timeout(5000),
        });
        status = res.ok ? 'sent' : 'failed';
        providerResponse = { httpStatus: res.status };
      } catch (err) {
        status = 'failed';
        providerResponse = { error: err instanceof Error ? err.message : 'Push webhook error' };
      }

      await supabase.from('notification_logs').insert({
        hotel_id: payload.hotelId,
        task_id: payload.taskId ?? null,
        channel: 'push',
        recipient: pushUrl,
        department: payload.department,
        title: payload.title,
        body: messageBody,
        status,
        provider_response: providerResponse,
      });
      dispatched += 1;
    }

    return { dispatched };
  } catch (err) {
    console.error('notifyHotelDevicesForNewTask error:', err);
    return { dispatched: 0 };
  }
}

export async function sendWhatsAppTextMessage(params: {
  to: string;
  body: string;
  phoneNumberId?: string | null;
}) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = params.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) {
    return { sent: false, mode: 'simulated' as const };
  }

  try {
    const cleanTo = params.to.replace(/\D/g, '');
    const res = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanTo,
        type: 'text',
        text: { body: params.body },
      }),
      signal: AbortSignal.timeout(8000),
    });
    return { sent: res.ok, mode: 'live' as const, httpStatus: res.status };
  } catch {
    return { sent: false, mode: 'live' as const };
  }
}
