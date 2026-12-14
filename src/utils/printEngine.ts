import { PRINT_LOGO_DATA_URL as printLogoDataUrl } from '../data/printLogo';
import type {
  ExtraPurchaseItem,
  OrderItem,
  OrderSortOptions,
  PurchaseFilterKey,
  PurchaseRow,
  Supplier,
} from '../types/pharmacy';
import { sortOrderItems } from './margParsers';
import { getSuppliers } from './storage';

function escHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* Self-contained A4 pagination script injected into generated print/PDF HTML */
const PAGINATE_AND_PRINT_SOURCE = `function paginateAndPrint(config) {
  try {
    var pxPerMM = 3.7795275591;
    var mt = config.marginTopMM || 8, mb = config.marginBottomMM || 8;
    var pageH = pxPerMM * (297 - mt - mb);
    var FOOTER_RESERVE = 24;
    var SAFETY_MARGIN = 36;
    var usableBudget = pageH - FOOTER_RESERVE - SAFETY_MARGIN;

    var brand = document.getElementById('pg-brand');
    var closing = document.getElementById('pg-closing');
    var tables = Array.prototype.slice.call(document.querySelectorAll('.pg-table'));

    var brandHtml = '', brandH = 0;
    if (brand) { brandHtml = brand.outerHTML; brandH = brand.offsetHeight + 8; brand.parentNode.removeChild(brand); }

    var closingHtml = '', closingH = 0;
    if (closing) { closingHtml = closing.outerHTML; closingH = closing.offsetHeight + 10; closing.parentNode.removeChild(closing); }

    var pages = [];
    var curHtml = brandHtml;
    var curHeight = brandH;

    tables.forEach(function(tbl) {
      var titleEl = (tbl.previousElementSibling && tbl.previousElementSibling.classList.contains('pg-title')) ? tbl.previousElementSibling : null;
      var titleHtml = titleEl ? titleEl.outerHTML : '';
      var titleH = titleEl ? titleEl.offsetHeight : 0;
      if (titleEl) titleEl.parentNode.removeChild(titleEl);

      var thead = tbl.querySelector('thead');
      var theadHtml = thead ? thead.outerHTML : '';
      var theadH = thead ? thead.offsetHeight : 0;
      var tfoot = tbl.querySelector('tfoot');
      var tfootHtml = tfoot ? tfoot.outerHTML : '';
      var tfootH = tfoot ? tfoot.offsetHeight : 0;
      var openTag = '<table style="' + (tbl.getAttribute('style') || 'width:100%;border-collapse:collapse;') + '">';

      var rows = Array.prototype.slice.call(tbl.querySelectorAll('tbody > tr'));
      if (!rows.length) { tbl.parentNode.removeChild(tbl); return; }

      var idx = 0, firstChunkOfTable = true;
      while (idx < rows.length) {
        var headBlockHtml = (firstChunkOfTable ? titleHtml : '') + openTag + theadHtml + '<tbody>';
        var headBlockH = (firstChunkOfTable ? titleH : 0) + theadH;

        if (curHtml !== '' && curHeight + headBlockH + 20 > usableBudget) {
          pages.push(curHtml);
          curHtml = ''; curHeight = 0;
        }

        var chunkRows = '', used = headBlockH, added = false;
        while (idx < rows.length) {
          var rh = rows[idx].offsetHeight;
          var isLast = (idx === rows.length - 1);
          var extra = isLast ? tfootH : 0;
          if (added && (used + rh + extra > usableBudget - curHeight)) break;
          chunkRows += rows[idx].outerHTML;
          used += rh; idx++; added = true;
        }
        var closeTfoot = '';
        if (idx === rows.length && tfootHtml) { closeTfoot = tfootHtml; used += tfootH; }

        curHtml += headBlockHtml + chunkRows + '</tbody>' + closeTfoot + '</table>';
        curHeight += used;
        firstChunkOfTable = false;

        if (idx < rows.length) { pages.push(curHtml); curHtml = ''; curHeight = 0; }
      }
      tbl.parentNode.removeChild(tbl);
    });

    if (closingHtml) {
      if (curHtml !== '' && curHeight + closingH > usableBudget) {
        pages.push(curHtml); curHtml = ''; curHeight = 0;
      }
      curHtml += closingHtml;
    }
    pages.push(curHtml);
    pages = pages.filter(function(h){ return h && h.replace(/\\s/g,'') !== ''; });
    if (!pages.length) pages = [''];

    var total = pages.length;
    document.body.innerHTML = pages.map(function(html, i) {
      var pageNum = i + 1;
      var brk = i < pages.length - 1 ? 'page-break-after:always;' : '';
      return '<div style="' + brk + '">' + html +
        '<div style="margin-top:6px;padding-top:5px;border-top:1px solid #CBD5E1;display:flex;justify-content:space-between;font-size:10px;font-weight:700;color:#0F172A;">' +
        '<span>' + (config.footerLeftText || '') + '</span><span>Page ' + pageNum + ' of ' + total + '</span>' +
        '</div></div>';
    }).join('');
  } catch (e) {}

  if (config.autoPrint) {
    window.print();
    window.onafterprint = function(){ window.close(); };
  }
}`;

