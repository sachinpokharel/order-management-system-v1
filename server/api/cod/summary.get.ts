import { eq, sql } from 'drizzle-orm';

export default defineEventHandler(async () => {
  const db = useDB();

  const pending = await db
    .select({ total: sql<number>`COALESCE(SUM(cod_amount), 0)` })
    .from(tables.orders)
    .where(eq(tables.orders.codStatus, 'pending'))
    .get();

  const received = await db
    .select({ total: sql<number>`COALESCE(SUM(cod_amount), 0)` })
    .from(tables.orders)
    .where(eq(tables.orders.codStatus, 'received'))
    .get();

  const reconciled = await db
    .select({ total: sql<number>`COALESCE(SUM(cod_amount), 0)` })
    .from(tables.orders)
    .where(eq(tables.orders.codStatus, 'reconciled'))
    .get();

  const counts = await db
    .select({
      codStatus: tables.orders.codStatus,
      count: sql<number>`count(*)`,
    })
    .from(tables.orders)
    .groupBy(tables.orders.codStatus);

  return {
    pending: pending?.total ?? 0,
    received: received?.total ?? 0,
    reconciled: reconciled?.total ?? 0,
    counts,
  };
});
