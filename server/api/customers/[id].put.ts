import { eq } from 'drizzle-orm';
import { customers } from '../../database/schema';
import { logActivity } from '../../utils/activity-log';
import { assertValidNepalMobile, normalizePhone } from '../../utils/phone';

export default defineEventHandler(async (event) => {
  const db = useDB();
  const id = getRouterParam(event, 'id');
  const body = await readBody(event);

  if (!id) {
    throw createError({ statusCode: 400, message: 'Customer ID is required' });
  }

  const existing = await db
    .select()
    .from(customers)
    .where(eq(customers.id, id))
    .get();

  if (!existing) {
    throw createError({ statusCode: 404, message: 'Customer not found' });
  }

  if (body.phone && normalizePhone(body.phone) !== existing.phone) {
    const duplicate = await db
      .select()
      .from(customers)
      .where(eq(customers.phone, normalizePhone(body.phone)))
      .get();

    if (duplicate) {
      throw createError({
        statusCode: 409,
        message: 'A customer with this phone number already exists',
      });
    }
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (body.name !== undefined) updateData.name = body.name.trim();
  if (body.phone !== undefined) updateData.phone = assertValidNepalMobile(body.phone);
  if (body.alternatePhone !== undefined) {
    updateData.alternatePhone = body.alternatePhone
      ? assertValidNepalMobile(body.alternatePhone, 'Alternate phone')
      : null;
  }
  if (body.address !== undefined) updateData.address = body.address.trim();
  if (body.city !== undefined) updateData.city = body.city.trim();
  if (body.district !== undefined) {
    updateData.district = body.district?.trim() || null;
  }

  if (Object.keys(updateData).length === 1) {
    throw createError({ statusCode: 400, message: 'No valid fields to update' });
  }

  await db.update(customers).set(updateData).where(eq(customers.id, id));

  await logActivity(event, {
    action: 'update',
    entityType: 'customer',
    entityId: id,
    entityName: (updateData.name as string) || existing.name,
  });

  return db.select().from(customers).where(eq(customers.id, id)).get();
});
