<script setup lang="ts">
const query = ref('');
const results = ref<any[]>([]);
const pending = ref(false);

async function search() {
  if (!query.value.trim()) return;
  pending.value = true;
  try {
    results.value = await $fetch<any[]>('/api/tracking/search', {
      query: { q: query.value },
    });
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-900 mb-2">Tracking</h1>
    <p class="text-sm text-gray-500 mb-6">Search by tracking ID, order number, or phone</p>

    <div class="flex gap-2 mb-6 max-w-lg">
      <UiInput v-model="query" placeholder="Tracking ID, order #, phone..." icon="lucide:search" class="flex-1" @keyup.enter="search" />
      <UiButton :loading="pending" @click="search">Search</UiButton>
    </div>

    <div v-if="results.length" class="space-y-3">
      <NuxtLink
        v-for="order in results"
        :key="order.id"
        :to="`/orders/${order.id}`"
        class="block rounded-lg border border-gray-200 bg-white p-4 hover:border-primary-300"
      >
        <div class="flex items-center justify-between">
          <div>
            <p class="font-medium">{{ order.orderNumber }}</p>
            <p class="text-sm text-gray-500">{{ order.customer?.name }} · {{ order.trackingId || 'No tracking' }}</p>
          </div>
          <OrderStatusBadge :status="order.status" />
        </div>
      </NuxtLink>
    </div>
  </div>
</template>
