import { unlinkSync } from 'node:fs';
import {
  mkdir,
  open,
  readFile,
  unlink,
} from 'node:fs/promises';
import { join } from 'node:path';

const hubDir = join(process.cwd(), '.data/hub');
const lockPath = join(hubDir, '.migration.lock');

interface MigrationLockInfo {
  pid: number;
  startedAt: number;
}

let lockHeld = false;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isProcessAlive(pid: number): boolean {
  if (!pid || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function readLockInfo(): Promise<MigrationLockInfo | null> {
  try {
    const raw = await readFile(lockPath, 'utf-8');
    return JSON.parse(raw) as MigrationLockInfo;
  } catch {
    return null;
  }
}

async function removeStaleLockIfNeeded(): Promise<void> {
  const lock = await readLockInfo();
  if (!lock) {
    await unlink(lockPath).catch(() => {});
    return;
  }

  const lockAgeMs = Date.now() - lock.startedAt;
  const isStale = !isProcessAlive(lock.pid) || lockAgeMs > 120_000;

  if (isStale) {
    await unlink(lockPath).catch(() => {});
  }
}

async function acquireMigrationLock() {
  await mkdir(hubDir, { recursive: true });

  for (let attempt = 0; attempt < 80; attempt++) {
    await removeStaleLockIfNeeded();

    try {
      const handle = await open(lockPath, 'wx');
      const info: MigrationLockInfo = {
        pid: process.pid,
        startedAt: Date.now(),
      };
      await handle.writeFile(JSON.stringify(info), 'utf-8');
      await handle.close();
      lockHeld = true;
      return;
    } catch {
      await sleep(150 + attempt * 75);
    }
  }

  throw new Error(
    'Database migration lock timeout. Stop all extra dev servers and retry.'
  );
}

async function releaseMigrationLock() {
  lockHeld = false;
  await unlink(lockPath).catch(() => {});
}

function registerLockCleanup() {
  const cleanup = () => {
    if (!lockHeld) return;
    try {
      unlinkSync(lockPath);
    } catch {
      // Best effort during shutdown
    }
    lockHeld = false;
  };

  process.once('exit', cleanup);
  process.once('SIGINT', cleanup);
  process.once('SIGTERM', cleanup);
}

async function runWithBusyRetry<T>(fn: () => Promise<T>, retries = 6): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const message = String(error?.message || error?.cause?.message || '');
      const isBusy =
        message.includes('SQLITE_BUSY') || message.includes('database is locked');

      if (!isBusy || attempt === retries - 1) {
        throw error;
      }

      await sleep(300 * (attempt + 1));
    }
  }

  throw lastError;
}

export default defineNitroPlugin(() => {
  if (!import.meta.dev) return;

  const hub = useRuntimeConfig().hub;
  if (!hub?.database) return;

  registerLockCleanup();

  hubHooks.hookOnce('bindings:ready', async () => {
    try {
      if (hub.remote && hub.projectKey) {
        await applyRemoteDatabaseMigrations(hub);
        await applyRemoteDatabaseQueries(hub);
        return;
      }

      await acquireMigrationLock();

      try {
        await runWithBusyRetry(() => applyDatabaseMigrations(hub));
        await runWithBusyRetry(() => applyDatabaseQueries(hub));
      } finally {
        await releaseMigrationLock();
      }
    } catch (error) {
      console.error('[database-migrations]', error);
    } finally {
      await hubHooks.callHookParallel('database:migrations:done');
    }
  });
});
