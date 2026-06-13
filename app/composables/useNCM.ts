export interface NcmBranch {
  name: string;
  district: string;
  region?: string | null;
  phone?: string | null;
}

export interface NcmShippingCost {
  destination: string;
  deliveryType: string;
  charge: number | null;
  unavailable?: boolean;
}

export function useNCM() {
  async function getCities() {
    return $fetch<NcmBranch[]>('/api/ncm/cities');
  }

  async function getBranches() {
    return $fetch<NcmBranch[]>('/api/ncm/branches');
  }

  async function getShippingCost(destination: string, deliveryType = 'Door2Door') {
    return $fetch<NcmShippingCost>('/api/ncm/shipping-cost', {
      query: { destination, deliveryType },
    });
  }

  async function track(trackingId: string, orderId?: string) {
    return $fetch('/api/ncm/track', {
      query: { trackingId, orderId },
    });
  }

  async function createShipment(orderId: string, destinationCity: string) {
    return $fetch('/api/ncm/create', {
      method: 'POST',
      body: { orderId, destinationCity },
    });
  }

  async function getCustomerRating(phone: string) {
    return $fetch('/api/ncm/customer-rating', { query: { phone } });
  }

  return { getCities, getBranches, getShippingCost, track, createShipment, getCustomerRating };
}