export function downloadPrintFile(html: string, filenameBase: string): void {
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenameBase}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function openPrintWindow(
  html: string,
  filenameBase: string,
  onFallback?: (msg: string) => void
): boolean {
  let w: Window | null = null;
  try {
    w = window.open('', '_blank', 'width=940,height=720');
  } catch {
    w = null;
  }

  const usable = Boolean(w && !w.closed);
  if (usable && w) {
    try {
      w.document.write(html);
      w.document.close();
      setTimeout(() => {
        if (w && w.closed) {
          downloadPrintFile(html, filenameBase);
          onFallback?.(
            `Popup blocked — downloaded "${filenameBase}.html". Open it and press Ctrl+P.`
          );
        }
      }, 150);
      return true;
    } catch {
      // fall through to download
    }
  }

  downloadPrintFile(html, filenameBase);
  onFallback?.(
    `Popup blocked — downloaded "${filenameBase}.html". Open it and press Ctrl+P.`
  );
  return false;
}

function buildCompactLetterheadHTML(
  docSubtitle: string,
  headingText: string,
  accentColor: string,
  rightMetaLines: string[]
): string {
  return (
    `<div id="pg-brand" style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;padding-bottom:8px;border-bottom:2px solid ${accentColor};">` +
    `<div style="display:flex;align-items:center;gap:10px;">` +
    `<img src="${printLogoDataUrl}" alt="Sarita Pharmacy" style="width:40px;height:40px;border-radius:9999px;border:1.5px solid #0F172A;background:#FFFFFF;object-fit:contain;padding:2px;flex-shrink:0;" />` +
    `<div>` +
    `<div style="font-size:9.5px;font-weight:700;letter-spacing:0.14em;color:${accentColor};text-transform:uppercase;margin-bottom:1px;">${escHtml(docSubtitle)}</div>` +
    `<div style="font-size:18px;font-weight:800;color:${accentColor};line-height:1.15;">${escHtml(headingText)}</div>` +
    `<div style="font-size:10.5px;font-weight:700;color:#0F172A;margin-top:1px;">5/1/1 Madhokunj Katra, Prayagraj - 211002</div>` +
    `</div>` +
    `</div>` +
    `<div style="text-align:right;font-size:11px;font-weight:700;color:#0F172A;line-height:1.45;">` +
    rightMetaLines.join('') +
    `</div>` +
    `</div>`
  );
}

