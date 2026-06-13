import { eq, sql, gte, and } from 'drizzle-orm';

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

export default defineEventHandler(async () => {
  const db = useDB();
  const today = startOfDay();
  const weekAgo = daysAgo(7);
  const monthAgo = daysAgo(30);

  const countByStatus = async (status?: string, since?: Date) => {
    const conditions = [];
    if (status) conditions.push(eq(tables.orders.status, status));
    if (since) conditions.push(gte(tables.orders.createdAt, since));
    const where = conditions.length ? and(...conditions) : undefined;
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(tables.orders)
      .where(where)
      .get();
    return result?.count ?? 0;
  };

  const sumCod = async (codStatus: string) => {
    const result = await db
      .select({ total: sql<number>`COALESCE(SUM(cod_amount), 0)` })
      .from(tables.orders)
      .where(eq(tables.orders.codStatus, codStatus))
      .get();
    return result?.total ?? 0;
  };

  const totalToday = await countByStatus(undefined, today);
  const totalWeek = await countByStatus(undefined, weekAgo);
  const totalMonth = await countByStatus(undefined, monthAgo);
  const pending = await countByStatus('pending');
  const confirmed = await countByStatus('confirmed');
  const packed = await countByStatus('packed');
  const inTransit =
    (await countByStatus('dispatched')) + (await countByStatus('in_transit'));
  const delivered = await countByStatus('delivered');
  const failed =
    (await countByStatus('returned')) + (await countByStatus('cancelled'));

  const revenueResult = await db
    .select({ total: sql<number>`COALESCE(SUM(total_amount), 0)` })
    .from(tables.orders)
    .where(
      and(eq(tables.orders.status, 'delivered'), gte(tables.orders.createdAt, today))
    )
    .get();

  const sourceBreakdown = await db
    .select({
      source: tables.orders.source,
      count: sql<number>`count(*)`,
    })
    .from(tables.orders)
    .where(gte(tables.orders.createdAt, monthAgo))
    .groupBy(tables.orders.source);

  const recentOrders = await db.query.orders.findMany({
    with: { customer: true },
    orderBy: [sql`${tables.orders.createdAt} DESC`],
    limit: 5,
  });

  return {
    orders: {
      today: totalToday,
      week: totalWeek,
      month: totalMonth,
      pending: pending + confirmed + packed,
      inTransit,
      delivered,
      failed,
    },
    cod: {
      pending: await sumCod('pending'),
      received: await sumCod('received'),
      reconciled: await sumCod('reconciled'),
    },
    revenue: {
      today: revenueResult?.total ?? 0,
    },
    sourceBreakdown,
    recentOrders,
  };
});
