import type {
  CarryForwardItem,
  ExtraPurchaseItem,
  OrderItem,
  OrderSortOptions,
  Priority,
  PurchaseItem,
  PurchaseMatchType,
  PurchaseRow,
  StockRecord,
  Supplier,
  SupplierHistoryMap,
} from '../types/pharmacy';
import {
  getLowStockThreshold,
  getManualSupplierOverrides,
  getNextSupplierId,
  getPendingEntry,
  getPendingMap,
  getSupplierHistory,
  getSuppliers,
  markPendingStatus,
  saveSuppliers,
} from './storage';

export const REPORT_PERIOD_DAYS = 1;

export function parseCSV(text: string): string[][] {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => {
      const res: string[] = [];
      let cur = '';
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          inQ = !inQ;
        } else if (c === ',' && !inQ) {
          res.push(cur.trim());
          cur = '';
        } else {
          cur += c;
        }
      }
      res.push(cur.trim());
      return res;
    });
}

/* Get pack size from packing string e.g. "1*10TAB" -> 10 */
export function getPackSize(packing: string): number {
  const pm = String(packing || '').match(/\*(\d+)/);
  return pm ? parseInt(pm[1], 10) || 1 : 1;
}

/* Parse "X:Y" or plain number — returns total loose units */
export function parseQty(val: string | number, packing: string): number {
  if (val === undefined || val === null || val === '-' || val === '') return 0;
  const s = String(val).trim();
  if (s === '-') return 0;
  const m = s.match(/^(\d+):(\d+)$/);
  if (m) {
    const strips = parseInt(m[1], 10) || 0;
    const loose = parseInt(m[2], 10) || 0;
    const packSize = getPackSize(packing);
    return strips * packSize + loose;
  }
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

export function extractData(rows: unknown[][]): StockRecord[] {
  const SKIP = [
    'description',
    'sarita pharmacy',
    'madhokunj',
    'prayagraj',
    'phone',
    'gstin',
    'total',
    'value',
    'marg erp',
    'in/out',
  ];
  const result: StockRecord[] = [];

  rows.forEach((row) => {
    if (!Array.isArray(row) || row.length < 4) return;
    const name = String(row[0] ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const packing = String(row[1] ?? '').trim();
    const rawPur = String(row[2] ?? '').trim();
    const rawSale = String(row[3] ?? '').trim();
    const rawClsg = String(row[4] ?? '').trim();

    if (!name || name.length < 3) return;
    const nl = name.toLowerCase();
    if (SKIP.some((s) => nl.indexOf(s) > -1)) return;

    const purQty = parseQty(rawPur, packing);
    const saleQty = parseQty(rawSale, packing);
    const clsgQty = parseQty(rawClsg, packing);

    if (purQty === 0 && saleQty === 0 && clsgQty === 0) return;

    result.push({
      name,
      packing,
      purQty,
      saleQty,
      clsgQty,
      rawPur: rawPur === '-' ? '0' : rawPur,
      rawSale: rawSale === '-' ? '0' : rawSale,
      rawClsg: rawClsg === '-' ? '0' : rawClsg,
    });
  });

  return result.sort((a, b) =>
    a.name.toLowerCase().localeCompare(b.name.toLowerCase())
  );
}

export function computeDefaultOrderQty(
  rawSale: string,
  saleQty: number
): number {
  const rawStrips = String(rawSale || '0').split(':')[0];
  let q = parseInt(rawStrips, 10) || 0;
  if (q === 0 && saleQty > 0) q = 1;
  return q;
}

export function daysRemaining(r: StockRecord): number | null {
  if (!(r.saleQty > 0)) return null;
  return (r.clsgQty / r.saleQty) * REPORT_PERIOD_DAYS;
}

export function isZeroStock(r: StockRecord): boolean {
  return r.clsgQty === 0 && r.saleQty > 0;
}

export function isLowStock(
  r: StockRecord,
  threshold = getLowStockThreshold()
): boolean {
  if (isZeroStock(r)) return false;
  const dr = daysRemaining(r);
  return dr !== null && dr < threshold;
}

export function isItemCarried(it: OrderItem): boolean {
  return Boolean(it.carried || it.carriedForward);
}

export function orderSortCompare(
  a: OrderItem,
  b: OrderItem,
  options: OrderSortOptions
): number {
  if (options.carryForwardTop && isItemCarried(a) !== isItemCarried(b)) {
    return isItemCarried(a) ? -1 : 1;
  }
  if (options.groupByChecked && Boolean(a.checked) !== Boolean(b.checked)) {
    return a.checked ? -1 : 1;
  }
  if (options.sortBySupplier && options.supplierNames) {
    const an = a.supplier ? options.supplierNames[a.supplier] || '' : '';
    const bn = b.supplier ? options.supplierNames[b.supplier] || '' : '';
    if (an !== bn) {
      if (!an) return 1;
      if (!bn) return -1;
      return an.toLowerCase().localeCompare(bn.toLowerCase());
    }
  }
  return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
}

export function sortOrderItems(
  items: OrderItem[],
  options: OrderSortOptions = {
    carryForwardTop: true,
    groupByChecked: false,
    sortBySupplier: false,
  }
): OrderItem[] {
  let supplierNames = options.supplierNames;
  if (options.sortBySupplier && !supplierNames) {
    const map: Record<string, string> = {};
    getSuppliers().forEach((s) => {
      map[s.id] = s.name;
    });
    supplierNames = map;
  }
  return [...items].sort((a, b) =>
    orderSortCompare(a, b, { ...options, supplierNames })
  );
}

export function autoAssignSuppliersToItems(items: OrderItem[]): OrderItem[] {
  if (!items || !items.length) return items;
  const hist = getSupplierHistory();
  const overrides = getManualSupplierOverrides();
  const suppliers = getSuppliers();
  const byName: Record<string, string> = {};
  const byId: Record<string, Supplier> = {};
  suppliers.forEach((s) => {
    byName[s.name.toUpperCase()] = s.id;
    byId[s.id] = s;
  });

  let changed = false;
  const result = items.map((it) => {
    if (it.supplier) return it;
    const key = normalizeItemName(it.name);

    const overrideId = overrides[key];
    if (overrideId && byId[overrideId]) {
      return { ...it, supplier: overrideId };
    }

    const histEntry = hist[key];
    if (!histEntry) return it;
    const topName = Object.keys(histEntry).sort(
      (a, b) => histEntry[b] - histEntry[a]
    )[0];
    if (!topName) return it;
    const nkey = topName.toUpperCase();
    let id = byName[nkey];
    if (!id) {
      id = getNextSupplierId();
      const entry: Supplier = { id, name: topName, whatsapp: '', email: '' };
      suppliers.push(entry);
      byName[nkey] = id;
      byId[id] = entry;
      changed = true;
    }
    return { ...it, supplier: id };
  });

  if (changed) saveSuppliers(suppliers);
  return result;
}

export function injectCarryForwardItems(items: OrderItem[]): OrderItem[] {
  const map = getPendingMap();
  const keys = Object.keys(map);
  if (!keys.length) return items;
  const existing: Record<string, boolean> = {};
  items.forEach((it) => {
    existing[it.name.toUpperCase()] = true;
  });
  const toAdd: OrderItem[] = keys
    .filter((k) => !existing[k])
    .map((k) => {
      const entry = getPendingEntry(k);
      const qty = entry && entry.ordQty ? entry.ordQty : 1;
      return {
        name: k,
        packing: '',
        sold: '0',
        stock: '-',
        orderQty: qty,
        orderUnit: 'strips',
        pri: 'I',
        checked: true,
        notes: 'Not received — carried forward',
        carried: true,
        carriedForward: true,
      };
    });
  if (!toAdd.length) return items;
  return toAdd.concat(items);
}

export function buildOrderItemsFromStock(data: StockRecord[]): OrderItem[] {
  const saleData = data.filter((r) => r.saleQty > 0);
  const avg = saleData.length
    ? saleData.reduce((s, r) => s + r.saleQty, 0) / saleData.length
    : 1;

  let items: OrderItem[] = saleData.map((r) => {
    const orderQty = computeDefaultOrderQty(r.rawSale, r.saleQty);
    const pri: Priority =
      r.clsgQty === 0 && r.saleQty > 0
        ? 'I'
        : r.saleQty > avg * 1.5
          ? 'I'
          : r.saleQty > avg * 0.5
            ? 'M'
            : 'R';

    return {
      name: r.name,
      packing: r.packing,
      sold: r.rawSale,
      stock: r.rawClsg,
      orderQty,
      orderUnit: 'strips',
      pri,
      checked: orderQty > 0,
      notes: '',
      carriedForward: false,
      carried: false,
    };
  });

  items = injectCarryForwardItems(items);
  items = autoAssignSuppliersToItems(items);
  return sortOrderItems(items);
}

/* ── PURCHASE TRACKER PARSING & MATCHING ── */

export function normalizeItemName(name: string): string {
  return String(name || '')
    .toUpperCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function stripBillPrefix(name: string): string {
  const m = String(name || '').match(/^([A-Z]{1,3}\d{5,8})([A-Z].{2,})$/);
  return m ? m[2].trim() : name;
}

export function nameSimilarity(a: string, b: string): number {
  const wa = a.split(' ').filter(Boolean);
  const wb = b.split(' ').filter(Boolean);
  if (!wa.length || !wb.length) return 0;
  const setB: Record<string, boolean> = {};
  wb.forEach((w) => {
    setB[w] = true;
  });
  const common = wa.filter((w) => setB[w]).length;
  const union = new Set(wa.concat(wb)).size;
  return union ? common / union : 0;
}

export function extractPurchase(rows: unknown[][]): PurchaseItem[] {
  const SKIP = [
    'SARITA',
    'MADHOKUNJ',
    'PHONE',
    'BILL',
    'ITEM DESCRIPTION',
    'E-MAIL',
    'NAN',
    'PURCHASE',
    'STATEMENT',
    'UNDEFINED',
  ];
  const items: Record<string, PurchaseItem> = {};

  rows.forEach((row) => {
    if (!Array.isArray(row) || row.length < 6) return;
    const rawName = String(row[1] ?? '').trim();
    if (!rawName || rawName.length < 3) return;
    if (SKIP.some((s) => rawName.toUpperCase().indexOf(s) > -1)) return;

    const name = stripBillPrefix(rawName);
    const normKey = normalizeItemName(name);

    const qty = parseFloat(String(row[5] ?? '')) || 0;
    const free = parseFloat(String(row[6] ?? '')) || 0;
    const total = qty + free;
    const billRef = String(row[0] ?? '').trim();

    if (total <= 0) return;
    if (items[normKey]) {
      items[normKey].qty += total;
      items[normKey].paid += qty;
      items[normKey].free += free;
      if (billRef && items[normKey].bills.indexOf(billRef) === -1) {
        items[normKey].bills.push(billRef);
      }
    } else {
      items[normKey] = {
        name,
        normKey,
        qty: total,
        paid: qty,
        free,
        bills: billRef ? [billRef] : [],
      };
    }
  });

  return Object.values(items).sort((a, b) => b.qty - a.qty);
}

export interface PurchaseMatchResult {
  entry: PurchaseItem | null;
  matchType: PurchaseMatchType;
  matchedKey?: string;
  reviewCandidate?: PurchaseItem;
  score?: number;
}

export function matchPurchaseEntry(
  orderName: string,
  purMapFull: Record<string, PurchaseItem>,
  purList: PurchaseItem[]
): PurchaseMatchResult {
  const key = normalizeItemName(orderName);

  if (purMapFull[key]) {
    return { entry: purMapFull[key], matchType: 'exact', matchedKey: key };
  }

  const truncCandidates = purList.filter((p) => {
    const pk = p.normKey;
    if (pk.length < 15) return false;
    return (
      (pk.length <= key.length && key.indexOf(pk) === 0) ||
      (key.length < pk.length && pk.indexOf(key) === 0)
    );
  });
  if (truncCandidates.length === 1) {
    return {
      entry: truncCandidates[0],
      matchType: 'truncated',
      matchedKey: truncCandidates[0].normKey,
    };
  }

  let best: PurchaseItem | null = null;
  let bestScore = 0;
  purList.forEach((p) => {
    const s = nameSimilarity(key, p.normKey);
    if (s > bestScore) {
      bestScore = s;
      best = p;
    }
  });
  if (best && bestScore >= 0.5) {
    return {
      entry: null,
      matchType: 'review',
      reviewCandidate: best,
      score: bestScore,
    };
  }

  return { entry: null, matchType: 'none' };
}

export function buildPurchaseComparison(
  orderItems: OrderItem[],
  purItems: PurchaseItem[],
  persistPending = true
): { rows: PurchaseRow[]; extraItems: ExtraPurchaseItem[] } {
  const purMap: Record<string, number> = {};
  const purMapFull: Record<string, PurchaseItem> = {};

  purItems.forEach((p) => {
    const k = p.normKey || normalizeItemName(p.name);
    purMap[k] = p.qty;
    purMapFull[k] = {
      qty: p.qty,
      paid: p.paid || p.qty,
      free: p.free || 0,
      bills: p.bills || [],
      name: p.name,
      normKey: k,
    };
  });

  const ordered = orderItems.filter((it) => it.checked && it.orderQty > 0);
  const rows: PurchaseRow[] = [];

  ordered.forEach((it) => {
    const match = matchPurchaseEntry(it.name, purMapFull, purItems);
    const purEntry = match.entry || {
      qty: 0,
      paid: 0,
      free: 0,
      bills: [] as string[],
    };
    const recQty = purEntry.qty;
    const freeQty = purEntry.free;
    const ordQty = it.orderQty;
    const diff = recQty - ordQty;

    let status: PurchaseRow['status'];
    let cls: PurchaseRow['cls'];
    if (match.matchType === 'review') {
      status = 'Review';
      cls = 'row-review';
    } else if (recQty === 0) {
      status = 'Not Received';
      cls = 'row-pending';
    } else if (recQty >= ordQty) {
      status = 'Received';
      cls = 'row-received';
    } else {
      status = 'Partial';
      cls = 'row-partial';
    }

    const billLabel =
      purEntry.bills && purEntry.bills.length === 1
        ? purEntry.bills[0]
        : purEntry.bills && purEntry.bills.length > 1
          ? 'Multiple Bills'
          : 'No Purchase Record';

    rows.push({
      name: it.name,
      stock: it.stock,
      ordQty,
      recQty,
      freeQty,
      diff,
      status,
      cls,
      billRef: billLabel,
      matchType: match.matchType,
      reviewName: match.reviewCandidate ? match.reviewCandidate.name : null,
      reviewScore: match.score || null,
    });

    if (persistPending) {
      markPendingStatus(it.name, cls === 'row-pending', ordQty);
    }

    if (match.matchedKey && purMap[match.matchedKey] !== undefined) {
      delete purMap[match.matchedKey];
    }
  });

  const extraItems: ExtraPurchaseItem[] = purItems.filter((p) => {
    const k = p.normKey || normalizeItemName(p.name);
    return purMap[k] !== undefined;
  });

  return { rows, extraItems };
}

/* ── CARRY FORWARD "NOT RECEIVED" MEDICINES ── */

export function mergeNotReceivedNote(existingNotes: string): string {
  const clean = (existingNotes || '').trim();
  if (!clean || clean === '(manually added)') return 'Not Received';
  if (clean.toLowerCase().includes('not received')) return clean;
  return `Not Received · ${clean}`;
}

export function applyCarryForwardItems(
  currentItems: OrderItem[],
  carryList: CarryForwardItem[],
  isSameTrackedOrder: boolean,
  sortOptions?: OrderSortOptions
): { nextItems: OrderItem[]; addedCount: number; updatedCount: number } {
  const next = currentItems.map((it) => ({ ...it }));
  const indexByKey = new Map<string, number>();
  next.forEach((it, i) => {
    indexByKey.set(normalizeItemName(it.name), i);
  });

  let addedCount = 0;
  let updatedCount = 0;

  carryList.forEach((cf) => {
    const key = normalizeItemName(cf.name);
    if (!key) return;
    const existingIdx = indexByKey.get(key);

    if (existingIdx !== undefined) {
      const existing = next[existingIdx];
      const shouldAddQty =
        !isSameTrackedOrder && !isItemCarried(existing);
      next[existingIdx] = {
        ...existing,
        orderQty: shouldAddQty
          ? existing.orderQty + Math.max(1, cf.ordQty)
          : Math.max(1, existing.orderQty || cf.ordQty),
        checked: true,
        carried: true,
        carriedForward: true,
        notes: mergeNotReceivedNote(existing.notes),
      };
      updatedCount++;
    } else {
      const newItem: OrderItem = {
        name: cf.name,
        packing: '',
        sold: '0',
        stock: cf.stock || '0',
        orderQty: Math.max(1, cf.ordQty),
        orderUnit: 'strips',
        pri: 'I',
        checked: true,
        notes: 'Not Received',
        carried: true,
        carriedForward: true,
      };
      next.push(newItem);
      indexByKey.set(key, next.length - 1);
      addedCount++;
    }
  });

  return {
    nextItems: sortOrderItems(
      autoAssignSuppliersToItems(next),
      sortOptions || {
        carryForwardTop: true,
        groupByChecked: false,
        sortBySupplier: false,
      }
    ),
    addedCount,
    updatedCount,
  };
}

/* ── PARTY & PRODUCT WISE PURCHASE HISTORY PARSER ── */

export function parsePartyProductPurchaseRows(
  rows: unknown[][],
  hist: SupplierHistoryMap
): { found: boolean; addedRows: number; skippedCash: number } {
  let headerIdx = -1;
  let partyCol = -1;
  let productCol = -1;
  let itemCol = -1;

  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const row = rows[r] || [];
    let foundParty = -1;
    let foundProduct = -1;
    let foundItem = -1;
    for (let c = 0; c < row.length; c++) {
      const cell = String(row[c] ?? '').trim().toLowerCase();
      if (cell.indexOf('party name') > -1) foundParty = c;
      if (cell.indexOf('product name') > -1) foundProduct = c;
      if (cell === 'item code') foundItem = c;
    }
    if (foundParty > -1 && foundProduct > -1) {
      headerIdx = r;
      partyCol = foundParty;
      productCol = foundProduct;
      itemCol = foundItem;
      break;
    }
  }

  if (headerIdx === -1) {
    return { found: false, addedRows: 0, skippedCash: 0 };
  }

  let addedRows = 0;
  let skippedCash = 0;

  for (let d = headerIdx + 1; d < rows.length; d++) {
    const drow = rows[d] || [];
    if (itemCol > -1) {
      const itemCodeCell = String(drow[itemCol] ?? '').trim().toLowerCase();
      if (!itemCodeCell || itemCodeCell === 'item code') continue;
    }
    const party = String(drow[partyCol] ?? '').trim();
    const product = String(drow[productCol] ?? '').trim();
    if (!product || !party) continue;
    if (party.toUpperCase() === 'CASH') {
      skippedCash++;
      continue;
    }
    const key = normalizeItemName(product);
    if (!hist[key]) hist[key] = {};
    hist[key][party] = (hist[key][party] || 0) + 1;
    addedRows++;
  }

  return { found: true, addedRows, skippedCash };
}

/* ── PAGE 6: FILTER ORDERS IMPORT ── */

export function parseFilterCSV(text: string): Record<string, string>[] {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim());
  if (!lines.length) return [];
  const splitLine = (line: string) => {
    const res: string[] = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') inQ = !inQ;
      else if (c === ',' && !inQ) {
        res.push(cur.trim().replace(/^"|"$/g, ''));
        cur = '';
      } else {
        cur += c;
      }
    }
    res.push(cur.trim().replace(/^"|"$/g, ''));
    return res;
  };
  const headers = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = splitLine(line);
    const o: Record<string, string> = {};
    headers.forEach((h, i) => {
      o[h] = vals[i] || '';
    });
    return o;
  });
}

