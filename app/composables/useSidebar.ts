export function useSidebar() {
  const isOpen = useState('sidebar-mobile-open', () => false);

  function open() {
    isOpen.value = true;
  }

  function close() {
    isOpen.value = false;
  }

  function toggle() {
    isOpen.value = !isOpen.value;
  }

  watch(isOpen, (open) => {
    if (!import.meta.client) return;
    document.body.style.overflow = open ? 'hidden' : '';
  });

  onScopeDispose(() => {
    if (import.meta.client) {
      document.body.style.overflow = '';
    }
  });

  return { isOpen, open, close, toggle };
}
