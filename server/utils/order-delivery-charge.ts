import { getCached, CACHE_TTL } from './cache';
import { getShippingCost } from './ncm.client';
import type { Customer, Order, OrderItem } from '../database/schema';

type OrderWithChargeContext = Order & {
  customer?: Customer | null;
  items?: OrderItem[];
  shipments?: { shippingCharge: number | null }[];
};

export function getOrderProductStats(items?: OrderItem[]) {
  const list = items ?? [];
  return {
    productLineCount: list.length,
    totalProductQuantity: list.reduce((sum, item) => sum + (item.quantity ?? 0), 0),
  };
}

export async function resolveOrderDeliveryCharge(
  order: OrderWithChargeContext
): Promise<number> {
  const fromShipment = order.shipments?.find(
    (s) => s.shippingCharge != null && s.shippingCharge > 0
  )?.shippingCharge;

  if (fromShipment != null) {
    return fromShipment;
  }

  const destination = order.customer?.city?.trim();
  if (!destination) {
    return 0;
  }

  const deliveryType = order.deliveryType || 'Door2Door';

  try {
    const result = await getCached(
      `ncm:v1:shipping:${destination}:${deliveryType}`,
      () => getShippingCost(destination, deliveryType),
      CACHE_TTL.shipping
    );
    return result.charge ?? 0;
  } catch {
    return 0;
  }
}

export async function enrichOrderWithTotals<T extends OrderWithChargeContext>(
  order: T
): Promise<
  T & {
    deliveryCharge: number;
    grandTotal: number;
    productLineCount: number;
    totalProductQuantity: number;
  }
> {
  const deliveryCharge = await resolveOrderDeliveryCharge(order);
  const productStats = getOrderProductStats(order.items);
  return {
    ...order,
    deliveryCharge,
    codToCollect: order.codAmount ?? 0,
    grandTotal: (order.totalAmount ?? 0) + deliveryCharge,
    ...productStats,
  };
}
