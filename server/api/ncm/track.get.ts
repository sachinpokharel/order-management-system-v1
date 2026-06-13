import { syncOrderFromNcm } from '../../utils/ncm.service';
import { trackNcmOrder } from '../../utils/ncm.client';
import { parseNcmOrderStatusResponse } from '../../utils/ncm.mapping';

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const trackingId = query.trackingId as string | undefined;
  const orderId = query.orderId as string | undefined;

  if (orderId) {
    return syncOrderFromNcm(orderId, trackingId);
  }

  const ncmOrderId = trackingId?.trim();
  if (!ncmOrderId) {
    throw createError({
      statusCode: 400,
      message: 'trackingId (NCM order ID) or orderId is required',
    });
  }

  const response = await trackNcmOrder(ncmOrderId);
  return parseNcmOrderStatusResponse(response);
});
