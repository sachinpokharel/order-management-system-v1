<script setup lang="ts">
import { getCodToCollect, getOrderTotalAmount } from '~/composables/useOrders';

const props = defineProps<{
  open: boolean;
  customerName: string;
  deliveryType: string;
  branch: string;
  deliveryCharge: number | null;
  productsSubtotal: number;
  codAmount: number;
  trackingId: string;
}>();

const totalAmount = computed(() =>
  getOrderTotalAmount(props.productsSubtotal, props.deliveryCharge)
);

const ncmCodAmount = computed(() => getCodToCollect(props.codAmount));

const branchWithCharge = computed(() => {
  if (props.deliveryCharge != null && props.deliveryCharge > 0) {
    return `${props.branch} · Rs. ${props.deliveryCharge.toFixed(2)} delivery`;
  }
  return props.branch;
});

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const toast = useToast();
const copied = ref(false);

async function copyTrackingId() {
  if (!props.trackingId) return;
  try {
    await navigator.clipboard.writeText(props.trackingId);
    copied.value = true;
    toast.success('Tracking ID copied');
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    toast.error('Could not copy tracking ID');
  }
}
</script>

<template>
  <UiModal
    :open="open"
    title="Order dispatched"
    description="Shipment created successfully with Nepal Can Move"
    size="md"
    @update:open="emit('update:open', $event)"
  >
    <div class="space-y-4">
      <dl class="grid gap-3 text-sm">
        <div class="flex justify-between gap-4">
          <dt class="text-gray-500">Name</dt>
          <dd class="font-medium text-gray-900 text-right">{{ customerName }}</dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt class="text-gray-500">Delivery type</dt>
          <dd class="font-medium text-gray-900 text-right">{{ deliveryType }}</dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt class="text-gray-500">Branch</dt>
          <dd class="font-medium text-gray-900 text-right">{{ branchWithCharge }}</dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt class="text-gray-500">Total amount</dt>
          <dd class="font-medium text-gray-900 text-right">Rs. {{ totalAmount.toFixed(2) }}</dd>
        </div>
        <div class="flex justify-between gap-4 rounded-lg border border-primary-200 bg-primary-50 px-3 py-2">
          <dt class="text-primary-700">
            Product COD amount
            <span class="mt-0.5 block text-xs font-normal text-primary-600">Sent to NCM as COD</span>
          </dt>
          <dd class="font-bold text-primary-900 text-right">Rs. {{ ncmCodAmount.toFixed(2) }}</dd>
        </div>
      </dl>

      <div class="rounded-lg border-2 border-primary-200 bg-primary-50 p-4">
        <p class="text-xs font-semibold uppercase tracking-wide text-primary-700">
          NCM Tracking ID
        </p>
        <div class="mt-2 flex items-center justify-between gap-3">
          <p class="text-lg font-bold font-mono text-primary-900 break-all sm:text-2xl">
            {{ trackingId }}
          </p>
          <button
            type="button"
            class="shrink-0 rounded-md border border-primary-200 bg-white px-3 py-1.5 text-xs font-medium text-primary-700 hover:bg-primary-100"
            @click="copyTrackingId"
          >
            {{ copied ? 'Copied' : 'Copy' }}
          </button>
        </div>
      </div>
    </div>

    <template #footer>
      <UiButton @click="emit('update:open', false)">Done</UiButton>
    </template>
  </UiModal>
</template>
