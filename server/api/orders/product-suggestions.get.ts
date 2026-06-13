import { desc, eq, sql } from 'drizzle-orm';

export interface ProductSuggestion {
  name: string;
  unitPrice: number;
}

export default defineEventHandler(async (): Promise<ProductSuggestion[]> => {
  const db = useDB();

  const frequentOrderNames = await db
    .select({
      name: tables.orderItems.productName,
      count: sql<number>`count(*)`.as('count'),
    })
    .from(tables.orderItems)
    .groupBy(tables.orderItems.productName)
    .orderBy(desc(sql`count(*)`))
    .limit(20);

  const recentOrderItems = await db
    .select({
      name: tables.orderItems.productName,
      unitPrice: tables.orderItems.unitPrice,
      createdAt: tables.orders.createdAt,
    })
    .from(tables.orderItems)
    .innerJoin(tables.orders, eq(tables.orderItems.orderId, tables.orders.id))
    .orderBy(desc(tables.orders.createdAt))
    .limit(500);

  const latestPriceByName = new Map<string, number>();
  for (const row of recentOrderItems) {
    const key = row.name?.trim().toLowerCase();
    if (!key || latestPriceByName.has(key)) continue;
    latestPriceByName.set(key, row.unitPrice ?? 0);
  }

  const catalogProducts = await db
    .select({
      name: tables.products.name,
      sellingPrice: tables.products.sellingPrice,
    })
    .from(tables.products)
    .orderBy(desc(tables.products.createdAt))
    .limit(20);

  const seen = new Set<string>();
  const suggestions: ProductSuggestion[] = [];

  for (const row of frequentOrderNames) {
    const name = row.name?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    suggestions.push({
      name,
      unitPrice: latestPriceByName.get(key) ?? 0,
    });
  }

  for (const row of catalogProducts) {
    const name = row.name?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    suggestions.push({
      name,
      unitPrice: row.sellingPrice ?? 0,
    });
  }

  return suggestions.slice(0, 24);
});