export function getOrderPrintHTML(
  items: OrderItem[],
  autoPrint: boolean,
  pdfSortSupplierId?: string | null,
  supplierNamesMap?: Record<string, string>,
  sortOptions?: Partial<OrderSortOptions>
): string | null {
  let sel = items.filter((it) => it.checked && it.orderQty > 0);
  if (!sel.length) return null;

  const sMap: Record<string, string> = supplierNamesMap
    ? { ...supplierNamesMap }
    : {};
  if (!supplierNamesMap) {
    for (const s of getSuppliers()) {
      sMap[s.id] = s.name;
    }
  }

  if (pdfSortSupplierId) {
    sel = [...sel].sort((a, b) => {
      const am = a.supplier === pdfSortSupplierId;
      const bm = b.supplier === pdfSortSupplierId;
      if (am !== bm) return am ? -1 : 1;
      return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    });
  } else {
    sel = sortOrderItems(sel, {
      carryForwardTop: sortOptions?.carryForwardTop ?? true,
      groupByChecked: false,
      sortBySupplier: sortOptions?.sortBySupplier ?? false,
      supplierNames: sMap,
    });
  }

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const totalQ = sel.reduce((s, it) => s + it.orderQty, 0);
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();

  const rows = sel
    .map((it, i) => {
      const pc =
        it.pri === 'I' ? '#B91C1C' : it.pri === 'M' ? '#B45309' : '#15803D';
      const pl = it.pri === 'I' ? 'IMP' : it.pri === 'M' ? 'MED' : 'REG';
      const isNotRec =
        it.carriedForward ||
        it.carried ||
        (it.notes || '').toLowerCase().includes('not received');
      const isSortMatch =
        Boolean(pdfSortSupplierId) && it.supplier === pdfSortSupplierId;
      const bg = isSortMatch
        ? '#EFF6FF'
        : isNotRec
          ? '#FFF1F2'
          : i % 2 === 0
            ? '#FFFFFF'
            : '#F8FAFC';
      const rowBorder = isSortMatch
        ? 'border-bottom:1px solid #E2E8F0;border-left:3px solid #1D4ED8;'
        : 'border-bottom:1px solid #E2E8F0;';
      const supplierName = it.supplier ? sMap[it.supplier] : '';
      const supplierLine = supplierName
        ? `<div style="font-size:9.5px;font-weight:700;color:#1E293B;margin-top:1.5px;line-height:1.2;">Supplier: ${escHtml(supplierName)}</div>`
        : '';

      return (
        `<tr style="${rowBorder}background:${bg};">` +
        `<td style="padding:4.5px 6px;text-align:center;color:#0F172A;font-size:10.5px;font-weight:700;font-family:monospace;">${String(i + 1).padStart(2, '0')}</td>` +
        `<td style="padding:4.5px 8px;font-size:11.5px;font-weight:700;color:#0F172A;line-height:1.25;">${escHtml(it.name)}${supplierLine}</td>` +
        `<td style="padding:4.5px 6px;text-align:center;font-family:monospace;font-size:11px;font-weight:700;color:#0F172A;">${escHtml(it.sold)}</td>` +
        `<td style="padding:4.5px 6px;text-align:center;font-family:monospace;font-size:11px;font-weight:700;color:#0F172A;">${escHtml(it.stock)}</td>` +
        `<td style="padding:4.5px 6px;text-align:center;font-family:monospace;font-size:12.5px;font-weight:700;color:#0F766E;">${it.orderQty} <span style="font-size:9.5px;font-weight:700;color:#0F172A;">strips</span></td>` +
        `<td style="padding:4.5px 6px;text-align:center;font-size:10.5px;font-weight:700;color:${pc};">${pl}</td>` +
        `<td style="padding:4.5px 7px;font-size:10.5px;color:${isNotRec ? '#B91C1C' : '#0F172A'};font-weight:700;">${escHtml(it.notes)}</td>` +
        `</tr>`
      );
    })
    .join('');

  const brandHeader = buildCompactLetterheadHTML(
    'Purchase Order Sheet',
    'SARITA PHARMACY',
    '#0F766E',
    [
      `<div>Order Date: <b style="color:#0F172A;">${dateStr}</b></div>`,
      `<div>Items: <b style="color:#0F172A;">${sel.length}</b> &nbsp;|&nbsp; Total Strips: <b style="color:#0F766E;">${totalQ}</b></div>`,
    ]
  );

  return (
    `<!DOCTYPE html><html><head><meta charset="UTF-8">` +
    `<title>Sarita-Pharmacy-Order-${dd}-${mm}-${yyyy}</title>` +
    `<style>*{box-sizing:border-box;}body{font-family:Arial,sans-serif;font-weight:700;margin:0 auto;padding:8px 0;color:#0F172A;width:194mm;}table{width:100%;border-collapse:collapse;}th{background:#0F766E;color:#fff;padding:6px 8px;font-size:9.5px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;text-align:center;}th:nth-child(2),th:nth-child(7){text-align:left;}td{padding:4.5px 7px;font-weight:700;color:#0F172A;vertical-align:middle;}@media print{@page{margin:8mm 8mm;size:A4;}body{width:100%;margin:0;padding:0;}thead{display:table-header-group;}tr{page-break-inside:avoid;}}</style>` +
    `</head><body>` +
    brandHeader +
    `<table class="pg-table"><thead><tr>` +
    `<th style="width:5%;">#</th>` +
    `<th style="width:36%;text-align:left;">Medicine Name</th>` +
    `<th style="width:9%;">Sold</th>` +
    `<th style="width:10%;">Closing Stock</th>` +
    `<th style="width:13%;">Order Qty (Strips)</th>` +
    `<th style="width:8%;">Priority</th>` +
    `<th style="width:19%;text-align:left;">Notes</th>` +
    `</tr></thead><tbody>${rows}</tbody>` +
    `<tfoot><tr style="background:#F0FDFA;border-top:2px solid #0F766E;">` +
    `<td colspan="4" style="padding:7px 10px;font-weight:800;font-size:11px;color:#0F766E;letter-spacing:0.04em;">TOTAL ORDER (STRIPS)</td>` +
    `<td style="padding:7px;text-align:center;font-family:monospace;font-weight:800;font-size:14px;color:#0F766E;">${totalQ}</td>` +
    `<td colspan="2"></td></tr></tfoot></table>` +
    `<div id="pg-closing" style="margin-top:14px;padding-top:10px;border-top:1.5px solid #94A3B8;display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;color:#0F172A;">` +
    `<span>Sarita Pharmacy — Order Management</span>` +
    `<span>Hastaakshar / Signature: ___________________________</span></div>` +
    `<scr` +
    `ipt>window.onload=function(){(${PAGINATE_AND_PRINT_SOURCE})(${JSON.stringify({ footerLeftText: 'Sarita Pharmacy — Order Management', autoPrint: Boolean(autoPrint), marginTopMM: 8, marginBottomMM: 8 })});};</scr` +
    `ipt></body></html>`
  );
}

