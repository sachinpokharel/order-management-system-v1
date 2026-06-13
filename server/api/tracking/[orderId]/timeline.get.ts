import { eq } from 'drizzle-orm';

export default defineEventHandler(async (event) => {
  const orderId = getRouterParam(event, 'orderId');
  if (!orderId) {
    throw createError({ statusCode: 400, message: 'Order ID is required' });
  }

  const db = useDB();

  const trackingLogs = await db.query.trackingLogs.findMany({
    where: eq(tables.trackingLogs.orderId, orderId),
    orderBy: (trackingLogs, { desc }) => [desc(trackingLogs.eventAt)],
    with: { actor: true },
  });

  const shipments = await db.query.shipments.findMany({
    where: eq(tables.shipments.orderId, orderId),
    with: {
      events: {
        orderBy: (events, { desc }) => [desc(events.eventAt)],
      },
    },
  });

  return { trackingLogs, shipments };
});
