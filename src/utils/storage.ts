import type {
  ActivityLogEntry,
  CarryForwardQueue,
  NotReceivedLogEntry,
  OrderDraft,
  OrderHistoryMap,
  OrderHistoryRecord,
  PendingEntry,
  Supplier,
  SupplierHistoryMap,
} from '../types/pharmacy';

export const STORAGE_KEYS = {
  AUTH_TS: 'sarita_auth_ts',
  AUTOSAVE_DRAFT: 'sarita_order_autosave_draft',
  LOW_STOCK_THRESHOLD: 'sarita_low_stock_threshold',
  ORDER_HISTORY: 'sarita_orders',
  ORDER_COUNTER: 'sarita_order_counter',
  ACTIVITY_LOG: 'sarita_activity_log',
  STAFF_NAME: 'sarita_staff_name',
  PENDING_SINCE: 'sarita_pending_since',
  STALE_DAYS_THRESHOLD: 'sarita_stale_days_threshold',
  CF_STALE_DAYS_THRESHOLD: 'sarita_cf_stale_days_threshold',
  NOT_RECEIVED_LOG: 'sarita_not_received_log',
  CARRY_FORWARD_QUEUE: 'sarita_carry_forward_queue',
  AI_KEY: 'sarita_gemini_api_key',
  AI_MODEL: 'sarita_gemini_model',
  SUPPLIERS: 'sarita_suppliers',
  SUPPLIER_ID_COUNTER: 'sarita_supplier_id_counter',
  SUPPLIER_HISTORY: 'sarita_supplier_purchase_history',
  MANUAL_SUPPLIER_OVERRIDE: 'sarita_manual_supplier_override',
  SUPPLIER_SEED_FLAG: 'sarita_supplier_seed_v1_applied',
  SIDEBAR_COLLAPSED: 'sarita_sidebar_collapsed',
} as const;

export const BACKUP_KEYS: readonly string[] = [
  STORAGE_KEYS.AUTOSAVE_DRAFT,
  STORAGE_KEYS.ORDER_HISTORY,
  STORAGE_KEYS.ORDER_COUNTER,
  STORAGE_KEYS.STAFF_NAME,
  STORAGE_KEYS.ACTIVITY_LOG,
  STORAGE_KEYS.PENDING_SINCE,
  STORAGE_KEYS.STALE_DAYS_THRESHOLD,
  STORAGE_KEYS.CF_STALE_DAYS_THRESHOLD,
  STORAGE_KEYS.NOT_RECEIVED_LOG,
  STORAGE_KEYS.AI_KEY,
  STORAGE_KEYS.AI_MODEL,
  STORAGE_KEYS.SUPPLIERS,
  STORAGE_KEYS.LOW_STOCK_THRESHOLD,
  STORAGE_KEYS.SUPPLIER_HISTORY,
  STORAGE_KEYS.MANUAL_SUPPLIER_OVERRIDE,
];

export const AI_MODEL_DEFAULT = 'gemini-3.6-flash';
export const AUTH_TIMEOUT_MS = 8 * 3600 * 1000; // 8 hours
export const HISTORY_RETENTION_DAYS = 7;
export const PIN_HASH =
  '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4';
export const PW_HASH = PIN_HASH;

function normKey(name: string): string {
  return String(name || '')
    .toUpperCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function fmtDateKeySortLocal(a: string, b: string): number {
  const toTime = (k: string) => {
    const p = k.split('/');
    return new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0])).getTime();
  };
  return toTime(b) - toTime(a);
}

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

export function pureSha256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const withOne = bytes.length + 1;
  const paddedLen = Math.ceil((withOne + 8) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ];
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }

    H[0] = (H[0] + a) | 0;
    H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0;
    H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0;
    H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0;
    H[7] = (H[7] + h) | 0;
  }

  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

export async function sha256Hex(text: string): Promise<string> {
  if (
    typeof crypto !== 'undefined' &&
    crypto.subtle &&
    typeof crypto.subtle.digest === 'function'
  ) {
    try {
      const enc = new TextEncoder().encode(text);
      const buf = await crypto.subtle.digest('SHA-256', enc);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // fall through to pure-JS implementation
    }
  }
  return pureSha256Hex(text);
}

export function isSessionAuthenticated(): boolean {
  try {
    const t = parseInt(sessionStorage.getItem(STORAGE_KEYS.AUTH_TS) || '0', 10);
    return t > 0 && Date.now() - t < AUTH_TIMEOUT_MS;
  } catch {
    return false;
  }
}