/**
 * Minimal 3-column print layout containing ONLY a single supplier's medicines
 * (Serial #, Medicine Name, Order Qty), keeping Sarita Pharmacy's letterhead & crest.
 */
export function getSupplierPrintHTML(
  items: OrderItem[],
  supplier: Supplier
): string | null {
  const sel = items
    .filter((it) => it.checked && it.orderQty > 0 && it.supplier === supplier.id)
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  if (!sel.length) return null;

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const totalQ = sel.reduce((s, it) => s + it.orderQty, 0);
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const fnameSafe = supplier.name
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const rows = sel
    .map((it, i) => {
      const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      return (
        `<tr style="border-bottom:1px solid #E2E8F0;background:${bg};">` +
        `<td style="padding:5px 8px;text-align:center;color:#0F172A;font-size:10.5px;font-weight:700;font-family:monospace;">${String(i + 1).padStart(2, '0')}</td>` +
        `<td style="padding:5px 10px;font-size:12px;font-weight:700;color:#0F172A;">${escHtml(it.name)}</td>` +
        `<td style="padding:5px 8px;text-align:center;font-family:monospace;font-size:14px;font-weight:700;color:#0F766E;">${it.orderQty} <span style="font-size:10px;font-weight:700;color:#0F172A;">strips</span></td>` +
        `</tr>`
      );
    })
    .join('');

  const brandHeader = buildCompactLetterheadHTML(
    'SARITA PHARMACY · Supplier Order',
    `Order For — ${supplier.name}`,
    '#0F766E',
    [
      `<div>Order Date: <b style="color:#0F172A;">${dateStr}</b></div>`,
      `<div>Items: <b style="color:#0F172A;">${sel.length}</b> &nbsp;|&nbsp; Total Strips: <b style="color:#0F766E;">${totalQ}</b></div>`,
    ]
  );

  return (
    `<!DOCTYPE html><html><head><meta charset="UTF-8">` +
    `<title>Sarita-Pharmacy-Order-${escHtml(fnameSafe)}-${dd}-${mm}-${yyyy}</title>` +
    `<style>*{box-sizing:border-box;}body{font-family:Arial,sans-serif;font-weight:700;margin:0 auto;padding:8px 0;color:#0F172A;width:194mm;}table{width:100%;border-collapse:collapse;}th{background:#0F766E;color:#fff;padding:7px 10px;font-size:10.5px;font-weight:800;text-align:center;text-transform:uppercase;letter-spacing:0.04em;}th:nth-child(2){text-align:left;}td{padding:5px 8px;font-weight:700;color:#0F172A;vertical-align:middle;}@media print{@page{margin:8mm 8mm;size:A4;}body{width:100%;margin:0;padding:0;}thead{display:table-header-group;}tr{page-break-inside:avoid;}}</style>` +
    `</head><body>` +
    brandHeader +
    `<table class="pg-table"><thead><tr>` +
    `<th style="width:8%;">#</th>` +
    `<th style="width:66%;text-align:left;">Medicine Name</th>` +
    `<th style="width:26%;">Order Qty (Strips)</th>` +
    `</tr></thead><tbody>${rows}</tbody>` +
    `<tfoot><tr style="background:#F0FDFA;border-top:2px solid #0F766E;">` +
    `<td colspan="2" style="padding:8px 12px;font-weight:800;font-size:12px;color:#0F766E;">TOTAL ORDER (STRIPS)</td>` +
    `<td style="padding:8px;text-align:center;font-family:monospace;font-weight:800;font-size:14px;color:#0F766E;">${totalQ}</td>` +
    `</tr></tfoot></table>` +
    `<div id="pg-closing" style="margin-top:14px;padding-top:10px;border-top:1.5px solid #94A3B8;display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;color:#0F172A;">` +
    `<span>Sarita Pharmacy — ${escHtml(supplier.name)}</span><span>Hastaakshar: ___________________________</span></div>` +
    `<scr` +
    `ipt>window.onload=function(){(${PAGINATE_AND_PRINT_SOURCE})(${JSON.stringify({ footerLeftText: `Sarita Pharmacy — ${supplier.name}`, autoPrint: true, marginTopMM: 8, marginBottomMM: 8 })});};</scr` +
    `ipt></body></html>`
  );
}

