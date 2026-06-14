<script setup lang="ts">
import type { Customer, Order, OrderItem } from '~~/server/database/schema';

type CustomerDetail = Customer & {
  orders?: (Order & { items?: OrderItem[] })[];
  orderCount?: number;
  localFailedDeliveries?: number;
  ncmRating?: {
    totalOrders: number;
    totalDelivered: number;
    totalReturned: number;
    returnRate: number;
    codRiskScore: number;
    riskLevel: string;
    source: 'ncm';
  } | null;
};

const route = useRoute();
const id = route.params.id as string;
const toast = useToast();
const { canEdit } = useAuth();
const { updateCustomer } = useCustomers();

const {
  data: customer,
  pending,
  refresh,
  status: fetchStatus,
} = await useFetch<CustomerDetail>(() => `/api/customers/${id}`);

onMounted(() => {
  refresh();
});

const isEditing = ref(false);
const isSubmitting = ref(false);

const form = reactive({
  name: '',
  phone: '',
  alternatePhone: '',
  address: '',
  city: '',
  district: '',
});

function syncFormFromCustomer(c: CustomerDetail) {
  form.name = c.name;
  form.phone = c.phone;
  form.alternatePhone = c.alternatePhone || '';
  form.address = c.address;
  form.city = c.city;
  form.district = c.district || '';
}

watch(
  customer,
  (c) => {
    if (c) syncFormFromCustomer(c);
  },
  { immediate: true }
);

function startEdit() {
  if (!customer.value) return;
  syncFormFromCustomer(customer.value);
  isEditing.value = true;
}

function cancelEdit() {
  if (customer.value) syncFormFromCustomer(customer.value);
  isEditing.value = false;
}

