import { eq, isNotNull, asc } from 'drizzle-orm';
import { orders, users } from '../../database/schema';

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event);

  if (!session.user) {
    throw createError({ statusCode: 401, message: 'Not authenticated' });
  }

  const db = useDB();

  const creators = await db
    .selectDistinct({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .innerJoin(orders, eq(orders.createdBy, users.id))
    .where(isNotNull(orders.createdBy))
    .orderBy(asc(users.name));

  return creators;
});