export function markSessionAuthenticated(): void {
  try {
    sessionStorage.setItem(STORAGE_KEYS.AUTH_TS, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

export function clearSessionAuth(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEYS.AUTH_TS);
  } catch {
    // ignore
  }
}

export function getLowStockThreshold(): number {
  try {
    const v = parseInt(
      localStorage.getItem(STORAGE_KEYS.LOW_STOCK_THRESHOLD) || '3',
      10
    );
    return isNaN(v) || v < 1 ? 3 : Math.min(v, 30);
  } catch {
    return 3;
  }
}

export function setLowStockThresholdStorage(days: number): number {
  const clamped = isNaN(days) || days < 1 ? 3 : Math.min(days, 30);
  try {
    localStorage.setItem(STORAGE_KEYS.LOW_STOCK_THRESHOLD, String(clamped));
  } catch {
    // ignore
  }
  return clamped;
}

export function getStaffName(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.STAFF_NAME) || 'Staff';
  } catch {
    return 'Staff';
  }
}

export function setStaffNameStorage(name: string): string {
  const clean = (name || '').trim() || 'Staff';
  try {
    localStorage.setItem(STORAGE_KEYS.STAFF_NAME, clean);
  } catch {
    // ignore
  }
  return clean;
}

export function getSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.SIDEBAR_COLLAPSED) === '1';
  } catch {
    return false;
  }
}

export function setSidebarCollapsedStorage(collapsed: boolean): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.SIDEBAR_COLLAPSED,
      collapsed ? '1' : '0'
    );
  } catch {
    // ignore
  }
}

export function getAutoSavedDraft(): OrderDraft | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTOSAVE_DRAFT);
    if (!raw) return null;
    const draft = JSON.parse(raw) as OrderDraft;
    if (!draft || !Array.isArray(draft.items) || !draft.items.length) {
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function saveAutoSavedDraft(draft: OrderDraft): void {
  try {
    localStorage.setItem(STORAGE_KEYS.AUTOSAVE_DRAFT, JSON.stringify(draft));
  } catch {
    // storage full/unavailable
  }
}

export function clearAutoSavedDraftStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.AUTOSAVE_DRAFT);
  } catch {
    // ignore
  }
}

/* ── MULTI-ORDER HISTORY WITH TRANSPARENT LEGACY MIGRATION ── */

export function getNextOrderNumber(): number {
  let n =
    parseInt(localStorage.getItem(STORAGE_KEYS.ORDER_COUNTER) || '0', 10) || 0;
  n += 1;
  try {
    localStorage.setItem(STORAGE_KEYS.ORDER_COUNTER, String(n));
  } catch {
    // ignore
  }
  return n;
}

/**
 * Prunes OrderHistoryMap keys older than `retentionDays` calendar days
 * relative to `referenceDate` (retaining today + previous `retentionDays - 1` days).
 */
export function pruneOldOrderHistory(
  hist: OrderHistoryMap,
  retentionDays = HISTORY_RETENTION_DAYS,
  referenceDate = new Date()
): { hist: OrderHistoryMap; prunedKeys: string[] } {
  const refMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  ).getTime();

  const kept: OrderHistoryMap = {};
  const prunedKeys: string[] = [];

  Object.keys(hist).forEach((dk) => {
    const parts = dk.split('/');
    if (parts.length === 3) {
      const dd = parseInt(parts[0], 10);
      const mm = parseInt(parts[1], 10);
      const yyyy = parseInt(parts[2], 10);
      if (!isNaN(dd) && !isNaN(mm) && !isNaN(yyyy)) {
        const entryTime = new Date(yyyy, mm - 1, dd, 0, 0, 0, 0).getTime();
        const ageDays = Math.round((refMidnight - entryTime) / 86400000);
        if (ageDays >= retentionDays) {
          prunedKeys.push(dk);
          return;
        }
      }
    }
    kept[dk] = hist[dk];
  });

  return { hist: kept, prunedKeys };
}

