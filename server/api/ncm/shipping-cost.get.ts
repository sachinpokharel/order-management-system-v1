import { getCached, CACHE_TTL } from '../../utils/cache';
import { getShippingCost } from '../../utils/ncm.client';
import { orderDeliveryTypes } from '../../database/schema';

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const destination = String(query.destination || '').trim();
  const deliveryType = orderDeliveryTypes.includes(query.deliveryType as any)
    ? (query.deliveryType as string)
    : 'Door2Door';

  if (!destination) {
    throw createError({ statusCode: 400, message: 'destination is required' });
  }

  const result = await getCached(
    `ncm:v1:shipping:${destination}:${deliveryType}`,
    () => getShippingCost(destination, deliveryType),
    CACHE_TTL.shipping
  );

  return {
    destination,
    deliveryType,
    charge: result.charge,
    unavailable: result.unavailable ?? result.charge == null,
  };
});
