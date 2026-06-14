import { eq } from 'drizzle-orm';
import { generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity-log';
import {
  calculateLineTotal,
  calculateOrderTotal,
  generateOrderNumber,
  addTrackingLog,
  updateCustomerRepeatFlag,
} from '../../utils/orders';
import { syncCustomerRiskFromNcm } from '../../utils/ncm.customer';
import { orderSources, orderDeliveryTypes } from '../../database/schema';

export default defineEventHandler(async (event) => {
  const db = useDB();
  const session = await getUserSession(event);
  const body = await readBody(event);

  if (!body.customerId) {
    throw createError({ statusCode: 400, message: 'Customer is required' });
  }

  if (!body.items?.length) {
    throw createError({ statusCode: 400, message: 'At least one item is required' });
  }

  const source = orderSources.includes(body.source) ? body.source : 'phone';
  const deliveryType = orderDeliveryTypes.includes(body.deliveryType)
    ? body.deliveryType
    : 'Door2Door';
  const orderNumber = await generateOrderNumber();
  const orderId = generateId('ord');

  const items = body.items.map((item: any) => ({
    id: generateId('item'),
    orderId,
    productName: item.productName?.trim() || 'Item',
    quantity: Math.max(1, parseInt(item.quantity, 10) || 1),
    unitPrice: parseFloat(item.unitPrice) || 0,
    lineTotal: calculateLineTotal(
      Math.max(1, parseInt(item.quantity, 10) || 1),
      parseFloat(item.unitPrice) || 0
    ),
  }));

  const totalAmount = calculateOrderTotal(items);
  const codAmount =
    body.codAmount !== undefined ? parseFloat(body.codAmount) : totalAmount;

  await db.insert(tables.orders).values({
    id: orderId,
    orderNumber,
    customerId: body.customerId,
    source,
    deliveryType,
    status: 'pending',
    totalAmount,
    codAmount,
    codStatus: codAmount > 0 ? 'pending' : 'reconciled',
    notes: body.notes?.trim() || null,
    createdBy: session.user?.id || null,
  });

  await db.insert(tables.orderItems).values(items);

  await addTrackingLog(
    orderId,
    'pending',
    'Order created',
    'manual',
    session.user?.id ?? null
  );
  await updateCustomerRepeatFlag(body.customerId);

  const customer = await db
    .select()
    .from(tables.customers)
    .where(eq(tables.customers.id, body.customerId))
    .get();
  if (customer) {
    await syncCustomerRiskFromNcm(db, customer.id, customer.phone, {
      fresh: true,
    });
  }

  await logActivity(event, {
    action: 'create',
    entityType: 'order',
    entityId: orderId,
    entityName: orderNumber,
  });

  return db.query.orders.findFirst({
    where: eq(tables.orders.id, orderId),
    with: { customer: true, items: true },
  });
});
