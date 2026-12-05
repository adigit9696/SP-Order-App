import * as XLSX from 'xlsx';
import type {
  ExtraPurchaseItem,
  NotReceivedLogEntry,
  OrderHistoryRecord,
  OrderItem,
  OrderSortOptions,
  PurchaseFilterKey,
  PurchaseRow,
  StockRecord,
} from '../types/pharmacy';
import { isLowStock, isZeroStock, sortOrderItems } from './margParsers';

function dateSlug(): string {
  const d = new Date();
  return (
    String(d.getDate()).padStart(2, '0') +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    d.getFullYear()
  );
}

export function exportStockExcel(data: StockRecord[], threshold: number): string {
  const rows: (string | number)[][] = [
    ['Name', 'Packing', 'Purchase', 'Sale', 'Closing Stock', 'Status'],
  ];
  data.forEach((r) => {
    const status = isZeroStock(r)
      ? 'ZERO'
      : isLowStock(r, threshold)
        ? 'LOW'
        : 'OK';
    rows.push([r.name, r.packing, r.rawPur, r.rawSale, r.rawClsg, status]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 38 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 12 },
    { wch: 8 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Stock Report');
  const fname = `Sarita_Stock_Report_${dateSlug()}.xlsx`;
  XLSX.writeFile(wb, fname);
  return fname;
}

export function exportOrderExcel(
  items: OrderItem[],
  sortOptions?: Partial<OrderSortOptions>
): string {
  const sel = sortOrderItems(
    items.filter((it) => it.checked),
    {
      carryForwardTop: sortOptions?.carryForwardTop ?? true,
      groupByChecked: sortOptions?.groupByChecked ?? false,
      sortBySupplier: sortOptions?.sortBySupplier ?? false,
      supplierNames: sortOptions?.supplierNames,
    }
  );
  const rows: (string | number)[][] = [
    ['Name', 'Sold', 'Stock', 'Order Qty', 'Priority', 'Notes'],
  ];
  const priLabel: Record<string, string> = {
    I: 'Important',
    M: 'Medium',
    R: 'Regular',
  };
  sel.forEach((it) => {
    rows.push([
      it.name,
      it.sold,
      it.stock,
      it.orderQty,
      priLabel[it.pri] || it.pri,
      it.notes || '',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 38 },
    { wch: 10 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 24 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Order Sheet');
  const fname = `Sarita_Order_Sheet_${dateSlug()}.xlsx`;
  XLSX.writeFile(wb, fname);
  return fname;
}

export function exportPurchaseExcel(
  rows: PurchaseRow[],
  extra: ExtraPurchaseItem[],
  filter: PurchaseFilterKey
): string {
  const filtered =
    filter === 'all'
      ? rows
      : rows.filter((r) => {
          if (filter === 'received') return r.cls === 'row-received';
          if (filter === 'partial') return r.cls === 'row-partial';
          if (filter === 'pending') return r.cls === 'row-pending';
          if (filter === 'review') return r.cls === 'row-review';
          return filter === 'extra' ? false : true;
        });

  const sheetRows: (string | number)[][] = [
    [
      'Medicine Name',
      'Closing Stock',
      'Ordered (Strips)',
      'Received',
      'Difference',
      'Status',
    ],
  ];
  filtered.forEach((r) => {
    const status =
      r.cls === 'row-received'
        ? 'Received'
        : r.cls === 'row-partial'
          ? 'Partial'
          : r.cls === 'row-review'
            ? `Review — ${r.reviewName || 'check manually'}`
            : 'Not Received';
    sheetRows.push([r.name, r.stock, r.ordQty, r.recQty, r.diff, status]);
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(sheetRows);
  ws['!cols'] = [
    { wch: 38 },
    { wch: 14 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Purchase Tracker');

  if (extra.length && (filter === 'all' || filter === 'extra')) {
    const extraRows: (string | number)[][] = [['Medicine Name', 'Received Qty']];
    extra.forEach((p) => {
      extraRows.push([p.name, Math.round(p.qty)]);
    });
    const ws2 = XLSX.utils.aoa_to_sheet(extraRows);
    ws2['!cols'] = [{ wch: 38 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, ws2, 'Extra Items');
  }

  const fname = `Sarita_Purchase_Tracker_${dateSlug()}.xlsx`;
  XLSX.writeFile(wb, fname);
  return fname;
}

export function exportArchiveOrdersExcel(
  records: Array<{ dateKey: string; rec: OrderHistoryRecord }>,
  cutoffStr: string
): string {
  const rows: (string | number)[][] = [
    [
      'Order #',
      'Date',
      'Medicine Name',
      'Packing',
      'Sold',
      'Closing Stock',
      'Order Qty',
      'Priority',
      'Selected',
      'Notes',
      'Saved At',
      'File Name',
    ],
  ];
  records.forEach((m) => {
    const rec = m.rec;
    (rec.items || []).forEach((it) => {
      rows.push([
        rec.orderNo,
        m.dateKey,
        it.name,
        it.packing || '',
        it.sold || '',
        it.stock || '',
        it.orderQty,
        it.pri,
        it.checked ? 'Yes' : 'No',
        it.notes || '',
        rec.savedAt || '',
        rec.fileName || '',
      ]);
    });
  });
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Archived Orders');
  const fname = `Sarita-Pharmacy-Archived-Orders-upto-${cutoffStr}.xlsx`;
  XLSX.writeFile(wb, fname);
  return fname;
}

export function exportFreqLogExcel(
  log: Record<string, NotReceivedLogEntry>
): string {
  const rows: (string | number)[][] = [
    ['Medicine Name', 'Not Received Count', 'Last Occurrence'],
  ];
  Object.keys(log).forEach((k) => {
    rows.push([
      k,
      log[k].count,
      log[k].lastDate
        ? new Date(log[k].lastDate).toLocaleDateString('en-IN')
        : '',
    ]);
  });
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 38 }, { wch: 20 }, { wch: 18 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Frequency Report');
  const d = new Date();
  const fname = `Sarita-Pharmacy-Frequency-Report-${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}.xlsx`;
  XLSX.writeFile(wb, fname);
  return fname;
}
