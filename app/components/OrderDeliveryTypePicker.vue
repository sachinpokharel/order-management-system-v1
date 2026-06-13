<script setup lang="ts">
import {
  ORDER_DELIVERY_TYPES,
  deliveryTypeDescription,
  deliveryTypeLabel,
} from '~/composables/useOrders';

const model = defineModel<string>({ required: true });

const props = withDefaults(
  defineProps<{
    disabled?: boolean;
  }>(),
  { disabled: false }
);
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2" :class="props.disabled ? 'pointer-events-none opacity-60' : ''">
    <button
      v-for="type in ORDER_DELIVERY_TYPES"
      :key="type"
      type="button"
      class="rounded-lg border p-4 text-left transition-colors"
      :class="
        model === type
          ? 'border-primary-500 bg-primary-50 ring-1 ring-primary-500'
          : 'border-gray-200 bg-white hover:border-gray-300'
      "
      @click="model = type"
    >
      <div class="flex items-start gap-3">
        <div
          class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
          :class="model === type ? 'border-primary-500 bg-primary-500' : 'border-gray-300'"
        >
          <div v-if="model === type" class="h-2 w-2 rounded-full bg-white" />
        </div>
        <div>
          <p class="font-medium text-gray-900">{{ deliveryTypeLabel(type) }}</p>
          <p class="mt-1 text-sm text-gray-500">{{ deliveryTypeDescription(type) }}</p>
        </div>
      </div>
    </button>
  </div>
</template>
