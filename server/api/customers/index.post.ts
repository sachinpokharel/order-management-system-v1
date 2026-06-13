import { eq } from 'drizzle-orm';
import { customers } from '../../database/schema';
import { generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity-log';

function normalizePhone(phone: string): string {
  return phone.replace(/\s+/g, '').trim();
}

export default defineEventHandler(async (event) => {
  const db = useDB();
  const body = await readBody(event);

  if (!body.name?.trim() || !body.phone?.trim() || !body.address?.trim() || !body.city?.trim()) {
    throw createError({
      statusCode: 400,
      message: 'Name, phone, address, and city are required',
    });
  }

  const phone = normalizePhone(body.phone);

  const existing = await db
    .select()
    .from(customers)
    .where(eq(customers.phone, phone))
    .get();

  if (existing) {
    throw createError({
      statusCode: 409,
      message: 'A customer with this phone number already exists',
      data: { existingId: existing.id },
    });
  }

  const id = generateId('cust');
  const customer = {
    id,
    name: body.name.trim(),
    phone,
    alternatePhone: body.alternatePhone ? normalizePhone(body.alternatePhone) : null,
    address: body.address.trim(),
    city: body.city.trim(),
    district: body.district?.trim() || null,
    isRepeat: Boolean(body.isRepeat),
    codRiskScore: Number.isFinite(body.codRiskScore) ? body.codRiskScore : 0,
    failedDeliveryCount: Number.isFinite(body.failedDeliveryCount)
      ? body.failedDeliveryCount
      : 0,
  };

  await db.insert(customers).values(customer);

  await logActivity(event, {
    action: 'create',
    entityType: 'customer',
    entityId: id,
    entityName: customer.name,
  });

  return customer;
});
