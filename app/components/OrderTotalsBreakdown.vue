<script setup lang="ts">
import { deliveryTypeLabel, getOrderTotalAmount } from '~/composables/useOrders';

const props = defineProps<{
  productsSubtotal: number;
  deliveryType: string;
  deliveryCharge: number | null;
  deliveryChargeLoading?: boolean;
  deliveryChargeError?: string;
  /** Sent to NCM as cod_charge — flexible if customer paid advance */
  codAmount?: number;
}>();

const ncmCod = computed(() =>
  props.codAmount ??
  getOrderTotalAmount(props.productsSubtotal, props.deliveryCharge)
);

const totalAmount = computed(() =>
  getOrderTotalAmount(props.productsSubtotal, props.deliveryCharge)
);

const advanceReceived = computed(() => {
  if (props.deliveryChargeLoading) return 0;
  const advance = totalAmount.value - ncmCod.value;
  return advance > 0 ? Math.round(advance * 100) / 100 : 0;
});
</script>

<template>
  <div class="space-y-1.5 text-xs sm:space-y-2 sm:text-sm">
    <div class="flex justify-between">
      <span class="text-gray-600">Products subtotal</span>
      <span class="font-medium">Rs. {{ productsSubtotal.toFixed(2) }}</span>
    </div>
    <div class="flex justify-between">
      <span class="text-gray-600">
        Delivery charge
        <span class="text-xs text-gray-400">({{ deliveryTypeLabel(deliveryType) }})</span>
      </span>
      <span v-if="deliveryChargeLoading" class="text-gray-400">Calculating…</span>
      <span v-else-if="deliveryCharge != null" class="font-medium">
        Rs. {{ deliveryCharge.toFixed(2) }}
      </span>
      <span v-else class="text-gray-400">—</span>
    </div>
    <p v-if="deliveryChargeError" class="text-xs text-amber-600">{{ deliveryChargeError }}</p>

    <div class="flex justify-between border-t pt-2 font-semibold text-gray-900">
      <span>Total amount</span>
      <span v-if="deliveryChargeLoading" class="text-gray-400">Calculating…</span>
      <span v-else>Rs. {{ totalAmount.toFixed(2) }}</span>
    </div>

    <div v-if="advanceReceived > 0" class="flex justify-between text-amber-700">
      <span>Advance received (products)</span>
      <span class="font-medium">Rs. {{ advanceReceived.toFixed(2) }}</span>
    </div>

    <div class="flex justify-between border-t pt-2 font-semibold text-primary-700">
      <span>
        Product COD amount
        <span class="mt-0.5 block text-xs font-normal text-gray-500">
          Sent to NCM as COD
        </span>
      </span>
      <span>Rs. {{ ncmCod.toFixed(2) }}</span>
    </div>
  </div>
</template>