export function getOrderHistory(): OrderHistoryMap {
  let rawObj: Record<string, unknown>;
  try {
    rawObj = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.ORDER_HISTORY) || '{}'
    ) as Record<string, unknown>;
  } catch {
    return {};
  }

  let needsMigration = false;
  Object.keys(rawObj).forEach((dk) => {
    const val = rawObj[dk];
    if (!Array.isArray(val)) {
      needsMigration = true;
    } else {
      (val as Partial<OrderHistoryRecord>[]).forEach((rec) => {
        if (!rec || !rec.orderNo) needsMigration = true;
      });
    }
  });

  let resolvedHist: OrderHistoryMap;

  if (needsMigration) {
    const dateKeys = Object.keys(rawObj)
      .slice()
      .sort(fmtDateKeySortLocal)
      .reverse();
    let counter = 0;
    const newHist: OrderHistoryMap = {};
    dateKeys.forEach((dk) => {
      const val = rawObj[dk];
      const arr = (Array.isArray(val) ? val : [val]) as OrderHistoryRecord[];
      arr.forEach((rec) => {
        if (!rec.orderNo) {
          counter += 1;
          rec.orderNo = counter;
        } else if (rec.orderNo > counter) {
          counter = rec.orderNo;
        }
      });
      newHist[dk] = arr;
    });
    resolvedHist = newHist;
    try {
      const existingCounter =
        parseInt(
          localStorage.getItem(STORAGE_KEYS.ORDER_COUNTER) || '0',
          10
        ) || 0;
      if (counter > existingCounter) {
        localStorage.setItem(STORAGE_KEYS.ORDER_COUNTER, String(counter));
      }
    } catch {
      // ignore
    }
  } else {
    resolvedHist = rawObj as OrderHistoryMap;
  }

  const { hist: pruned, prunedKeys } = pruneOldOrderHistory(
    resolvedHist,
    HISTORY_RETENTION_DAYS
  );

  if (needsMigration || prunedKeys.length > 0) {
    try {
      localStorage.setItem(STORAGE_KEYS.ORDER_HISTORY, JSON.stringify(pruned));
    } catch {
      // ignore
    }
  }

  return pruned;
}

export function saveOrderHistory(hist: OrderHistoryMap): OrderHistoryMap {
  const { hist: pruned } = pruneOldOrderHistory(hist, HISTORY_RETENTION_DAYS);
  try {
    localStorage.setItem(STORAGE_KEYS.ORDER_HISTORY, JSON.stringify(pruned));
  } catch {
    // ignore
  }
  return pruned;
}

export function findHistRecordByOrderNo(orderNo: number | string): {
  dateKey: string;
  rec: OrderHistoryRecord;
  hist: OrderHistoryMap;
} | null {
  const num = typeof orderNo === 'string' ? parseInt(orderNo, 10) : orderNo;
  if (isNaN(num)) return null;
  const hist = getOrderHistory();
  const dateKeys = Object.keys(hist);
  for (let i = 0; i < dateKeys.length; i++) {
    const dk = dateKeys[i];
    const arr = hist[dk] || [];
    for (let j = 0; j < arr.length; j++) {
      if (arr[j].orderNo === num) {
        return { dateKey: dk, rec: arr[j], hist };
      }
    }
  }
  return null;
}

/* ── ACTIVITY LOG ── */

export function getActivityLog(): ActivityLogEntry[] {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEYS.ACTIVITY_LOG) || '[]'
    ) as ActivityLogEntry[];
  } catch {
    return [];
  }
}

export function appendActivityLog(
  action: string,
  itemCount = 0
): ActivityLogEntry[] {
  try {
    const log = getActivityLog();
    log.unshift({
      staffName: getStaffName(),
      date: new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      action,
      itemCount,
    });
    const trimmed = log.slice(0, 100);
    localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOG, JSON.stringify(trimmed));
    return trimmed;
  } catch {
    return getActivityLog();
  }
}

/* ── PENDING / CARRY-FORWARD & FREQUENCY LOG ── */

export function getPendingMap(): Record<string, PendingEntry | string> {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEYS.PENDING_SINCE) || '{}'
    ) as Record<string, PendingEntry | string>;
  } catch {
    return {};
  }
}

export function getPendingEntry(name: string): PendingEntry | null {
  const map = getPendingMap();
  const v = map[name.toUpperCase()];
  if (!v) return null;
  if (typeof v === 'string') return { since: v, ordQty: 0 };
  return v;
}

export function savePendingMap(
  map: Record<string, PendingEntry | string>
): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PENDING_SINCE, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getStaleThresholdDays(): number {
  try {
    const v = parseInt(
      localStorage.getItem(STORAGE_KEYS.STALE_DAYS_THRESHOLD) || '3',
      10
    );
    return isNaN(v) || v < 1 ? 3 : v;
  } catch {
    return 3;
  }
}

