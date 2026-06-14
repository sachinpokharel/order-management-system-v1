<script setup lang="ts">
import type { OrderWithRelations } from '~/composables/useOrders';
import {
  ORDER_SOURCES,
  deliveryTypeLabel,
  getOrderTotalAmount,
  getCodToCollect,
  isOrderFullyEditable,
  NOTES_ONLY_EDIT_ORDER_STATUSES,
} from '~/composables/useOrders';
import type { NcmCustomerInsight } from '~/composables/useCustomers';
import { normalizePhone } from '~~/shared/utils/phone';

type OrderDetail = OrderWithRelations & {
  shipments?: { shippingCharge?: number | null }[];
};

const props = defineProps<{
  mode: 'create' | 'edit';
  order?: OrderDetail | null;
}>();

const router = useRouter();
const toast = useToast();
const { canEditOrders, canWriteCustomers } = useAuth();
const { checkPhone, createCustomer, updateCustomer } = useCustomers();
const { createOrder, updateOrder } = useOrders();

const isEdit = computed(() => props.mode === 'edit');
const orderId = computed(() => props.order?.id);

const canEditFull = computed(() => {
  if (!isEdit.value) return true;
  if (!props.order) return false;
  return isOrderFullyEditable(props.order.status);
});

const canEditNotesOnly = computed(() => {
  if (!isEdit.value || !props.order) return false;
  return NOTES_ONLY_EDIT_ORDER_STATUSES.includes(
    props.order.status as (typeof NOTES_ONLY_EDIT_ORDER_STATUSES)[number]
  );
});

const canSubmit = computed(
  () =>
    !isEdit.value ||
    (canEditOrders.value && (canEditFull.value || canEditNotesOnly.value))
);

const fieldsLocked = computed(() => isEdit.value && !canEditFull.value);

const codManuallyEdited = ref(false);
const currentStep = ref(1);
const phoneSearch = ref('');
const existingCustomer = ref<{ id: string } | null>(null);
const isNewCustomer = ref(false);
const ncmInsight = ref<NcmCustomerInsight | null>(null);
const isLookingUp = ref(false);
const isSubmitting = ref(false);
const activeItemIndex = ref(0);

const customerForm = reactive({
  name: '',
  phone: '',
  address: '',
  city: '',
  district: '',
});

const orderForm = reactive({
  deliveryType: 'Door2Door',
  source: 'phone',
  codAmount: 0,
  notes: '',
  items: [{ productName: '', quantity: 1, unitPrice: 0 }],
});

interface ProductSuggestion {
  name: string;
  unitPrice: number;
}

const { data: productSuggestions } = useFetch<ProductSuggestion[]>(
  '/api/orders/product-suggestions'
);

const steps = [
  { id: 1, label: 'Customer' },
  { id: 2, label: 'Delivery Type' },
  { id: 3, label: 'Order Details' },
];

const ncmRiskStyles: Record<string, string> = {
  low: 'border-green-200 bg-green-50 text-green-800',
  medium: 'border-amber-200 bg-amber-50 text-amber-800',
  high: 'border-red-200 bg-red-50 text-red-800',
  new: 'border-blue-200 bg-blue-50 text-blue-800',
  unknown: 'border-gray-200 bg-gray-50 text-gray-700',
};

const ncmRiskLabels: Record<string, string> = {
  low: 'Low COD risk',
  medium: 'Medium COD risk',
  high: 'High COD risk',
  new: 'New to NCM',
  unknown: 'NCM history unavailable',
};

const pageTitle = computed(() =>
  isEdit.value ? `Edit ${props.order?.orderNumber ?? 'Order'}` : 'New Order'
);

const backLink = computed(() =>
  isEdit.value && orderId.value ? `/orders/${orderId.value}` : '/orders'
);

const backLabel = computed(() =>
  isEdit.value ? `← Back to ${props.order?.orderNumber ?? 'order'}` : '← Back to orders'
);

const customerStepComplete = computed(
  () =>
    customerForm.name.trim() &&
    customerForm.phone.trim() &&
    customerForm.address.trim() &&
    customerForm.city.trim()
);

const lineTotal = computed(() =>
  orderForm.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0)
);

const originalDeliveryType = computed(
  () => props.order?.deliveryType || 'Door2Door'
);

