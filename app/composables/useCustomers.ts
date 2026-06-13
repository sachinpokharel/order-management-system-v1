import type { Customer, Order } from '~~/server/database/schema';

export interface NcmCustomerInsight {
  available: boolean;
  found: boolean;
  phone: string;
  totalOrders: number;
  totalDelivered: number;
  totalReturned: number;
  returnRate: number;
  riskLevel: 'low' | 'medium' | 'high' | 'new' | 'unknown';
  isRepeat: boolean;
  codRiskScore: number;
  failedDeliveryCount: number;
  vendorCustomer: {
    id: number;
    name: string;
    phone: string;
    address: string;
  } | null;
  error?: string;
}

export function useCustomers() {
  async function fetchCustomers(search?: string) {
    const query = search ? { search } : {};
    return $fetch<Customer[]>('/api/customers', { query });
  }

  async function fetchCustomer(id: string) {
    return $fetch<Customer & { orders?: Order[] }>(`/api/customers/${id}`);
  }

  async function checkPhone(phone: string) {
    return $fetch<{
      exists: boolean;
      customer: Customer | null;
      ncm: NcmCustomerInsight;
    }>('/api/customers/check-phone', { query: { phone } });
  }

  async function createCustomer(data: Partial<Customer>) {
    return $fetch<Customer>('/api/customers', { method: 'POST', body: data });
  }

  async function updateCustomer(id: string, data: Partial<Customer>) {
    return $fetch<Customer>(`/api/customers/${id}`, {
      method: 'PUT',
      body: data,
    });
  }

  return {
    fetchCustomers,
    fetchCustomer,
    checkPhone,
    createCustomer,
    updateCustomer,
  };
}
