const CACHE_TTL = {
  cities: 60 * 60 * 24 * 7,
  shipping: 60 * 60 * 24,
  rating: 60 * 5,
};

export async function getCached<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number
): Promise<T> {
  const storage = useStorage('cache');
  const cached = await storage.getItem<T>(key);
  if (cached) return cached;

  const value = await fetcher();
  await storage.setItem(key, value as Parameters<typeof storage.setItem>[1], {
    ttl: ttlSeconds,
  });
  return value;
}

export { CACHE_TTL };
