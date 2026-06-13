<script setup lang="ts">
import { statusColor } from '~/composables/useOrders';

defineProps<{ status: string }>();

const labels: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  packed: 'Packed',
  dispatched: 'Dispatched',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled',
};
</script>

<template>
  <span
    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize"
    :class="statusColor(status)"
  >
    {{ labels[status] || status }}
  </span>
</template>
