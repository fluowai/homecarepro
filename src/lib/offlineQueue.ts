export interface OfflineQueueItem<T = Record<string, unknown>> {
  id: string;
  kind: 'check_in' | 'check_out' | 'evolution' | 'medication_admin';
  endpoint: string;
  method: 'POST' | 'PUT' | 'PATCH';
  payload: T;
  createdAt: string;
  attempts: number;
}

const STORAGE_KEY = 'homecarepro.offline_queue.v1';

function readStorage(): OfflineQueueItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStorage(items: OfflineQueueItem[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function enqueueOfflineAction<T = Record<string, unknown>>(
  item: Omit<OfflineQueueItem<T>, 'id' | 'createdAt' | 'attempts'>
): OfflineQueueItem<T> {
  const entry: OfflineQueueItem<T> = {
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  const current = readStorage();
  current.push(entry as OfflineQueueItem);
  writeStorage(current);
  return entry;
}

export function getOfflineQueue(): OfflineQueueItem[] {
  return readStorage();
}

export function clearOfflineQueue(): void {
  writeStorage([]);
}

/**
 * Flushes queued actions sequentially when connectivity is restored.
 */
export async function flushOfflineQueue(
  send: (item: OfflineQueueItem) => Promise<boolean>
): Promise<{ sent: number; failed: number }> {
  const queue = readStorage();
  if (queue.length === 0) return { sent: 0, failed: 0 };

  const remaining: OfflineQueueItem[] = [];
  let sent = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      const ok = await send(item);
      if (ok) {
        sent += 1;
      } else {
        remaining.push({ ...item, attempts: item.attempts + 1 });
        failed += 1;
      }
    } catch {
      remaining.push({ ...item, attempts: item.attempts + 1 });
      failed += 1;
    }
  }

  writeStorage(remaining);
  return { sent, failed };
}
