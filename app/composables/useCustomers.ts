import type { Customer, Order } from '~~/server/database/schema';
import { normalizePhone } from '~~/shared/utils/phone';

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
    }>('/api/customers/check-phone', { query: { phone: normalizePhone(phone) } });
  }

  async function createCustomer(data: Partial<Customer>) {
    return $fetch<Customer>('/api/customers', {
      method: 'POST',
      body: {
        ...data,
        phone: data.phone ? normalizePhone(data.phone) : data.phone,
        alternatePhone: data.alternatePhone
          ? normalizePhone(data.alternatePhone)
          : data.alternatePhone,
      },
    });
  }

  async function updateCustomer(id: string, data: Partial<Customer>) {
    return $fetch<Customer>(`/api/customers/${id}`, {
      method: 'PUT',
      body: {
        ...data,
        ...(data.phone !== undefined
          ? { phone: normalizePhone(data.phone) }
          : {}),
        ...(data.alternatePhone !== undefined
          ? {
              alternatePhone: data.alternatePhone
                ? normalizePhone(data.alternatePhone)
                : null,
            }
          : {}),
      },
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
