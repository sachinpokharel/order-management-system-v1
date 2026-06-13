import { eq, and, or, like, sql, desc, gte } from 'drizzle-orm';
import { orders, customers } from '../../database/schema';
import { enrichOrderWithTotals } from '../../utils/order-delivery-charge';

export default defineEventHandler(async (event) => {
  const db = useDB();
  const query = getQuery(event);
  const status = query.status as string | undefined;
  const source = query.source as string | undefined;
  const search = (query.search as string)?.trim();
  const from = query.from as string | undefined;
  const createdBy = query.createdBy as string | undefined;

  const conditions = [];

  if (status) {
    conditions.push(eq(orders.status, status));
  }
  if (source) {
    conditions.push(eq(orders.source, source));
  }
  if (createdBy) {
    conditions.push(eq(orders.createdBy, createdBy));
  }
  if (from) {
    conditions.push(gte(orders.createdAt, new Date(from)));
  }
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        like(orders.orderNumber, pattern),
        like(orders.trackingId, pattern),
        like(orders.ncmOrderId, pattern),
        sql`EXISTS (SELECT 1 FROM customers WHERE customers.id = ${orders.customerId} AND (customers.phone LIKE ${pattern} OR customers.name LIKE ${pattern}))`
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const results = await db.query.orders.findMany({
    where: whereClause,
    with: {
      customer: true,
      items: true,
      shipments: true,
      creator: {
        columns: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: [desc(orders.createdAt)],
    limit: 100,
  });

  return Promise.all(results.map((order) => enrichOrderWithTotals(order)));
});
