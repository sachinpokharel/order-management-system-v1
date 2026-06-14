import { eq } from 'drizzle-orm';
import { customers } from '../../database/schema';
import { countLocalFailedDeliveries } from '../../utils/customer-risk';
import { lookupNcmCustomerInsight } from '../../utils/ncm.customer';
import {
  countCustomerOrders,
  computeIsRepeatCustomer,
  getCustomerOrderDates,
} from '../../utils/orders';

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

  const [ncmInsight, localFailedDeliveries, orderCount, orderDates] =
    await Promise.all([
      lookupNcmCustomerInsight(customer.phone, { fresh: true }),
      countLocalFailedDeliveries(db, id),
      countCustomerOrders(db, id),
      getCustomerOrderDates(db, id),
    ]);

  const isRepeat = computeIsRepeatCustomer(orderDates);

  await db
    .update(customers)
    .set({
      codRiskScore: ncmInsight.available
        ? ncmInsight.codRiskScore
        : customer.codRiskScore,
      failedDeliveryCount: localFailedDeliveries,
      isRepeat,
      updatedAt: new Date(),
    })
    .where(eq(customers.id, id));

  return {
    ...customer,
    codRiskScore: ncmInsight.available
      ? ncmInsight.codRiskScore
      : customer.codRiskScore,
    failedDeliveryCount: localFailedDeliveries,
    isRepeat,
    orderCount,
    ncmRating:
      ncmInsight.available && ncmInsight.found
        ? {
            totalOrders: ncmInsight.totalOrders,
            totalDelivered: ncmInsight.totalDelivered,
            totalReturned: ncmInsight.totalReturned,
            returnRate: ncmInsight.returnRate,
            codRiskScore: ncmInsight.codRiskScore,
            riskLevel: ncmInsight.riskLevel,
            source: 'ncm' as const,
          }
        : ncmInsight.available
          ? {
              totalOrders: 0,
              totalDelivered: 0,
              totalReturned: 0,
              returnRate: 0,
              codRiskScore: 0,
              riskLevel: ncmInsight.riskLevel,
              source: 'ncm' as const,
            }
          : null,
    localFailedDeliveries,
  };
});
