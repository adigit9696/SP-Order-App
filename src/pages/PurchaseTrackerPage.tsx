import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CornerUpLeft,
  FileSpreadsheet,
  PackagePlus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { PurchaseFilterKey, PurchaseRow } from '../types/pharmacy';
import { exportPurchaseExcel } from '../utils/excelExports';
import { extractPurchase, parseCSV } from '../utils/margParsers';
import {
  getExtraItemsPrintHTML,
  getPurchasePrintHTML,
  openPrintWindow,
} from '../utils/printEngine';
import { getStaleThresholdDays, pendingDaysFor } from '../utils/storage';

export const PurchaseTrackerPage: React.FC = () => {
  const {
    items,
    goPage,
    purRows,
    purExtra,
    purFilter,
    setPurFilter,
    purSearch,
    setPurSearch,
    purGroupByBill,
    setPurGroupByBill,
    loadPurchaseData,
    changePurchaseStatus,
    resetPurchaseTracker,
    carryForwardNotReceived,
    showToast,
  } = useApp();

  const [dragging, setDragging] = useState(false);
  const [noOrderWarning, setNoOrderWarning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const staleThreshold = getStaleThresholdDays();

  const counts = useMemo(() => {
    const received = purRows.filter((r) => r.cls === 'row-received').length;
    const partial = purRows.filter((r) => r.cls === 'row-partial').length;
    const pending = purRows.filter((r) => r.cls === 'row-pending').length;
    const review = purRows.filter((r) => r.cls === 'row-review').length;
    const extra = purExtra.length;
    return { received, partial, pending, review, extra };
  }, [purExtra.length, purRows]);

  const filteredRows = useMemo(() => {
    const q = purSearch.trim().toUpperCase();
    return purRows
      .map((r, realIdx) => ({ r, realIdx }))
      .filter(({ r }) => {
        const statusKeep =
          purFilter === 'all' ||
          (purFilter === 'received' && r.cls === 'row-received') ||
          (purFilter === 'partial' && r.cls === 'row-partial') ||
          (purFilter === 'pending' && r.cls === 'row-pending') ||
          (purFilter === 'review' && r.cls === 'row-review');
        const searchKeep = !q || r.name.toUpperCase().includes(q);
        return statusKeep && searchKeep;
      });
  }, [purFilter, purRows, purSearch]);

  const filteredExtra = useMemo(() => {
    const q = purSearch.trim().toUpperCase();
    return purExtra.filter((p) => !q || p.name.toUpperCase().includes(q));
  }, [purExtra, purSearch]);

  const groupedMain = useMemo(() => {
    const groups: Record<string, { r: PurchaseRow; realIdx: number }[]> = {};
    const order: string[] = [];
    filteredRows.forEach((entry) => {
      const g = entry.r.billRef || 'No Purchase Record';
      if (!groups[g]) {
        groups[g] = [];
        order.push(g);
      }
      groups[g].push(entry);
    });
    return order.map((g) => ({ bill: g, entries: groups[g] }));
  }, [filteredRows]);

  const handlePurchaseFile = (file: File) => {
    if (!items.length) {
      setNoOrderWarning(true);
      showToast('Pehle Order Sheet banao!');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const result = e.target?.result;
      if (!result) return;

      let rows: unknown[][];
      try {
        if (file.name.toLowerCase().endsWith('.csv')) {
          rows = parseCSV(String(result));
        } else {
          const XLSX = await import('xlsx');
          const wb = XLSX.read(result, { type: 'binary' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          rows = XLSX.utils.sheet_to_json(ws, { defval: '', header: 1 });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        showToast(`File read nahi hua: ${msg}`);
        return;
      }

      const parsed = extractPurchase(rows);
      if (!parsed.length) {
        showToast('Koi purchase data nahi mila.');
        return;
      }
      setNoOrderWarning(false);
      loadPurchaseData(parsed);
    };

    if (file.name.toLowerCase().endsWith('.csv')) {
      reader.readAsText(file);
    } else {
      reader.readAsBinaryString(file);
    }
  };

  const handleExport = () => {
    if (!purRows.length) {
      showToast('Koi purchase data nahi — pehle file upload karo.');
      return;
    }
    const fname = exportPurchaseExcel(purRows, purExtra, purFilter);
    showToast(`Purchase Tracker exported as ${fname}`);
  };

  const handlePrintExtra = () => {
    const listToPrint = filteredExtra.length ? filteredExtra : purExtra;
    const html = getExtraItemsPrintHTML(listToPrint, true);
    if (!html) {
      showToast('Print karne ke liye koi extra item nahi hai');
      return;
    }
    const now = new Date();
    const fname = `Sarita-Pharmacy-Extra-Items-${now.getDate()}-${now.getMonth() + 1}-${now.getFullYear()}`;
    openPrintWindow(html, fname, showToast);
  };

  const handlePrint = () => {
    if (purFilter === 'extra') {
      handlePrintExtra();
      return;
    }
    const html = getPurchasePrintHTML(purRows, purExtra, purFilter);
    if (!html) {
      showToast('Koi purchase data nahi!');
      return;
    }
    const now = new Date();
    const fname = `Sarita-Pharmacy-Purchase-${now.getDate()}-${now.getMonth() + 1}-${now.getFullYear()}`;
    openPrintWindow(html, fname, showToast);
  };

  const filterCards: {
    key: PurchaseFilterKey;
    label: string;
    count: number;
    textCls: string;
    dotCls: string;
    activeCls: string;
  }[] = [
    {
      key: 'received',
      label: 'Received',
      count: counts.received,
      textCls: 'text-[#15803D]',
      dotCls: 'bg-[#059669]',
      activeCls:
        'bg-[#ECFDF5]/80 border-[#059669] ring-2 ring-[#059669]/20',
    },
    {
      key: 'partial',
      label: 'Partial',
      count: counts.partial,
      textCls: 'text-[#B45309]',
      dotCls: 'bg-[#D97706]',
      activeCls:
        'bg-[#FFFBEB]/80 border-[#D97706] ring-2 ring-[#D97706]/20',
    },
    {
      key: 'pending',
      label: 'Not Received',
      count: counts.pending,
      textCls: 'text-[#B91C1C]',
      dotCls: 'bg-[#E11D48]',
      activeCls:
        'bg-[#FFF1F2]/80 border-[#B91C1C] ring-2 ring-[#B91C1C]/20',
    },
    {
      key: 'review',
      label: 'Review',
      count: counts.review,
      textCls: 'text-[#6D28D9]',
      dotCls: 'bg-[#7C3AED]',
      activeCls:
        'bg-[#F5F3FF]/80 border-[#7C3AED] ring-2 ring-[#7C3AED]/20',
    },
    {
      key: 'extra',
      label: 'Extra Items',
      count: counts.extra,
      textCls: 'text-[#1D4ED8]',
      dotCls: 'bg-[#1D4ED8]',
      activeCls:
        'bg-[#EEF2FF]/80 border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20',
    },
  ];

  const filterLabels: Record<PurchaseFilterKey, string> = {
    all: 'Showing all items',
    received: 'Showing: Received',
    partial: 'Showing: Partial',
    pending: 'Showing: Not Received',
    review: 'Showing: Review',
    extra: 'Showing: Extra Items',
  };

  return (
    <div className="animate-page-in mx-auto max-w-7xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="mb-1.5 inline-block rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
            Step 5 of 6 · Reconciliation
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Purchase Tracker
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Compare ordered vs received medicines from Marg ERP supplier bills
          </p>
        </div>

        {purRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {counts.pending > 0 && (
              <button
                type="button"
                onClick={carryForwardNotReceived}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#991B1B]"
              >
                <CornerUpLeft className="h-3.5 w-3.5" />
                Carry Forward Not Received ({counts.pending})
              </button>
            )}

            <button
              type="button"
              onClick={resetPurchaseTracker}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-card transition hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Upload
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-card transition hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" />
              Export Excel
            </button>

            {counts.extra > 0 && (
              <button
                type="button"
                onClick={handlePrintExtra}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-3.5 py-1.5 text-xs font-semibold text-[#0F766E] shadow-card transition hover:bg-[#CCFBF1]"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Extra Items ({filteredExtra.length})
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0D9488]"
            >
              <Printer className="h-3.5 w-3.5" />
              {purFilter === 'extra' ? 'Print Extra List' : 'Print Report'}
            </button>
          </div>
        )}
      </div>

      {/* Upload View */}
      {purRows.length === 0 ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="overflow-hidden rounded-2xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white shadow-card lg:col-span-2">
            <div className="bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#1D4ED8] p-6 text-white sm:p-7">
              <div className="mb-2 inline-flex rounded-full border border-blue-300/30 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-blue-100">
                Marg ERP Integration
              </div>
              <h2 className="text-xl font-bold tracking-tight">
                Purchase Invoice Upload
              </h2>
              <p className="mt-1 text-xs text-blue-100/80">
                Upload supplier invoice from Marg ERP to reconcile QTY + FREE
                and flag missing medicines
              </p>
            </div>

            <div className="p-6">
              <div
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handlePurchaseFile(f);
                }}
                className={`group cursor-pointer rounded-xl border-2 border-dashed px-6 py-12 text-center transition-all ${
                  dragging
                    ? 'scale-[1.005] border-[#1D4ED8] bg-[#DBEAFE]'
                    : 'border-[#93C5FD] bg-[#EEF2FF]/65 hover:border-[#1D4ED8] hover:bg-[#EEF2FF]'
                }`}
              >
                <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-white text-[#1D4ED8] shadow-sm transition-transform group-hover:-translate-y-1">
                  <Upload className="h-6 w-6" />
                </div>
                <div className="text-sm font-semibold text-[#0F172A]">
                  Drop purchase invoice here
                </div>
                <div className="mt-1 text-xs text-[#64748B]">
                  Marg ERP → Reports → Purchase → Bill/Item Wise Statement →
                  Excel (.xls, .xlsx, .csv)
                </div>
                <div className="mt-4">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white shadow-sm transition group-hover:bg-[#1E40AF]">
                    <FileSpreadsheet className="h-4 w-4" />
                    Browse Excel File
                  </span>
                </div>
              </div>

              <input
                ref={inputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePurchaseFile(f);
                  e.target.value = '';
                }}
              />

              {(items.length === 0 || noOrderWarning) && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-4">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wide text-[#B91C1C]">
                        Order Sheet Required First
                      </div>
                      <p className="mt-0.5 text-xs text-[#9F1239]">
                        Please upload a sales file or build your Order Sheet
                        (Page 3) before reconciling purchases.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => goPage(3)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#991B1B]"
                  >
                    Go to Order Sheet
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Expected Marg Columns Reference Card */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-card">
              <div className="mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#475569]">
                <span>Expected Marg Columns</span>
                <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />
              </div>
              <div className="space-y-2">
                {[
                  { label: 'Bill No / Date Ref', col: 'Col A (0)' },
                  { label: 'Item Description', col: 'Col B (1)' },
                  { label: 'Paid Quantity (QTY)', col: 'Col F (5)' },
                  { label: 'Bonus / Free (FREE)', col: 'Col G (6)' },
                ].map((c) => (
                  <div
                    key={c.col}
                    className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#334155]">
                      {c.label}
                    </span>
                    <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E]">
                      {c.col}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-[#64748B]">
                Automatically handles glued bill prefixes (e.g.{' '}
                <span className="font-mono">SD014946</span>), truncated item
                names, and flags fuzzy matches for manual review.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Results View */
        <div className="space-y-4">
          {/* 5 Clickable Filter Stat Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {filterCards.map((fc) => {
              const active = purFilter === fc.key;
              return (
                <button
                  key={fc.key}
                  type="button"
                  onClick={() => setPurFilter(fc.key)}
                  className={`group flex flex-col justify-between gap-2 rounded-xl border p-4 text-left shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover ${
                    active
                      ? fc.activeCls
                      : 'border-[#E2E8F0] bg-white hover:bg-slate-50/75'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider ${fc.textCls}`}
                    >
                      {fc.label}
                    </span>
                    <span className={`h-2.5 w-2.5 rounded-full ${fc.dotCls}`} />
                  </div>
                  <div
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      active ? fc.textCls : 'text-[#0F172A]'
                    }`}
                  >
                    {fc.count}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-[#64748B]">
                    <span>{active ? 'Filter active' : 'Click to filter'}</span>
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Carry Forward Smart Callout Banner when Not Received items exist */}
          {counts.pending > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/75 px-4 py-3 shadow-card">
              <div className="flex items-center gap-2.5 text-xs text-[#9F1239]">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
                <span>
                  <b className="font-mono">{counts.pending}</b> medicine(s)
                  marked <b>Not Received</b>. Carry forward to add them at the{' '}
                  <b>top</b> of your current Order Sheet with note{' '}
                  <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#B91C1C]">
                    Not Received
                  </span>{' '}
                  for printing.
                </span>
              </div>
              <button
                type="button"
                onClick={carryForwardNotReceived}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#991B1B]"
              >
                <CornerUpLeft className="h-3.5 w-3.5" />
                Carry Forward to Order Sheet
              </button>
            </div>
          )}

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white p-3 shadow-card">
            <div className="flex flex-1 flex-wrap items-center gap-4">
              <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={purSearch}
                  onChange={(e) => setPurSearch(e.target.value)}
                  placeholder="Search medicines…"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-9 pr-8 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
                />
                {purSearch && (
                  <button
                    type="button"
                    onClick={() => setPurSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <label className="inline-flex cursor-pointer select-none items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={purGroupByBill}
                  onClick={() => setPurGroupByBill(!purGroupByBill)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    purGroupByBill ? 'bg-[#0F766E]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                      purGroupByBill ? 'translate-x-[18px]' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-xs font-semibold text-[#334155]">
                  Group by Bill/Ref
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-xs text-[#64748B]">
                {filterLabels[purFilter]}
              </span>
              {purFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setPurFilter('all')}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear Filter
                </button>
              )}
            </div>
          </div>

          {/* Main Reconciliation Table (hidden when viewing only Extra Items) */}
          {purFilter !== 'extra' && (
            <div className="overflow-hidden rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white shadow-card">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="sticky top-0 z-10 border-b border-[#CBE7DF] bg-[#ECFDF5] text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                      <th className="w-12 px-4 py-3 text-center">#</th>
                      <th className="min-w-[230px] px-4 py-3">
                        Medicine Name
                      </th>
                      <th className="px-4 py-3 text-center">Closing Stock</th>
                      <th className="px-4 py-3 text-center">Ordered</th>
                      <th className="px-4 py-3 text-center">Received</th>
                      <th className="px-4 py-3 text-center">Difference</th>
                      <th className="px-4 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-6 py-10 text-center text-xs text-slate-400"
                        >
                          No items match this filter
                        </td>
                      </tr>
                    ) : purGroupByBill ? (
                      groupedMain.map((grp) => (
                        <React.Fragment key={grp.bill}>
                          <tr className="bg-slate-100/80">
                            <td
                              colSpan={7}
                              className="px-4 py-2 text-xs font-bold text-[#0F172A]"
                            >
                              {grp.bill}{' '}
                              <span className="font-normal text-[#64748B]">
                                ({grp.entries.length} items)
                              </span>
                            </td>
                          </tr>
                          {grp.entries.map(({ r, realIdx }, idxInGrp) => (
                            <PurchaseTableRow
                              key={`${r.name}-${realIdx}`}
                              r={r}
                              serial={idxInGrp + 1}
                              realIdx={realIdx}
                              staleThreshold={staleThreshold}
                              onStatusChange={changePurchaseStatus}
                            />
                          ))}
                        </React.Fragment>
                      ))
                    ) : (
                      filteredRows.map(({ r, realIdx }, i) => (
                        <PurchaseTableRow
                          key={`${r.name}-${realIdx}`}
                          r={r}
                          serial={i + 1}
                          realIdx={realIdx}
                          staleThreshold={staleThreshold}
                          onStatusChange={changePurchaseStatus}
                        />
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Extra Items Section */}
          {(purFilter === 'all' || purFilter === 'extra') && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-1 items-center gap-3">
                  <div className="h-px flex-1 bg-[#CBE7DF]" />
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                    <ShoppingCart className="h-3.5 w-3.5" />
                    Extra Items Received (Not in Order) · {filteredExtra.length}
                  </span>
                  <div className="h-px flex-1 bg-[#CBE7DF]" />
                </div>
                {filteredExtra.length > 0 && (
                  <button
                    type="button"
                    onClick={handlePrintExtra}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0D9488]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Extra Items ({filteredExtra.length})
                  </button>
                )}
              </div>

              {filteredExtra.length > 0 ? (
                <div className="overflow-hidden rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white shadow-card">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#CBE7DF] bg-[#ECFDF5] text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                          <th className="w-14 px-4 py-2.5 text-center">#</th>
                          <th className="px-4 py-2.5">Medicine Name</th>
                          <th className="w-40 px-4 py-2.5 text-center">
                            Received Qty
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredExtra.map((p, idx) => (
                          <tr
                            key={`${p.name}-${idx}`}
                            className="transition-colors hover:bg-emerald-50/40"
                          >
                            <td className="px-4 py-2.5 text-center font-mono text-xs text-slate-400 tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                              <div className="flex items-center gap-2">
                                <PackagePlus className="h-3.5 w-3.5 text-[#0F766E]" />
                                <span>{p.name}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-center font-mono font-bold text-[#0F766E] tabular-nums">
                              {Math.round(p.qty)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#CBE7DF] bg-white py-8 text-center text-xs text-[#64748B]">
                  No extra items found{purSearch ? ' matching your search.' : '.'}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface PurchaseTableRowProps {
  r: PurchaseRow;
  serial: number;
  realIdx: number;
  staleThreshold: number;
  onStatusChange: (
    idx: number,
    newStatus: 'received' | 'partial' | 'pending' | 'review'
  ) => void;
}

const PurchaseTableRow: React.FC<PurchaseTableRowProps> = ({
  r,
  serial,
  realIdx,
  staleThreshold,
  onStatusChange,
}) => {
  const diffStr =
    r.diff === 0 ? '—' : r.diff > 0 ? `+${r.diff}` : String(r.diff);
  const diffColor =
    r.diff > 0
      ? 'text-[#15803D]'
      : r.diff < 0
        ? 'text-[#B91C1C]'
        : 'text-slate-400';

  const statusValue =
    r.cls === 'row-received'
      ? 'received'
      : r.cls === 'row-partial'
        ? 'partial'
        : r.cls === 'row-review'
          ? 'review'
          : 'pending';

  const statusSelectCls =
    r.cls === 'row-received'
      ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D]'
      : r.cls === 'row-partial'
        ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
        : r.cls === 'row-review'
          ? 'border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]'
          : 'border-[#FECDD3] bg-[#FFF1F2] text-[#B91C1C]';

  const pendingDays =
    r.cls === 'row-pending' ? pendingDaysFor(r.name) : null;
  const isStale = pendingDays !== null && pendingDays >= staleThreshold;

  return (
    <tr className="transition-colors hover:bg-slate-50/75">
      <td className="px-4 py-2.5 text-center font-mono text-xs text-slate-400 tabular-nums">
        {String(serial).padStart(2, '0')}
      </td>
      <td className="px-4 py-2.5">
        <div className="font-semibold text-[#0F172A]">{r.name}</div>
        {r.matchType === 'truncated' && (
          <div className="mt-0.5 text-[11px] text-[#B45309]">
            matched via short/truncated name
          </div>
        )}
        {r.matchType === 'review' && r.reviewName && (
          <div className="mt-0.5 text-[11px] text-[#6D28D9]">
            possibly: &quot;{r.reviewName}&quot; (
            {Math.round((r.reviewScore || 0) * 100)}% match) — confirm manually
          </div>
        )}
      </td>
      <td className="px-4 py-2.5 text-center font-mono text-xs text-[#475569] tabular-nums">
        {r.stock}
      </td>
      <td className="px-4 py-2.5 text-center font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
        {r.ordQty}{' '}
        <span className="text-[10px] font-normal text-slate-400">strips</span>
      </td>
      <td className="px-4 py-2.5 text-center font-mono text-xs font-semibold tabular-nums">
        {r.recQty > 0 ? (
          <span className="text-[#0F172A]">
            {r.recQty}
            {r.freeQty > 0 && (
              <span className="ml-1 rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                +{r.freeQty} free
              </span>
            )}
          </span>
        ) : (
          <span className="text-[#B91C1C]">0</span>
        )}
      </td>
      <td
        className={`px-4 py-2.5 text-center font-mono text-xs font-bold tabular-nums ${diffColor}`}
      >
        {diffStr}
      </td>
      <td className="px-4 py-2.5 text-center">
        <div className="inline-flex items-center gap-1.5">
          <select
            value={statusValue}
            onChange={(e) =>
              onStatusChange(
                realIdx,
                e.target.value as 'received' | 'partial' | 'pending' | 'review'
              )
            }
            className={`cursor-pointer rounded-full border py-1 pl-2.5 pr-7 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 ${statusSelectCls}`}
          >
            <option value="received">Received</option>
            <option value="partial">Partial</option>
            <option value="pending">Not Received</option>
            <option value="review">Review</option>
          </select>
          {isStale && (
            <span
              title={`Pending for ${pendingDays}+ days`}
              className="rounded-full bg-[#B91C1C] px-2 py-0.5 font-mono text-[10px] font-bold text-white"
            >
              {pendingDays}d+
            </span>
          )}
        </div>
      </td>
    </tr>
  );
};
