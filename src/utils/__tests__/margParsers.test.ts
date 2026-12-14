import { afterEach, describe, expect, it } from 'vitest';
import type { OrderItem, PurchaseItem } from '../../types/pharmacy';
import {
  applyCarryForwardItems,
  buildOrderItemsFromStock,
  buildPurchaseComparison,
  computeDefaultOrderQty,
  extractData,
  extractFilterOrders,
  extractPurchase,
  getPackSize,
  matchPurchaseEntry,
  parsePartyProductPurchaseRows,
  parseQty,
  sortOrderItems,
  stripBillPrefix,
} from '../margParsers';
import {
  getNotReceivedLog,
  getOrderHistory,
  getPendingEntry,
  markPendingStatus,
  STORAGE_KEYS,
} from '../storage';

describe('Marg ERP Parsers & Quantity Helpers', () => {
  it('parses pack sizes and strip:loose (X:Y) notation accurately', () => {
    expect(getPackSize('1*10TAB')).toBe(10);
    expect(getPackSize('1*15CAP')).toBe(15);
    expect(getPackSize('100ML')).toBe(1);

    expect(parseQty('2:4', '1*10TAB')).toBe(24);
    expect(parseQty('1:5', '1*15CAP')).toBe(20);
    expect(parseQty('-', '1*10TAB')).toBe(0);
    expect(parseQty('3.5', '1*10TAB')).toBe(3.5);
  });

  it('defaults loose-only sales (<1 strip) to 1 strip', () => {
    expect(computeDefaultOrderQty('0:3', 3)).toBe(1);
    expect(computeDefaultOrderQty('0.5', 0.5)).toBe(1);
    expect(computeDefaultOrderQty('4:2', 42)).toBe(4);
    expect(computeDefaultOrderQty('0', 0)).toBe(0);
  });

  it('extracts valid rows and filters Marg headers/footers', () => {
    const rows = [
      ['SARITA PHARMACY', '', '', '', ''],
      ['Description', 'Packing', 'Purchase', 'Sale', 'Closing'],
      ['PAN 40 TAB', '1*15TAB', '5:0', '2:0', '3:0'],
      ['DOLO 650 TAB', '1*15TAB', '-', '0:4', '0'],
      ['PURCHASE ONLY MED', '1*10TAB', '3:0', '-', '3:0'],
      ['ZERO EVERYTHING', '1*10TAB', '-', '-', '-'],
    ];
    const parsed = extractData(rows);
    expect(parsed).toHaveLength(3);
    expect(parsed[0].name).toBe('DOLO 650 TAB');
    expect(parsed[1].name).toBe('PAN 40 TAB');
    expect(parsed[2].name).toBe('PURCHASE ONLY MED');

    const orderItems = buildOrderItemsFromStock(parsed);
    expect(orderItems).toHaveLength(2);
    expect(orderItems[0].name).toBe('DOLO 650 TAB');
    expect(orderItems[0].orderQty).toBe(1);
    expect(orderItems[0].pri).toBe('I'); // zero stock + sale > 0
  });
});

