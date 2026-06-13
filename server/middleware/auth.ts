import { users } from '../database/schema';
import { count } from 'drizzle-orm';
import {
  ROLES,
  hasRole,
  canWriteOrders,
  canWriteCustomers,
  canWriteCod,
  canWriteNcm,
} from '../utils/rbac';

/**
 * Server middleware to protect routes based on authentication and authorization.
 */
export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname;
  const method = getMethod(event);

  if (!path.startsWith('/api/')) {
    return;
  }

  const publicRoutes = [
    '/api/auth/check',
    '/api/auth/login',
    '/api/__migrate',
    '/api/__seed',
    '/api/__clear',
  ];

  if (path.startsWith('/api/_auth/')) {
    return;
  }

  if (path.startsWith('/api/_nuxt_icon/')) {
    return;
  }

  if (publicRoutes.includes(path)) {
    return;
  }

  // NCM webhook is public but token-validated in handler
  if (path === '/api/ncm/webhook') {
    return;
  }

  if (path === '/api/auth/setup') {
    try {
      const db = useDB();
      const [result] = await db.select({ count: count() }).from(users);

      if (result.count > 0) {
        throw createError({
          statusCode: 403,
          message: 'Setup already completed. Registration is disabled.',
        });
      }
    } catch (error: any) {
      if (error.statusCode === 403) {
        throw error;
      }
      console.warn('Users table may not exist yet:', error.message);
    }
    return;
  }

  const session = await getUserSession(event);

  if (!session.user) {
    throw createError({
      statusCode: 401,
      message: 'Authentication required',
    });
  }

  event.context.user = session.user;
  const role = session.user.role;

  // Admin-only routes
  if (path.startsWith('/api/users') && role !== ROLES.ADMIN) {
    throw createError({
      statusCode: 403,
      message: 'Administrator access required',
    });
  }

  // Order mutations
  if (path.startsWith('/api/orders') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    if (path.includes('/dispatch')) {
      if (!canWriteNcm(role) && role !== ROLES.ADMIN) {
        throw createError({
          statusCode: 403,
          message: 'Delivery coordinator access required',
        });
      }
    } else if (path.includes('/cancel')) {
      if (!canWriteOrders(role) && !hasRole(role, [ROLES.SUPPORT_STAFF])) {
        throw createError({
          statusCode: 403,
          message: 'You do not have permission to cancel orders',
        });
      }
    } else if (!canWriteOrders(role)) {
      const isOrderUpdate =
        method === 'PUT' && /^\/api\/orders\/[^/]+$/.test(path);
      if (!(isOrderUpdate && hasRole(role, [ROLES.SUPPORT_STAFF]))) {
        throw createError({
          statusCode: 403,
          message: 'You do not have permission to modify orders',
        });
      }
    }
  }

  // Customer write routes
  if (
    path.startsWith('/api/customers') &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
    !canWriteCustomers(role)
  ) {
    throw createError({
      statusCode: 403,
      message: 'You do not have permission to modify customers',
    });
  }

  // COD write routes
  if (
    path.startsWith('/api/cod') &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
    !canWriteCod(role)
  ) {
    throw createError({
      statusCode: 403,
      message: 'Accountant access required',
    });
  }

  // NCM write routes (except webhook)
  if (
    path.startsWith('/api/ncm') &&
    path !== '/api/ncm/webhook' &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
    !canWriteNcm(role) &&
    role !== ROLES.ADMIN
  ) {
    throw createError({
      statusCode: 403,
      message: 'Delivery coordinator access required',
    });
  }

  // Support staff: read-only writes except order updates
  if (hasRole(role, [ROLES.SUPPORT_STAFF])) {
    const writeMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];
    const supportAllowedWrites =
      path.startsWith('/api/orders') &&
      (method === 'PUT' || path.includes('/cancel'));
    const authLogout = path === '/api/auth/logout';

    if (
      writeMethods.includes(method) &&
      !supportAllowedWrites &&
      !authLogout
    ) {
      throw createError({
        statusCode: 403,
        message: 'Read-only access. You do not have permission to modify data.',
      });
    }
  }

  // Accountant: read-only except COD
  if (hasRole(role, [ROLES.ACCOUNTANT])) {
    const writeMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];
    const codWrite = path.startsWith('/api/cod');
    const authLogout = path === '/api/auth/logout';

    if (writeMethods.includes(method) && !codWrite && !authLogout) {
      throw createError({
        statusCode: 403,
        message: 'Read-only access. You do not have permission to modify data.',
      });
    }
  }
});
