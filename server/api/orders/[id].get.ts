import { eq } from 'drizzle-orm';

export default defineEventHandler(async (event) => {
  const db = useDB();
  const id = getRouterParam(event, 'id');

  if (!id) {
    throw createError({ statusCode: 400, message: 'Order ID is required' });
  }

  const order = await db.query.orders.findFirst({
    where: eq(tables.orders.id, id),
    with: {
      customer: true,
      items: true,
      trackingLogs: {
        orderBy: (trackingLogs, { desc }) => [desc(trackingLogs.eventAt)],
        with: { actor: true },
      },
      shipments: {
        with: { events: true },
      },
    },
  });

  if (!order) {
    throw createError({ statusCode: 404, message: 'Order not found' });
  }

  return order;
});