describe('Purchase Tracker Matching & Carry Forward', () => {
  it('strips glued bill prefixes and matches exact/truncated/review entries', () => {
    expect(stripBillPrefix('SD014946VERTISTAR MD24')).toBe('VERTISTAR MD24');
    expect(stripBillPrefix('DOLO 650 TAB')).toBe('DOLO 650 TAB');

    const purRows = [
      ['SD014946', 'DOLO 650MG TABLET', '', '', '', 10, 2],
      ['SD014947', 'AUGMENTIN 625 DUO TABL', '', '', '', 5, 0],
      ['SD014948', 'VERTISTAR MD24 TABLET', '', '', '', 4, 0],
    ];
    const purItems = extractPurchase(purRows);
    expect(purItems).toHaveLength(3);
    expect(purItems[0].qty).toBe(12); // 10 paid + 2 free

    const map: Record<string, PurchaseItem> = {};
    purItems.forEach((p) => {
      map[p.normKey] = p;
    });

    // Exact
    expect(matchPurchaseEntry('DOLO 650MG TABLET', map, purItems).matchType).toBe(
      'exact'
    );
    // Truncated (>=15 chars)
    expect(
      matchPurchaseEntry('AUGMENTIN 625 DUO TABLET', map, purItems).matchType
    ).toBe('truncated');
    // Review (word overlap >= 0.5, non-prefix)
    expect(
      matchPurchaseEntry('VERTISTAR MD24 10S', map, purItems).matchType
    ).toBe('review');
  });

  it('builds purchase comparison correctly including Extra Items', () => {
    const order: OrderItem[] = [
      {
        name: 'DOLO 650',
        packing: '1*15TAB',
        sold: '5:0',
        stock: '1:0',
        orderQty: 5,
        orderUnit: 'strips',
        pri: 'M',
        checked: true,
        notes: '',
      },
      {
        name: 'TELMA 40',
        packing: '1*15TAB',
        sold: '4:0',
        stock: '0',
        orderQty: 4,
        orderUnit: 'strips',
        pri: 'I',
        checked: true,
        notes: '',
      },
    ];
    const pur: PurchaseItem[] = [
      {
        name: 'DOLO 650',
        normKey: 'DOLO 650',
        qty: 5,
        paid: 4,
        free: 1,
        bills: ['B1'],
      },
      {
        name: 'CALPOL 500',
        normKey: 'CALPOL 500',
        qty: 3,
        paid: 3,
        free: 0,
        bills: ['B1'],
      },
    ];

    const { rows, extraItems } = buildPurchaseComparison(order, pur, false);
    expect(rows[0].status).toBe('Received');
    expect(rows[0].freeQty).toBe(1);
    expect(rows[1].status).toBe('Not Received');
    expect(extraItems).toHaveLength(1);
    expect(extraItems[0].name).toBe('CALPOL 500');
  });

  it('pins carried-forward Not Received medicines to the top without duplicating same-order items', () => {
    const currentOrder: OrderItem[] = [
      {
        name: 'A TO Z TAB',
        packing: '1*15TAB',
        sold: '3:0',
        stock: '2:0',
        orderQty: 3,
        orderUnit: 'strips',
        pri: 'M',
        checked: true,
        notes: '',
      },
      {
        name: 'ZINETAC 150 TAB',
        packing: '1*30TAB',
        sold: '4:0',
        stock: '0',
        orderQty: 4,
        orderUnit: 'strips',
        pri: 'I',
        checked: true,
        notes: '',
      },
    ];

    // Same-order carry forward
    const sameResult = applyCarryForwardItems(
      currentOrder,
      [{ name: 'ZINETAC 150 TAB', stock: '0', ordQty: 4 }],
      true
    );
    expect(sameResult.nextItems).toHaveLength(2);
    expect(sameResult.nextItems[0].name).toBe('ZINETAC 150 TAB');
    expect(sameResult.nextItems[0].carriedForward).toBe(true);
    expect(sameResult.nextItems[0].notes).toBe('Not Received');
    expect(sameResult.nextItems[0].orderQty).toBe(4);
    expect(sameResult.nextItems[1].name).toBe('A TO Z TAB');

    // Fresh-order carry forward adds missing item at top
    const freshResult = applyCarryForwardItems(
      [currentOrder[0]],
      [{ name: 'ZINETAC 150 TAB', stock: '0', ordQty: 4 }],
      false
    );
    expect(freshResult.nextItems).toHaveLength(2);
    expect(freshResult.nextItems[0].name).toBe('ZINETAC 150 TAB');
    expect(freshResult.nextItems[0].notes).toBe('Not Received');
    expect(freshResult.nextItems[0].carriedForward).toBe(true);
  });

  it('always keeps carriedForward items sorted before standard alphabetical items', () => {
    const items: OrderItem[] = [
      {
        name: 'ALPRAX 0.25',
        packing: '',
        sold: '2',
        stock: '1',
        orderQty: 2,
        orderUnit: 'strips',
        pri: 'R',
        checked: true,
        notes: '',
        carriedForward: false,
      },
      {
        name: 'ZOLPIDEM 10',
        packing: '',
        sold: '0',
        stock: '0',
        orderQty: 3,
        orderUnit: 'strips',
        pri: 'I',
        checked: true,
        notes: 'Not Received',
        carriedForward: true,
      },
    ];
    const sorted = sortOrderItems(items);
    expect(sorted[0].name).toBe('ZOLPIDEM 10');
    expect(sorted[1].name).toBe('ALPRAX 0.25');
  });

  it('re-imports Purchase Tracker shortfall exports with Not Received pinned to top', () => {
    const exportedRows = [
      {
        'Medicine Name': 'TELMA 40',
        'Closing Stock': '0',
        'Ordered (Strips)': 6,
        Received: 0,
        Difference: -6,
        Status: 'Not Received',
      },
      {
        'Medicine Name': 'AUGMENTIN 625',
        'Closing Stock': '2',
        'Ordered (Strips)': 5,
        Received: 3,
        Difference: -2,
        Status: 'Partial',
      },
      {
        'Medicine Name': 'DOLO 650',
        'Closing Stock': '4',
        'Ordered (Strips)': 5,
        Received: 5,
        Difference: 0,
        Status: 'Received',
      },
    ];
    const extracted = extractFilterOrders(exportedRows);
    expect(extracted).not.toBeNull();
    expect(extracted!.items).toHaveLength(2);
    // Not Received sorts first even though AUGMENTIN comes before TELMA alphabetically
    expect(extracted!.items[0].name).toBe('TELMA 40');
    expect(extracted!.items[0].carriedForward).toBe(true);
    expect(extracted!.items[0].notes).toBe('Not Received');
    expect(extracted!.items[1].name).toBe('AUGMENTIN 625');
    expect(extracted!.items[1].orderQty).toBe(2);
  });

  it('supports multi-tier sorting: carryForwardTop > groupByChecked > sortBySupplier > A-Z', () => {
    const items: OrderItem[] = [
      {
        name: 'ZINETAC',
        packing: '',
        sold: '1',
        stock: '0',
        orderQty: 1,
        orderUnit: 'strips',
        pri: 'R',
        checked: false,
        notes: '',
        supplier: 'sup_1',
      },
      {
        name: 'CROCYIN',
        packing: '',
        sold: '1',
        stock: '0',
        orderQty: 2,
        orderUnit: 'strips',
        pri: 'M',
        checked: true,
        notes: '',
        supplier: 'sup_2',
      },
      {
        name: 'AMOXICILLIN',
        packing: '',
        sold: '1',
        stock: '0',
        orderQty: 3,
        orderUnit: 'strips',
        pri: 'M',
        checked: true,
        notes: '',
        supplier: 'sup_1',
      },
      {
        name: 'XYLOCAINE',
        packing: '',
        sold: '0',
        stock: '-',
        orderQty: 1,
        orderUnit: 'strips',
        pri: 'I',
        checked: false,
        notes: 'Not received',
        carried: true,
      },
    ];

    const supplierNames = { sup_1: 'ALPHA DIST', sup_2: 'BETA PHARMA' };
    const sorted = sortOrderItems(items, {
      carryForwardTop: true,
      groupByChecked: true,
      sortBySupplier: true,
      supplierNames,
    });

    expect(sorted.map((x) => x.name)).toEqual([
      'XYLOCAINE', // carried first
      'AMOXICILLIN', // checked + ALPHA DIST
      'CROCYIN', // checked + BETA PHARMA
      'ZINETAC', // unchecked last
    ]);
  });

  it('parses Marg Party & Product Wise Purchase reports and skips CASH and repeated headers', () => {
    const rows: unknown[][] = [
      ['SARITA PHARMACY', '', ''],
      ['Item Code', 'Product Name', 'Party Name'],
      ['IT001', 'DOLO 650 TAB', 'A.K.PHARMA'],
      ['', 'Product Name', 'Party Name'], // repeated Marg page letterhead without Item Code
      ['Item Code', 'Product Name', 'Party Name'], // repeated column header
      ['IT002', 'PAN 40 TAB', 'CASH'], // CASH must be skipped
      ['IT003', 'DOLO 650 TAB', 'A.K.PHARMA'],
      ['IT004', 'DOLO 650 TAB', 'MARS REMEDIES'],
    ];

    const hist: Record<string, Record<string, number>> = {};
    const res = parsePartyProductPurchaseRows(rows, hist);
    expect(res.found).toBe(true);
    expect(res.addedRows).toBe(3);
    expect(res.skippedCash).toBe(1);
    expect(hist['DOLO 650 TAB']).toEqual({
      'A.K.PHARMA': 2,
      'MARS REMEDIES': 1,
    });
    expect(hist['PAN 40 TAB']).toBeUndefined();
  });

  describe('Storage Legacy History Migration & Persistent Pending Frequency Log', () => {
    const originalStorage = (globalThis as { localStorage?: Storage })
      .localStorage;

    const installMemoryStorage = () => {
      const store: Record<string, string> = {};
      (globalThis as { localStorage: Storage }).localStorage = {
        get length() {
          return Object.keys(store).length;
        },
        clear() {
          Object.keys(store).forEach((k) => delete store[k]);
        },
        getItem(k: string) {
          return Object.prototype.hasOwnProperty.call(store, k)
            ? store[k]
            : null;
        },
        setItem(k: string, v: string) {
          store[k] = String(v);
        },
        removeItem(k: string) {
          delete store[k];
        },
        key(i: number) {
          return Object.keys(store)[i] ?? null;
        },
      };
    };

    afterEach(() => {
      if (originalStorage) {
        (globalThis as { localStorage: Storage }).localStorage = originalStorage;
      } else {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      }
    });

    it('migrates legacy single-object history per date into Order #N arrays cleanly', () => {
      installMemoryStorage();
      const fmtKey = (d: Date) =>
        `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
      const day2 = new Date();
      const day1 = new Date(
        day2.getFullYear(),
        day2.getMonth(),
        day2.getDate() - 1
      );
      const dk1 = fmtKey(day1);
      const dk2 = fmtKey(day2);

      localStorage.setItem(
        STORAGE_KEYS.ORDER_HISTORY,
        JSON.stringify({
          [dk1]: {
            items: [
              {
                name: 'DOLO 650',
                packing: '',
                sold: '2',
                stock: '0',
                orderQty: 2,
                pri: 'I',
                checked: true,
                notes: '',
              },
            ],
            savedAt: '10:00 AM',
            fileName: 'day1.xlsx',
            total: 2,
            count: 1,
          },
          [dk2]: {
            items: [],
            savedAt: '11:00 AM',
            fileName: 'day2.xlsx',
            total: 0,
            count: 0,
          },
        })
      );

      const migrated = getOrderHistory();
      expect(Array.isArray(migrated[dk1])).toBe(true);
      expect(migrated[dk1][0].orderNo).toBe(1);
      expect(migrated[dk2][0].orderNo).toBe(2);
      expect(localStorage.getItem(STORAGE_KEYS.ORDER_COUNTER)).toBe('2');
    });

    it('tracks Not Received pending transitions without double-counting frequency on re-import', () => {
      installMemoryStorage();
      markPendingStatus('Telma 40 Tab', true, 6);
      expect(getPendingEntry('TELMA 40 TAB')?.ordQty).toBe(6);
      expect(getNotReceivedLog()['TELMA 40 TAB']?.count).toBe(1);

      // Re-marking same item still pending updates qty without incrementing frequency count
      markPendingStatus('TELMA 40 TAB', true, 8);
      expect(getPendingEntry('TELMA 40 TAB')?.ordQty).toBe(8);
      expect(getNotReceivedLog()['TELMA 40 TAB']?.count).toBe(1);

      // Clearing pending status removes active carry-forward but retains historical frequency count
      markPendingStatus('TELMA 40 TAB', false);
      expect(getPendingEntry('TELMA 40 TAB')).toBeNull();
      expect(getNotReceivedLog()['TELMA 40 TAB']?.count).toBe(1);
    });
  });
});
