<script setup lang="ts">
import type { Customer } from '~~/server/database/schema';

const { fetchCustomers, createCustomer } = useCustomers();
const toast = useToast();
const router = useRouter();
const { canEdit } = useAuth();

const search = ref('');
const { data: customers, pending, refresh } = await useFetch<Customer[]>(
  '/api/customers',
  { query: computed(() => (search.value ? { search: search.value } : {})) }
);

onMounted(() => {
  refresh();
});

const isModalOpen = ref(false);
const isSubmitting = ref(false);
const form = reactive({
  name: '',
  phone: '',
  alternatePhone: '',
  address: '',
  city: '',
  district: '',
});

async function handleSubmit() {
  if (!form.city.trim()) {
    toast.error('Please select or enter an NCM branch / city');
    return;
  }

  isSubmitting.value = true;
  try {
    await createCustomer(form);
    toast.success('Customer created');
    isModalOpen.value = false;
    Object.assign(form, {
      name: '',
      phone: '',
      alternatePhone: '',
      address: '',
      city: '',
      district: '',
    });
    await refresh();
  } catch (e: any) {
    toast.error(e.data?.message || 'Failed to create customer');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div>
    <div class="mb-6 flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Customers</h1>
        <p class="text-sm text-gray-500">Unified customer database with duplicate detection</p>
      </div>
      <UiButton @click="isModalOpen = true">
        <Icon name="lucide:plus" class="mr-2 h-4 w-4" />
        Add Customer
      </UiButton>
    </div>

    <div class="mb-4">
      <UiInput v-model="search" placeholder="Search by phone, name, address..." icon="lucide:search" />
    </div>

    <div v-if="pending" class="text-gray-500">Loading...</div>
    <div v-else class="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th class="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Name</th>
            <th class="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Phone</th>
            <th class="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Branch</th>
            <th class="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">District</th>
            <th class="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Flags</th>
            <th class="px-4 py-3" />
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          <tr v-for="c in customers" :key="c.id" class="hover:bg-gray-50">
            <td class="px-4 py-3 text-sm font-medium text-gray-900">{{ c.name }}</td>
            <td class="px-4 py-3 text-sm text-gray-600">{{ c.phone }}</td>
            <td class="px-4 py-3 text-sm text-gray-600">{{ c.city }}</td>
            <td class="px-4 py-3 text-sm text-gray-600">{{ c.district || '—' }}</td>
            <td class="px-4 py-3">
              <span v-if="c.isRepeat" class="mr-1 rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">Repeat</span>
              <span v-if="(c.codRiskScore || 0) > 50" class="rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">COD Risk</span>
            </td>
            <td class="px-4 py-3 text-right space-x-3">
              <NuxtLink :to="`/customers/${c.id}`" class="text-sm text-primary-600 hover:underline">View</NuxtLink>
              <NuxtLink
                v-if="canEdit"
                :to="`/customers/${c.id}/edit`"
                class="text-sm text-gray-600 hover:underline"
              >
                Edit
              </NuxtLink>
            </td>
          </tr>
        </tbody>
      </table>
      <UiEmptyState v-if="!customers?.length" title="No customers" description="Add your first customer to get started" />
    </div>

    <UiModal v-model:open="isModalOpen" title="Add Customer">
      <form class="space-y-4" @submit.prevent="handleSubmit">
        <UiInput v-model="form.name" label="Full Name" required />
        <UiInput v-model="form.phone" label="Phone" required placeholder="9841234567" />
        <UiInput v-model="form.alternatePhone" label="Alternate Phone" />
        <UiInput v-model="form.address" label="Address" required />
        <NcmBranchFields v-model:city="form.city" v-model:district="form.district" />
        <UiButton type="submit" :loading="isSubmitting" block>Create Customer</UiButton>
      </form>
    </UiModal>
  </div>
</template>