async function saveProfile() {
  if (!canEdit.value || !customer.value) return;

  if (!form.name.trim() || !form.phone.trim()) {
    toast.error('Name and phone are required');
    return;
  }

  if (!form.address.trim()) {
    toast.error('Address is required');
    return;
  }

  if (!form.city.trim()) {
    toast.error('Please select or enter an NCM branch');
    return;
  }

  isSubmitting.value = true;
  try {
    await updateCustomer(id, {
      name: form.name.trim(),
      phone: form.phone.trim(),
      alternatePhone: form.alternatePhone.trim() || null,
      address: form.address.trim(),
      city: form.city.trim(),
      district: form.district.trim() || null,
    });
    toast.success('Customer updated');
    isEditing.value = false;
    await refresh();
  } catch (e: any) {
    toast.error(e.data?.message || 'Failed to update customer');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div v-if="pending">Loading...</div>
  <div v-else-if="customer">
    <div class="mb-6 flex items-start justify-between">
      <div>
        <NuxtLink to="/customers" class="text-sm text-primary-600 hover:underline">← Back to customers</NuxtLink>
        <h1 class="mt-2 text-2xl font-bold text-gray-900">{{ customer.name }}</h1>
        <p class="text-sm text-gray-500">{{ customer.phone }}</p>
      </div>
      <div v-if="canEdit && !isEditing">
        <UiButton variant="secondary" @click="startEdit">Edit</UiButton>
      </div>
    </div>

    <div class="mb-6 grid gap-4 md:grid-cols-3">
      <UiStatCard
        title="COD Risk (NCM)"
        :value="`${customer.ncmRating?.codRiskScore ?? customer.codRiskScore ?? 0}%`"
        icon="lucide:alert-triangle"
      />
      <UiStatCard
        title="Failed Deliveries (OMS)"
        :value="String(customer.localFailedDeliveries ?? customer.failedDeliveryCount ?? 0)"
        icon="lucide:x-circle"
      />
      <UiStatCard title="Repeat Customer" :value="customer.isRepeat ? 'Yes' : 'No'" icon="lucide:repeat" />
    </div>

    <p class="mb-6 text-sm text-gray-500">
      Repeat customer = ordered again within 24 hours of a previous order
      ({{ customer.orderCount ?? customer.orders?.length ?? 0 }} total order(s) in OMS).
    </p>

    <p v-if="fetchStatus === 'pending'" class="mb-4 text-sm text-gray-500">
      Refreshing NCM customer rating…
    </p>

    <div
      v-if="customer.ncmRating"
      class="mb-6 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700"
    >
      <p class="font-medium text-gray-900">NCM cross-vendor rating</p>
      <p class="mt-1">
        {{ customer.ncmRating.totalReturned }} returned ÷ {{ customer.ncmRating.totalOrders }} orders
        = {{ customer.ncmRating.codRiskScore }}% COD risk
      </p>
      <p class="mt-1 text-gray-500">
        {{ customer.ncmRating.totalDelivered }} delivered network-wide · live from
        <code class="text-xs">GET /api/v2/vendor/ratings?phone={{ customer.phone }}</code>
      </p>
    </div>
    <p v-else-if="!pending" class="mb-6 text-sm text-gray-500">
      NCM rating unavailable — check <code class="text-xs">NUXT_NCM_API_KEY</code> or no cross-vendor history for this phone.
    </p>

    <p class="mb-6 text-sm text-gray-500">
      Failed deliveries count comes from your OMS
      <code class="text-xs">shipment_events</code> where status is
      <code class="text-xs">DELIVERY_FAILED</code>.
    </p>

    <div class="rounded-lg border border-gray-200 bg-white p-4 mb-6">
      <div class="mb-4 flex items-center justify-between">
        <h2 class="font-semibold text-gray-900">Customer details</h2>
        <div v-if="isEditing" class="flex gap-2">
          <UiButton size="sm" :loading="isSubmitting" @click="saveProfile">Save</UiButton>
          <UiButton size="sm" variant="secondary" :disabled="isSubmitting" @click="cancelEdit">
            Cancel
          </UiButton>
        </div>
      </div>

      <dl v-if="!isEditing" class="grid gap-4 sm:grid-cols-2">
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Name</dt>
          <dd class="mt-1 text-sm text-gray-900">{{ customer.name }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Primary phone</dt>
          <dd class="mt-1 text-sm text-gray-900">{{ customer.phone }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Secondary phone</dt>
          <dd class="mt-1 text-sm text-gray-900">{{ customer.alternatePhone || '—' }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">NCM branch</dt>
          <dd class="mt-1 text-sm text-gray-900">{{ customer.city }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">District</dt>
          <dd class="mt-1 text-sm text-gray-900">{{ customer.district || '—' }}</dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Address</dt>
          <dd class="mt-1 text-sm text-gray-900">{{ customer.address }}</dd>
        </div>
      </dl>

      <form v-else class="space-y-4" @submit.prevent="saveProfile">
        <UiInput v-model="form.name" label="Full name" required />
        <UiInput v-model="form.phone" label="Primary phone" required placeholder="9841234567" />
        <UiInput v-model="form.alternatePhone" label="Secondary phone" placeholder="98XXXXXXXX" />
        <UiInput v-model="form.address" label="Address" required />
        <NcmBranchFields v-model:city="form.city" v-model:district="form.district" />
      </form>
    </div>

    <div class="rounded-lg border border-gray-200 bg-white">
      <div class="border-b border-gray-200 px-4 py-3">
        <h2 class="font-semibold text-gray-900">Order History</h2>
      </div>
      <div v-if="!customer.orders?.length" class="p-4 text-sm text-gray-500">No orders yet</div>
      <ul v-else class="divide-y divide-gray-200">
        <li v-for="order in customer.orders" :key="order.id" class="flex items-center justify-between px-4 py-3">
          <div>
            <NuxtLink :to="`/orders/${order.id}`" class="font-medium text-primary-600 hover:underline">
              {{ order.orderNumber }}
            </NuxtLink>
            <p class="text-xs text-gray-500">
              {{ order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '—' }}
            </p>
          </div>
          <div class="flex items-center gap-2">
            <OrderStatusBadge :status="order.status" />
            <span class="text-sm font-medium">Rs. {{ order.totalAmount }}</span>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>
