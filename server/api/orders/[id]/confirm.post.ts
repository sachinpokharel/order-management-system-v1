import { eq } from 'drizzle-orm';
import { logActivity } from '../../../utils/activity-log';
import { addTrackingLog, getEventActorId } from '../../../utils/orders';

export default defineEventHandler(async (event) => {
  const db = useDB();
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

  if (!['pending', 'confirmed'].includes(order.status)) {
    throw createError({
      statusCode: 400,
      message: 'Only pending or confirmed orders can be confirmed',
    });
  }

  await db
    .update(tables.orders)
    .set({ status: 'confirmed', updatedAt: new Date() })
    .where(eq(tables.orders.id, id));

  await addTrackingLog(
    id,
    'confirmed',
    'Order confirmed',
    'manual',
    getEventActorId(event)
  );

  await logActivity(event, {
    action: 'confirm',
    entityType: 'order',
    entityId: id,
    entityName: order.orderNumber,
  });

  return db.query.orders.findFirst({
    where: eq(tables.orders.id, id),
    with: { customer: true, items: true },
  });
});
