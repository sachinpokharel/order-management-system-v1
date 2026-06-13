import type { ToastType } from '~/components/ui/Toast.vue';

interface ToastOptions {
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

interface Toast {
  add: (options: ToastOptions) => string;
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
  warning: (title: string, description?: string) => string;
  info: (title: string, description?: string) => string;
  remove: (id: string) => void;
  clear: () => void;
}

export function useToast(): Toast {
  const injected = inject<Toast | null>('toast', null);
  if (injected) {
    return injected;
  }

  if (import.meta.client) {
    const windowToast = (window as unknown as { $toast?: Toast }).$toast;
    if (windowToast) return windowToast;
  }

  if (import.meta.server) {
    return {
      add: () => '',
      success: () => '',
      error: () => '',
      warning: () => '',
      info: () => '',
      remove: () => {},
      clear: () => {},
    };
  }

  console.warn(
    'Toast system not initialized. Make sure UiToastContainer wraps your app.'
  );
  return {
    add: () => '',
    success: () => '',
    error: () => '',
    warning: () => '',
    info: () => '',
    remove: () => {},
    clear: () => {},
  };
}