export function buildSimpleListPrintHTML(
  title: string,
  columns: string[],
  rows: Array<Array<string | number>>
): string {
  const d = new Date();
  const dateStr =
    String(d.getDate()).padStart(2, '0') +
    '/' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '/' +
    d.getFullYear();
  const theadHtml =
    '<tr>' +
    columns
      .map(
        (c) =>
          `<th style="text-align:left;padding:6px 8px;border-bottom:2px solid #0F766E;font-size:11px;font-weight:800;color:#0F766E;text-transform:uppercase;">${escHtml(c)}</th>`
      )
      .join('') +
    '</tr>';
  const bodyHtml = rows
    .map(
      (r) =>
        '<tr>' +
        r
          .map(
            (cell) =>
              `<td style="padding:5px 8px;border-bottom:1px solid #CBD5E1;font-size:12px;font-weight:700;color:#0F172A;">${escHtml(String(cell))}</td>`
          )
          .join('') +
        '</tr>'
    )
    .join('');

  return (
    `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${escHtml(title)}</title>` +
    `<style>*{box-sizing:border-box;}body{font-family:Arial,Helvetica,sans-serif;font-weight:700;margin:0 auto;padding:12px 0;width:190mm;color:#0F172A;} h1{font-size:18px;font-weight:800;color:#0F766E;margin:0 0 2px;} .sub{font-size:11px;font-weight:700;color:#0F172A;margin-bottom:12px;} table{width:100%;border-collapse:collapse;} @media print{@page{margin:10mm;size:A4;}body{width:100%;padding:0;margin:0;}}</style>` +
    `</head><body>` +
    `<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">` +
    `<img src="${printLogoDataUrl}" alt="Sarita Pharmacy" style="width:34px;height:34px;border-radius:9999px;border:1.5px solid #0F172A;background:#fff;object-fit:contain;padding:2px;" />` +
    `<div>` +
    `<div style="font-size:9.5px;font-weight:700;letter-spacing:0.12em;color:#0F172A;">SARITA PHARMACY · 5/1/1 MADHOKUNJ KATRA, PRAYAGRAJ</div>` +
    `<h1>${escHtml(title)}</h1>` +
    `</div>` +
    `</div>` +
    `<div class="sub">Printed: ${dateStr} &nbsp;|&nbsp; Total: ${rows.length}</div>` +
    `<table>${theadHtml}${bodyHtml}</table>` +
    `<scr` +
    `ipt>window.onload=function(){window.print();};</scr` +
    `ipt></body></html>`
  );
}

