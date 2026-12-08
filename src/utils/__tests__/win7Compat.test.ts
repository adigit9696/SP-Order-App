import { describe, expect, it } from 'vitest';
import { pureSha256Hex, PW_HASH, sha256Hex } from '../storage';

describe('Windows 7 Browser Compatibility & Crypto Fallback', () => {
  it('computes identical SHA-256 hex digest using pure-JS fallback when WebCrypto is unavailable', async () => {
    const pureHash = pureSha256Hex('sarita2024');
    expect(pureHash).toBe(PW_HASH);

    const autoHash = await sha256Hex('sarita2024');
    expect(autoHash).toBe(PW_HASH);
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