/** Only reuse shipment charge while delivery type matches the saved order. */
const storedShippingCharge = computed(() => {
  if (
    isEdit.value &&
    orderForm.deliveryType !== originalDeliveryType.value
  ) {
    return undefined;
  }
  return (
    props.order?.shipments?.find(
      (s) => s.shippingCharge != null && s.shippingCharge > 0
    )?.shippingCharge ?? undefined
  );
});

const {
  deliveryCharge,
  deliveryChargeLoading,
  deliveryChargeError,
} = useOrderDeliveryCharge({
  destination: computed(() => customerForm.city),
  deliveryType: computed(() => orderForm.deliveryType),
  storedCharge: storedShippingCharge,
});

const defaultNcmCod = computed(() =>
  getOrderTotalAmount(lineTotal.value, deliveryCharge.value)
);

function syncDefaultCodAmount() {
  if (codManuallyEdited.value || deliveryCharge.value == null) return;
  orderForm.codAmount = defaultNcmCod.value;
}

function initFromOrder(o: OrderDetail) {
  const customer = o.customer;
  if (customer) {
    customerForm.name = customer.name;
    customerForm.phone = customer.phone;
    customerForm.address = customer.address;
    customerForm.city = customer.city;
    customerForm.district = customer.district || '';
    phoneSearch.value = customer.phone;
    existingCustomer.value = { id: customer.id };
    isNewCustomer.value = false;
  }

  orderForm.deliveryType = o.deliveryType || 'Door2Door';
  orderForm.source = o.source;
  orderForm.codAmount = o.codAmount ?? 0;
  orderForm.notes = o.notes || '';
  orderForm.items =
    o.items?.length ?
      o.items.map((item) => ({
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      }))
    : [{ productName: '', quantity: 1, unitPrice: 0 }];

  const subtotal =
    o.items?.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0) ?? 0;
  const savedDeliveryCharge =
    o.shipments?.find(
      (s) => s.shippingCharge != null && s.shippingCharge > 0
    )?.shippingCharge ?? null;
  const savedDefaultCod = getOrderTotalAmount(subtotal, savedDeliveryCharge);
  codManuallyEdited.value =
    savedDeliveryCharge != null &&
    Math.abs((o.codAmount ?? 0) - savedDefaultCod) > 0.01;
}

watch(
  () => props.order,
  (o) => {
    if (isEdit.value && o?.id) {
      initFromOrder(o);
    }
  },
  { immediate: true, deep: true }
);

watch([lineTotal, deliveryCharge, () => orderForm.deliveryType], () => {
  syncDefaultCodAmount();
});

watch(
  () => currentStep.value,
  (step) => {
    if (step === 3) syncDefaultCodAmount();
  }
);

async function lookupPhone() {
  if (!phoneSearch.value || fieldsLocked.value) return;
  isLookingUp.value = true;
  ncmInsight.value = null;
  const phone = normalizePhone(phoneSearch.value);
  phoneSearch.value = phone;
  try {
    const result = await checkPhone(phone);
    existingCustomer.value = result.customer;
    isNewCustomer.value = !result.exists;
    ncmInsight.value = result.ncm;

    if (result.customer) {
      customerForm.phone = result.customer.phone;
      customerForm.name = result.customer.name;
      customerForm.address = result.customer.address;
      customerForm.city = result.customer.city;
      customerForm.district = result.customer.district || '';
    } else {
      customerForm.phone = phone;
      customerForm.name = '';
      customerForm.address = '';
      customerForm.city = '';
      customerForm.district = '';
      if (result.ncm.vendorCustomer) {
        customerForm.name = result.ncm.vendorCustomer.name;
        customerForm.address = result.ncm.vendorCustomer.address;
      }
    }
  } catch (e: any) {
    toast.error(e.data?.message || 'Phone lookup failed');
  } finally {
    isLookingUp.value = false;
  }
}

function goToStep(step: number) {
  if (step === 2 && !customerStepComplete.value && canEditFull.value) {
    toast.error('Complete customer information first');
    return;
  }
  if (step === 3 && !orderForm.deliveryType) {
    toast.error('Select a delivery type');
    return;
  }
  currentStep.value = step;
}

function addItem() {
  if (fieldsLocked.value) return;
  orderForm.items.push({ productName: '', quantity: 1, unitPrice: 0 });
}

