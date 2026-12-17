import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { recordAuditLog, resolveTenantScope, scopedSelect, TenantIsolationError } from '@/lib/tenant';

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    const { searchParams } = new URL(req.url);
    const department = searchParams.get('department');

    const [tasks, bookings] = await Promise.all([
      scopedSelect<{
        id: number;
        task_code: string;
        department: string;
        title: string;
        description: string;
        room_number: string | null;
        priority: string;
        status: string;
        claimed_by_device_id: number | null;
        completed_by_device_id: number | null;
        created_at: string;
      }>('tasks', user, '*', { orderBy: 'created_at', ascending: false, limit: 100 }),
      scopedSelect<{ id: number; status: string }>('guest_bookings', user, 'id, status', { limit: 100 }),
    ]);

    const counters = {
      overview: tasks.filter((t) => t.status !== 'completed').length,
      bookings: bookings.filter((b) => b.status === 'pending_hotel_contact').length,
      housekeeping: tasks.filter((t) => t.department === 'housekeeping' && t.status !== 'completed').length,
      spa: tasks.filter((t) => t.department === 'spa' && t.status !== 'completed').length,
      restaurant: tasks.filter((t) => t.department === 'restaurant' && t.status !== 'completed').length,
      complaints: tasks.filter((t) => t.department === 'complaints' && t.status !== 'completed').length,
    };

    const filtered = department && department !== 'overview' ? tasks.filter((t) => t.department === department) : tasks;

    return NextResponse.json({
      status: 'success',
      hotelId: where.hotelId,
      counters,
      tasks: filtered.map((t) => ({
        id: t.id,
        taskCode: t.task_code,
        department: t.department,
        title: t.title,
        description: t.description,
        roomNumber: t.room_number,
        priority: t.priority,
        status: t.status,
        claimedByDeviceId: t.claimed_by_device_id,
        completedByDeviceId: t.completed_by_device_id,
        createdAt: t.created_at,
      })),
    });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('Partner tasks GET error:', err);
    return NextResponse.json({ error: 'Failed to load tasks.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    const { where } = resolveTenantScope(user);
    const deviceId = user?.deviceId ?? null;

    const body = await req.json();
    const id = Number(body.id);
    const action = String(body.action || '').trim(); // 'claim' | 'in_progress' | 'complete'

    if (!id || !['claim', 'in_progress', 'complete'].includes(action)) {
      return NextResponse.json({ error: 'Valid task id and workflow action (claim, in_progress, complete) required.' }, { status: 422 });
    }

    const nextStatus = action === 'claim' ? 'claimed' : action === 'in_progress' ? 'in_progress' : 'completed';
    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      updated_at: new Date().toISOString(),
    };

    if (action === 'claim' || action === 'in_progress') {
      updatePayload.claimed_by_device_id = deviceId;
    }
    if (action === 'complete') {
      updatePayload.completed_by_device_id = deviceId;
    }

    const supabase = getSupabaseAdmin();
    const { data: updated, error } = await supabase
      .from('tasks')
      .update(updatePayload)
      .eq('id', id)
      .eq('hotel_id', where.hotelId)
      .select('id, task_code, department, title, room_number, conversation_id, status')
      .maybeSingle();

    if (error) throw error;
    if (!updated) {
      return NextResponse.json({ error: 'Task not found in this hotel.' }, { status: 404 });
    }

    // Automatically notify the guest in chat when a staff member marks their task `Complete`
    if (action === 'complete' && updated.conversation_id) {
      const nowIso = new Date().toISOString();
      const deptLabel = String(updated.department || 'Hotel').toUpperCase();
      const roomLabel = updated.room_number ? ` (Kamar ${updated.room_number})` : '';
      const notifyMsg = `Update Layanan [${updated.task_code}]: Permintaan "${updated.title}"${roomLabel} telah selesai ditangani oleh tim ${deptLabel} kami. Terima kasih telah menginap bersama kami!`;

      await Promise.all([
        supabase.from('messages').insert({
          conversation_id: updated.conversation_id,
          role: 'assistant',
          content: notifyMsg,
          updated_at: nowIso,
        }),
        supabase
          .from('conversations')
          .update({ updated_at: nowIso })
          .eq('id', updated.conversation_id),
      ]);
    }

    await recordAuditLog({
      hotelId: where.hotelId,
      userId: user?.id,
      deviceId,
      action: `task_${action}`,
      entityType: 'tasks',
      entityId: id,
      metadata: { taskCode: updated.task_code, department: updated.department, nextStatus },
    });

    return NextResponse.json({ status: 'success', task: updated });
  } catch (err) {
    if (err instanceof TenantIsolationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error('Partner tasks PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update task.' }, { status: 500 });
  }
}
