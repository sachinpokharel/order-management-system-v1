import { generateId } from './id';

export async function logActivity(
  event: any,
  data: {
    action: string;
    entityType: string;
    entityId: string;
    entityName?: string;
    metadata?: Record<string, unknown>;
  }
) {
  const session = await getUserSession(event);
  const headers = getHeaders(event);
  const db = useDB();

  await db.insert(tables.activityLogs).values({
    id: generateId('act'),
    userId: session.user?.id || null,
    action: data.action,
    entityType: data.entityType,
    entityId: data.entityId,
    entityName: data.entityName || null,
    metadata: data.metadata || null,
    ipAddress:
      (headers['x-forwarded-for'] as string) ||
      (headers['x-real-ip'] as string) ||
      null,
    userAgent: (headers['user-agent'] as string) || null,
  });
}
