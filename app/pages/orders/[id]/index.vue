<script setup lang="ts">
import type { OrderWithRelations } from '~/composables/useOrders';
import { deliveryTypeLabel, isOrderEditable } from '~/composables/useOrders';

type OrderDetail = OrderWithRelations & {
  trackingLogs?: {
    id: string;
    status: string;
    message: string | null;
    source?: string | null;
    eventAt: string | null;
    actor?: { id: string; name: string } | null;
  }[];
  shipments?: {
    id: string;
    trackingId: string | null;
    destinationCity?: string | null;
    shippingCharge?: number | null;
    lastSyncedAt?: string | Date | null;
  }[];
};

const route = useRoute();
const toast = useToast();
const { canManageOrders, canEditOrders } = useAuth();
const id = route.params.id as string;

const { data: order, pending, refresh, error } = await useFetch<OrderDetail>(
  () => `/api/orders/${id}`
);

onMounted(() => {
  refresh();
});
const { confirmOrder, dispatchOrder } = useOrders();
const { track } = useNCM();

const destinationCity = ref('');
const isActing = ref(false);
const dispatchSuccessOpen = ref(false);
const dispatchSummary = ref<{
  customerName: string;
  deliveryType: string;
  branch: string;
  deliveryCharge: number | null;
  productsSubtotal: number;
  codAmount: number;
  trackingId: string;
} | null>(null);

const productsSubtotal = computed(() => order.value?.totalAmount ?? 0);
const storedShippingCharge = computed(
  () =>
    order.value?.shipments?.find(
      (s) => s.shippingCharge != null && s.shippingCharge > 0
    )?.shippingCharge
);

const {
  deliveryCharge,
  deliveryChargeLoading,
  deliveryChargeError,
  fetchDeliveryCharge,
} = useOrderDeliveryCharge({
  destination: computed(() => destinationCity.value || order.value?.customer?.city),
  deliveryType: computed(() => order.value?.deliveryType || 'Door2Door'),
  storedCharge: storedShippingCharge,
});

const shipmentBranch = computed(
  () =>
    order.value?.shipments?.[0]?.destinationCity ||
    destinationCity.value ||
    order.value?.customer?.city ||
    '—'
);

const lastTrackingRefresh = computed(() => {
  const syncedAt = order.value?.shipments?.[0]?.lastSyncedAt;
  return syncedAt ? new Date(syncedAt).toLocaleString() : null;
});

const displayedDeliveryCharge = computed(() => {
  if (deliveryChargeLoading.value) return null;
  return deliveryCharge.value;
});

async function handleConfirm() {
  isActing.value = true;
  try {
    await confirmOrder(id);
    toast.success('Order confirmed');
    await refresh();
  } catch (e: any) {
    toast.error(e.data?.message || 'Failed');
  } finally {
    isActing.value = false;
  }
}

async function handleDispatch() {
  isActing.value = true;
  try {
    const branch =
      destinationCity.value || order.value?.customer?.city || '';
    const charge =
      deliveryCharge.value ??
      order.value?.shipments?.[0]?.shippingCharge ??
      null;
    const result = await dispatchOrder(id, branch);
    dispatchSummary.value = {
      customerName: result.customer?.name || '—',
      deliveryType: deliveryTypeLabel(result.deliveryType || 'Door2Door'),
      branch:
        result.shipments?.[0]?.destinationCity ||
        branch ||
        '—',
      deliveryCharge:
        result.shipments?.[0]?.shippingCharge ??
        charge,
      productsSubtotal: result.totalAmount ?? 0,
      codAmount: result.codAmount ?? 0,
      trackingId: result.ncmOrderId || result.trackingId || '—',
    };
    dispatchSuccessOpen.value = true;
    await refresh();
  } catch (e: any) {
    toast.error(e.data?.message || 'Failed to dispatch');
  } finally {
    isActing.value = false;
  }
}

async function handleRefreshTracking() {
  if (!order.value?.trackingId) return;
  isActing.value = true;
  try {
    await track(order.value.trackingId, id);
    toast.success('Tracking refreshed');
    await refresh();
  } catch (e: any) {
    toast.error(e.data?.message || 'Failed');
  } finally {
    isActing.value = false;
  }
}

watch(order, (o) => {
  if (o?.customer?.city) destinationCity.value = o.customer.city;
}, { immediate: true });
</script>

