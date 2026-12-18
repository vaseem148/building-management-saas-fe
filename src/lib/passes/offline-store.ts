// IndexedDB storage for the gate tablet: the offline bundle per tower and the queue of scans
// made while offline. Scans keep their client event id, so a retried sync is idempotent.
import type { GateBundle, GateResult } from '../api/types';

const DB_NAME = 'binaya-gate';
const QUEUE = 'queue';
const KV = 'kv';

export interface QueuedScan {
  clientEventId: string;
  towerId: string;
  token?: string;
  code?: string;
  scannedAt: string;
  offlineResult: GateResult;
  visitorName?: string;
}

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(QUEUE))
        db.createObjectStore(QUEUE, { keyPath: 'clientEventId' });
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      opening = null;
      reject(request.error ?? new Error('IndexedDB unavailable'));
    };
  });
  return opening;
}

async function run<T>(
  store: string,
  mode: IDBTransactionMode,
  action: (objectStore: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = action(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(request ? request.result : undefined);
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB error'));
  });
}

export async function enqueueScan(scan: QueuedScan): Promise<void> {
  await run(QUEUE, 'readwrite', (store) => store.put(scan));
}

export async function queuedScans(towerId?: string): Promise<QueuedScan[]> {
  const all = ((await run(QUEUE, 'readonly', (store) => store.getAll())) ?? []) as QueuedScan[];
  return all
    .filter((scan) => !towerId || scan.towerId === towerId)
    .sort((a, b) => a.scannedAt.localeCompare(b.scannedAt));
}

export async function removeScans(ids: readonly string[]): Promise<void> {
  if (!ids.length) return;
  await run(QUEUE, 'readwrite', (store) => {
    ids.forEach((id) => store.delete(id));
  });
}

export async function saveBundle(bundle: GateBundle): Promise<void> {
  await run(KV, 'readwrite', (store) => store.put(bundle, `bundle:${bundle.towerId}`));
}

export async function loadBundle(towerId: string): Promise<GateBundle | null> {
  return ((await run(KV, 'readonly', (store) => store.get(`bundle:${towerId}`))) ??
    null) as GateBundle | null;
}

export async function usedOffline(): Promise<Set<string>> {
  const ids = ((await run(KV, 'readonly', (store) => store.get('used'))) ?? []) as string[];
  return new Set(ids);
}

export async function markUsedOffline(passId: string): Promise<void> {
  const ids = await usedOffline();
  ids.add(passId);
  await run(KV, 'readwrite', (store) => store.put([...ids], 'used'));
}

export async function clearUsedOffline(): Promise<void> {
  await run(KV, 'readwrite', (store) => store.delete('used'));
}
