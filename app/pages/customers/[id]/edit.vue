<script setup lang="ts">
import type { Customer } from '~~/server/database/schema';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const { canEdit } = useAuth();
const { updateCustomer } = useCustomers();

const id = route.params.id as string;

const { data: customer, pending } = await useFetch<Customer>(
  () => `/api/customers/${id}`
);

const form = reactive({
  name: '',
  phone: '',
  alternatePhone: '',
  address: '',
  city: '',
  district: '',
});

const isSubmitting = ref(false);
const isInitialized = ref(false);

watch(
  customer,
  (c) => {
    if (!c || isInitialized.value) return;
    form.name = c.name;
    form.phone = c.phone;
    form.alternatePhone = c.alternatePhone || '';
    form.address = c.address;
    form.city = c.city;
    form.district = c.district || '';
    isInitialized.value = true;
  },
  { immediate: true }
);

async function handleSubmit() {
  if (!canEdit.value) return;

  if (!form.name.trim() || !form.phone.trim() || !form.address.trim()) {
    toast.error('Name, phone, and address are required');
    return;
  }

  if (!form.city.trim()) {
    toast.error('Please select or enter an NCM branch / city');
    return;
  }

  isSubmitting.value = true;
  try {
    await updateCustomer(id, {
      name: form.name,
      phone: form.phone,
      alternatePhone: form.alternatePhone || null,
      address: form.address,
      city: form.city,
      district: form.district || null,
    });
    toast.success('Customer updated');
    router.push(`/customers/${id}`);
  } catch (e: any) {
    toast.error(e.data?.message || 'Failed to update customer');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div v-if="pending">Loading...</div>
  <div v-else-if="customer" class="max-w-2xl">
    <div class="mb-6">
      <NuxtLink :to="`/customers/${id}`" class="text-sm text-primary-600 hover:underline">
        ← Back to {{ customer.name }}
      </NuxtLink>
      <h1 class="mt-2 text-2xl font-bold text-gray-900">Edit Customer</h1>
      <p class="text-sm text-gray-500">Update contact and delivery details</p>
    </div>

    <div
      v-if="!canEdit"
      class="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
    >
      You do not have permission to edit customers.
    </div>

    <form v-else class="space-y-6" @submit.prevent="handleSubmit">
      <div class="rounded-lg border border-gray-200 bg-white p-4 space-y-4">
        <h2 class="font-semibold text-gray-900">Basic info</h2>
        <UiInput v-model="form.name" label="Full Name" required />
        <UiInput v-model="form.phone" label="Primary phone" required />
      </div>

      <div class="rounded-lg border border-gray-200 bg-white p-4 space-y-4">
        <h2 class="font-semibold text-gray-900">Contact &amp; delivery</h2>
        <UiInput v-model="form.alternatePhone" label="Secondary phone" placeholder="98XXXXXXXX" />
        <UiInput v-model="form.address" label="Address" required />
        <NcmBranchFields v-model:city="form.city" v-model:district="form.district" />
      </div>

      <div class="flex gap-3">
        <UiButton type="submit" :loading="isSubmitting">Save Changes</UiButton>
        <UiButton type="button" variant="secondary" @click="router.push(`/customers/${id}`)">
          Cancel
        </UiButton>
      </div>
    </form>
  </div>
</template>
