import { and, eq, or, sql } from 'drizzle-orm';
import {
  customers,
  orders,
  shipmentEvents,
  shipments,
} from '../database/schema';

/** Shipment event statuses that represent a failed delivery attempt in OMS. */
export const FAILED_DELIVERY_EVENT_STATUSES = ['DELIVERY_FAILED'] as const;

export const FAILED_DELIVERY_EVENT_MESSAGE = 'Delivery attempt failed';

export async function countLocalFailedDeliveries(
  db: ReturnType<typeof useDB>,
  customerId: string
): Promise<number> {
  const [result] = await db
    .select({ count: sql<number>`count(*)` })
    .from(shipmentEvents)
    .innerJoin(shipments, eq(shipments.id, shipmentEvents.shipmentId))
    .innerJoin(orders, eq(orders.id, shipments.orderId))
    .where(
      and(
        eq(orders.customerId, customerId),
        or(
          eq(shipmentEvents.status, 'DELIVERY_FAILED'),
          eq(shipmentEvents.message, FAILED_DELIVERY_EVENT_MESSAGE)
        )
      )
    );

  return Number(result?.count ?? 0);
}

export async function syncCustomerLocalFailedDeliveries(
  db: ReturnType<typeof useDB>,
  customerId: string
): Promise<number> {
  const failedDeliveryCount = await countLocalFailedDeliveries(db, customerId);

  await db
    .update(customers)
    .set({
      failedDeliveryCount,
      updatedAt: new Date(),
    })
    .where(eq(customers.id, customerId));

  return failedDeliveryCount;
}
