import React, { useMemo } from 'react';
import {
  ChevronLeft,
  Download,
  Mail,
  MessageCircle,
  Printer,
  Truck,
  X,
} from 'lucide-react';
import storeLogoUrl from '../assets/sarita-logo.png';
import { useApp } from '../context/AppContext';
import { isItemCarried, sortOrderItems } from '../utils/margParsers';
import {
  getOrderPrintHTML,
  getSupplierPrintHTML,
  openPrintWindow,
} from '../utils/printEngine';

export const PdfPrintPage: React.FC = () => {
  const {
    items,
    goPage,
    showToast,
    suppliers,
    supplierNamesMap,
    pdfSortSupplierId,
    openPdfSupplierSortModal,
    clearPdfSupplierSort,
    openSendModal,
    carryForwardTop,
    sortBySupplier,
  } = useApp();

  const selectedItems = useMemo(() => {
    const checked = items.filter((it) => it.checked && it.orderQty > 0);
    if (pdfSortSupplierId) {
      return [...checked].sort((a, b) => {
        const am = a.supplier === pdfSortSupplierId;
        const bm = b.supplier === pdfSortSupplierId;
        if (am !== bm) return am ? -1 : 1;
        return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
      });
    }
    return sortOrderItems(checked, {
      carryForwardTop,
      groupByChecked: false,
      sortBySupplier,
      supplierNames: supplierNamesMap,
    });
  }, [
    carryForwardTop,
    items,
    pdfSortSupplierId,
    sortBySupplier,
    supplierNamesMap,
  ]);

  const totalStrips = useMemo(
    () => selectedItems.reduce((s, it) => s + it.orderQty, 0),
    [selectedItems]
  );

  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const handlePrint = () => {
    const html = getOrderPrintHTML(
      items,
      true,
      pdfSortSupplierId,
      supplierNamesMap,
      { carryForwardTop, groupByChecked: false, sortBySupplier }
    );
    if (!html) {
      showToast('Koi medicine select nahi!');
      return;
    }
    const d = new Date();
    const fname = `Sarita-Pharmacy-Order-${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}`;
    openPrintWindow(html, fname, showToast);
  };

  const handleSavePDF = () => {
    const html = getOrderPrintHTML(
      items,
      false,
      pdfSortSupplierId,
      supplierNamesMap,
      { carryForwardTop, groupByChecked: false, sortBySupplier }
    );
    if (!html) {
      showToast('Koi medicine select nahi!');
      return;
    }
    const d = new Date();
    const fname = `Sarita-Pharmacy-Order-${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}`;
    const opened = openPrintWindow(html, fname, showToast);
    if (opened) {
      showToast('New tab opened — press Ctrl+P and choose Save as PDF');
    }
  };

  const handlePrintSupplierPDF = () => {
    if (!pdfSortSupplierId) {
      openPdfSupplierSortModal('print');
      return;
    }
    const sup = suppliers.find((s) => s.id === pdfSortSupplierId);
    if (!sup) {
      showToast('Supplier nahi mila — dubara chunein');
      clearPdfSupplierSort();
      return;
    }
    const html = getSupplierPrintHTML(items, sup);
    if (!html) {
      showToast(`"${sup.name}" ke liye is order mein koi medicine nahi hai`);
      return;
    }
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const fnameSafe = sup.name
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const opened = openPrintWindow(
      html,
      `Sarita-Pharmacy-Order-${fnameSafe}-${dd}-${mm}-${yyyy}`,
      showToast
    );
    if (opened) showToast(`"${sup.name}" ki list print ho rahi hai…`);
  };

  return (
    <div className="animate-page-in mx-auto max-w-5xl space-y-5">
      {/* Header & Controls */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="mb-1.5 inline-block rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
            Step 4 of 6
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            PDF / Print
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Preview, sort by supplier, print or dispatch via WhatsApp / Email
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => goPage(3)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-card transition hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Edit
          </button>

          <button
            type="button"
            onClick={() => openPdfSupplierSortModal('sort')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold shadow-card transition ${
              pdfSortSupplierId
                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            Sort by Supplier
          </button>

          <button
            type="button"
            onClick={handlePrintSupplierPDF}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] shadow-card transition hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5 text-[#0F766E]" />
            Print Supplier PDF
          </button>

          <button
            type="button"
            onClick={() => openSendModal('whatsapp')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 shadow-card transition hover:bg-emerald-100"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Send via WhatsApp
          </button>

          <button
            type="button"
            onClick={() => openSendModal('email')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] shadow-card transition hover:bg-slate-50"
          >
            <Mail className="h-3.5 w-3.5 text-[#0F766E]" />
            Send via Email
          </button>

          <button
            type="button"
            onClick={handleSavePDF}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B45309]"
          >
            <Download className="h-4 w-4" />
            Save PDF
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0D9488]"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
        </div>
      </div>

      {/* Active Supplier Sort Banner */}
      {pdfSortSupplierId && (
        <div className="no-print mx-auto flex max-w-[860px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs font-semibold text-[#1D4ED8]">
          <span>
            Sorted by supplier:{' '}
            {supplierNamesMap[pdfSortSupplierId] || '(deleted supplier)'}
          </span>
          <button
            type="button"
            onClick={clearPdfSupplierSort}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] shadow-sm transition hover:bg-blue-50"
          >
            <X className="h-3 w-3" />
            Clear Sort
          </button>
        </div>
      )}

      {/* A4 Paper Preview Stage */}
      <div className="relative mx-auto max-w-[860px] pb-6">
        <article className="relative z-10 overflow-hidden rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white p-5 shadow-elevated sm:p-7">
          {/* Letterhead */}
          <header className="flex flex-col items-center justify-between gap-3 border-b-2 border-[#0F766E] pb-4 text-center sm:flex-row sm:text-left">
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[#0F172A] bg-white p-0.5 shadow-sm">
                <img
                  src={storeLogoUrl}
                  alt="Sarita Pharmacy"
                  className="h-full w-full rounded-full object-contain"
                />
              </div>
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0F766E]">
                  Purchase Order Sheet
                </div>
                <h2 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#0F766E]">
                  Sarita Pharmacy
                </h2>
                <p className="text-xs font-bold text-[#0F172A]">
                  5/1/1 Madhokunj Katra, Prayagraj - 211002
                </p>
              </div>
            </div>
            <div className="text-center font-mono text-xs font-bold text-[#0F172A] sm:text-right">
              <div>
                Order Date:{' '}
                <strong className="font-extrabold text-[#0F172A]">{dateStr}</strong>
              </div>
              <div className="mt-0.5">
                Items:{' '}
                <strong className="font-extrabold text-[#0F172A] tabular-nums">
                  {selectedItems.length}
                </strong>{' '}
                · Total Strips:{' '}
                <strong className="font-extrabold text-[#0F766E] tabular-nums">
                  {totalStrips}
                </strong>
              </div>
            </div>
          </header>

          {/* Preview Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs font-bold text-[#0F172A]">
              <thead>
                <tr className="bg-[#0F766E] text-[10.5px] font-extrabold uppercase tracking-wider text-white">
                  <th className="w-10 px-2.5 py-2.5 text-center">#</th>
                  <th className="px-3 py-2.5">Medicine Name</th>
                  <th className="px-2.5 py-2.5 text-center">Sold</th>
                  <th className="px-2.5 py-2.5 text-center">Closing Stock</th>
                  <th className="px-2.5 py-2.5 text-center">
                    Order Qty (Strips)
                  </th>
                  <th className="px-2.5 py-2.5 text-center">Priority</th>
                  <th className="px-3 py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {selectedItems.map((it, i) => {
                  const isNotRec =
                    isItemCarried(it) ||
                    it.notes.toLowerCase().includes('not received');
                  const isSortMatch =
                    Boolean(pdfSortSupplierId) &&
                    it.supplier === pdfSortSupplierId;
                  const supName = it.supplier
                    ? supplierNamesMap[it.supplier]
                    : '';
                  const priColor =
                    it.pri === 'I'
                      ? 'text-[#B91C1C]'
                      : it.pri === 'M'
                        ? 'text-[#B45309]'
                        : 'text-[#15803D]';
                  const priLabel =
                    it.pri === 'I' ? 'IMP' : it.pri === 'M' ? 'MED' : 'REG';

                  return (
                    <tr
                      key={`${it.name}-${i}`}
                      className={
                        isSortMatch
                          ? 'border-l-[3px] border-l-[#1D4ED8] bg-[#EFF6FF]'
                          : isNotRec
                            ? 'bg-[#FFF1F2]/60'
                            : i % 2 === 0
                              ? 'bg-white'
                              : 'bg-[#F8FAFC]'
                      }
                    >
                      <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-[#0F172A] tabular-nums">
                        {String(i + 1).padStart(2, '0')}
                      </td>
                      <td className="px-3 py-2 font-bold text-[#0F172A]">
                        <div>{it.name}</div>
                        {supName && (
                          <div className="mt-0.5 text-[10px] font-bold text-[#1E293B]">
                            Supplier: {supName}
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono font-bold text-[#0F172A] tabular-nums">
                        {it.sold}
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono font-bold text-[#0F172A] tabular-nums">
                        {it.stock}
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono text-sm font-extrabold text-[#0F766E] tabular-nums">
                        {it.orderQty}{' '}
                        <span className="text-[10px] font-bold text-[#0F172A]">
                          strips
                        </span>
                      </td>
                      <td
                        className={`px-2.5 py-2 text-center font-mono text-[11px] font-bold ${priColor}`}
                      >
                        {priLabel}
                      </td>
                      <td
                        className={`px-3 py-2 text-[11px] font-bold ${
                          isNotRec ? 'text-[#B91C1C]' : 'text-[#0F172A]'
                        }`}
                      >
                        {it.notes || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#0F766E] bg-[#F0FDFA]">
                  <td
                    colSpan={4}
                    className="px-3 py-3 text-xs font-extrabold uppercase tracking-wider text-[#0F766E]"
                  >
                    Total Order (Strips)
                  </td>
                  <td className="px-2.5 py-3 text-center font-mono text-base font-extrabold text-[#0F766E] tabular-nums">
                    {totalStrips}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Closing Signature Block */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#CBD5E1] pt-4 text-xs font-bold text-[#0F172A]">
            <span>Sarita Pharmacy — Order Management System</span>
            <span>Hastaakshar / Signature: ___________________________</span>
          </div>
        </article>
      </div>
    </div>
  );
};
