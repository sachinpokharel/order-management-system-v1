import { eq } from 'drizzle-orm';
import { customers } from '../../database/schema';
import { lookupNcmCustomerInsight } from '../../utils/ncm.customer';

function normalizePhone(phone: string): string {
  return phone.replace(/\s+/g, '').trim();
}

export default defineEventHandler(async (event) => {
  const db = useDB();
  const phone = normalizePhone((getQuery(event).phone as string) || '');

  if (!phone) {
    throw createError({ statusCode: 400, message: 'Phone is required' });
  }

  const [existing, ncm] = await Promise.all([
    db.select().from(customers).where(eq(customers.phone, phone)).get(),
    lookupNcmCustomerInsight(phone),
  ]);

  return {
    exists: !!existing,
    customer: existing || null,
    ncm,
  };
});
