import { eq, or, like, sql, desc } from 'drizzle-orm';

export default defineEventHandler(async (event) => {
  const q = (getQuery(event).q as string)?.trim();
  if (!q) {
    throw createError({ statusCode: 400, message: 'Search query is required' });
  }

  const db = useDB();
  const pattern = `%${q}%`;

  const orders = await db.query.orders.findMany({
    where: or(
      like(tables.orders.orderNumber, pattern),
      like(tables.orders.trackingId, pattern),
      sql`EXISTS (SELECT 1 FROM customers WHERE customers.id = ${tables.orders.customerId} AND customers.phone LIKE ${pattern})`
    ),
    with: { customer: true, trackingLogs: true },
    orderBy: [desc(tables.orders.createdAt)],
    limit: 20,
  });

  return orders;
});
