import { ofetch } from 'ofetch';
import {
  getNcmConfig,
  getNcmOriginBranch,
  mapDeliveryTypeToShippingRateType,
  parseNcmShippingCharge,
} from './ncm.mapping';

export async function ncmFetch<T>(
  path: string,
  options: { method?: string; body?: Record<string, unknown>; version?: 'v1' | 'v2' } = {}
): Promise<T> {
  const { apiKey, v1Url, v2Url } = getNcmConfig();
  const baseUrl = options.version === 'v2' ? v2Url : v1Url;

  if (!apiKey) {
    throw createError({
      statusCode: 503,
      message: 'NCM API is not configured. Set NUXT_NCM_API_KEY in .env',
    });
  }

  return ofetch<T>(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Token ${apiKey}`,
      'Content-Type': 'application/json',
    },
    ...(options.body !== undefined ? { body: options.body } : {}),
  });
}

/** @deprecated Use getNcmBranches — kept for backwards compatibility */
export async function getNcmCities() {
  return getNcmBranches();
}

export async function getNcmBranches() {
  return ncmFetch<any>('/branches', { version: 'v2' });
}

export async function getShippingCost(
  destination: string,
  deliveryType = 'Door2Door'
) {
  const { apiKey } = getNcmConfig();
  const originBranch = await getNcmOriginBranch();

  if (!apiKey) {
    return { charge: null, unavailable: true };
  }

  const rateType = mapDeliveryTypeToShippingRateType(deliveryType);
  // NCM docs: GET /api/v1/shipping-rate?creation=&destination=&type=
  const response = await ncmFetch<unknown>(
    `/shipping-rate?creation=${encodeURIComponent(originBranch)}&destination=${encodeURIComponent(destination)}&type=${encodeURIComponent(rateType)}`,
    { version: 'v1' }
  );

  return {
    charge: parseNcmShippingCharge(response),
    raw: response,
  };
}

/** Fetch order status history from NCM — `id` is the NCM order ID (`orderid` from create). */
export async function trackNcmOrder(ncmOrderId: string) {
  try {
    return await ncmFetch<any>(
      `/order/status?id=${encodeURIComponent(ncmOrderId)}`
    );
  } catch (error: unknown) {
    const err = error as {
      statusCode?: number;
      data?: Record<string, unknown>;
      message?: string;
    };
    const ncmError =
      typeof err.data?.Error === 'string'
        ? err.data.Error
        : typeof err.data?.error === 'string'
          ? err.data.error
          : undefined;

    throw createError({
      statusCode: err.statusCode === 404 ? 404 : 502,
      message: ncmError || err.message || 'NCM order status lookup failed',
      data: err.data,
    });
  }
}

export async function createNcmOrder(payload: Record<string, unknown>) {
  try {
    return await ncmFetch<any>('/order/create', {
      method: 'POST',
      body: payload,
    });
  } catch (error: unknown) {
    const err = error as {
      statusCode?: number;
      data?: Record<string, unknown>;
      message?: string;
    };
    const ncmErrors = err.data?.Error ?? err.data?.error ?? err.data?.errors;
    let message = err.message || 'NCM order create failed';

    if (ncmErrors && typeof ncmErrors === 'object') {
      message = Object.entries(ncmErrors as Record<string, unknown>)
        .map(([field, value]) => `${field}: ${String(value)}`)
        .join('; ');
    } else if (typeof err.data?.message === 'string') {
      message = err.data.message;
    } else if (typeof err.data?.Message === 'string') {
      message = err.data.Message;
    }

    throw createError({
      statusCode: err.statusCode === 400 ? 400 : 502,
      message,
      data: err.data,
    });
  }
}

export async function getNcmCustomerRating(phone: string) {
  return ncmFetch<{
    phone: string;
    total_orders: number;
    total_delivered: number;
    total_returned: number;
  }>(`/vendor/ratings?phone=${encodeURIComponent(phone)}`, { version: 'v2' });
}

export async function getNcmVendorCustomers(phone: string) {
  return ncmFetch<{
    count: number;
    results: Array<{
      id: number;
      name: string;
      phone: string;
      address: string;
    }>;
  }>(`/vendor/customers?phone=${encodeURIComponent(phone)}&page_size=1`, {
    version: 'v2',
  });
}
