export function useOrderDeliveryCharge(options: {
  destination: Ref<string | undefined>;
  deliveryType: Ref<string | undefined>;
  storedCharge?: Ref<number | null | undefined>;
}) {
  const { getShippingCost } = useNCM();

  const deliveryCharge = ref<number | null>(null);
  const deliveryChargeLoading = ref(false);
  const deliveryChargeError = ref('');

  async function fetchDeliveryCharge() {
    deliveryChargeError.value = '';
    deliveryCharge.value = null;

    const stored = options.storedCharge?.value;
    if (stored != null && stored > 0) {
      deliveryCharge.value = stored;
      return;
    }

    const destination = options.destination.value?.trim();
    const deliveryType = options.deliveryType.value || 'Door2Door';
    if (!destination) return;

    deliveryChargeLoading.value = true;
    try {
      const result = await getShippingCost(destination, deliveryType);
      deliveryCharge.value = result.charge;
      if (result.unavailable && result.charge == null) {
        deliveryChargeError.value = 'Delivery charge unavailable';
      }
    } catch (e: unknown) {
      const err = e as { data?: { message?: string } };
      deliveryChargeError.value =
        err.data?.message || 'Could not fetch delivery charge';
    } finally {
      deliveryChargeLoading.value = false;
    }
  }

  watch(
    () => [
      options.destination.value,
      options.deliveryType.value,
      options.storedCharge?.value,
    ],
    () => fetchDeliveryCharge(),
    { immediate: true }
  );

  function totalWithDelivery(productsSubtotal: number) {
    if (deliveryCharge.value == null) return productsSubtotal;
    return productsSubtotal + deliveryCharge.value;
  }

  return {
    deliveryCharge,
    deliveryChargeLoading,
    deliveryChargeError,
    fetchDeliveryCharge,
    totalWithDelivery,
  };
}
