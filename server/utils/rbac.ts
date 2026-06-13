import type { UserRole } from '../database/schema';

export const ROLES = {
  ADMIN: 'admin',
  ORDER_MANAGER: 'order_manager',
  SUPPORT_STAFF: 'support_staff',
  ACCOUNTANT: 'accountant',
  DELIVERY_COORDINATOR: 'delivery_coordinator',
} as const;

export function normalizeRole(role: string): UserRole | string {
  if (role === 'member') return ROLES.ORDER_MANAGER;
  if (role === 'viewer') return ROLES.SUPPORT_STAFF;
  return role;
}

export function hasRole(role: string, allowed: string[]): boolean {
  return allowed.includes(normalizeRole(role) as string);
}

export function requireRole(event: any, allowed: string[]) {
  const session = event.context.user;
  if (!session?.role || !hasRole(session.role, allowed)) {
    throw createError({
      statusCode: 403,
      message: 'You do not have permission to perform this action',
    });
  }
}

export function canWriteOrders(role: string): boolean {
  return hasRole(role, [ROLES.ADMIN, ROLES.ORDER_MANAGER]);
}

export function canWriteCustomers(role: string): boolean {
  return hasRole(role, [ROLES.ADMIN, ROLES.ORDER_MANAGER]);
}

export function canWriteCod(role: string): boolean {
  return hasRole(role, [ROLES.ADMIN, ROLES.ACCOUNTANT]);
}

export function canWriteNcm(role: string): boolean {
  return hasRole(role, [ROLES.ADMIN, ROLES.DELIVERY_COORDINATOR]);
}

export function isReadOnlyRole(role: string): boolean {
  return hasRole(role, [ROLES.SUPPORT_STAFF, ROLES.ACCOUNTANT]);
}
