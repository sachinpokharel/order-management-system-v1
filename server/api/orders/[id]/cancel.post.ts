import { eq } from 'drizzle-orm';
import { logActivity } from '../../../utils/activity-log';
import { addTrackingLog, getEventActorId } from '../../../utils/orders';

export default defineEventHandler(async (event) => {
  const db = useDB();
  const session = await getUserSession(event);
  const id = getRouterParam(event, 'id');

  if (!id) {
    throw createError({ statusCode: 400, message: 'Order ID is required' });
  }

  const order = await db
    .select()
    .from(tables.orders)
    .where(eq(tables.orders.id, id))
    .get();

  if (!order) {
    throw createError({ statusCode: 404, message: 'Order not found' });
  }

  if (order.status === 'cancelled') {
    throw createError({ statusCode: 400, message: 'Order is already cancelled' });
  }

  if (order.status === 'delivered') {
    throw createError({ statusCode: 400, message: 'Cannot cancel a delivered order' });
  }

  await db
    .update(tables.orders)
    .set({
      status: 'cancelled',
      cancelledAt: new Date(),
      cancelledBy: session.user?.id || null,
      updatedAt: new Date(),
    })
    .where(eq(tables.orders.id, id));

  await addTrackingLog(
    id,
    'cancelled',
    'Order cancelled',
    'manual',
    session.user?.id ?? getEventActorId(event)
  );

  await logActivity(event, {
    action: 'cancel',
    entityType: 'order',
    entityId: id,
    entityName: order.orderNumber,
  });

  return { success: true };
});
