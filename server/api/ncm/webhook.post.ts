import { eq } from 'drizzle-orm';
import { generateId } from '../../utils/id';
import { mapNcmStatus } from '../../utils/ncm.mapping';
import { addTrackingLog } from '../../utils/orders';
import { syncCustomerLocalFailedDeliveries } from '../../utils/customer-risk';

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const token = getQuery(event).token || getHeader(event, 'x-ncm-token');
  if (config.ncmWebhookToken && token !== config.ncmWebhookToken) {
    throw createError({ statusCode: 401, message: 'Invalid webhook token' });
  }

  const body = await readBody(event);
  const trackingId = body.tracking_id || body.trackingId;
  const status = body.status || body.delivery_status;

  if (!trackingId) {
    return { success: false, message: 'No tracking ID' };
  }

  const db = useDB();
  const order = await db
    .select()
    .from(tables.orders)
    .where(eq(tables.orders.trackingId, trackingId))
    .get();

  if (!order) {
    return { success: false, message: 'Order not found' };
  }

  const mapped = mapNcmStatus(status);
  const updateData: Record<string, unknown> = {
    status: mapped.orderStatus,
    updatedAt: new Date(),
  };
  if (mapped.codStatus) updateData.codStatus = mapped.codStatus;

  await db.update(tables.orders).set(updateData).where(eq(tables.orders.id, order.id));
  await addTrackingLog(order.id, mapped.orderStatus, mapped.message, 'webhook');

  const shipment = await db
    .select()
    .from(tables.shipments)
    .where(eq(tables.shipments.orderId, order.id))
    .get();

  if (shipment) {
    const isDeliveryFailed = status === 'Delivery Failed';
    await db.insert(tables.shipmentEvents).values({
      id: generateId('evt'),
      shipmentId: shipment.id,
      status: isDeliveryFailed ? 'DELIVERY_FAILED' : mapped.orderStatus,
      message: mapped.message,
      eventAt: new Date(),
    });

    if (isDeliveryFailed) {
      await syncCustomerLocalFailedDeliveries(db, order.customerId);
    }
  }

  return { success: true };
});
