import { sql, eq, gte } from 'drizzle-orm';

export default defineEventHandler(async (event) => {
  const period = (getQuery(event).period as string) || 'daily';
  const db = useDB();

  const daysBack = period === 'weekly' ? 7 : 1;
  const since = new Date();
  since.setDate(since.getDate() - daysBack);

  const orders = await db
    .select()
    .from(tables.orders)
    .where(gte(tables.orders.createdAt, since));

  const delivered = orders.filter((o) => o.status === 'delivered');
  const codReceived = orders.filter((o) => o.codStatus === 'received');
  const codPending = orders.filter((o) => o.codStatus === 'pending');

  return {
    period,
    totalOrders: orders.length,
    deliveredCount: delivered.length,
    codPendingTotal: codPending.reduce((s, o) => s + o.codAmount, 0),
    codReceivedTotal: codReceived.reduce((s, o) => s + o.codAmount, 0),
    revenue: delivered.reduce((s, o) => s + o.totalAmount, 0),
    orders: orders.slice(0, 50),
  };
});
