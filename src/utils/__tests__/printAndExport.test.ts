import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { OrderItem, PurchaseRow, Supplier } from '../../types/pharmacy';
import {
  buildSimpleListPrintHTML,
  getExtraItemsPrintHTML,
  getOrderPrintHTML,
  getPurchasePrintHTML,
  getSupplierPrintHTML,
} from '../printEngine';

describe('Print HTML Generation & Carry Forward Top Ordering', () => {
  it('places carried-forward Not Received medicines at the very top of generated Order Print HTML', () => {
    const items: OrderItem[] = [
      {
        name: 'AMOXICILLIN 500',
        packing: '1*10CAP',
        sold: '2:0',
        stock: '1:0',
        orderQty: 2,
        orderUnit: 'strips',
        pri: 'R',
        checked: true,
        notes: '',
        carriedForward: false,
      },
      {
        name: 'ZOLPIDEM 10 TAB',
        packing: '1*10TAB',
        sold: '0',
        stock: '0',
        orderQty: 5,
        orderUnit: 'strips',
        pri: 'I',
        checked: true,
        notes: 'Not Received',
        carriedForward: true,
      },
    ];

    const html = getOrderPrintHTML(items, false);
    expect(html).not.toBeNull();
    const zPos = html!.indexOf('ZOLPIDEM 10 TAB');
    const aPos = html!.indexOf('AMOXICILLIN 500');
    expect(zPos).toBeGreaterThan(-1);
    expect(aPos).toBeGreaterThan(-1);
    expect(zPos).toBeLessThan(aPos);
    expect(html!).toContain('Not Received');
    expect(html!).toContain('TOTAL ORDER (STRIPS)');
    expect(html!).toContain('>7<'); // 5 + 2 strips
    expect(html!).toContain('font-weight:700');
    expect(html!).not.toContain('Est. 2024');
    expect(html!).toContain('@page{margin:8mm 8mm;size:A4;}');
    expect(html!).toContain('width:194mm');
    expect(html!).toContain('data:image/png;base64,');
  });

  it('returns null when no checked items have orderQty > 0', () => {
    const items: OrderItem[] = [
      {
        name: 'DOLO 650',
        packing: '',
        sold: '1',
        stock: '0',
        orderQty: 2,
        orderUnit: 'strips',
        pri: 'I',
        checked: false,
        notes: '',
      },
    ];
    expect(getOrderPrintHTML(items, false)).toBeNull();
  });

  it('generates Purchase Tracker Print HTML with Extra Items and filtered status summary', () => {
    const rows: PurchaseRow[] = [
      {
        name: 'PAN 40 TAB',
        stock: '2',
        ordQty: 5,
        recQty: 0,
        freeQty: 0,
        diff: -5,
        status: 'Not Received',
        cls: 'row-pending',
        billRef: 'No Purchase Record',
        matchType: 'none',
        reviewName: null,
        reviewScore: null,
      },
    ];
    const extra = [
      {
        name: 'CALPOL 500',
        normKey: 'CALPOL 500',
        qty: 3,
        paid: 3,
        free: 0,
        bills: ['B1'],
      },
    ];

    const html = getPurchasePrintHTML(rows, extra, 'all');
    expect(html).not.toBeNull();
    expect(html!).toContain('Purchase Tracker Report');
    expect(html!).toContain('PAN 40 TAB');
    expect(html!).toContain('Extra Items (Not in Order)');
    expect(html!).toContain('CALPOL 500');
  });

  it('round-trips SheetJS aoa_to_sheet workbook creation cleanly', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Name', 'Order Qty'],
      ['ZOLPIDEM 10 TAB', 5],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Order Sheet');
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    const parsedWb = XLSX.read(out, { type: 'array' });
    const json = XLSX.utils.sheet_to_json(parsedWb.Sheets['Order Sheet']);
    expect(json).toEqual([{ Name: 'ZOLPIDEM 10 TAB', 'Order Qty': 5 }]);
  });

  it('generates minimal 3-column Supplier PDF print HTML filtered to one distributor', () => {
    const supplier: Supplier = {
      id: 'sup_1',
      name: 'MARS REMEDIES',
      whatsapp: '919999999999',
      email: '',
    };
    const items: OrderItem[] = [
      {
        name: 'PAN 40 TAB',
        packing: '',
        sold: '2',
        stock: '0',
        orderQty: 4,
        orderUnit: 'strips',
        pri: 'I',
        checked: true,
        notes: '',
        supplier: 'sup_1',
      },
      {
        name: 'DOLO 650 TAB',
        packing: '',
        sold: '5',
        stock: '0',
        orderQty: 6,
        orderUnit: 'strips',
        pri: 'M',
        checked: true,
        notes: '',
        supplier: 'sup_2',
      },
    ];

    const html = getSupplierPrintHTML(items, supplier);
    expect(html).not.toBeNull();
    expect(html!).toContain('Order For — MARS REMEDIES');
    expect(html!).toContain('PAN 40 TAB');
    expect(html!).not.toContain('DOLO 650 TAB');
    expect(html!).toContain('TOTAL ORDER (STRIPS)');
    expect(html!).toContain('@page{margin:8mm 8mm;size:A4;}');
    expect(html!).toContain('data:image/png;base64,');
  });

  it('builds printable HTML tables for Carry Forward & Frequency Report lists', () => {
    const html = buildSimpleListPrintHTML(
      'Not-Received Frequency Report',
      ['Medicine Name', 'Not Received Count'],
      [['TELMA 40', 4]]
    );
    expect(html).toContain('Not-Received Frequency Report');
    expect(html).toContain('TELMA 40');
    expect(html).toContain('Total: 1');
  });

  it('generates dedicated bold Extra Items print HTML with totals', () => {
    const extra = [
      {
        name: 'HANSAPLAST REGULAR (100PCS)',
        normKey: 'HANSAPLAST REGULAR',
        qty: 100,
        paid: 100,
        free: 0,
        bills: ['B1'],
      },
      {
        name: 'LIMCEE TAB',
        normKey: 'LIMCEE TAB',
        qty: 20,
        paid: 20,
        free: 0,
        bills: ['B1'],
      },
    ];
    const html = getExtraItemsPrintHTML(extra, true);
    expect(html).not.toBeNull();
    expect(html!).toContain('Extra Items Received (Not in Order)');
    expect(html!).toContain('HANSAPLAST REGULAR (100PCS)');
    expect(html!).toContain('TOTAL EXTRA ITEMS (2)');
    expect(html!).toContain('>120<');
    expect(html!).toContain('font-weight:700');
    expect(getExtraItemsPrintHTML([], true)).toBeNull();
  });
});
