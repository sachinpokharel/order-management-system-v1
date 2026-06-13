<script setup lang="ts">
import type { OrderWithRelations } from '~/composables/useOrders';

type OrderDetail = OrderWithRelations & {
  shipments?: { shippingCharge?: number | null }[];
};

definePageMeta({
  alias: ['/orders/edit/:id'],
});

const route = useRoute();
const id = route.params.id as string;

const { data: order, pending, refresh, error } = await useFetch<OrderDetail>(
  () => `/api/orders/${id}`
);

onMounted(() => {
  refresh();
});
</script>

<template>
  <div v-if="pending" class="text-gray-500">Loading...</div>
  <div v-else-if="error || !order" class="rounded-lg border border-gray-200 bg-white p-6 text-center">
    <p class="text-gray-600">Order not found.</p>
    <NuxtLink to="/orders" class="mt-3 inline-block text-sm text-primary-600 hover:underline">
      ← Back to orders
    </NuxtLink>
  </div>
  <OrderFormWizard
    v-else
    :key="order.id"
    mode="edit"
    :order="order"
  />
</template>