export function getPurchasePrintHTML(
  rows: PurchaseRow[],
  extra: ExtraPurchaseItem[],
  filter: PurchaseFilterKey
): string | null {
  if (!rows.length) return null;

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const rec = rows.filter((r) => r.cls === 'row-received').length;
  const part = rows.filter((r) => r.cls === 'row-partial').length;
  const pend = rows.filter((r) => r.cls === 'row-pending').length;
  const rev = rows.filter((r) => r.cls === 'row-review').length;

  const filtered =
    filter === 'all'
      ? rows
      : rows.filter((r) => {
          if (filter === 'received') return r.cls === 'row-received';
          if (filter === 'partial') return r.cls === 'row-partial';
          if (filter === 'pending') return r.cls === 'row-pending';
          if (filter === 'review') return r.cls === 'row-review';
          return true;
        });

  const tableRows = filtered
    .map((r, i) => {
      const pc =
        r.cls === 'row-received'
          ? '#15803D'
          : r.cls === 'row-partial'
            ? '#B45309'
            : r.cls === 'row-review'
              ? '#6D28D9'
              : '#B91C1C';
      const sl =
        r.cls === 'row-received'
          ? 'Received'
          : r.cls === 'row-partial'
            ? 'Partial'
            : r.cls === 'row-review'
              ? 'Review'
              : 'Not Received';
      const dif =
        r.diff === 0 ? '—' : r.diff > 0 ? `+${r.diff}` : String(r.diff);
      const dc = r.diff > 0 ? '#15803D' : r.diff < 0 ? '#B91C1C' : '#64748B';
      const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';

      return (
        `<tr style="border-bottom:1px solid #E2E8F0;background:${bg};">` +
        `<td style="text-align:center;color:#0F172A;font-size:10px;font-weight:700;padding:4.5px 6px;font-family:monospace;">${String(i + 1).padStart(2, '0')}</td>` +
        `<td style="padding:4.5px 8px;font-weight:700;font-size:11px;color:#0F172A;">${escHtml(r.name)}</td>` +
        `<td style="text-align:center;font-family:monospace;padding:4.5px 6px;font-size:11px;font-weight:700;color:#0F172A;">${escHtml(r.stock)}</td>` +
        `<td style="text-align:center;font-family:monospace;padding:4.5px 6px;font-size:11px;font-weight:700;color:#0F172A;">${r.ordQty}</td>` +
        `<td style="text-align:center;font-family:monospace;padding:4.5px 6px;font-size:11px;font-weight:700;color:#0F172A;">${r.recQty}</td>` +
        `<td style="text-align:center;font-family:monospace;padding:4.5px 6px;font-size:11px;color:${dc === '#64748B' ? '#0F172A' : dc};font-weight:700;">${dif}</td>` +
        `<td style="text-align:center;padding:4.5px 6px;font-size:10.5px;font-weight:700;color:${pc};">${sl}</td>` +
        `</tr>`
      );
    })
    .join('');

  const extraRows = extra
    .map(
      (p, i) =>
        `<tr style="border-bottom:1px solid #E2E8F0;background:${i % 2 === 0 ? '#FFFFFF' : '#EEF2FF'};">` +
        `<td style="text-align:center;color:#0F172A;font-size:10px;font-weight:700;padding:4.5px 6px;font-family:monospace;">${String(i + 1).padStart(2, '0')}</td>` +
        `<td style="padding:4.5px 8px;font-size:11px;font-weight:700;color:#0F172A;">${escHtml(p.name)}</td>` +
        `<td style="text-align:center;font-family:monospace;padding:4.5px 6px;font-size:11px;font-weight:700;color:#1D4ED8;">${Math.round(p.qty)}</td>` +
        `</tr>`
    )
    .join('');

  const filterNote =
    filter !== 'all' ? ` [Filter: ${filter.toUpperCase()}]` : '';

  const brandHeader = buildCompactLetterheadHTML(
    'Purchase Tracker Report',
    'SARITA PHARMACY',
    '#0F766E',
    [
      `<div>${dateStr}${filterNote}</div>`,
      `<div>Rec: <b>${rec}</b> | Partial: <b>${part}</b> | Missing: <b style="color:#B91C1C;">${pend}</b> | Rev: <b>${rev}</b></div>`,
    ]
  );

  return (
    `<!DOCTYPE html><html><head><meta charset="UTF-8">` +
    `<title>Sarita-Pharmacy-Purchase-${now.getDate()}-${now.getMonth() + 1}-${now.getFullYear()}</title>` +
    `<style>*{box-sizing:border-box;}body{font-family:Arial,sans-serif;font-weight:700;margin:0 auto;padding:8px 0;color:#0F172A;width:194mm;}table{width:100%;border-collapse:collapse;margin-bottom:14px;}th{background:#0F766E;color:#fff;padding:6px 8px;font-size:9.5px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;text-align:center;}th:nth-child(2){text-align:left;}td{padding:4.5px 7px;font-weight:700;color:#0F172A;vertical-align:middle;}@media print{@page{margin:8mm 8mm;size:A4;}body{width:100%;margin:0;padding:0;}thead{display:table-header-group;}tr{page-break-inside:avoid;}}</style>` +
    `</head><body>` +
    brandHeader +
    `<table class="pg-table"><thead><tr>` +
    `<th style="width:5%">#</th><th style="width:36%;text-align:left;">Medicine Name</th>` +
    `<th style="width:12%">Closing Stock</th>` +
    `<th style="width:11%">Ordered</th><th style="width:11%">Received</th>` +
    `<th style="width:11%">Diff</th><th style="width:14%">Status</th>` +
    `</tr></thead><tbody>${tableRows}</tbody></table>` +
    (extra.length && filter === 'all'
      ? `<div class="pg-title" style="font-weight:700;color:#1D4ED8;margin-bottom:6px;font-size:12px;">Extra Items (Not in Order)</div>` +
        `<table class="pg-table"><thead><tr>` +
        `<th style="width:5%">#</th><th style="width:65%;text-align:left;">Medicine Name</th><th style="width:30%">Received Qty</th>` +
        `</tr></thead><tbody>${extraRows}</tbody></table>`
      : '') +
    `<div id="pg-closing" style="margin-top:14px;padding-top:10px;border-top:1.5px solid #94A3B8;display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;color:#0F172A;">` +
    `<span>Sarita Pharmacy — Purchase Tracker</span>` +
    `<span>Hastaakshar / Signature: ___________________________</span></div>` +
    `<scr` +
    `ipt>window.onload=function(){(${PAGINATE_AND_PRINT_SOURCE})(${JSON.stringify({ footerLeftText: 'Sarita Pharmacy — Purchase Tracker', autoPrint: true, marginTopMM: 8, marginBottomMM: 8 })});};</scr` +
    `ipt></body></html>`
  );
}

