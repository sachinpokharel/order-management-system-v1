import { eq } from 'drizzle-orm';
import { createNcmShipment } from '../../utils/ncm.service';

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const order = await useDB().query.orders.findFirst({
    where: eq(tables.orders.id, body.orderId),
    with: { customer: true, items: true },
  });
  if (!order) throw createError({ statusCode: 404, message: 'Order not found' });
  return createNcmShipment(order, body.destinationCity);
});
