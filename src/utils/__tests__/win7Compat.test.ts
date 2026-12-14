import { describe, expect, it } from 'vitest';
import type { OrderHistoryMap } from '../../types/pharmacy';
import {
  getPendingMap,
  PIN_HASH,
  pruneOldOrderHistory,
  pureSha256Hex,
  retirePendingEntriesBulk,
  savePendingMap,
  sha256Hex,
} from '../storage';

describe('Windows 7 Browser Compatibility, PIN Auth & History Pruning', () => {
  it('computes identical SHA-256 hex digest for PIN 1234 using pure-JS fallback and rejects old password', async () => {
    const pureHash = pureSha256Hex('1234');
    expect(pureHash).toBe(PIN_HASH);

    const autoHash = await sha256Hex('1234');
    expect(autoHash).toBe(PIN_HASH);

    expect(pureSha256Hex('sarita2024')).not.toBe(PIN_HASH);
  });

  it('prunes order history older than 7 days while retaining last 7 calendar days', () => {
    const refDate = new Date(2026, 11, 12, 14, 0, 0); // 12 Dec 2026
    const stubRec = {
      orderNo: 1,
      items: [],
      savedAt: '10:00 am',
      fileName: 'TEST.XLS',
      total: 10,
      count: 1,
    };
    const hist: OrderHistoryMap = {
      '12/12/2026': [stubRec], // today (0d) -> keep
      '06/12/2026': [stubRec], // 6d ago -> keep (7th day in window)
      '05/12/2026': [stubRec], // 7d ago -> prune
      '28/11/2026': [stubRec], // prior month -> prune
    };

    const { hist: kept, prunedKeys } = pruneOldOrderHistory(hist, 7, refDate);
    expect(Object.keys(kept)).toEqual(['12/12/2026', '06/12/2026']);
    expect(prunedKeys).toEqual(['05/12/2026', '28/11/2026']);
  });

  it('retires selected carry-forward medicines in bulk without affecting unselected items', () => {
    const store: Record<string, string> = {};
    const orig = (globalThis as { localStorage?: Storage }).localStorage;
    (globalThis as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => {
        store[k] = String(v);
      },
      removeItem: (k: string) => {
        delete store[k];
      },
      clear: () => {
        Object.keys(store).forEach((k) => delete store[k]);
      },
      key: (i: number) => Object.keys(store)[i] ?? null,
      get length() {
        return Object.keys(store).length;
      },
    };
    try {
      savePendingMap({
        'DOLO 650': { since: '2026-12-10T10:00:00Z', ordQty: 2 },
        'PAN 40': { since: '2026-12-11T10:00:00Z', ordQty: 5 },
        'TELMA 40': { since: '2026-12-12T10:00:00Z', ordQty: 1 },
      });

      const res = retirePendingEntriesBulk(['dolo 650', 'TELMA 40']);
      expect(res.removedCount).toBe(2);
      expect(res.remainingKeys).toEqual(['PAN 40']);
      expect(Object.keys(getPendingMap())).toEqual(['PAN 40']);
    } finally {
      if (orig) {
        (globalThis as { localStorage: Storage }).localStorage = orig;
      } else {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      }
    }
  });

  it('applies Win7 JS runtime polyfills (Promise.withResolvers, Map.getOrInsertComputed, URL.parse, Object.hasOwn, Array.at)', async () => {
    await import('../polyfills');

    const promiseCtor = Promise as unknown as {
      withResolvers: <T>() => {
        promise: Promise<T>;
        resolve: (v: T) => void;
      };
    };
    expect(typeof promiseCtor.withResolvers).toBe('function');
    const deferred = promiseCtor.withResolvers<number>();
    deferred.resolve(42);
    await expect(deferred.promise).resolves.toBe(42);

    const objCtor = Object as unknown as {
      hasOwn: (o: object, k: PropertyKey) => boolean;
    };
    expect(typeof objCtor.hasOwn).toBe('function');
    expect(objCtor.hasOwn({ a: 1 }, 'a')).toBe(true);

    const arrWithAt = [10, 20, 30] as unknown as {
      at: (n: number) => number | undefined;
    };
    expect(arrWithAt.at(-1)).toBe(30);

    const m = new Map<string, number>();
    const mapAny = m as unknown as {
      getOrInsertComputed: (k: string, cb: () => number) => number;
    };
    expect(mapAny.getOrInsertComputed('x', () => 99)).toBe(99);
    expect(mapAny.getOrInsertComputed('x', () => 1)).toBe(99);

    const urlAny = URL as unknown as { parse: (u: string) => URL | null };
    expect(urlAny.parse('https://saritapharmacy.in/orders')?.hostname).toBe(
      'saritapharmacy.in'
    );
    expect(urlAny.parse('not a valid url')).toBeNull();
  });
});
