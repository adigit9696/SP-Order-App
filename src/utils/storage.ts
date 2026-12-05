import {
  SEED_SUPPLIER_HISTORY,
  SEED_SUPPLIER_NAMES,
} from '../data/supplierSeed';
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
export const PW_HASH =
  '724d0235727419c0ee15d6c2f6f9b86043ca51f040206bde770304b43217f25b';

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

export async function sha256Hex(text: string): Promise<string> {
  const enc = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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
    try {
      localStorage.setItem(STORAGE_KEYS.ORDER_HISTORY, JSON.stringify(newHist));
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
    return newHist;
  }

  return rawObj as OrderHistoryMap;
}

export function saveOrderHistory(hist: OrderHistoryMap): void {
  localStorage.setItem(STORAGE_KEYS.ORDER_HISTORY, JSON.stringify(hist));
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

export function applySupplierHistorySeedIfNeeded(): void {
  try {
    if (localStorage.getItem(STORAGE_KEYS.SUPPLIER_SEED_FLAG)) return;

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
    let added = 0;
    SEED_SUPPLIER_NAMES.forEach((name) => {
      const key = name.toUpperCase();
      if (!existingNames[key]) {
        suppliers.push({
          id: getNextSupplierId(),
          name,
          whatsapp: '',
          email: '',
        });
        existingNames[key] = true;
        added++;
      }
    });
    if (added) saveSuppliers(suppliers);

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
