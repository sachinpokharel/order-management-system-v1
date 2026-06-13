import { getCached, CACHE_TTL } from './cache';
import { getNcmCustomerRating, getNcmVendorCustomers } from './ncm.client';
import { formatPhoneForNcm, getNcmConfig } from './ncm.mapping';

export type NcmRiskLevel = 'low' | 'medium' | 'high' | 'new' | 'unknown';

export interface NcmCustomerInsight {
  available: boolean;
  found: boolean;
  phone: string;
  totalOrders: number;
  totalDelivered: number;
  totalReturned: number;
  returnRate: number;
  riskLevel: NcmRiskLevel;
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

function isNotFoundError(error: unknown): boolean {
  const err = error as {
    statusCode?: number;
    status?: number;
    response?: { status?: number };
    message?: string;
  };
  const status = err.statusCode ?? err.status ?? err.response?.status;
  if (status === 404) return true;
  return Boolean(err.message?.toLowerCase().includes('no customer found'));
}

function computeRisk(
  totalOrders: number,
  totalReturned: number
): Pick<NcmCustomerInsight, 'riskLevel' | 'codRiskScore' | 'isRepeat' | 'failedDeliveryCount'> {
  if (totalOrders <= 0) {
    return {
      riskLevel: 'new',
      codRiskScore: 40,
      isRepeat: false,
      failedDeliveryCount: 0,
    };
  }

  const returnRate = totalReturned / totalOrders;

  if (returnRate >= 0.3 || totalReturned >= 3) {
    return {
      riskLevel: 'high',
      codRiskScore: 85,
      isRepeat: true,
      failedDeliveryCount: totalReturned,
    };
  }

  if (returnRate >= 0.15 || totalReturned >= 1) {
    return {
      riskLevel: 'medium',
      codRiskScore: 65,
      isRepeat: true,
      failedDeliveryCount: totalReturned,
    };
  }

  return {
    riskLevel: 'low',
    codRiskScore: 20,
    isRepeat: true,
    failedDeliveryCount: totalReturned,
  };
}

export async function lookupNcmCustomerInsight(phone: string): Promise<NcmCustomerInsight> {
  const formattedPhone = formatPhoneForNcm(phone);

  if (!formattedPhone) {
    return {
      available: false,
      found: false,
      phone: '',
      totalOrders: 0,
      totalDelivered: 0,
      totalReturned: 0,
      returnRate: 0,
      riskLevel: 'unknown',
      isRepeat: false,
      codRiskScore: 0,
      failedDeliveryCount: 0,
      vendorCustomer: null,
      error: 'Invalid phone number',
    };
  }

  const { apiKey } = getNcmConfig();
  if (!apiKey) {
    return {
      available: false,
      found: false,
      phone: formattedPhone,
      totalOrders: 0,
      totalDelivered: 0,
      totalReturned: 0,
      returnRate: 0,
      riskLevel: 'unknown',
      isRepeat: false,
      codRiskScore: 0,
      failedDeliveryCount: 0,
      vendorCustomer: null,
    };
  }

  try {
    const insight = await getCached(
      `ncm:rating:${formattedPhone}`,
      async () => {
        let rating: Awaited<ReturnType<typeof getNcmCustomerRating>> | null = null;
        let vendorCustomer: NcmCustomerInsight['vendorCustomer'] = null;

        try {
          rating = await getNcmCustomerRating(formattedPhone);
        } catch (error) {
          if (!isNotFoundError(error)) throw error;
        }

        try {
          const vendorCustomers = await getNcmVendorCustomers(formattedPhone);
          vendorCustomer = vendorCustomers.results[0] || null;
        } catch (error) {
          if (!isNotFoundError(error)) throw error;
        }

        const totalOrders = rating?.total_orders ?? 0;
        const totalDelivered = rating?.total_delivered ?? 0;
        const totalReturned = rating?.total_returned ?? 0;
        const returnRate = totalOrders > 0 ? totalReturned / totalOrders : 0;
        const risk = computeRisk(totalOrders, totalReturned);
        const found = totalOrders > 0 || !!vendorCustomer;

        return {
          available: true,
          found,
          phone: rating?.phone || formattedPhone,
          totalOrders,
          totalDelivered,
          totalReturned,
          returnRate,
          ...risk,
          isRepeat: risk.isRepeat || !!vendorCustomer,
          vendorCustomer,
        } satisfies NcmCustomerInsight;
      },
      CACHE_TTL.rating
    );

    return insight;
  } catch (error: any) {
    return {
      available: true,
      found: false,
      phone: formattedPhone,
      totalOrders: 0,
      totalDelivered: 0,
      totalReturned: 0,
      returnRate: 0,
      riskLevel: 'unknown',
      isRepeat: false,
      codRiskScore: 0,
      failedDeliveryCount: 0,
      vendorCustomer: null,
      error: error?.message || 'Failed to fetch NCM customer history',
    };
  }
}
