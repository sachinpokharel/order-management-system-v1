<script setup lang="ts">
export interface NcmBranchOption {
  name: string;
  district: string;
  region?: string | null;
}

const city = defineModel<string>('city', { required: true });
const district = defineModel<string>('district', { required: true });

const props = withDefaults(
  defineProps<{
    hideDistrict?: boolean;
    branchLabel?: string;
    disabled?: boolean;
  }>(),
  {
    hideDistrict: false,
    branchLabel: 'NCM Branch / City',
    disabled: false,
  }
);

const { getBranches } = useNCM();
const branches = ref<NcmBranchOption[]>([]);
const branchSearch = ref('');
const isLoading = ref(true);
const loadError = ref('');
const isOpen = ref(false);
const rootRef = ref<HTMLElement | null>(null);

const useManualCity = computed(
  () => !isLoading.value && (!!loadError.value || branches.value.length === 0)
);

const filteredBranches = computed(() => {
  const query = branchSearch.value.trim().toLowerCase();
  if (!query) return branches.value;

  return branches.value.filter(
    (branch) =>
      branch.name.toLowerCase().includes(query) ||
      branch.district.toLowerCase().includes(query)
  );
});

const visibleBranches = computed(() => filteredBranches.value.slice(0, 50));

const selectedBranch = computed(() =>
  branches.value.find(
    (branch) => branch.name.toUpperCase() === city.value.trim().toUpperCase()
  )
);

function syncDistrictFromCity(branchName: string) {
  const match = branches.value.find(
    (branch) => branch.name.toUpperCase() === branchName.trim().toUpperCase()
  );
  district.value = match?.district || '';
}

function syncSearchFromCity() {
  if (city.value) {
    branchSearch.value = city.value;
    return;
  }
  branchSearch.value = '';
}

function selectBranch(branch: NcmBranchOption) {
  city.value = branch.name;
  district.value = branch.district || '';
  branchSearch.value = branch.name;
  isOpen.value = false;
}

function openDropdown() {
  if (isLoading.value || useManualCity.value) return;
  isOpen.value = true;
}

function onSearchInput() {
  openDropdown();
  const query = branchSearch.value.trim();
  if (!query) {
    city.value = '';
    district.value = '';
    return;
  }

  const exact = branches.value.find(
    (branch) => branch.name.toLowerCase() === query.toLowerCase()
  );
  if (exact) {
    city.value = exact.name;
    district.value = exact.district || '';
  } else if (
    city.value &&
    city.value.toLowerCase() !== query.toLowerCase()
  ) {
    city.value = '';
    district.value = '';
  }
}

function onSearchKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    isOpen.value = false;
    syncSearchFromCity();
    return;
  }

  if (event.key === 'Enter') {
    const first = visibleBranches.value[0];
    if (!first) return;
    event.preventDefault();
    selectBranch(first);
  }
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!rootRef.value?.contains(event.target as Node)) {
    isOpen.value = false;
    syncSearchFromCity();
  }
}

watch(city, (value) => {
  if (!value || !branches.value.length) return;
  syncDistrictFromCity(value);
  if (!isOpen.value) {
    branchSearch.value = value;
  }
});

onMounted(async () => {
  document.addEventListener('pointerdown', onDocumentPointerDown);
  isLoading.value = true;
  loadError.value = '';
  try {
    branches.value = await getBranches();
    if (city.value) {
      syncDistrictFromCity(city.value);
      syncSearchFromCity();
    }
  } catch (e: any) {
    loadError.value = e.data?.message || 'Failed to load NCM branches';
  } finally {
    isLoading.value = false;
  }
});

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown);
});
</script>

<template>
  <div class="space-y-4" :class="props.disabled ? 'pointer-events-none opacity-60' : ''">
    <div v-if="!useManualCity" ref="rootRef">
      <label class="mb-1 block text-sm font-medium text-gray-700">
        {{ props.branchLabel }}
      </label>
      <div class="relative">
        <Icon
          name="lucide:search"
          class="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-gray-400"
        />
        <input
          v-model="branchSearch"
          type="text"
          autocomplete="off"
          placeholder="Search branch or district..."
          class="flex h-9 w-full rounded-md border border-gray-200 bg-white py-1 pl-9 pr-3 text-sm shadow-sm placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="isLoading || props.disabled"
          @focus="openDropdown"
          @input="onSearchInput"
          @keydown="onSearchKeydown"
        />

        <ul
          v-if="isOpen && visibleBranches.length"
          class="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border border-gray-200 bg-white py-1 shadow-lg"
        >
          <li
            v-for="branch in visibleBranches"
            :key="branch.name"
            class="cursor-pointer px-3 py-2 hover:bg-gray-50"
            :class="{
              'bg-primary-50 text-primary-900': selectedBranch?.name === branch.name,
            }"
            @mousedown.prevent="selectBranch(branch)"
          >
            <span class="font-medium">{{ branch.name }}</span>
            <span v-if="branch.district" class="ml-2 text-xs text-gray-500">
              {{ branch.district }}
            </span>
          </li>
          <li
            v-if="filteredBranches.length > visibleBranches.length"
            class="border-t border-gray-100 px-3 py-2 text-xs text-gray-500"
          >
            Showing {{ visibleBranches.length }} of {{ filteredBranches.length }} matches — refine search
          </li>
        </ul>

        <div
          v-else-if="isOpen && branchSearch.trim() && !isLoading"
          class="absolute z-20 mt-1 w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-gray-500 shadow-lg"
        >
          No branches match "{{ branchSearch.trim() }}"
        </div>
      </div>

      <p v-if="selectedBranch && !isOpen" class="mt-1.5 text-xs text-gray-600">
        Selected:
        <span class="font-medium text-gray-900">{{ selectedBranch.name }}</span>
        <span v-if="selectedBranch.district"> · {{ selectedBranch.district }}</span>
      </p>
      <p v-else-if="isLoading" class="mt-1 text-xs text-gray-500">
        Loading NCM branches...
      </p>
      <p v-else class="mt-1 text-xs text-gray-500">
        Type to search, then pick a branch from the list.
      </p>
    </div>

    <UiInput
      v-else
      v-model="city"
      :label="props.branchLabel"
      placeholder="e.g. TINKUNE, POKHARA"
      :disabled="props.disabled"
      required
    />
    <p v-if="useManualCity && loadError" class="-mt-2 text-xs text-amber-600">
      {{ loadError }} — enter branch name manually.
    </p>
    <p v-else-if="useManualCity" class="-mt-2 text-xs text-gray-500">
      NCM branch list unavailable — enter branch name manually.
    </p>

    <UiInput
      v-if="!props.hideDistrict"
      v-model="district"
      label="District"
      placeholder="Auto-filled from NCM branch"
      :disabled="props.disabled || (!useManualCity && !!city)"
    />
  </div>
</template>
