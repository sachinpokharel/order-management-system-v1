import { eq } from 'drizzle-orm';
import { settings } from '~~/server/database/schema';

export default defineEventHandler(async (event) => {
  const db = useDB();
  const body = await readBody(event);

  const [updatedSettings] = await db.update(settings)
    .set({
      businessName: body.businessName,
      currency: body.currency,
      businessBranch: body.businessBranch,
      packageType: body.packageType,
      defaultMargin: body.defaultMargin,
      lowStockAlert: body.lowStockAlert,
      outOfStockAlert: body.outOfStockAlert,
      emailDailyReport: body.emailDailyReport,
      updatedAt: new Date(),
    })
    .where(eq(settings.id, 1))
    .returning();

  return updatedSettings;
});
