import { getNcmBranches } from './ncm.client';
import { getNcmConfig } from './ncm.mapping';

export interface NcmBranch {
  name: string;
  district: string;
  region?: string | null;
  phone?: string | null;
}

function normalizeBranchItem(item: unknown, fallbackName = ''): NcmBranch | null {
  if (typeof item === 'string') {
    const name = item.trim();
    return name ? { name, district: '' } : null;
  }

  if (Array.isArray(item)) {
    const name = String(item[0] || '').trim();
    const district = String(item[2] || item[1] || '').trim();
    return name ? { name, district } : null;
  }

  if (!item || typeof item !== 'object') {
    return fallbackName ? { name: fallbackName, district: '' } : null;
  }

  const record = item as Record<string, unknown>;
  const name = String(
    record.name ||
      record.branch ||
      record.branch_name ||
      record.destination ||
      record.title ||
      record.code ||
      fallbackName ||
      ''
  ).trim();

  if (!name) return null;

  return {
    name,
    district: String(
      record.district || record.district_name || record.districtName || ''
    ).trim(),
    region: record.region ? String(record.region).trim() : null,
    phone: record.phone ? String(record.phone).trim() : null,
  };
}

function collectBranchItems(raw: unknown): unknown[] {
  if (!raw) return [];

  if (Array.isArray(raw)) return raw;

  if (typeof raw !== 'object') return [];

  const record = raw as Record<string, unknown>;
  const candidates = [
    record.data,
    record.results,
    record.branches,
    record.branch_list,
    record.items,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
    if (candidate && typeof candidate === 'object') {
      const nested = candidate as Record<string, unknown>;
      if (Array.isArray(nested.data)) return nested.data;
      if (Array.isArray(nested.branches)) return nested.branches;
      if (Array.isArray(nested.results)) return nested.results;
    }
  }

  const skip = new Set(['success', 'message', 'count', 'next', 'previous', 'status']);
  const entries = Object.entries(record).filter(([key]) => !skip.has(key));

  if (entries.length && entries.every(([key]) => key === key.toUpperCase())) {
    return entries.map(([name, value]) =>
      typeof value === 'object' && value ? { name, ...(value as object) } : { name }
    );
  }

  return [];
}

export function normalizeNcmBranches(raw: unknown): NcmBranch[] {
  const items = collectBranchItems(raw);
  const branches = items
    .map((item) => normalizeBranchItem(item))
    .filter((branch): branch is NcmBranch => !!branch);

  const unique = new Map<string, NcmBranch>();
  for (const branch of branches) {
    unique.set(branch.name.toUpperCase(), branch);
  }

  return Array.from(unique.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchNcmBranches(): Promise<NcmBranch[]> {
  const { apiKey } = getNcmConfig();

  if (!apiKey) {
    throw createError({
      statusCode: 503,
      message: 'NCM API key is not configured. Set NUXT_NCM_API_KEY in .env',
    });
  }

  const branches = normalizeNcmBranches(await getNcmBranches());

  if (!branches.length) {
    throw createError({
      statusCode: 502,
      message: 'NCM v2 returned no branches. Check your API key and try again.',
    });
  }

  return branches;
}

export function findNcmBranch(
  branches: NcmBranch[],
  branchName: string
): NcmBranch | undefined {
  const normalized = branchName.trim().toUpperCase();
  return branches.find((branch) => branch.name.toUpperCase() === normalized);
}
