import { eq, sql } from 'drizzle-orm';
import { generateId } from '../../utils/id';

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event);
  const body = await readBody(event);
  const db = useDB();

  const settlementDate =
    body.settlementDate || new Date().toISOString().slice(0, 10);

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

  const id = generateId('cod');
  await db.insert(tables.codSettlements).values({
    id,
    settlementDate,
    totalPending: pending?.total ?? 0,
    totalReceived: received?.total ?? 0,
    totalReconciled: received?.total ?? 0,
    reconciledBy: session.user?.id || null,
    reconciledAt: new Date(),
    notes: body.notes || null,
  });

  await db
    .update(tables.orders)
    .set({ codStatus: 'reconciled', updatedAt: new Date() })
    .where(eq(tables.orders.codStatus, 'received'));

  return { success: true, id };
});
