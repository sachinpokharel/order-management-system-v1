import { lookupNcmCustomerInsight } from '../../utils/ncm.customer';

export default defineEventHandler(async (event) => {
  const phone = (getQuery(event).phone as string) || '';

  if (!phone.trim()) {
    throw createError({ statusCode: 400, message: 'Phone is required' });
  }

  return lookupNcmCustomerInsight(phone);
});
