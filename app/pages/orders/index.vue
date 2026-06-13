<script setup lang="ts">
import type { OrderWithRelations } from '~/composables/useOrders';
import { ORDER_STATUSES, ORDER_SOURCES } from '~/composables/useOrders';

const router = useRouter();const statusFilter = ref('');
const sourceFilter = ref('');
const userFilter = ref('');
const search = ref('');

const query = computed(() => ({
  ...(statusFilter.value && { status: statusFilter.value }),
  ...(sourceFilter.value && { source: sourceFilter.value }),
  ...(userFilter.value && { createdBy: userFilter.value }),
  ...(search.value && { search: search.value }),
}));

const { data: orders, pending, refresh } = await useFetch<OrderWithRelations[]>(
  '/api/orders',
  { query }
);

const { data: creators } = await useFetch<
  { id: string; name: string; email: string }[]
>('/api/orders/creators');

onMounted(() => {
  refresh();
});
</script>

<template>
  <div>
    <div class="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-xl font-bold text-gray-900 sm:text-2xl">Orders</h1>
        <p class="text-xs text-gray-500 sm:text-sm">Manage order lifecycle from creation to delivery</p>
      </div>
      <UiButton @click="router.push('/orders/new')">
        <Icon name="lucide:plus" class="mr-2 h-4 w-4" />
        New Order
      </UiButton>
    </div>

    <div class="mb-4 flex flex-wrap gap-3">
      <UiInput v-model="search" placeholder="Search order #, NCM ID, phone..." class="max-w-xs" icon="lucide:search" />
      <select v-model="statusFilter" class="rounded-md border border-gray-300 px-3 py-2 text-sm" @change="() => refresh()">
        <option value="">All statuses</option>
        <option v-for="s in ORDER_STATUSES" :key="s" :value="s">{{ s.replace('_', ' ') }}</option>
      </select>
      <select v-model="sourceFilter" class="rounded-md border border-gray-300 px-3 py-2 text-sm" @change="() => refresh()">
        <option value="">All sources</option>
        <option v-for="s in ORDER_SOURCES" :key="s" :value="s">{{ s }}</option>
      </select>
      <select v-model="userFilter" class="rounded-md border border-gray-300 px-3 py-2 text-sm min-w-[10rem]" @change="() => refresh()">
        <option value="">All users</option>
        <option v-for="user in creators" :key="user.id" :value="user.id">
          {{ user.name }}
        </option>
      </select>
    </div>

    <div v-if="pending" class="text-gray-500">Loading...</div>
    <div v-else class="overflow-x-auto bg-white">
      <table class="min-w-full text-xs sm:text-sm">
        <thead class="bg-gray-50">
          <tr>
            <th class="w-10 px-2 py-2 text-left text-[10px] font-medium uppercase text-gray-500 sm:px-4 sm:py-3 sm:text-xs">SN</th>
            <th class="px-2 py-2 text-left text-[10px] font-medium uppercase text-gray-500 sm:px-4 sm:py-3 sm:text-xs">Customer</th>
            <th class="px-2 py-2 text-left text-[10px] font-medium uppercase text-gray-500 sm:px-4 sm:py-3 sm:text-xs">Status</th>
            <th class="px-2 py-2 text-left text-[10px] font-medium uppercase text-gray-500 sm:px-4 sm:py-3 sm:text-xs">NCM Order ID</th>
            <th class="px-2 py-2 text-left text-[10px] font-medium uppercase text-gray-500 sm:px-4 sm:py-3 sm:text-xs">Total</th>
            <th class="px-2 py-2 text-left text-[10px] font-medium uppercase text-gray-500 sm:px-4 sm:py-3 sm:text-xs">NCM COD</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(order, index) in orders"
            :key="order.id"
            class="cursor-pointer hover:bg-gray-50"
            @click="router.push(`/orders/${order.id}`)"
          >
            <td class="px-2 py-2 text-xs text-gray-500 sm:px-4 sm:py-3 sm:text-sm">{{ index + 1 }}</td>
            <td class="px-2 py-2 text-xs text-gray-600 sm:px-4 sm:py-3 sm:text-sm">{{ order.customer?.name }} ({{ order.customer?.phone }})</td>
            <td class="px-2 py-2 sm:px-4 sm:py-3"><OrderStatusBadge :status="order.status" /></td>
            <td class="px-2 py-2 font-mono text-xs text-gray-600 sm:px-4 sm:py-3 sm:text-sm">
              {{ order.ncmOrderId || order.trackingId || '—' }}
            </td>
            <td class="px-2 py-2 text-xs text-gray-600 sm:px-4 sm:py-3 sm:text-sm">
              Rs. {{ (order.grandTotal ?? order.totalAmount).toFixed(2) }}
            </td>
            <td class="px-2 py-2 text-xs text-gray-600 sm:px-4 sm:py-3 sm:text-sm">
              Rs. {{ order.codAmount.toFixed(2) }}
            </td>
          </tr>
        </tbody>
      </table>
      <UiEmptyState v-if="!orders?.length" title="No orders" description="Create your first order" />
    </div>
  </div>
</template>
