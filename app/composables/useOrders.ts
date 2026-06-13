import type { Order, OrderItem, Customer, OrderDeliveryType } from '~~/server/database/schema';

export type OrderWithRelations = Order & {
  customer?: Customer;
  items?: OrderItem[];
  creator?: { id: string; name: string; email: string };
  deliveryCharge?: number;
  codToCollect?: number;
  grandTotal?: number;
  productLineCount?: number;
  totalProductQuantity?: number;
};

export function getOrderTotalAmount(
  productsSubtotal: number,
  deliveryCharge?: number | null
): number {
  return Math.round((productsSubtotal + (deliveryCharge ?? 0)) * 100) / 100;
}

export function getCodToCollect(codAmount: number): number {
  return Math.round(codAmount * 100) / 100;
}

export function useOrders() {
  async function fetchOrders(params?: {
    status?: string;
    source?: string;
    search?: string;
    createdBy?: string;
  }) {
    return $fetch<OrderWithRelations[]>('/api/orders', { query: params });
  }

  async function fetchOrder(id: string) {
    return $fetch<OrderWithRelations & { trackingLogs?: any[]; shipments?: any[] }>(
      `/api/orders/${id}`
    );
  }

  async function createOrder(data: {
    customerId: string;
    source: string;
    deliveryType?: OrderDeliveryType;
    codAmount?: number;
    notes?: string;
    items: { productName: string; quantity: number; unitPrice: number }[];
  }) {
    return $fetch('/api/orders', { method: 'POST', body: data });
  }

  async function updateOrder(id: string, data: Record<string, unknown>) {
    return $fetch(`/api/orders/${id}`, { method: 'PUT', body: data });
  }

  async function confirmOrder(id: string) {
    return $fetch(`/api/orders/${id}/confirm`, { method: 'POST' });
  }

  async function cancelOrder(id: string) {
    return $fetch(`/api/orders/${id}/cancel`, { method: 'POST' });
  }

  async function dispatchOrder(id: string, destinationCity: string) {
    return $fetch<OrderWithRelations & { shipments?: { destinationCity?: string | null }[] }>(
      `/api/orders/${id}/dispatch`,
      {
        method: 'POST',
        body: { destinationCity },
      }
    );
  }

  async function bulkUpload(csv: string) {
    return $fetch('/api/orders/bulk-upload', {
      method: 'POST',
      body: { csv },
    });
  }

  return {
    fetchOrders,
    fetchOrder,
    createOrder,
    updateOrder,
    confirmOrder,
    cancelOrder,
    dispatchOrder,
    bulkUpload,
  };
}

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'packed',
  'dispatched',
  'in_transit',
  'delivered',
  'returned',
  'cancelled',
] as const;

export const FULL_EDIT_ORDER_STATUSES = ['pending', 'confirmed', 'packed'] as const;

export const NOTES_ONLY_EDIT_ORDER_STATUSES = [
  'dispatched',
  'in_transit',
  'delivered',
  'returned',
  'cancelled',
] as const;

export function isOrderEditable(status: string): boolean {
  return (
    FULL_EDIT_ORDER_STATUSES.includes(status as (typeof FULL_EDIT_ORDER_STATUSES)[number]) ||
    NOTES_ONLY_EDIT_ORDER_STATUSES.includes(
      status as (typeof NOTES_ONLY_EDIT_ORDER_STATUSES)[number]
    )
  );
}

export function isOrderFullyEditable(status: string): boolean {
  return FULL_EDIT_ORDER_STATUSES.includes(
    status as (typeof FULL_EDIT_ORDER_STATUSES)[number]
  );
}

export const ORDER_SOURCES = [
  'tiktok',
  'facebook',
  'messenger',
  'whatsapp',
  'phone',
] as const;

export const ORDER_DELIVERY_TYPES = [
  'Door2Door',
  'Door2Branch',
  'Branch2Door',
  'Branch2Branch',
] as const;

export function deliveryTypeLabel(type: string): string {
  const map: Record<string, string> = {
    Door2Door: 'Door to Door',
    Door2Branch: 'Door to Branch',
    Branch2Door: 'Branch to Door',
    Branch2Branch: 'Branch to Branch',
  };
  return map[type] || type;
}

export function deliveryTypeDescription(type: string): string {
  const map: Record<string, string> = {
    Door2Door: 'NCM picks up from sender and delivers to customer address',
    Door2Branch: 'NCM picks up from sender; customer collects at NCM branch',
    Branch2Door: 'Sender drops at NCM branch; NCM delivers to customer address',
    Branch2Branch: 'Sender drops at branch; customer collects at destination branch',
  };
  return map[type] || '';
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-800',
    confirmed: 'bg-blue-100 text-blue-800',
    packed: 'bg-indigo-100 text-indigo-800',
    dispatched: 'bg-purple-100 text-purple-800',
    in_transit: 'bg-purple-100 text-purple-800',
    delivered: 'bg-green-100 text-green-800',
    returned: 'bg-red-100 text-red-800',
    cancelled: 'bg-gray-100 text-gray-600',
  };
  return map[status] || 'bg-gray-100 text-gray-600';
}

export function sourceLabel(source: string): string {
  const map: Record<string, string> = {
    tiktok: 'TikTok',
    facebook: 'Facebook',
    messenger: 'Messenger',
    whatsapp: 'WhatsApp',
    phone: 'Phone',
  };
  return map[source] || source;
}
