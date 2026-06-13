<script setup lang="ts">
const { fetchSummary, fetchReport, reconcile } = useCOD();
const { canManageCod } = useAuth();
const toast = useToast();

const { data: summary, refresh: refreshSummary } = await useFetch('/api/cod/summary');
const { data: report, refresh: refreshReport } = await useFetch('/api/cod/report', {
  query: { period: 'daily' },
});

const isReconciling = ref(false);

async function handleReconcile() {
  isReconciling.value = true;
  try {
    await reconcile();
    toast.success('COD settlement reconciled');
    await refreshSummary();
    await refreshReport();
  } catch (e: any) {
    toast.error(e.data?.message || 'Failed');
  } finally {
    isReconciling.value = false;
  }
}
</script>

<template>
  <div>
    <div class="mb-6 flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">COD Management</h1>
        <p class="text-sm text-gray-500">Cash on delivery reconciliation</p>
      </div>
      <UiButton v-if="canManageCod" :loading="isReconciling" @click="handleReconcile">
        Reconcile Received COD
      </UiButton>
    </div>

    <div class="grid gap-4 md:grid-cols-3 mb-8">
      <UiStatCard title="COD Pending" :value="`Rs. ${(summary?.pending || 0).toLocaleString()}`" icon="lucide:clock" />
      <UiStatCard title="COD Received" :value="`Rs. ${(summary?.received || 0).toLocaleString()}`" icon="lucide:banknote" />
      <UiStatCard title="COD Reconciled" :value="`Rs. ${(summary?.reconciled || 0).toLocaleString()}`" icon="lucide:check-circle" />
    </div>

    <div class="rounded-lg border border-gray-200 bg-white p-4">
      <h2 class="font-semibold mb-4">Daily Report</h2>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div>
          <p class="text-sm text-gray-500">Total Orders</p>
          <p class="text-xl font-bold">{{ report?.totalOrders || 0 }}</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Delivered</p>
          <p class="text-xl font-bold">{{ report?.deliveredCount || 0 }}</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">COD Pending</p>
          <p class="text-xl font-bold">Rs. {{ (report?.codPendingTotal || 0).toLocaleString() }}</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Revenue</p>
          <p class="text-xl font-bold">Rs. {{ (report?.revenue || 0).toLocaleString() }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
