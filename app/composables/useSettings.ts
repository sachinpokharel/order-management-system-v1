// API response shape (flat)
interface ApiSettings {
  id: number;
  businessName: string | null;
  currency: string | null;
  businessBranch: string | null;
  packageType: string | null;
  defaultMargin: number | null;
  lowStockAlert: boolean | number | null;
  outOfStockAlert: boolean | number | null;
  emailDailyReport: boolean | number | null;
  updatedAt: string | null;
}

export type CurrencyCode = 'EUR' | 'USD' | 'GBP' | 'NPR';

// Frontend shape (nested for UI)
export interface Settings {
  businessName: string;
  currency: CurrencyCode;
  businessBranch: string;
  packageType: string;
  defaultMargin: number;
  stockAlerts: {
    lowStock: boolean;
    outOfStock: boolean;
    emailDaily: boolean;
  };
}

// Transform API response to frontend shape
function transformFromApi(api: ApiSettings): Settings {
  return {
    businessName: api.businessName ?? 'OpenStock Inc.',
    currency: (api.currency as Settings['currency']) ?? 'NPR',
    businessBranch: api.businessBranch ?? 'TINKUNE',
    packageType: api.packageType ?? '5716 # Clothes Valets',
    defaultMargin: api.defaultMargin ?? 30,
    stockAlerts: {
      lowStock: Boolean(api.lowStockAlert),
      outOfStock: Boolean(api.outOfStockAlert),
      emailDaily: Boolean(api.emailDailyReport),
    },
  };
}

// Transform frontend shape to API payload
function transformToApi(settings: Settings): Partial<ApiSettings> {
  return {
    businessName: settings.businessName,
    currency: settings.currency,
    businessBranch: settings.businessBranch,
    packageType: settings.packageType,
    defaultMargin: settings.defaultMargin,
    lowStockAlert: settings.stockAlerts.lowStock,
    outOfStockAlert: settings.stockAlerts.outOfStock,
    emailDailyReport: settings.stockAlerts.emailDaily,
  };
}

export const useSettings = () => {
  const requestFetch = useRequestFetch();
  const { data: rawSettings, refresh } = useAsyncData<ApiSettings>(
    'settings',
    (): Promise<ApiSettings> => requestFetch<ApiSettings>('/api/settings')
  );

  // Transform raw API data to frontend shape
  const settings = computed<Settings | null>(() => {
    if (!rawSettings.value) return null;
    return transformFromApi(rawSettings.value);
  });

  const currencySymbol = computed(() => {
    switch (settings.value?.currency) {
      case 'EUR':
        return '€';
      case 'USD':
        return '$';
      case 'GBP':
        return '£';
      case 'NPR':
        return 'Rs.';
      default:
        return 'Rs.';
    }
  });

  const currencyIcon = computed(() => {
    switch (settings.value?.currency) {
      case 'EUR':
        return 'lucide:euro';
      case 'USD':
        return 'lucide:dollar-sign';
      case 'GBP':
        return 'lucide:pound-sterling';
      case 'NPR':
        return 'npr:nepalese-rupee';
      default:
        return 'npr:nepalese-rupee';
    }
  });

  async function updateSettings(newSettings: Settings) {
    try {
      await $fetch('/api/settings', {
        method: 'POST',
        body: transformToApi(newSettings),
      });
      await refresh();
      return true;
    } catch (e) {
      console.error('Failed to save settings', e);
      return false;
    }
  }

  return {
    settings,
    currencySymbol,
    currencyIcon,
    updateSettings,
    refresh,
  };
};
