import { createNcmOrder, trackNcmOrder } from './ncm.client';
import {
  formatNcmBranchName,
  formatNcmPackageName,
  formatPhoneForNcm,
  getNcmConfig,
  getNcmOriginBranch,
  getNcmPackageType,
  mapNcmStatus,
  parseNcmCreateOrderResponse,
  parseNcmOrderStatusResponse,
} from './ncm.mapping';
import { addTrackingLog } from './orders';
import { getShippingCost } from './ncm.client';
import { eq } from 'drizzle-orm';
import type { Customer, Order, OrderItem } from '../database/schema';

interface OrderWithRelations extends Order {
  customer: Customer | null;
  items: OrderItem[];
}

async function resolveNcmDeliveryCharge(
  order: OrderWithRelations,
  destinationBranch: string
): Promise<number> {
  try {
    const result = await getShippingCost(
      destinationBranch,
      order.deliveryType || 'Door2Door'
    );
    return result.charge ?? 0;
  } catch {
    return 0;
  }
}

export async function createNcmShipment(
  order: OrderWithRelations,
  destinationCity: string
) {
  const { apiKey } = getNcmConfig();
  const [originBranch, packageType] = await Promise.all([
    getNcmOriginBranch(),
    getNcmPackageType(),
  ]);
  const customer = order.customer;

  if (!customer) {
    throw createError({ statusCode: 400, message: 'Order has no customer' });
  }

  const destinationBranch = formatNcmBranchName(destinationCity);
  if (!destinationBranch) {
    throw createError({
      statusCode: 400,
      message: 'Destination NCM branch is required',
    });
  }

  const phone = formatPhoneForNcm(customer.phone);
  if (!phone || phone.length < 10) {
    throw createError({
      statusCode: 400,
      message: 'Customer phone must be a valid 10-digit Nepal mobile number',
    });
  }

  // Demo/mock mode when no API key
  if (!apiKey) {
    const mockTracking = `NCM-DEMO-${Date.now()}`;
    return {
      trackingId: mockTracking,
      ncmOrderId: mockTracking,
      status: 'created',
      shippingCharge: 0,
    };
  }

  const deliveryChargeAmount = await resolveNcmDeliveryCharge(order, destinationBranch);

  const payload: Record<string, string> = {
    name: customer.name.trim(),
    phone,
    cod_charge: String(Math.round(order.codAmount ?? 0)),
    address: customer.address.trim(),
    fbranch: formatNcmBranchName(originBranch),
    branch: destinationBranch,
    package: formatNcmPackageName(packageType),
    vref_id: order.orderNumber,
    delivery_type: order.deliveryType || 'Door2Door',
    weight: '1',
  };

  const alternatePhone = customer.alternatePhone
    ? formatPhoneForNcm(customer.alternatePhone)
    : '';
  if (alternatePhone && alternatePhone !== phone) {
    payload.phone2 = alternatePhone;
  }

  const instruction = order.notes?.trim();
  if (instruction) {
    payload.instruction = instruction;
  }

  const response = await createNcmOrder(payload);
  const parsed = parseNcmCreateOrderResponse(response);

  if (!parsed.orderId && !parsed.trackingId) {
    throw createError({
      statusCode: 502,
      message: parsed.message || 'NCM did not return an order ID',
      data: response,
    });
  }

  const ncmOrderId = parsed.orderId || parsed.trackingId || '';

  return {
    trackingId: ncmOrderId,
    ncmOrderId,
    status: 'created',
    shippingCharge: deliveryChargeAmount,
  };
}

export async function syncOrderFromNcm(orderId: string, ncmOrderId?: string) {
  const db = useDB();

  const order = await db.query.orders.findFirst({
    where: eq(tables.orders.id, orderId),
    with: { shipments: true },
  });

  if (!order) {
    throw createError({ statusCode: 404, message: 'Order not found' });
  }

  let resolvedNcmOrderId = ncmOrderId?.trim();
  if (!resolvedNcmOrderId) {
    resolvedNcmOrderId =
      order.ncmOrderId?.trim() || order.trackingId?.trim() || '';
  }

  if (!resolvedNcmOrderId) {
    throw createError({
      statusCode: 400,
      message: 'NCM order ID is required for status sync',
    });
  }

  const previousStatus = order.status;
  const tracking = await trackNcmOrder(resolvedNcmOrderId);
  const { latestStatus, statuses } = parseNcmOrderStatusResponse(tracking);
  const statusLabel = latestStatus || 'In Transit';
  const mapped = mapNcmStatus(statusLabel);
  const statusChanged = previousStatus !== mapped.orderStatus;
  const syncedAt = new Date();

  const updateData: Record<string, unknown> = {
    status: mapped.orderStatus,
    updatedAt: syncedAt,
  };

  if (mapped.codStatus) {
    updateData.codStatus = mapped.codStatus;
  }

  await db
    .update(tables.orders)
    .set(updateData)
    .where(eq(tables.orders.id, orderId));

  if (statusChanged) {
    const latestEntry = statuses[0];
    const logMessage = latestEntry?.addedTime
      ? `${mapped.message} (${latestEntry.addedTime})`
      : mapped.message;
    await addTrackingLog(orderId, mapped.orderStatus, logMessage, 'ncm');
  }

  const shipment = order.shipments?.[0];
  if (shipment) {
    await db
      .update(tables.shipments)
      .set({
        lastSyncedAt: syncedAt,
        status: statusLabel,
        updatedAt: syncedAt,
      })
      .where(eq(tables.shipments.id, shipment.id));
  }

  if (mapped.orderStatus === 'returned' && statusChanged) {
    const orderRow = await db
      .select()
      .from(tables.orders)
      .where(eq(tables.orders.id, orderId))
      .get();
    if (orderRow) {
      const customer = await db
        .select()
        .from(tables.customers)
        .where(eq(tables.customers.id, orderRow.customerId))
        .get();
      if (customer) {
        await db
          .update(tables.customers)
          .set({
            failedDeliveryCount: (customer.failedDeliveryCount || 0) + 1,
            codRiskScore: Math.min(100, (customer.codRiskScore || 0) + 10),
            updatedAt: new Date(),
          })
          .where(eq(tables.customers.id, orderRow.customerId));
      }
    }
  }

  return {
    ...mapped,
    ncmOrderId: resolvedNcmOrderId,
    statuses,
    lastSyncedAt: syncedAt,
    statusChanged,
  };
}
