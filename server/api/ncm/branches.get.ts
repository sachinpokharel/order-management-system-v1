import { getCached, CACHE_TTL } from '../../utils/cache';
import { fetchNcmBranches } from '../../utils/ncm.branches';

export default defineEventHandler(async () => {
  const storage = useStorage('cache');
  const cached = await storage.getItem<Awaited<ReturnType<typeof fetchNcmBranches>>>(
    'ncm:branches'
  );

  if (cached?.length) {
    return cached;
  }

  const branches = await fetchNcmBranches();

  if (branches.length) {
    await storage.setItem('ncm:branches', branches, { ttl: CACHE_TTL.cities });
  }

  return branches;
});
