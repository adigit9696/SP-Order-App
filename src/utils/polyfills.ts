/* Defensive runtime polyfills for Windows 7 browsers (Chrome/Edge <= 109, Firefox ESR <= 115) */

(function applyWin7Polyfills() {
  const g = typeof globalThis !== 'undefined' ? globalThis : window;

  if (typeof Promise !== 'undefined' && typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function') {
    (Promise as unknown as { withResolvers: <T>() => { promise: Promise<T>; resolve: (v: T | PromiseLike<T>) => void; reject: (r?: unknown) => void } }).withResolvers =
      function withResolvers<T>() {
        let resolve!: (value: T | PromiseLike<T>) => void;
        let reject!: (reason?: unknown) => void;
        const promise = new Promise<T>((res, rej) => {
          resolve = res;
          reject = rej;
        });
        return { promise, resolve, reject };
      };
  }

  if (typeof (Object as unknown as { hasOwn?: unknown }).hasOwn !== 'function') {
    (Object as unknown as { hasOwn: (o: object, k: PropertyKey) => boolean }).hasOwn =
      function hasOwn(obj: object, prop: PropertyKey): boolean {
        return Object.prototype.hasOwnProperty.call(obj, prop);
      };
  }

  if (
    typeof (Array.prototype as unknown as { at?: unknown }).at !== 'function'
  ) {
    Object.defineProperty(Array.prototype, 'at', {
      value: function at<T>(this: T[], n: number): T | undefined {
        const len = this.length;
        const idx = Math.trunc(n) || 0;
        const k = idx >= 0 ? idx : len + idx;
        if (k < 0 || k >= len) return undefined;
        return this[k];
      },
      writable: true,
      configurable: true,
    });
  }

  if (
    typeof (String.prototype as unknown as { at?: unknown }).at !== 'function'
  ) {
    Object.defineProperty(String.prototype, 'at', {
      value: function at(this: string, n: number): string | undefined {
        const len = this.length;
        const idx = Math.trunc(n) || 0;
        const k = idx >= 0 ? idx : len + idx;
        if (k < 0 || k >= len) return undefined;
        return this.charAt(k);
      },
      writable: true,
      configurable: true,
    });
  }

  if (typeof (Array.prototype as unknown as { findLast?: unknown }).findLast !== 'function') {
    Object.defineProperty(Array.prototype, 'findLast', {
      value: function findLast<T>(
        this: T[],
        predicate: (value: T, index: number, obj: T[]) => boolean,
        thisArg?: unknown
      ): T | undefined {
        for (let i = this.length - 1; i >= 0; i--) {
          if (predicate.call(thisArg, this[i], i, this)) return this[i];
        }
        return undefined;
      },
      writable: true,
      configurable: true,
    });
  }

  if (typeof Map !== 'undefined') {
    const mapProto = Map.prototype as unknown as {
      getOrInsert?: <K, V>(this: Map<K, V>, key: K, defaultValue: V) => V;
      getOrInsertComputed?: <K, V>(this: Map<K, V>, key: K, cb: (key: K) => V) => V;
    };
    if (typeof mapProto.getOrInsert !== 'function') {
      Object.defineProperty(Map.prototype, 'getOrInsert', {
        value: function getOrInsert<K, V>(this: Map<K, V>, key: K, defaultValue: V): V {
          if (this.has(key)) return this.get(key) as V;
          this.set(key, defaultValue);
          return defaultValue;
        },
        writable: true,
        configurable: true,
      });
    }
    if (typeof mapProto.getOrInsertComputed !== 'function') {
      Object.defineProperty(Map.prototype, 'getOrInsertComputed', {
        value: function getOrInsertComputed<K, V>(
          this: Map<K, V>,
          key: K,
          cb: (key: K) => V
        ): V {
          if (this.has(key)) return this.get(key) as V;
          const v = cb(key);
          this.set(key, v);
          return v;
        },
        writable: true,
        configurable: true,
      });
    }
  }

  if (typeof WeakMap !== 'undefined') {
    const wmProto = WeakMap.prototype as unknown as {
      getOrInsert?: <K extends object, V>(this: WeakMap<K, V>, key: K, defaultValue: V) => V;
      getOrInsertComputed?: <K extends object, V>(this: WeakMap<K, V>, key: K, cb: (key: K) => V) => V;
    };
    if (typeof wmProto.getOrInsert !== 'function') {
      Object.defineProperty(WeakMap.prototype, 'getOrInsert', {
        value: function getOrInsert<K extends object, V>(
          this: WeakMap<K, V>,
          key: K,
          defaultValue: V
        ): V {
          if (this.has(key)) return this.get(key) as V;
          this.set(key, defaultValue);
          return defaultValue;
        },
        writable: true,
        configurable: true,
      });
    }
    if (typeof wmProto.getOrInsertComputed !== 'function') {
      Object.defineProperty(WeakMap.prototype, 'getOrInsertComputed', {
        value: function getOrInsertComputed<K extends object, V>(
          this: WeakMap<K, V>,
          key: K,
          cb: (key: K) => V
        ): V {
          if (this.has(key)) return this.get(key) as V;
          const v = cb(key);
          this.set(key, v);
          return v;
        },
        writable: true,
        configurable: true,
      });
    }
  }

  if (typeof URL !== 'undefined' && typeof (URL as unknown as { parse?: unknown }).parse !== 'function') {
    (URL as unknown as { parse: (url: string, base?: string | URL) => URL | null }).parse =
      function parse(url: string, base?: string | URL): URL | null {
        try {
          return base !== undefined ? new URL(url, base) : new URL(url);
        } catch {
          return null;
        }
      };
  }

  if (typeof (g as { structuredClone?: unknown }).structuredClone !== 'function') {
    (g as { structuredClone: <T>(val: T) => T }).structuredClone = function structuredCloneFallback<T>(
      val: T
    ): T {
      if (val === undefined) return val;
      return JSON.parse(JSON.stringify(val)) as T;
    };
  }
})();

export {};