export function getCFStaleThresholdDays(): number {
  try {
    const v = parseInt(
      localStorage.getItem(STORAGE_KEYS.CF_STALE_DAYS_THRESHOLD) || '15',
      10
    );
    return isNaN(v) || v < 1 ? 15 : v;
  } catch {
    return 15;
  }
}

export function setCFStaleThresholdDaysStorage(val: number): number {
  const clean = isNaN(val) || val < 1 ? 15 : val;
  try {
    localStorage.setItem(STORAGE_KEYS.CF_STALE_DAYS_THRESHOLD, String(clean));
  } catch {
    // ignore
  }
  return clean;
}

export function getNotReceivedLog(): Record<string, NotReceivedLogEntry> {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEYS.NOT_RECEIVED_LOG) || '{}'
    ) as Record<string, NotReceivedLogEntry>;
  } catch {
    return {};
  }
}

export function saveNotReceivedLog(
  log: Record<string, NotReceivedLogEntry>
): void {
  try {
    localStorage.setItem(STORAGE_KEYS.NOT_RECEIVED_LOG, JSON.stringify(log));
  } catch {
    // ignore
  }
}

export function recordNotReceivedEvent(name: string): void {
  const log = getNotReceivedLog();
  const key = name.toUpperCase();
  const entry = log[key] || { count: 0, lastDate: null };
  entry.count += 1;
  entry.lastDate = new Date().toISOString();
  log[key] = entry;
  saveNotReceivedLog(log);
}

export function markPendingStatus(
  name: string,
  isPending: boolean,
  ordQty?: number
): void {
  const m = getPendingMap();
  const key = name.toUpperCase();
  if (isPending) {
    const existing = m[key];
    const isNewEvent = !existing;
    const since =
      existing && typeof existing === 'object' && existing.since
        ? existing.since
        : typeof existing === 'string'
          ? existing
          : new Date().toISOString();
    const prevQty =
      existing && typeof existing === 'object' && existing.ordQty
        ? existing.ordQty
        : 0;
    m[key] = {
      since,
      ordQty: typeof ordQty === 'number' && ordQty > 0 ? ordQty : prevQty,
    };
    if (isNewEvent) {
      recordNotReceivedEvent(name);
    }
  } else {
    delete m[key];
  }
  savePendingMap(m);
}

export function pendingDaysFor(name: string): number | null {
  const e = getPendingEntry(name);
  if (!e) return null;
  const diffMs = Date.now() - new Date(e.since).getTime();
  return Math.floor(diffMs / 86400000);
}

/**
 * Permanently removes multiple medicines from the Carry Forward pending queue.
 */
export function retirePendingEntriesBulk(keys: string[]): {
  removedCount: number;
  remainingKeys: string[];
} {
  const map = getPendingMap();
  let removedCount = 0;
  keys.forEach((k) => {
    const norm = k.toUpperCase();
    if (norm in map) {
      delete map[norm];
      removedCount += 1;
    }
  });
  savePendingMap(map);
  return { removedCount, remainingKeys: Object.keys(map) };
}

export function getCarryForwardQueue(): CarryForwardQueue | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CARRY_FORWARD_QUEUE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CarryForwardQueue;
    if (!parsed || !Array.isArray(parsed.items) || !parsed.items.length) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveCarryForwardQueue(queue: CarryForwardQueue): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.CARRY_FORWARD_QUEUE,
      JSON.stringify(queue)
    );
  } catch {
    // ignore
  }
}

export function clearCarryForwardQueue(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.CARRY_FORWARD_QUEUE);
  } catch {
    // ignore
  }
}

/* ── SUPPLIERS, SEED & PURCHASE HISTORY ── */

export function getSuppliers(): Supplier[] {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEYS.SUPPLIERS) || '[]'
    ) as Supplier[];
  } catch {
    return [];
  }
}

export function saveSuppliers(list: Supplier[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function getNextSupplierId(): string {
  let n =
    parseInt(
      localStorage.getItem(STORAGE_KEYS.SUPPLIER_ID_COUNTER) || '0',
      10
    ) || 0;
  n += 1;
  try {
    localStorage.setItem(STORAGE_KEYS.SUPPLIER_ID_COUNTER, String(n));
  } catch {
    // ignore
  }
  return `sup_${n}`;
}

export function repairDuplicateSupplierIds(): number {
  const suppliers = getSuppliers();
  const seen: Record<string, boolean> = {};
  let repaired = 0;
  suppliers.forEach((s) => {
    if (seen[s.id]) {
      s.id = getNextSupplierId();
      repaired++;
    }
    seen[s.id] = true;
  });
  if (repaired) saveSuppliers(suppliers);
  return repaired;
}

export function getSupplierHistory(): SupplierHistoryMap {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEYS.SUPPLIER_HISTORY) || '{}'
    ) as SupplierHistoryMap;
  } catch {
    return {};
  }
}