<template>
  <div v-if="pending">Loading...</div>
  <div v-else-if="error || !order" class="rounded-lg border border-gray-200 bg-white p-6 text-center">
    <p class="text-gray-600">Order not found.</p>
    <NuxtLink to="/orders" class="mt-3 inline-block text-sm text-primary-600 hover:underline">
      ← Back to orders
    </NuxtLink>
  </div>
  <div v-else>
    <div class="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0">
        <NuxtLink to="/orders" class="text-xs text-primary-600 hover:underline sm:text-sm">← Back to orders</NuxtLink>
        <h1 class="mt-2 text-xl font-bold text-gray-900 sm:text-2xl">{{ order.orderNumber }}</h1>
        <div class="mt-2 flex items-center gap-2">
          <OrderStatusBadge :status="order.status" />
          <SourceBadge :source="order.source" />
          <span class="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
            {{ deliveryTypeLabel(order.deliveryType || 'Door2Door') }}
          </span>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <NuxtLink
          v-if="canEditOrders && isOrderEditable(order.status)"
          :to="`/orders/${id}/edit`"
          class="inline-flex h-9 items-center justify-center rounded-md bg-gray-100 px-4 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-200/80"
        >
          Edit
        </NuxtLink>
        <template v-if="canManageOrders">
        <UiButton v-if="order.status === 'pending'" :loading="isActing" @click="handleConfirm">Confirm</UiButton>
        <UiButton
          v-if="['pending', 'confirmed', 'packed'].includes(order.status)"
          :loading="isActing"
          @click="handleDispatch"
        >
          Dispatch
        </UiButton>
        </template>
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-3">
      <div class="lg:col-span-2 space-y-6">
        <div class="rounded-lg border border-gray-200 bg-white p-3 sm:p-4">
          <h2 class="mb-3 text-base font-semibold sm:text-lg">Items</h2>
          <table class="min-w-full text-xs sm:text-sm">
            <thead>
              <tr class="text-left text-gray-500">
                <th class="pb-2">Product</th>
                <th class="pb-2">Qty</th>
                <th class="pb-2">Price</th>
                <th class="pb-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in order.items" :key="item.id">
                <td class="py-1">{{ item.productName }}</td>
                <td>{{ item.quantity }}</td>
                <td>Rs. {{ item.unitPrice }}</td>
                <td class="text-right">Rs. {{ item.lineTotal }}</td>
              </tr>
            </tbody>
          </table>
          <OrderTotalsBreakdown
            :products-subtotal="productsSubtotal"
            :delivery-type="order.deliveryType || 'Door2Door'"
            :delivery-charge="deliveryCharge"
            :delivery-charge-loading="deliveryChargeLoading"
            :delivery-charge-error="deliveryChargeError"
            :cod-amount="order.codAmount"
            class="mt-3 border-t pt-3"
          />
        </div>

        <div class="rounded-lg border border-gray-200 bg-white p-3 sm:p-4">
          <div class="mb-1 flex items-center justify-between">
            <h2 class="text-base font-semibold sm:text-lg">Tracking Timeline</h2>
            <UiButton v-if="order.trackingId" size="sm" variant="secondary" :loading="isActing" @click="handleRefreshTracking">
              Refresh
            </UiButton>
          </div>
          <p v-if="lastTrackingRefresh" class="mb-3 text-xs text-gray-400">
            Last refreshed {{ lastTrackingRefresh }}
          </p>
          <TrackingTimeline :logs="order.trackingLogs || []" />
        </div>
      </div>

      <div class="space-y-4">
        <div class="rounded-lg border border-gray-200 bg-white p-3 sm:p-4">
          <h2 class="mb-2 text-base font-semibold sm:text-lg">Customer</h2>
          <p class="text-sm font-medium">{{ order.customer?.name }}</p>
          <p class="text-xs text-gray-500 sm:text-sm">{{ order.customer?.phone }}</p>
          <NuxtLink
            v-if="order.customer?.id"
            :to="`/customers/${order.customer.id}`"
            class="mt-2 inline-block text-sm text-primary-600 hover:underline"
          >
            View customer profile
          </NuxtLink>
        </div>

        <div class="rounded-lg border border-gray-200 bg-white p-3 sm:p-4">
          <h2 class="mb-3 text-base font-semibold sm:text-lg">Shipment</h2>
          <dl class="space-y-2 text-xs sm:text-sm">
            <div>
              <dt class="text-gray-500">Delivery type</dt>
              <dd class="font-medium text-gray-900">
                {{ deliveryTypeLabel(order.deliveryType || 'Door2Door') }}
              </dd>
            </div>
            <div>
              <dt class="text-gray-500">Address</dt>
              <dd class="text-gray-900">{{ order.customer?.address || '—' }}</dd>
            </div>
            <div>
              <dt class="text-gray-500">NCM branch</dt>
              <dd class="text-gray-900">{{ shipmentBranch }}</dd>
            </div>
            <div>
              <dt class="text-gray-500">District</dt>
              <dd class="text-gray-900">{{ order.customer?.district || '—' }}</dd>
            </div>
            <div>
              <dt class="text-gray-500">Delivery charge</dt>
              <dd class="font-medium text-gray-900">
                <span v-if="deliveryChargeLoading" class="text-gray-400">Calculating…</span>
                <span v-else-if="displayedDeliveryCharge != null">
                  Rs. {{ displayedDeliveryCharge.toFixed(2) }}
                </span>
                <span v-else class="text-gray-400">—</span>
              </dd>
              <p v-if="deliveryChargeError" class="mt-1 text-xs text-amber-600">
                {{ deliveryChargeError }}
              </p>
            </div>
            <div class="border-t border-gray-100 pt-2">
              <dt class="text-gray-500">Tracking</dt>
              <dd class="text-gray-900">
                <span v-if="order.trackingId">{{ order.trackingId }}</span>
                <span v-else class="text-gray-400">Not dispatched yet</span>
              </dd>
            </div>
          </dl>
          <UiInput
            v-if="['pending','confirmed','packed'].includes(order.status)"
            v-model="destinationCity"
            label="Destination branch"
            class="mt-4"
            @change="fetchDeliveryCharge"
          />
        </div>

        <div v-if="order.notes" class="rounded-lg border border-gray-200 bg-white p-4">
          <h2 class="font-semibold mb-2">Notes</h2>
          <p class="text-sm text-gray-600">{{ order.notes }}</p>
        </div>
      </div>
    </div>
  </div>

  <DispatchSuccessModal
    v-if="dispatchSummary"
    v-model:open="dispatchSuccessOpen"
    :customer-name="dispatchSummary.customerName"
    :delivery-type="dispatchSummary.deliveryType"
    :branch="dispatchSummary.branch"
    :delivery-charge="dispatchSummary.deliveryCharge"
    :products-subtotal="dispatchSummary.productsSubtotal"
    :cod-amount="dispatchSummary.codAmount"
    :tracking-id="dispatchSummary.trackingId"
  />
</template>
