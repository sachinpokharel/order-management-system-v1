<script setup lang="ts">
const route = useRoute();
const router = useRouter();
const { user, isAdmin, logout } = useAuth();
const { isOpen, close } = useSidebar();

const navigation = [
  { name: 'Dashboard', href: '/', icon: 'lucide:layout-dashboard' },
  { name: 'Orders', href: '/orders', icon: 'lucide:shopping-bag' },
  { name: 'Customers', href: '/customers', icon: 'lucide:users' },
  { name: 'Tracking', href: '/tracking', icon: 'lucide:map-pin' },
  { name: 'COD', href: '/cod', icon: 'lucide:banknote' },
  { name: 'Analytics', href: '/analytics', icon: 'lucide:bar-chart-3' },
];

const secondaryNavigation = computed(() => {
  const items = [
    { name: 'Settings', href: '/settings', icon: 'lucide:settings' },
  ];

  if (isAdmin.value) {
    items.unshift({ name: 'Users', href: '/users', icon: 'lucide:user-cog' });
  }

  return items;
});

const inventoryNav = [
  { name: 'Products', href: '/products', icon: 'lucide:package' },
  { name: 'Categories', href: '/categories', icon: 'lucide:folder-tree' },
  { name: 'Suppliers', href: '/suppliers', icon: 'lucide:truck' },
  { name: 'Movements', href: '/movements', icon: 'lucide:arrow-left-right' },
];

const showInventory = ref(false);

function isActive(href: string): boolean {
  if (href === '/') return route.path === '/';
  return route.path.startsWith(href);
}

async function handleLogout() {
  close();
  await logout();
  await router.push('/auth/login');
}

watch(
  () => route.path,
  () => close()
);
</script>

<template>
  <Transition
    enter-active-class="transition-opacity duration-300"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition-opacity duration-200"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <button
      v-if="isOpen"
      type="button"
      class="fixed inset-0 z-40 bg-black/50 lg:hidden"
      aria-label="Close menu"
      @click="close"
    />
  </Transition>

  <aside
    class="fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col border-r border-gray-200 bg-white shadow-xl transition-transform duration-300 ease-in-out lg:static lg:z-auto lg:w-64 lg:shrink-0 lg:translate-x-0 lg:shadow-none"
    :class="isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'"
    aria-label="Main navigation"
  >
    <div class="flex h-16 items-center justify-between gap-3 border-b border-gray-100 px-4 lg:px-6">
      <div class="flex min-w-0 items-center gap-3">
        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-white shadow-sm">
          <Icon name="lucide:package-check" class="h-5 w-5" />
        </div>
        <div class="flex min-w-0 flex-col">
          <span class="text-sm font-bold tracking-tight text-gray-900">OMS</span>
          <span class="text-[10px] font-medium uppercase tracking-wider text-gray-500">Order Management</span>
        </div>
      </div>
      <button
        type="button"
        class="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 lg:hidden"
        aria-label="Close menu"
        @click="close"
      >
        <Icon name="lucide:x" class="h-5 w-5" />
      </button>
    </div>

    <nav class="flex flex-1 flex-col gap-1 overflow-y-auto p-4">
      <div class="flex flex-col gap-1">
        <NuxtLink
          v-for="item in navigation"
          :key="item.name"
          :to="item.href"
          class="group flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-all duration-200"
          :class="[
            isActive(item.href)
              ? 'bg-primary-50 text-primary-700'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
          ]"
          @click="close"
        >
          <Icon :name="item.icon" class="h-[18px] w-[18px] shrink-0" />
          <span>{{ item.name }}</span>
        </NuxtLink>
      </div>

      <div class="my-4 h-px bg-gray-100" />

      <div class="flex flex-col gap-1">
        <p class="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">System</p>
        <NuxtLink
          v-for="item in secondaryNavigation"
          :key="item.name"
          :to="item.href"
          class="group flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-all duration-200"
          :class="[
            isActive(item.href)
              ? 'bg-primary-50 text-primary-700'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
          ]"
          @click="close"
        >
          <Icon :name="item.icon" class="h-[18px] w-[18px] shrink-0" />
          <span>{{ item.name }}</span>
        </NuxtLink>
      </div>

      <div class="my-4 h-px bg-gray-100" />

      <button
        type="button"
        class="flex items-center justify-between rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-wider text-gray-400 hover:bg-gray-50"
        @click="showInventory = !showInventory"
      >
        <span>Inventory (Phase 2)</span>
        <Icon :name="showInventory ? 'lucide:chevron-up' : 'lucide:chevron-down'" class="h-4 w-4" />
      </button>
      <div v-if="showInventory" class="flex flex-col gap-1">
        <NuxtLink
          v-for="item in inventoryNav"
          :key="item.name"
          :to="item.href"
          class="group flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-gray-500 hover:bg-gray-50"
          @click="close"
        >
          <Icon :name="item.icon" class="h-4 w-4 shrink-0" />
          <span>{{ item.name }}</span>
        </NuxtLink>
      </div>

      <div class="flex-1" />

      <div class="mt-4 rounded-xl border border-gray-100 bg-gray-50/50 p-3">
        <div class="flex items-center gap-3">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gray-100 bg-white shadow-sm">
            <Icon name="lucide:user" class="h-4 w-4 text-gray-600" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-gray-900">{{ user?.name || 'User' }}</p>
            <p class="truncate text-xs text-gray-500">{{ user?.email }}</p>
          </div>
          <button
            type="button"
            class="shrink-0 text-gray-400 hover:text-gray-600"
            title="Sign out"
            @click="handleLogout"
          >
            <Icon name="lucide:log-out" class="h-4 w-4" />
          </button>
        </div>
      </div>
    </nav>
  </aside>
</template>
