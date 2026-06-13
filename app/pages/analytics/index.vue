<script setup lang="ts">
const { data: analytics, pending } = await useFetch('/api/analytics');
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-900 mb-2">Analytics</h1>
    <p class="text-sm text-gray-500 mb-6">Order volume, delivery success, and source performance</p>

    <div v-if="pending">Loading...</div>
    <div v-else class="space-y-6">
      <div class="grid gap-4 md:grid-cols-2">
        <UiStatCard title="Delivery Success Rate" :value="`${analytics?.deliverySuccessRate || 0}%`" icon="lucide:truck" />
        <UiStatCard title="Repeat Customer Rate" :value="`${analytics?.repeatCustomerRate || 0}%`" icon="lucide:users" />
      </div>

      <div class="rounded-lg border border-gray-200 bg-white p-4">
        <h2 class="font-semibold mb-4">Source Performance (30 days)</h2>
        <table class="min-w-full text-sm">
          <thead>
            <tr class="text-left text-gray-500 border-b">
              <th class="pb-2">Source</th>
              <th class="pb-2">Orders</th>
              <th class="pb-2">Delivered</th>
              <th class="pb-2">Failed</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in analytics?.sourcePerformance" :key="row.source" class="border-b border-gray-100">
              <td class="py-2 capitalize">{{ row.source }}</td>
              <td>{{ row.count }}</td>
              <td class="text-green-600">{{ row.delivered }}</td>
              <td class="text-red-600">{{ row.failed }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="rounded-lg border border-gray-200 bg-white p-4">
        <h2 class="font-semibold mb-4">Daily Order Volume</h2>
        <div class="space-y-1 max-h-64 overflow-y-auto">
          <div v-for="day in analytics?.dailyVolume" :key="day.date" class="flex justify-between text-sm py-1">
            <span class="text-gray-600">{{ day.date }}</span>
            <span>{{ day.count }} orders · Rs. {{ day.revenue?.toLocaleString() }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
