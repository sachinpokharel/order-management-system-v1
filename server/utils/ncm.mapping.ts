import { eq } from 'drizzle-orm';
import type { OrderStatus, CodStatus } from '../database/schema';
import { settings } from '../database/schema';

export interface NcmStatusMapping {
  orderStatus: OrderStatus;
  codStatus?: CodStatus;
  message: string;
}

const NCM_STATUS_MAP: Record<string, NcmStatusMapping> = {
  'Drop off Order Created': {
    orderStatus: 'confirmed',
    message: 'Order confirmed, ready for pickup',
  },
  'Drop off Order Collected': {
    orderStatus: 'packed',
    message: 'Package picked up from warehouse',
  },
  'Sent for Delivery': {
    orderStatus: 'in_transit',
    message: 'Out for delivery',
  },
  Delivered: {
    orderStatus: 'delivered',
    codStatus: 'received',
    message: 'Successfully delivered',
  },
  'Delivery Failed': {
    orderStatus: 'returned',
    message: 'Delivery attempt failed',
  },
  'Returned to Sender': {
    orderStatus: 'returned',
    message: 'Package returned to sender',
  },
};

export function mapNcmStatus(ncmStatus: string): NcmStatusMapping {
  return (
    NCM_STATUS_MAP[ncmStatus] || {
      orderStatus: 'in_transit',
      message: ncmStatus,
    }
  );
}

export function getNcmConfig() {
  const config = useRuntimeConfig();
  const legacyV1Url = process.env.NUXT_NCM_API_URL;
  const v1Url =
    (config.ncmApiV1Url as string) ||
    legacyV1Url ||
    'https://portal.nepalcanmove.com/api/v1';
  const v2Url =
    (config.ncmApiV2Url as string) ||
    v1Url.replace(/\/v1\/?$/, '/v2');

  return {
    apiKey: (config.ncmApiKey as string) || process.env.NUXT_NCM_API_KEY || '',
    v1Url,
    v2Url,
    originBranch: (config.ncmOriginBranch as string) || 'TINKUNE',
  };
}

/** Origin branch for shipping rates and dispatch — settings override env default */
export async function getNcmOriginBranch(): Promise<string> {
  try {
    const db = useDB();
    const row = await db
      .select({ businessBranch: settings.businessBranch })
      .from(settings)
      .where(eq(settings.id, 1))
      .get();
    const branch = row?.businessBranch?.trim();
    if (branch) return branch;
  } catch {
    // Fall back during migrations or if settings is unavailable
  }
  return getNcmConfig().originBranch;
}

const DEFAULT_NCM_PACKAGE_TYPE = '5716 # Clothes Valets';

/** Package type for NCM order create — from settings */
export async function getNcmPackageType(): Promise<string> {
  try {
    const db = useDB();
    const row = await db
      .select({ packageType: settings.packageType })
      .from(settings)
      .where(eq(settings.id, 1))
      .get();
    const packageType = row?.packageType?.trim();
    if (packageType) return packageType;
  } catch {
    // Fall back during migrations or if settings is unavailable
  }
  return DEFAULT_NCM_PACKAGE_TYPE;
}

export function formatNcmPackageName(packageType: string): string {
  const trimmed = packageType.trim();
  const withoutId = trimmed.replace(/^\d+\s*#\s*/, '').trim();
  return withoutId || trimmed;
}

export function formatNcmBranchName(branch: string): string {
  return branch.trim().toUpperCase();
}

export function formatPhoneForNcm(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('977')) digits = digits.slice(3);
  if (digits.startsWith('91') && digits.length > 10) digits = digits.slice(2);
  digits = digits.replace(/^0+/, '');
  return digits;
}

/** NCM shipping-rate API `type` param for each order delivery type */
export function mapDeliveryTypeToShippingRateType(deliveryType: string): string {
  const map: Record<string, string> = {
    Door2Door: 'Pickup/Collect',
    Branch2Door: 'Send',
    Door2Branch: 'D2B',
    Branch2Branch: 'B2B',
  };
  return map[deliveryType] || 'Pickup/Collect';
}

export function parseNcmShippingCharge(response: unknown): number | null {
  if (response == null) return null;

  if (typeof response === 'number' && !Number.isNaN(response)) {
    return response;
  }

  if (typeof response === 'string') {
    const parsed = parseFloat(response);
    return Number.isNaN(parsed) ? null : parsed;
  }

  if (typeof response !== 'object') return null;

  const record = response as Record<string, unknown>;
  const nested = record.data;
  const candidates = [
    record.charge,
    record.delivery_charge,
    record.deliveryCharge,
    record.rate,
    record.shipping_charge,
    record.shippingCharge,
    record.price,
    typeof nested === 'object' && nested ?
      (nested as Record<string, unknown>).delivery_charge
    : undefined,
    typeof nested === 'object' && nested ?
      (nested as Record<string, unknown>).rate
    : undefined,
  ];

  for (const value of candidates) {
    if (value == null || value === '') continue;
    const parsed = parseFloat(String(value));
    if (!Number.isNaN(parsed)) return parsed;
  }

  return null;
}

export function parseNcmCreateOrderResponse(response: unknown): {
  orderId: string | null;
  message: string | null;
  trackingId: string | null;
} {
  if (!response || typeof response !== 'object') {
    return { orderId: null, message: null, trackingId: null };
  }

  const record = response as Record<string, unknown>;
  const orderIdRaw =
    record.orderid ??
    record.order_id ??
    record.orderId ??
    record.id;
  const orderId = orderIdRaw != null ? String(orderIdRaw) : null;
  const trackingIdRaw =
    record.tracking_id ?? record.trackingId ?? orderIdRaw;
  const trackingId = trackingIdRaw != null ? String(trackingIdRaw) : null;
  const message =
    typeof record.Message === 'string'
      ? record.Message
      : typeof record.message === 'string'
        ? record.message
        : null;

  return { orderId, message, trackingId };
}

export interface NcmOrderStatusEntry {
  orderid: string;
  status: string;
  addedTime?: string;
}

export function parseNcmOrderStatusResponse(response: unknown): {
  statuses: NcmOrderStatusEntry[];
  latestStatus: string | null;
} {
  const list = Array.isArray(response)
    ? response
    : response && typeof response === 'object'
      ? [response]
      : [];

  const statuses: NcmOrderStatusEntry[] = [];

  for (const item of list) {
    const record = item as Record<string, unknown>;
    const status = record.status != null ? String(record.status).trim() : '';
    if (!status) continue;

    const orderidRaw = record.orderid ?? record.orderId ?? record.id;
    statuses.push({
      orderid: orderidRaw != null ? String(orderidRaw) : '',
      status,
      addedTime:
        typeof record.added_time === 'string'
          ? record.added_time
          : typeof record.addedTime === 'string'
            ? record.addedTime
            : undefined,
    });
  }

  return {
    statuses,
    latestStatus: statuses[0]?.status ?? null,
  };
}
