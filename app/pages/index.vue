<script setup lang="ts">
const { data: stats, pending, refresh } = await useFetch('/api/dashboard/stats');

onMounted(() => {
  refresh();
});
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight text-gray-900">Operations Dashboard</h1>
      <p class="mt-1 text-sm text-gray-500">Real-time order and delivery overview</p>
    </div>

    <div v-if="pending" class="text-gray-500">Loading...</div>
    <template v-else>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <UiStatCard title="Orders Today" :value="String(stats?.orders?.today ?? 0)" icon="lucide:shopping-bag" href="/orders" />
        <UiStatCard title="Pending" :value="String(stats?.orders?.pending ?? 0)" icon="lucide:clock" href="/orders?status=pending" />
        <UiStatCard title="In Transit" :value="String(stats?.orders?.inTransit ?? 0)" icon="lucide:truck" href="/orders?status=in_transit" />
        <UiStatCard title="Delivered" :value="String(stats?.orders?.delivered ?? 0)" icon="lucide:check-circle" href="/orders?status=delivered" />
      </div>

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <UiStatCard title="COD Pending" :value="`Rs. ${(stats?.cod?.pending ?? 0).toLocaleString()}`" icon="lucide:banknote" href="/cod" />
        <UiStatCard title="COD Received" :value="`Rs. ${(stats?.cod?.received ?? 0).toLocaleString()}`" icon="lucide:wallet" href="/cod" />
        <UiStatCard title="Failed / Returned" :value="String(stats?.orders?.failed ?? 0)" icon="lucide:alert-triangle" href="/orders?status=returned" />
        <UiStatCard title="Revenue Today" :value="`Rs. ${(stats?.revenue?.today ?? 0).toLocaleString()}`" icon="lucide:trending-up" />
      </div>

      <div class="grid gap-6 lg:grid-cols-2">
        <div class="rounded-lg border border-gray-200 bg-white p-4">
          <h2 class="font-semibold text-gray-900 mb-4">Orders by Source (30 days)</h2>
          <div v-if="!stats?.sourceBreakdown?.length" class="text-sm text-gray-500">No data yet</div>
          <div v-else class="space-y-2">
            <div v-for="row in stats.sourceBreakdown" :key="row.source" class="flex justify-between text-sm">
              <span class="capitalize">{{ row.source }}</span>
              <span class="font-medium">{{ row.count }} orders</span>
            </div>
          </div>
        </div>

        <div class="rounded-lg border border-gray-200 bg-white p-4">
          <h2 class="font-semibold text-gray-900 mb-4">Recent Orders</h2>
          <div v-if="!stats?.recentOrders?.length" class="text-sm text-gray-500">No orders yet</div>
          <ul v-else class="divide-y divide-gray-100">
            <li v-for="order in stats.recentOrders" :key="order.id" class="py-2 flex justify-between items-center">
              <NuxtLink :to="`/orders/${order.id}`" class="text-sm font-medium text-primary-600 hover:underline">
                {{ order.orderNumber }}
              </NuxtLink>
              <OrderStatusBadge :status="order.status" />
            </li>
          </ul>
        </div>
      </div>
    </template>
  </div>
</template>
