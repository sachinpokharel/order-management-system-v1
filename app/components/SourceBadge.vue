<script setup lang="ts">
import { sourceLabel } from '~/composables/useOrders';

defineProps<{ source: string }>();
</script>

<template>
  <span class="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
    {{ sourceLabel(source) }}
  </span>
</template>
