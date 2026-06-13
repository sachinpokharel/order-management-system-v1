import { eq } from 'drizzle-orm';
import { logActivity } from '../../utils/activity-log';
import {
  calculateLineTotal,
  calculateOrderTotal,
  addTrackingLog,
  getEventActorId,
  EDITABLE_STATUSES,
} from '../../utils/orders';
import { generateId } from '../../utils/id';
import { orderDeliveryTypes } from '../../database/schema';

const DISPATCHED_STATUSES = ['dispatched', 'in_transit', 'delivered', 'returned'];

export default defineEventHandler(async (event) => {
  const db = useDB();
  const id = getRouterParam(event, 'id');
  const body = await readBody(event);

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

  const isDispatched = DISPATCHED_STATUSES.includes(order.status);
  const isCancelled = order.status === 'cancelled';

  if (isCancelled && (body.items || body.totalAmount || body.codAmount || body.source || body.status || body.deliveryType)) {
    throw createError({
      statusCode: 400,
      message: 'Cancelled orders can only have notes updated.',
    });
  }

  if (isDispatched && (body.items || body.totalAmount || body.codAmount || body.source || body.status || body.deliveryType)) {
    throw createError({
      statusCode: 400,
      message: 'Cannot edit items, amounts, source, or status after dispatch. Notes only.',
    });
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() };

  if (body.notes !== undefined) updateData.notes = body.notes?.trim() || null;

  if (!isDispatched && !isCancelled) {
    if (body.source) updateData.source = body.source;

    if (body.deliveryType && orderDeliveryTypes.includes(body.deliveryType)) {
      updateData.deliveryType = body.deliveryType;
    }

    if (body.status && EDITABLE_STATUSES.includes(body.status)) {
      if (body.status !== order.status) {
        updateData.status = body.status;
        await addTrackingLog(
          id,
          body.status,
          `Status updated to ${body.status}`,
          'manual',
          getEventActorId(event)
        );
      }
    }

    if (body.items?.length) {
      await db
        .delete(tables.orderItems)
        .where(eq(tables.orderItems.orderId, id));

      const items = body.items.map((item: any) => ({
        id: generateId('item'),
        orderId: id,
        productName: item.productName?.trim() || 'Item',
        quantity: Math.max(1, parseInt(item.quantity, 10) || 1),
        unitPrice: parseFloat(item.unitPrice) || 0,
        lineTotal: calculateLineTotal(
          Math.max(1, parseInt(item.quantity, 10) || 1),
          parseFloat(item.unitPrice) || 0
        ),
      }));

      await db.insert(tables.orderItems).values(items);
      updateData.totalAmount = calculateOrderTotal(items);
      if (body.codAmount === undefined) {
        updateData.codAmount = updateData.totalAmount;
      }
    }

    if (body.codAmount !== undefined) {
      updateData.codAmount = parseFloat(body.codAmount);
    }
  }

  if (Object.keys(updateData).length === 1 && updateData.updatedAt) {
    throw createError({
      statusCode: 400,
      message: 'No valid fields to update.',
    });
  }

  await db.update(tables.orders).set(updateData).where(eq(tables.orders.id, id));

  await logActivity(event, {
    action: 'update',
    entityType: 'order',
    entityId: id,
    entityName: order.orderNumber,
  });

  return db.query.orders.findFirst({
    where: eq(tables.orders.id, id),
    with: { customer: true, items: true },
  });
});
