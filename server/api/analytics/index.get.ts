import { sql, gte, eq } from 'drizzle-orm';

export default defineEventHandler(async () => {
  const db = useDB();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const dailyVolume = await db
    .select({
      date: sql<string>`date(${tables.orders.createdAt} / 1000, 'unixepoch')`,
      count: sql<number>`count(*)`,
      revenue: sql<number>`COALESCE(SUM(CASE WHEN status = 'delivered' THEN total_amount ELSE 0 END), 0)`,
    })
    .from(tables.orders)
    .where(gte(tables.orders.createdAt, thirtyDaysAgo))
    .groupBy(sql`date(${tables.orders.createdAt} / 1000, 'unixepoch')`)
    .orderBy(sql`date(${tables.orders.createdAt} / 1000, 'unixepoch')`);

  const sourcePerformance = await db
    .select({
      source: tables.orders.source,
      count: sql<number>`count(*)`,
      delivered: sql<number>`SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END)`,
      failed: sql<number>`SUM(CASE WHEN status IN ('returned', 'cancelled') THEN 1 ELSE 0 END)`,
    })
    .from(tables.orders)
    .where(gte(tables.orders.createdAt, thirtyDaysAgo))
    .groupBy(tables.orders.source);

  const totalOrders = await db
    .select({ count: sql<number>`count(*)` })
    .from(tables.orders)
    .get();

  const repeatCustomers = await db
    .select({ count: sql<number>`count(*)` })
    .from(tables.customers)
    .where(eq(tables.customers.isRepeat, true))
    .get();

  const customerCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(tables.customers)
    .get();

  const repeatRate =
    customerCount?.count && customerCount.count > 0
      ? Math.round(((repeatCustomers?.count ?? 0) / customerCount.count) * 100)
      : 0;

  return {
    dailyVolume,
    sourcePerformance,
    repeatCustomerRate: repeatRate,
    deliverySuccessRate:
      totalOrders?.count && totalOrders.count > 0
        ? Math.round(
            ((sourcePerformance.reduce((s, r) => s + r.delivered, 0) || 0) /
              totalOrders.count) *
              100
          )
        : 0,
  };
});
