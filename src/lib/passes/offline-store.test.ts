import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  clearUsedOffline,
  enqueueScan,
  markUsedOffline,
  queuedScans,
  removeScans,
  usedOffline,
} from './offline-store';

describe('offline scan queue', () => {
  it('keeps scans in scan order, dedupes by client event id and removes synced ones', async () => {
    await enqueueScan({
      clientEventId: 'b',
      towerId: 't1',
      token: 'BNY1.x.y',
      scannedAt: '2026-12-17T10:05:00Z',
      offlineResult: 'accepted',
    });
    await enqueueScan({
      clientEventId: 'a',
      towerId: 't1',
      code: 'ABC-DEFG',
      scannedAt: '2026-12-17T10:01:00Z',
      offlineResult: 'accepted',
    });
    await enqueueScan({
      clientEventId: 'a',
      towerId: 't1',
      code: 'ABC-DEFG',
      scannedAt: '2026-12-17T10:01:00Z',
      offlineResult: 'accepted',
    });
    expect((await queuedScans('t1')).map((scan) => scan.clientEventId)).toEqual(['a', 'b']);
    expect(await queuedScans('t2')).toEqual([]);
    await removeScans(['a']);
    expect((await queuedScans()).map((scan) => scan.clientEventId)).toEqual(['b']);
  });

  it('remembers passes admitted offline', async () => {
    await markUsedOffline('p1');
    await markUsedOffline('p2');
    expect([...(await usedOffline())].sort()).toEqual(['p1', 'p2']);
    await clearUsedOffline();
    expect((await usedOffline()).size).toBe(0);
  });
});