/**
 * Generates a dedicated bold A4 printable sheet for Extra Items received
 * outside the original order (Purchase Tracker Page).
 */
export function getExtraItemsPrintHTML(
  extra: ExtraPurchaseItem[],
  autoPrint = true
): string | null {
  if (!extra.length) return null;

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const totalUnits = extra.reduce((sum, p) => sum + Math.round(p.qty || 0), 0);
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();

  const rows = extra
    .map(
      (p, i) =>
        `<tr style="border-bottom:1px solid #CBD5E1;background:${i % 2 === 0 ? '#FFFFFF' : '#F8FAFC'};">` +
        `<td style="text-align:center;color:#0F172A;font-size:10.5px;font-weight:700;padding:5px 8px;font-family:monospace;">${String(i + 1).padStart(2, '0')}</td>` +
        `<td style="padding:5px 10px;font-size:12px;font-weight:700;color:#0F172A;">${escHtml(p.name)}</td>` +
        `<td style="text-align:center;font-family:monospace;padding:5px 8px;font-size:13px;font-weight:700;color:#0F766E;">${Math.round(p.qty || 0)}</td>` +
        `</tr>`
    )
    .join('');

  const brandHeader = buildCompactLetterheadHTML(
    'Extra Items Received (Not in Order)',
    'SARITA PHARMACY',
    '#0F766E',
    [
      `<div>Date: <b style="color:#0F172A;">${dateStr}</b></div>`,
      `<div>Extra Items: <b style="color:#0F172A;">${extra.length}</b> &nbsp;|&nbsp; Total Units: <b style="color:#0F766E;">${totalUnits}</b></div>`,
    ]
  );

  return (
    `<!DOCTYPE html><html><head><meta charset="UTF-8">` +
    `<title>Sarita-Pharmacy-Extra-Items-${dd}-${mm}-${yyyy}</title>` +
    `<style>*{box-sizing:border-box;}body{font-family:Arial,sans-serif;font-weight:700;margin:0 auto;padding:8px 0;color:#0F172A;width:194mm;}table{width:100%;border-collapse:collapse;}th{background:#0F766E;color:#fff;padding:7px 10px;font-size:10px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;text-align:center;}th:nth-child(2){text-align:left;}td{padding:5px 8px;font-weight:700;color:#0F172A;vertical-align:middle;}@media print{@page{margin:8mm 8mm;size:A4;}body{width:100%;margin:0;padding:0;}thead{display:table-header-group;}tr{page-break-inside:avoid;}}</style>` +
    `</head><body>` +
    brandHeader +
    `<table class="pg-table"><thead><tr>` +
    `<th style="width:8%;">#</th>` +
    `<th style="width:68%;text-align:left;">Medicine Name</th>` +
    `<th style="width:24%;">Received Qty</th>` +
    `</tr></thead><tbody>${rows}</tbody>` +
    `<tfoot><tr style="background:#F0FDFA;border-top:2px solid #0F766E;">` +
    `<td colspan="2" style="padding:8px 12px;font-weight:800;font-size:11.5px;color:#0F766E;letter-spacing:0.04em;">TOTAL EXTRA ITEMS (${extra.length})</td>` +
    `<td style="padding:8px;text-align:center;font-family:monospace;font-weight:800;font-size:14px;color:#0F766E;">${totalUnits}</td>` +
    `</tr></tfoot></table>` +
    `<div id="pg-closing" style="margin-top:14px;padding-top:10px;border-top:1.5px solid #94A3B8;display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;color:#0F172A;">` +
    `<span>Sarita Pharmacy — Purchase Extra Items</span>` +
    `<span>Hastaakshar / Signature: ___________________________</span></div>` +
    `<scr` +
    `ipt>window.onload=function(){(${PAGINATE_AND_PRINT_SOURCE})(${JSON.stringify({ footerLeftText: 'Sarita Pharmacy — Extra Items Report', autoPrint: Boolean(autoPrint), marginTopMM: 8, marginBottomMM: 8 })});};</scr` +
    `ipt></body></html>`
  );
}
