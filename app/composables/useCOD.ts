export function useCOD() {
  async function fetchSummary() {
    return $fetch<{
      pending: number;
      received: number;
      reconciled: number;
    }>('/api/cod/summary');
  }

  async function fetchReport(period: 'daily' | 'weekly' = 'daily') {
    return $fetch('/api/cod/report', { query: { period } });
  }

  async function reconcile(notes?: string) {
    return $fetch('/api/cod/reconcile', {
      method: 'POST',
      body: { notes },
    });
  }

  return { fetchSummary, fetchReport, reconcile };
}
