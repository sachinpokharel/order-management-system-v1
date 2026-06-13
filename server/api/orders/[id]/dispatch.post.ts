import { eq } from 'drizzle-orm';
import { generateId } from '../../../utils/id';
import { logActivity } from '../../../utils/activity-log';
import { addTrackingLog, getEventActorId } from '../../../utils/orders';
import { createNcmShipment } from '../../../utils/ncm.service';

export default defineEventHandler(async (event) => {
  const db = useDB();
  const id = getRouterParam(event, 'id');
  const body = await readBody(event);

  if (!id) {
    throw createError({ statusCode: 400, message: 'Order ID is required' });
  }

  const order = await db.query.orders.findFirst({
    where: eq(tables.orders.id, id),
    with: { customer: true, items: true },
  });

  if (!order) {
    throw createError({ statusCode: 404, message: 'Order not found' });
  }

  if (!['confirmed', 'packed', 'pending'].includes(order.status)) {
    throw createError({
      statusCode: 400,
      message: 'Order cannot be dispatched in current status',
    });
  }

  const destinationCity = body.destinationCity || order.customer?.city;
  if (!destinationCity) {
    throw createError({ statusCode: 400, message: 'Destination city is required' });
  }

  const ncmResult = await createNcmShipment(order, destinationCity);

  const shipmentId = generateId('ship');
  await db.insert(tables.shipments).values({
    id: shipmentId,
    orderId: id,
    trackingId: ncmResult.trackingId,
    ncmOrderId: ncmResult.ncmOrderId,
    destinationCity,
    status: ncmResult.status || 'created',
    codAmount: order.codAmount,
    shippingCharge: ncmResult.shippingCharge || 0,
    lastSyncedAt: new Date(),
  });

  await db
    .update(tables.orders)
    .set({
      status: 'dispatched',
      trackingId: ncmResult.trackingId,
      ncmOrderId: ncmResult.ncmOrderId,
      updatedAt: new Date(),
    })
    .where(eq(tables.orders.id, id));

  await addTrackingLog(
    id,
    'dispatched',
    `Dispatched via NCM. Tracking: ${ncmResult.trackingId}`,
    'manual',
    getEventActorId(event)
  );

  await logActivity(event, {
    action: 'dispatch',
    entityType: 'order',
    entityId: id,
    entityName: order.orderNumber,
    metadata: { trackingId: ncmResult.trackingId },
  });

  return db.query.orders.findFirst({
    where: eq(tables.orders.id, id),
    with: { customer: true, items: true, shipments: true },
  });
});