function removeItem(i: number) {
  if (fieldsLocked.value) return;
  orderForm.items.splice(i, 1);
  if (activeItemIndex.value >= orderForm.items.length) {
    activeItemIndex.value = Math.max(0, orderForm.items.length - 1);
  }
}

function applyProductSuggestion(
  suggestion: ProductSuggestion,
  itemIndex = activeItemIndex.value
) {
  if (fieldsLocked.value) return;
  const emptyIndex = orderForm.items.findIndex((item) => !item.productName.trim());
  const targetIndex = emptyIndex >= 0 ? emptyIndex : itemIndex;
  const item = orderForm.items[targetIndex];
  if (!item) return;
  item.productName = suggestion.name;
  if (suggestion.unitPrice > 0) {
    item.unitPrice = suggestion.unitPrice;
  }
  activeItemIndex.value = targetIndex;
}

async function handleSubmit() {
  if (!canSubmit.value) return;

  if (canEditFull.value && !customerStepComplete.value) {
    toast.error('Complete customer information');
    currentStep.value = 1;
    return;
  }

  isSubmitting.value = true;
  try {
    if (isEdit.value && orderId.value) {
      if (canEditNotesOnly.value) {
        await updateOrder(orderId.value, { notes: orderForm.notes });
        toast.success('Order updated');
        router.push(`/orders/${orderId.value}`);
        return;
      }

      const items = orderForm.items.filter((i) => i.productName.trim());
      if (!items.length) {
        toast.error('Add at least one order item');
        return;
      }

      const customerId = props.order?.customer?.id;
      if (customerId && canWriteCustomers.value) {
        await updateCustomer(customerId, { ...customerForm });
      }

      await updateOrder(orderId.value, {
        source: orderForm.source,
        deliveryType: orderForm.deliveryType,
        codAmount: getCodToCollect(orderForm.codAmount),
        notes: orderForm.notes,
        items,
      });

      toast.success('Order updated');
      router.push(`/orders/${orderId.value}`);
      return;
    }

    let customerId = existingCustomer.value?.id;

    if (isNewCustomer.value || !customerId) {
      const created = await createCustomer({
        ...customerForm,
        codRiskScore: ncmInsight.value?.codRiskScore ?? 0,
      });
      customerId = created.id;
    }

    await createOrder({
      customerId: customerId!,
      source: orderForm.source,
      deliveryType: orderForm.deliveryType as any,
      codAmount: getCodToCollect(orderForm.codAmount),
      notes: orderForm.notes,
      items: orderForm.items.filter((i) => i.productName.trim()),
    });

    toast.success('Order created');
    router.push('/orders');
  } catch (e: any) {
    toast.error(e.data?.message || 'Failed to save order');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div class="max-w-3xl">
    <div class="mb-6">
      <NuxtLink :to="backLink" class="text-sm text-primary-600 hover:underline">
        {{ backLabel }}
      </NuxtLink>
      <h1 class="mt-2 text-xl font-bold text-gray-900 sm:text-2xl">{{ pageTitle }}</h1>
      <div v-if="isEdit && order" class="mt-2 flex items-center gap-2">
        <OrderStatusBadge :status="order.status" />
        <SourceBadge :source="order.source" />
      </div>
    </div>

    <div
      v-if="isEdit && !canSubmit"
      class="mb-6 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600"
    >
      <span v-if="!canEditOrders">You do not have permission to edit orders.</span>
      <span v-else>This order cannot be edited in its current state.</span>
    </div>

    <div
      v-else-if="isEdit && canEditNotesOnly"
      class="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
    >
      This order has been {{ order?.status.replace('_', ' ') }}. Customer, items, and amounts are
      locked — only notes can be updated.
    </div>

    <nav v-if="canSubmit" class="mb-8 flex items-center gap-2">
      <button
        v-for="step in steps"
        :key="step.id"
        type="button"
        class="flex flex-1 items-center gap-2 rounded-lg border px-2 py-2 text-xs transition-colors sm:px-3 sm:text-sm"
        :class="
          currentStep === step.id
            ? 'border-primary-500 bg-primary-50 text-primary-700'
            : currentStep > step.id
              ? 'border-green-200 bg-green-50 text-green-700'
              : 'border-gray-200 bg-white text-gray-500'
        "
        @click="goToStep(step.id)"
      >
        <span
          class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
          :class="
            currentStep === step.id
              ? 'bg-primary-600 text-white'
              : currentStep > step.id
                ? 'bg-green-600 text-white'
                : 'bg-gray-200 text-gray-600'
          "
        >
          {{ step.id }}
        </span>
        <span class="truncate">{{ step.label }}</span>
      </button>
    </nav>

    <form v-if="canSubmit" class="space-y-6" @submit.prevent="handleSubmit">
      <!-- Step 1: Customer -->
      <div v-show="currentStep === 1" class="rounded-lg border border-gray-200 bg-white p-4 space-y-4">
        <h2 class="font-semibold text-gray-900">Customer Information</h2>
        <div v-if="!fieldsLocked" class="flex gap-2">
          <UiInput
            v-model="phoneSearch"
            label="Phone lookup"
            placeholder="98XXXXXXXX"
            class="flex-1"
            :disabled="fieldsLocked"
          />
          <UiButton type="button" class="mt-6" :loading="isLookingUp" @click="lookupPhone">
            Search
          </UiButton>
        </div>
        <p v-if="existingCustomer && !isEdit" class="text-sm text-green-600">
          Existing customer found in OMS
        </p>
        <p v-else-if="!isEdit && phoneSearch && isNewCustomer && !isLookingUp" class="text-sm text-amber-600">
          New customer — fill details below
        </p>

        <div
          v-if="!isEdit && ncmInsight?.available && ncmInsight.found"
          class="rounded-lg border p-3 text-sm"
          :class="ncmRiskStyles[ncmInsight.riskLevel]"
        >
          <div class="flex items-center gap-2 font-medium">
            <Icon name="lucide:truck" class="h-4 w-4" />
            NCM delivery history — {{ ncmRiskLabels[ncmInsight.riskLevel] }}
          </div>
          <p class="mt-2">
            {{ ncmInsight.totalDelivered }} delivered · {{ ncmInsight.totalReturned }} returned ·
            {{ ncmInsight.totalOrders }} total orders on NCM
          </p>
          <p class="mt-1 font-medium">
            COD risk: {{ ncmInsight.codRiskScore }}%
            ({{ ncmInsight.totalReturned }} ÷ {{ ncmInsight.totalOrders }} orders)
          </p>
          <p v-if="ncmInsight.vendorCustomer" class="mt-1 opacity-90">
            Previously shipped via your NCM account as {{ ncmInsight.vendorCustomer.name }}
          </p>
          <p v-if="ncmInsight.riskLevel === 'high'" class="mt-2 font-medium">
            High return rate — consider prepaid or verify address before COD dispatch.
          </p>
        </div>

        <div
          v-else-if="!isEdit && ncmInsight?.available && !ncmInsight.found && !isLookingUp"
          class="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800"
        >
          <div class="flex items-center gap-2 font-medium">
            <Icon name="lucide:user-plus" class="h-4 w-4" />
            No prior NCM delivery history for this phone
          </div>
        </div>

        <p v-else-if="!isEdit && ncmInsight?.error" class="text-sm text-gray-500">
          Could not load NCM history: {{ ncmInsight.error }}
        </p>

        <UiInput v-model="customerForm.name" label="Name" required :disabled="fieldsLocked" />
        <UiInput v-model="customerForm.phone" label="Phone" required placeholder="9841234567" :disabled="fieldsLocked" />
        <UiInput v-model="customerForm.address" label="Address" required :disabled="fieldsLocked" />
        <NcmBranchFields
          v-model:city="customerForm.city"
          v-model:district="customerForm.district"
          :disabled="fieldsLocked"
        />
        <UiButton
          v-if="canEditFull"
          type="button"
          block
          :disabled="!customerStepComplete"
          @click="goToStep(2)"
        >
          Continue to Delivery Type
        </UiButton>
        <UiButton v-else type="button" block @click="goToStep(3)">
          Continue to Notes
        </UiButton>
      </div>

      <!-- Step 2: Delivery Type -->
      <div v-show="currentStep === 2" class="rounded-lg border border-gray-200 bg-white p-4 space-y-4">
        <h2 class="font-semibold text-gray-900">Delivery Type</h2>
        <p class="text-sm text-gray-500">
          How will this shipment move through NCM? Customer: {{ customerForm.name }} ·
          {{ customerForm.city }}
        </p>
        <OrderDeliveryTypePicker v-model="orderForm.deliveryType" :disabled="fieldsLocked" />
        <div class="flex gap-3">
          <UiButton type="button" variant="secondary" @click="goToStep(1)">Back</UiButton>
          <UiButton type="button" class="flex-1" @click="goToStep(3)">
            Continue to Order Details
          </UiButton>
        </div>
      </div>

      <!-- Step 3: Order Details -->
      <template v-if="currentStep === 3">
        <div class="rounded-lg border border-gray-200 bg-white p-4 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="font-semibold text-gray-900">Order Items</h2>
            <span class="rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700">
              {{ deliveryTypeLabel(orderForm.deliveryType) }}
            </span>
          </div>

          <div v-if="canEditFull && productSuggestions?.length" class="space-y-2">
            <p class="text-xs font-medium uppercase tracking-wide text-gray-500">
              Suggested products
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="suggestion in productSuggestions"
                :key="suggestion.name"
                type="button"
                class="rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"
                @click="applyProductSuggestion(suggestion)"
              >
                {{ suggestion.name }}
                <span v-if="suggestion.unitPrice > 0" class="ml-1 text-gray-500">
                  · Rs. {{ suggestion.unitPrice }}
                </span>
              </button>
            </div>
          </div>

          <div
            v-for="(item, i) in orderForm.items"
            :key="i"
            class="grid grid-cols-4 gap-2 items-end"
          >
            <UiInput
              v-model="item.productName"
              label="Product"
              class="col-span-2"
              :disabled="fieldsLocked"
              @focus="activeItemIndex = i"
            />
            <UiInput
              v-model.number="item.quantity"
              label="Qty"
              type="number"
              min="1"
              :disabled="fieldsLocked"
            />
            <div class="flex gap-1">
              <UiInput
                v-model.number="item.unitPrice"
                label="Price"
                type="number"
                min="0"
                :disabled="fieldsLocked"
              />
              <button
                v-if="canEditFull && orderForm.items.length > 1"
                type="button"
                class="text-red-500 mb-2"
                @click="removeItem(i)"
              >
                <Icon name="lucide:trash-2" class="h-4 w-4" />
              </button>
            </div>
          </div>
          <UiButton
            v-if="canEditFull"
            type="button"
            variant="secondary"
            @click="addItem"
          >
            Add Item
          </UiButton>
        </div>

        <div class="rounded-lg border border-gray-200 bg-white p-4 space-y-4">
          <div v-if="canEditFull" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Source</label>
              <select
                v-model="orderForm.source"
                class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              >
                <option v-for="s in ORDER_SOURCES" :key="s" :value="s">{{ s }}</option>
              </select>
            </div>
            <div>
              <UiInput
                v-model.number="orderForm.codAmount"
                label="Product COD amount"
                type="number"
                min="0"
                @input="codManuallyEdited = true"
              />
              <p class="mt-1 text-xs text-gray-500">
                Sent to NCM as COD. Defaults to products + delivery. Lower if customer paid advance.
              </p>
            </div>
          </div>
          <UiInput v-model="orderForm.notes" label="Notes" />
          <OrderTotalsBreakdown
            v-if="canEditFull"
            :products-subtotal="lineTotal"
            :delivery-type="orderForm.deliveryType"
            :delivery-charge="deliveryCharge"
            :delivery-charge-loading="deliveryChargeLoading"
            :delivery-charge-error="deliveryChargeError"
            :cod-amount="orderForm.codAmount"
          />
          <OrderTotalsBreakdown
            v-else-if="order"
            :products-subtotal="order.totalAmount ?? 0"
            :delivery-type="order.deliveryType || 'Door2Door'"
            :delivery-charge="deliveryCharge"
            :delivery-charge-loading="deliveryChargeLoading"
            :delivery-charge-error="deliveryChargeError"
            :cod-amount="order.codAmount"
          />
        </div>

        <div class="flex gap-3">
          <UiButton type="button" variant="secondary" @click="goToStep(canEditFull ? 2 : 1)">
            Back
          </UiButton>
          <UiButton type="submit" class="flex-1" :loading="isSubmitting">
            {{ isEdit ? 'Save Changes' : 'Create Order' }}
          </UiButton>
        </div>
      </template>
    </form>
  </div>
</template>
