import { eq } from 'drizzle-orm';
import { customers } from '../../database/schema';

export default defineEventHandler(async (event) => {
  const db = useDB();
  const id = getRouterParam(event, 'id');

  if (!id) {
    throw createError({ statusCode: 400, message: 'Customer ID is required' });
  }

  const customer = await db.query.customers.findFirst({
    where: eq(customers.id, id),
    with: {
      orders: {
        orderBy: (orders, { desc }) => [desc(orders.createdAt)],
        limit: 20,
        with: { items: true },
      },
    },
  });

  if (!customer) {
    throw createError({ statusCode: 404, message: 'Customer not found' });
  }

  return customer;
});
