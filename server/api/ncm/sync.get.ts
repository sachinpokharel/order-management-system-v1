import { eq, or } from 'drizzle-orm';
import { syncOrderFromNcm } from '../../utils/ncm.service';

export default defineEventHandler(async () => {
  const db = useDB();
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000);

  const activeOrders = await db
    .select()
    .from(tables.orders)
    .where(
      or(
        eq(tables.orders.status, 'dispatched'),
        eq(tables.orders.status, 'in_transit')
      )
    );

  let synced = 0;
  const errors: string[] = [];

  for (const order of activeOrders) {
    if (!order.trackingId) continue;

    const shipment = await db
      .select()
      .from(tables.shipments)
      .where(eq(tables.shipments.orderId, order.id))
      .get();

    if (shipment?.lastSyncedAt && shipment.lastSyncedAt > staleBefore) {
      continue;
    }

    try {
      await syncOrderFromNcm(
        order.id,
        order.ncmOrderId || order.trackingId || undefined
      );
      synced++;
    } catch (err: any) {
      errors.push(`${order.orderNumber}: ${err.message}`);
    }
  }

  return { synced, total: activeOrders.length, errors };
});
