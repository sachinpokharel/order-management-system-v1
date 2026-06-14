import { sql, eq, desc } from 'drizzle-orm';
import { generateId } from './id';
import type { OrderSource, OrderStatus } from '../database/schema';

export function calculateLineTotal(quantity: number, unitPrice: number): number {
  return Math.round(quantity * unitPrice * 100) / 100;
}

export function calculateOrderTotal(
  items: { quantity: number; unitPrice: number }[]
): number {
  return items.reduce(
    (sum, item) => sum + calculateLineTotal(item.quantity, item.unitPrice),
    0
  );
}

export async function generateOrderNumber(): Promise<string> {
  const db = useDB();
  const year = new Date().getFullYear();
  const prefix = `ORD-${year}-`;

  const latest = await db
    .select({ orderNumber: tables.orders.orderNumber })
    .from(tables.orders)
    .where(sql`${tables.orders.orderNumber} LIKE ${prefix + '%'}`)
    .orderBy(desc(tables.orders.orderNumber))
    .limit(1)
    .get();

  let nextNum = 1;
  if (latest?.orderNumber) {
    const parts = latest.orderNumber.split('-');
    const lastNum = parseInt(parts[parts.length - 1] || '0', 10);
    nextNum = lastNum + 1;
  }

  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

export async function addTrackingLog(
  orderId: string,
  status: string,
  message: string,
  source: 'ncm' | 'manual' | 'webhook' = 'manual',
  createdBy?: string | null
) {
  const db = useDB();
  await db.insert(tables.trackingLogs).values({
    id: generateId('trk'),
    orderId,
    status,
    message,
    source,
    createdBy: createdBy ?? null,
    eventAt: new Date(),
  });
}

export function getEventActorId(event?: unknown): string | null {
  const user = (event as { context?: { user?: { id?: string } } } | undefined)
    ?.context?.user;
  return user?.id ?? null;
}

export const REPEAT_ORDER_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Repeat customer = placed another order within 24 hours of a previous order. */
export function computeIsRepeatCustomer(orderTimestamps: Date[]): boolean {
  if (orderTimestamps.length < 2) return false;

  const sorted = orderTimestamps
    .map((date) => date.getTime())
    .sort((a, b) => a - b);

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - sorted[i - 1] <= REPEAT_ORDER_WINDOW_MS) {
      return true;
    }
  }

  return false;
}

export async function countCustomerOrders(
  db: ReturnType<typeof useDB>,
  customerId: string
): Promise<number> {
  const orderCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(tables.orders)
    .where(eq(tables.orders.customerId, customerId))
    .get();

  return Number(orderCount?.count ?? 0);
}

export async function getCustomerOrderDates(
  db: ReturnType<typeof useDB>,
  customerId: string
): Promise<Date[]> {
  const rows = await db
    .select({ createdAt: tables.orders.createdAt })
    .from(tables.orders)
    .where(eq(tables.orders.customerId, customerId));

  return rows
    .map((row) => row.createdAt)
    .filter((createdAt): createdAt is Date => createdAt instanceof Date);
}

export async function syncCustomerRepeatFlag(
  db: ReturnType<typeof useDB>,
  customerId: string
): Promise<boolean> {
  const orderDates = await getCustomerOrderDates(db, customerId);
  const isRepeat = computeIsRepeatCustomer(orderDates);

  await db
    .update(tables.customers)
    .set({
      isRepeat,
      updatedAt: new Date(),
    })
    .where(eq(tables.customers.id, customerId));

  return isRepeat;
}

export async function updateCustomerRepeatFlag(customerId: string) {
  await syncCustomerRepeatFlag(useDB(), customerId);
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  packed: 'Packed',
  dispatched: 'Dispatched',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

export const ORDER_SOURCE_LABELS: Record<OrderSource, string> = {
  tiktok: 'TikTok',
  facebook: 'Facebook',
  messenger: 'Messenger',
  whatsapp: 'WhatsApp',
  phone: 'Phone',
};

export const ORDER_DELIVERY_TYPE_LABELS: Record<
  import('../database/schema').OrderDeliveryType,
  string
> = {
  Door2Door: 'Door to Door',
  Door2Branch: 'Door to Branch',
  Branch2Door: 'Branch to Door',
  Branch2Branch: 'Branch to Branch',
};

export const EDITABLE_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'packed',
];