export function saveSupplierHistory(hist: SupplierHistoryMap): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SUPPLIER_HISTORY, JSON.stringify(hist));
  } catch {
    // ignore
  }
}

export function getManualSupplierOverrides(): Record<string, string> {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEYS.MANUAL_SUPPLIER_OVERRIDE) || '{}'
    ) as Record<string, string>;
  } catch {
    return {};
  }
}

export function saveManualSupplierOverrides(
  map: Record<string, string>
): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.MANUAL_SUPPLIER_OVERRIDE,
      JSON.stringify(map)
    );
  } catch {
    // ignore
  }
}

export function recordManualSupplierOverride(
  name: string,
  supplierId: string
): void {
  const overrides = getManualSupplierOverrides();
  overrides[normKey(name)] = supplierId;
  saveManualSupplierOverrides(overrides);
}

export async function applySupplierHistorySeedIfNeeded(): Promise<void> {
  try {
    if (localStorage.getItem(STORAGE_KEYS.SUPPLIER_SEED_FLAG)) return;

    const { SEED_SUPPLIER_HISTORY, SEED_SUPPLIER_NAMES } = await import(
      '../data/supplierSeed'
    );

    const hist = getSupplierHistory();
    Object.keys(SEED_SUPPLIER_HISTORY).forEach((key) => {
      const seedEntry = SEED_SUPPLIER_HISTORY[key];
      if (!hist[key]) hist[key] = {};
      Object.keys(seedEntry).forEach((party) => {
        hist[key][party] = (hist[key][party] || 0) + seedEntry[party];
      });
    });
    saveSupplierHistory(hist);

    const suppliers = getSuppliers();
    const existingNames: Record<string, boolean> = {};
    suppliers.forEach((s) => {
      existingNames[s.name.toUpperCase()] = true;
    });

    // Batch counter update in memory so seeding 136 suppliers only touches disk once.
    let counter =
      parseInt(
        localStorage.getItem(STORAGE_KEYS.SUPPLIER_ID_COUNTER) || '0',
        10
      ) || 0;
    let added = 0;
    SEED_SUPPLIER_NAMES.forEach((name) => {
      const key = name.toUpperCase();
      if (!existingNames[key]) {
        counter += 1;
        suppliers.push({
          id: `sup_${counter}`,
          name,
          whatsapp: '',
          email: '',
        });
        existingNames[key] = true;
        added++;
      }
    });
    if (added) {
      try {
        localStorage.setItem(STORAGE_KEYS.SUPPLIER_ID_COUNTER, String(counter));
      } catch {
        // ignore
      }
      saveSuppliers(suppliers);
    }

    localStorage.setItem(STORAGE_KEYS.SUPPLIER_SEED_FLAG, '1');
  } catch {
    // ignore
  }
}

/* ── AI PHOTO SCAN SETTINGS ── */

export function getAIKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.AI_KEY) || '';
  } catch {
    return '';
  }
}

export function getAIModel(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.AI_MODEL) || AI_MODEL_DEFAULT;
  } catch {
    return AI_MODEL_DEFAULT;
  }
}

export function saveAISettings(key: string, model: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.AI_KEY, key.trim());
    localStorage.setItem(
      STORAGE_KEYS.AI_MODEL,
      model.trim() || AI_MODEL_DEFAULT
    );
  } catch {
    // ignore
  }
}

/* ── FULL BACKUP & RESTORE ── */

export interface AppBackupPayload {
  app: string;
  backupVersion: number;
  exportedAt: string;
  data: Record<string, string>;
}

export function createBackupPayload(): AppBackupPayload {
  const data: Record<string, string> = {};
  BACKUP_KEYS.forEach((k) => {
    const v = localStorage.getItem(k);
    if (v !== null) data[k] = v;
  });
  return {
    app: 'Sarita Pharmacy Order App',
    backupVersion: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function applyBackupData(data: Record<string, string>): void {
  Object.keys(data).forEach((k) => {
    try {
      localStorage.setItem(k, data[k]);
    } catch {
      // ignore
    }
  });
}
