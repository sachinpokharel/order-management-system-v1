import { eq, or, like, sql, desc } from 'drizzle-orm';
import { customers } from '../../database/schema';

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export default defineEventHandler(async (event) => {
  const db = useDB();
  const query = getQuery(event);
  const search = (query.search as string)?.trim();

  if (search) {
    const pattern = `%${search}%`;
    const results = await db
      .select()
      .from(customers)
      .where(
        or(
          like(customers.name, pattern),
          like(customers.phone, pattern),
          like(customers.address, pattern),
          like(customers.city, pattern),
          sql`EXISTS (SELECT 1 FROM orders WHERE orders.customer_id = ${customers.id} AND (orders.tracking_id LIKE ${pattern} OR orders.order_number LIKE ${pattern}))`
        )
      )
      .orderBy(desc(customers.createdAt))
      .limit(50);

    return results;
  }

  return db
    .select()
    .from(customers)
    .orderBy(desc(customers.createdAt))
    .limit(100);
});
