type UserRole =
  | 'admin'
  | 'order_manager'
  | 'support_staff'
  | 'accountant'
  | 'delivery_coordinator'
  | 'member'
  | 'viewer';

interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export function useAuth() {
  const {
    fetch: refreshSession,
    user,
    loggedIn,
    clear: clearSession,
    session,
  } = useUserSession();

  const typedUser = computed(() => user.value as User | null);
  const isAuthenticated = computed(() => loggedIn.value);
  const isAdmin = computed(() => typedUser.value?.role === 'admin');
  const canEdit = computed(
    () =>
      typedUser.value?.role === 'admin' ||
      typedUser.value?.role === 'order_manager' ||
      typedUser.value?.role === 'member'
  );
  const canEditOrders = computed(() => {
    const role = typedUser.value?.role;
    if (!role) return false;
    return (
      role === 'admin' ||
      role === 'order_manager' ||
      role === 'member' ||
      role === 'support_staff'
    );
  });
  const canWriteOrders = computed(() => {
    const role = typedUser.value?.role;
    if (!role) return false;
    return (
      role === 'admin' ||
      role === 'order_manager' ||
      role === 'member'
    );
  });
  const canWriteCustomers = computed(() => {
    const role = typedUser.value?.role;
    if (!role) return false;
    return role === 'admin' || role === 'order_manager' || role === 'member';
  });
  const canManageOrders = computed(
    () =>
      isAdmin.value ||
      typedUser.value?.role === 'order_manager' ||
      typedUser.value?.role === 'delivery_coordinator'
  );
  const canManageCod = computed(
    () => isAdmin.value || typedUser.value?.role === 'accountant'
  );

  async function syncSessionFromResponse(result: { user: User }) {
    session.value = { id: result.user.id, user: result.user };
    await refreshSession();
  }

  async function login(email: string, password: string) {
    const result = await $fetch<{ success: boolean; user: User }>(
      '/api/auth/login',
      { method: 'POST', body: { email, password } }
    );
    await syncSessionFromResponse(result);
    return result;
  }

  async function setup(email: string, password: string, name: string) {
    const result = await $fetch<{ success: boolean; user: User }>(
      '/api/auth/setup',
      { method: 'POST', body: { email, password, name } }
    );
    await syncSessionFromResponse(result);
    return result;
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' });
    await clearSession();
  }

  async function redirectAfterAuth() {
    await refreshSession();

    if (import.meta.client) {
      await navigateTo('/', { replace: true });
      return;
    }

    return navigateTo('/');
  }

  return {
    user: typedUser,
    isAuthenticated,
    isAdmin,
    canEdit,
    canEditOrders,
    canWriteOrders,
    canWriteCustomers,
    canManageOrders,
    canManageCod,
    login,
    setup,
    logout,
    refreshSession,
    redirectAfterAuth,
  };
}