export function extractFilterOrders(
  rows: Record<string, unknown>[]
): { items: OrderItem[]; sourceType: string } | null {
  if (!rows.length) return null;
  const keys = Object.keys(rows[0] || {});
  const hasOrderQty = keys.some(
    (k) => k.trim().toLowerCase() === 'order qty'
  );
  const hasSaleCol = keys.some((k) => k.trim().toLowerCase() === 'sale');
  const hasClosing = keys.some(
    (k) => k.trim().toLowerCase().indexOf('closing') > -1
  );
  const hasReceived = keys.some((k) => k.trim().toLowerCase() === 'received');
  const hasDifference = keys.some(
    (k) => k.trim().toLowerCase() === 'difference'
  );

  function getCol(row: Record<string, unknown>, names: string[]): unknown {
    for (let i = 0; i < names.length; i++) {
      const found = Object.keys(row).find(
        (k) => k.trim().toLowerCase() === names[i]
      );
      if (found !== undefined) return row[found];
    }
    return '';
  }

  let items: OrderItem[] = [];

  if (hasOrderQty) {
    const priMap: Record<string, Priority> = {
      important: 'I',
      imp: 'I',
      medium: 'M',
      med: 'M',
      regular: 'R',
      reg: 'R',
    };
    rows.forEach((r) => {
      const name = String(getCol(r, ['name'])).trim();
      if (!name || name.length < 2) return;
      const orderQty = parseInt(String(getCol(r, ['order qty'])), 10) || 0;
      const priRaw = String(getCol(r, ['priority']))
        .trim()
        .toLowerCase();
      const notes = String(getCol(r, ['notes']) || '');
      const isNotRec = notes.toLowerCase().includes('not received');
      items.push({
        name,
        packing: '',
        sold: String(getCol(r, ['sold']) || '0'),
        stock: String(getCol(r, ['stock']) || '0'),
        orderQty,
        orderUnit: 'strips',
        pri: priMap[priRaw] || 'M',
        checked: true,
        notes,
        carried: isNotRec,
        carriedForward: isNotRec,
      });
    });
    return {
      items: sortOrderItems(items),
      sourceType: 'Order Sheet export',
    };
  }

  if (hasSaleCol && hasClosing) {
    const parsed = rows
      .map((r) => {
        const name = String(getCol(r, ['name'])).trim();
        const packing = String(getCol(r, ['packing'])).trim();
        const rawSale = String(getCol(r, ['sale']) || '0');
        const rawClsg = String(getCol(r, ['closing stock']) || '0');
        const saleQty = parseQty(rawSale, packing);
        return { name, packing, rawSale, rawClsg, saleQty };
      })
      .filter((r) => r.name && r.name.length >= 2 && r.saleQty > 0);

    const avg = parsed.length
      ? parsed.reduce((s, r) => s + r.saleQty, 0) / parsed.length
      : 1;

    items = parsed.map((r) => {
      const orderQty = computeDefaultOrderQty(r.rawSale, r.saleQty);
      const pri: Priority =
        r.saleQty > avg * 1.5 ? 'I' : r.saleQty > avg * 0.5 ? 'M' : 'R';
      return {
        name: r.name,
        packing: r.packing,
        sold: r.rawSale,
        stock: r.rawClsg,
        orderQty,
        orderUnit: 'strips',
        pri,
        checked: orderQty > 0,
        notes: '',
        carried: false,
        carriedForward: false,
      };
    });
    return {
      items: sortOrderItems(items),
      sourceType: 'Stock Report export',
    };
  }

  if (hasReceived && hasDifference) {
    rows.forEach((r) => {
      const name = String(getCol(r, ['medicine name', 'name'])).trim();
      if (!name || name.length < 2) return;
      const ordered =
        parseFloat(String(getCol(r, ['ordered (strips)', 'ordered']))) || 0;
      const received = parseFloat(String(getCol(r, ['received']))) || 0;
      const statusRaw = String(getCol(r, ['status']))
        .trim()
        .toLowerCase();
      const gap = ordered - received;
      if (gap <= 0) return;

      const pri: Priority =
        statusRaw.indexOf('not received') > -1 ? 'I' : 'M';
      const isNotReceived = statusRaw.indexOf('not received') > -1;

      items.push({
        name,
        packing: '',
        sold: '0',
        stock: String(getCol(r, ['closing stock']) || '0'),
        orderQty: Math.round(gap),
        orderUnit: 'strips',
        pri,
        checked: true,
        notes: isNotReceived
          ? 'Not Received'
          : `Re-order (${statusRaw || 'pending'})`,
        carried: isNotReceived,
        carriedForward: isNotReceived,
      });
    });
    return {
      items: sortOrderItems(items),
      sourceType: 'Purchase Tracker export — re-order shortfall',
    };
  }

  return null;
}

export function fmtDateKeySort(a: string, b: string): number {
  const toTime = (k: string) => {
    const p = k.split('/');
    return new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0])).getTime();
  };
  return toTime(b) - toTime(a);
}

export function getTodayDateKey(): string {
  const d = new Date();
  return (
    String(d.getDate()).padStart(2, '0') +
    '/' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '/' +
    d.getFullYear()
  );
}

export function parseDateKeyToDate(dk: string): Date {
  const p = dk.split('/');
  return new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
}
