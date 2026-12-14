import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownUp,
  ArrowLeftRight,
  ArrowUp,
  BarChart3,
  Camera,
  Check,
  FileSpreadsheet,
  FileText,
  Layers,
  Minus,
  Plus,
  Printer,
  Repeat,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShoppingCart,
  Trash2,
  Truck,
  Undo2,
  X,
} from 'lucide-react';
import { AddMedicinePanel } from '../components/AddMedicinePanel';
import { OrderHistoryPanel } from '../components/OrderHistoryPanel';
import { useApp } from '../context/AppContext';
import type { Priority, PriorityFilter } from '../types/pharmacy';
import { exportOrderExcel } from '../utils/excelExports';
import { isItemCarried } from '../utils/margParsers';
import { getPendingEntry, pendingDaysFor } from '../utils/storage';

export const OrderSheetPage: React.FC = () => {
  const {
    items,
    orderMeta,
    pf,
    setPf,
    orderSearch,
    setOrderSearch,
    groupByChecked,
    carryForwardTop,
    sortBySupplier,
    toggleGroupByChecked,
    toggleCarryForwardTop,
    toggleSortBySupplier,
    goPage,
    openNewOrderModal,
    saveOrderToHistory,
    resetOrderQuantities,
    setAllOrderChecked,
    updateOrderItemCheck,
    updateOrderItemQty,
    updateOrderItemPri,
    updateOrderItemNotes,
    deleteOrderItem,
    clearBillMismatch,
    histViewingDate,
    histViewingOrderNo,
    clearHistoryView,
    carryForwardQueue,
    applySavedCarryForwardQueue,
    dismissCarryForwardQueue,
    pendingVersion,
    pendingCount,
    openCarryForwardModal,
    openSnapshotModal,
    jumpToOrderTableTrigger,
    supplierNamesMap,
    openRowSupplierModal,
    openAssignSupplierModal,
    openImportPurchaseHistoryModal,
    scanBillFile,
    canUndoBillScan,
    undoBillScanRemoval,
    openAISettingsModal,
    handleAIPhotoFiles,
    aiPhotoLog,
    cancelOfflineQueuedPhoto,
    canUndoAIScan,
    undoLastAIApply,
    showToast,
  } = useApp();

  const rowRefs = useRef<Record<number, HTMLTableRowElement | null>>({});
  const qtyInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const orderTableSectionRef = useRef<HTMLDivElement>(null);
  const flashTimerRef = useRef<number | null>(null);
  const skipNextBlurCommitRef = useRef(false);
  const aiPhotoInputRef = useRef<HTMLInputElement>(null);
  const billPdfInputRef = useRef<HTMLInputElement>(null);

  const [quickFilter, setQuickFilter] = useState<
    'all' | 'selected' | 'nosup' | 'notrec'
  >('all');
  const [editingQty, setEditingQty] = useState<{
    idx: number;
    value: string;
  } | null>(null);
  const [savedFlashIdx, setSavedFlashIdx] = useState<number | null>(null);

  useEffect(() => {
    if (jumpToOrderTableTrigger > 0) {
      window.setTimeout(() => {
        orderTableSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 80);
    }
  }, [jumpToOrderTableTrigger]);

  const commitQtyEdit = (
    realIdx: number,
    rawValue: string,
    returnFocusToRow: boolean
  ) => {
    const finalQty = Math.max(0, parseInt(rawValue, 10) || 0);
    updateOrderItemQty(realIdx, finalQty);
    setEditingQty(null);
    setSavedFlashIdx(realIdx);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setSavedFlashIdx(null);
    }, 850);
    if (returnFocusToRow) {
      rowRefs.current[realIdx]?.focus();
    }
  };

  const summary = useMemo(() => {
    const totalItems = items.length;
    const checkedCount = items.filter((i) => i.checked && i.orderQty > 0).length;
    const totalQty = items.reduce(
      (s, i) => s + (i.checked ? i.orderQty : 0),
      0
    );
    const imp = items.filter((i) => i.pri === 'I').length;
    const med = items.filter((i) => i.pri === 'M').length;
    const reg = items.filter((i) => i.pri === 'R').length;
    const carriedCount = items.filter((i) => isItemCarried(i)).length;
    const noSupplierCount = items.filter((i) => !i.supplier).length;
    const sumPri = Math.max(1, imp + med + reg);
    return {
      totalItems,
      checkedCount,
      totalQty,
      imp,
      med,
      reg,
      carriedCount,
      noSupplierCount,
      impPct: (imp / sumPri) * 100,
      medPct: (med / sumPri) * 100,
      regPct: (reg / sumPri) * 100,
    };
  }, [items]);

  const visibleRows = useMemo(() => {
    void pendingVersion;
    const q = orderSearch.trim().toLowerCase();
    return items
      .map((it, realIdx) => ({ it, realIdx }))
      .filter(({ it }) => {
        const nameFit = !q || it.name.toLowerCase().includes(q);
        const priFit = pf === 'all' || it.pri === pf;
        const quickFit =
          quickFilter === 'all'
            ? true
            : quickFilter === 'selected'
              ? it.checked && it.orderQty > 0
              : quickFilter === 'nosup'
                ? !it.supplier
                : isItemCarried(it) ||
                  it.notes.toLowerCase().includes('not received');
        return nameFit && priFit && quickFit;
      });
  }, [items, orderSearch, pendingVersion, pf, quickFilter]);

  const handleRowKeyDown = (
    e: React.KeyboardEvent<HTMLTableRowElement>,
    visibleIndex: number,
    realIdx: number
  ) => {
    if (e.target !== e.currentTarget) return;
    const it = items[realIdx];
    if (!it) return;

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const nextVisIdx = visibleIndex + (e.key === 'ArrowDown' ? 1 : -1);
      const nextEntry = visibleRows[nextVisIdx];
      if (nextEntry) {
        const nextEl = rowRefs.current[nextEntry.realIdx];
        nextEl?.focus();
        nextEl?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      updateOrderItemCheck(realIdx, !it.checked);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      setEditingQty({ idx: realIdx, value: String(it.orderQty) });
      const qtyInp = qtyInputRefs.current[realIdx];
      if (qtyInp) {
        qtyInp.focus();
        window.requestAnimationFrame(() => qtyInp.select());
      }
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      updateOrderItemQty(realIdx, Math.max(0, it.orderQty + delta));
    }
  };

  const handleExportExcel = () => {
    const sel = items.filter((it) => it.checked);
    if (!sel.length) {
      showToast('No order items to export.');
      return;
    }
    const fname = exportOrderExcel(items, {
      carryForwardTop,
      groupByChecked,
      sortBySupplier,
      supplierNames: supplierNamesMap,
    });
    showToast(`Order sheet exported as ${fname}`);
  };

  const triggerPhotoPicker = () => {
    if (!items.length) {
      showToast('Pehle Order Sheet mein medicines add karein');
      return;
    }
    if (aiPhotoInputRef.current) aiPhotoInputRef.current.value = '';
    aiPhotoInputRef.current?.click();
  };

  const triggerBillPicker = () => {
    if (!items.length) {
      showToast('Pehle Order Sheet mein medicines add karein');
      return;
    }
    if (billPdfInputRef.current) billPdfInputRef.current.value = '';
    billPdfInputRef.current?.click();
  };

  const filterBtns: { key: PriorityFilter; label: string; activeCls: string }[] =
    [
      {
        key: 'all',
        label: 'All',
        activeCls: 'bg-white text-[#0F766E] shadow-sm',
      },
      {
        key: 'I',
        label: 'Imp',
        activeCls: 'bg-[#FFF1F2] text-[#B91C1C] shadow-sm',
      },
      {
        key: 'M',
        label: 'Med',
        activeCls: 'bg-[#FFFBEB] text-[#B45309] shadow-sm',
      },
      {
        key: 'R',
        label: 'Reg',
        activeCls: 'bg-[#ECFDF5] text-[#15803D] shadow-sm',
      },
    ];

  return (
    <div className="animate-page-in mx-auto max-w-7xl space-y-4">
      {/* Hidden File Inputs for Photo Scan & Offline PDF Bill Scan */}
      <input
        ref={aiPhotoInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length) handleAIPhotoFiles(files);
        }}
      />
      <input
        ref={billPdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) scanBillFile(f);
        }}
      />

      {/* Page Header & Primary Action Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <span className="rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
              Step 3 of 6
            </span>
            {summary.carriedCount > 0 && (
              <span className="rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#B91C1C]">
                {summary.carriedCount} Carried Forward
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Order Sheet
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B]">{orderMeta}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openNewOrderModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-card transition hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5 text-[#0F766E]" />
            New Order
          </button>

          <button
            type="button"
            onClick={saveOrderToHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-card transition hover:bg-slate-50"
          >
            <Save className="h-3.5 w-3.5 text-[#0F766E]" />
            Save
          </button>

          <button
            type="button"
            onClick={resetOrderQuantities}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-card transition hover:bg-slate-50 hover:text-[#0F172A]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Qty
          </button>

          <button
            type="button"
            onClick={openSnapshotModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-card transition hover:bg-slate-50"
          >
            <BarChart3 className="h-3.5 w-3.5 text-[#0F766E]" />
            Today&apos;s Snapshot
          </button>

          <button
            type="button"
            onClick={() => openCarryForwardModal('pending')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-card transition hover:bg-slate-50"
          >
            <Repeat className="h-3.5 w-3.5 text-[#0F766E]" />
            Carry Forward
            {pendingCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B91C1C] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                {pendingCount}
              </span>
            )}
          </button>

          {/* AI Photo Scan + Settings */}
          <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-card">
            <button
              type="button"
              onClick={triggerPhotoPicker}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
            >
              <Camera className="h-3.5 w-3.5 text-[#0F766E]" />
              Photo Scan
            </button>
            <button
              type="button"
              onClick={openAISettingsModal}
              title="Photo Scan Gemini API Settings"
              aria-label="Photo Scan API Settings"
              className="border-l border-[#E2E8F0] px-2 py-1.5 text-slate-500 transition hover:bg-slate-50 hover:text-[#0F766E]"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>

          {canUndoAIScan && (
            <button
              type="button"
              onClick={undoLastAIApply}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 shadow-card transition hover:bg-amber-100"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo Photo Scan
            </button>
          )}

          <button
            type="button"
            onClick={triggerBillPicker}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-card transition hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5 text-[#0F766E]" />
            Scan PDF Bill
          </button>

          {canUndoBillScan && (
            <button
              type="button"
              onClick={undoBillScanRemoval}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 shadow-card transition hover:bg-amber-100"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo Bill Scan
            </button>
          )}

          <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-slate-100 p-0.5 shadow-card">
            {filterBtns.map((fb) => (
              <button
                key={fb.key}
                type="button"
                onClick={() => setPf(fb.key)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  pf === fb.key
                    ? fb.activeCls
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {fb.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-card transition hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" />
            Export Excel
          </button>

          <button
            type="button"
            onClick={() => goPage(4)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B45309]"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF
          </button>
        </div>
      </div>

      {/* Summary Chips + Real Priority Mix */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white p-3.5 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
            <span>Items</span>
            <b className="font-mono text-[#0F172A] tabular-nums">
              {summary.totalItems}
            </b>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-3 py-1 text-xs text-[#0F766E]">
            <span>Order Qty</span>
            <b className="font-mono tabular-nums">{summary.totalQty}</b>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] px-3 py-1 text-xs text-[#B91C1C]">
            <span className="h-2 w-2 rounded-full bg-[#E11D48]" />
            <span>Important</span>
            <b className="font-mono tabular-nums">{summary.imp}</b>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] px-3 py-1 text-xs text-[#B45309]">
            <span className="h-2 w-2 rounded-full bg-[#D97706]" />
            <span>Medium</span>
            <b className="font-mono tabular-nums">{summary.med}</b>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs text-[#15803D]">
            <span className="h-2 w-2 rounded-full bg-[#059669]" />
            <span>Regular</span>
            <b className="font-mono tabular-nums">{summary.reg}</b>
          </div>
        </div>

        {summary.totalItems > 0 && (
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-[#64748B]">
              Priority Mix
            </span>
            <div className="flex h-2.5 w-28 overflow-hidden rounded-full bg-slate-100">
              {summary.imp > 0 && (
                <div
                  style={{ width: `${summary.impPct}%` }}
                  className="bg-[#E11D48] transition-all duration-300"
                  title={`Important: ${summary.imp}`}
                />
              )}
              {summary.med > 0 && (
                <div
                  style={{ width: `${summary.medPct}%` }}
                  className="bg-[#D97706] transition-all duration-300"
                  title={`Medium: ${summary.med}`}
                />
              )}
              {summary.reg > 0 && (
                <div
                  style={{ width: `${summary.regPct}%` }}
                  className="bg-[#059669] transition-all duration-300"
                  title={`Regular: ${summary.reg}`}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Scanned Photos Log Bar */}
      {aiPhotoLog.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 shadow-card">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Scanned Photos ({aiPhotoLog.length}):
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {aiPhotoLog.map((p) => (
              <div
                key={`${p.label}-${p.hash}`}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1"
              >
                <img
                  src={p.thumb}
                  alt={p.label}
                  className="h-7 w-7 rounded object-cover"
                />
                <span className="text-xs font-semibold text-[#0F172A]">
                  {p.label}
                </span>
                {p.status === 'offline' && (
                  <>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      Offline — retry hoga
                    </span>
                    <button
                      type="button"
                      onClick={() => cancelOfflineQueuedPhoto(p.hash)}
                      title="Cancel"
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </>
                )}
                {p.status === 'waiting' && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                    AI busy — {p.waitSec || ''}s mein retry
                  </span>
                )}
                {p.status === 'retrying' && (
                  <span className="text-[10px] font-semibold text-[#0F766E]">
                    Retry ho rahi hai…
                  </span>
                )}
                {p.status === 'failed' && (
                  <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                    Fail ho gayi
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Optional Saved Carry-Forward Queue Prompt */}
      {carryForwardQueue && carryForwardQueue.items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/75 px-4 py-2.5 text-xs text-[#9F1239]">
          <span>
            <b>{carryForwardQueue.items.length} Not Received</b> medicine(s)
            pending from your last Purchase Tracker check. Carry forward to top
            of this Order Sheet?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={applySavedCarryForwardQueue}
              className="rounded-lg bg-[#B91C1C] px-3 py-1 text-xs font-semibold text-white shadow-sm hover:bg-[#991B1B]"
            >
              Add to Top of Order
            </button>
            <button
              type="button"
              onClick={dismissCarryForwardQueue}
              className="rounded-lg border border-[#FECDD3] bg-white px-2.5 py-1 text-xs font-medium text-[#9F1239] hover:bg-[#FFF1F2]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Order History & Activity Log */}
      <OrderHistoryPanel />

      {/* History Read-Only Reference Banner */}
      {histViewingDate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-2.5 text-xs font-medium text-[#1D4ED8]">
          <span>
            Viewing saved{' '}
            <b>
              {histViewingOrderNo
                ? `Order #${histViewingOrderNo}`
                : 'order'}{' '}
              from {histViewingDate}
            </b>{' '}
            (read-only reference — edits here are temporary)
          </span>
          <button
            type="button"
            onClick={clearHistoryView}
            className="rounded-lg bg-[#1D4ED8] px-3 py-1 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            Back to Current
          </button>
        </div>
      )}

      {/* Search, Sort & Supplier Toolbar */}
      <div
        ref={orderTableSectionRef}
        id="os-table-anchor"
        className="space-y-2 rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white p-2.5 shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search medicines…"
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-9 pr-8 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
              />
              {orderSearch && (
                <button
                  type="button"
                  onClick={() => setOrderSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setAllOrderChecked(true)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#0F766E] active:scale-[0.98]"
            >
              <Check className="h-3.5 w-3.5" />
              Select All
            </button>

            <button
              type="button"
              onClick={() => setAllOrderChecked(false)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#B91C1C] active:scale-[0.98]"
            >
              <X className="h-3.5 w-3.5" />
              Deselect All
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B6DCD1] bg-[#F4FBF8] px-2.5 py-1 font-mono text-[11px] font-bold text-[#0F766E] tabular-nums">
              <span>{summary.checkedCount} sel</span>
              <span className="text-[#99D5C4]">·</span>
              <span>{summary.totalQty} strips</span>
            </span>
          </div>

          <div
            className="hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[11px] text-slate-600 xl:flex"
            title="Click a row first, then use the keyboard"
          >
            <span className="inline-flex items-center gap-1">
              <kbd className="inline-flex items-center rounded border border-slate-200 bg-white px-1 py-0.5 font-mono text-[10px] font-semibold shadow-sm">
                <ArrowUp className="h-2.5 w-2.5" />
                <ArrowDown className="h-2.5 w-2.5" />
              </kbd>
              move
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold shadow-sm">
                Space
              </kbd>
              select
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <kbd className="inline-flex items-center rounded border border-slate-200 bg-white px-1 py-0.5 font-mono text-[10px] font-semibold shadow-sm">
                <ArrowLeftRight className="h-2.5 w-2.5" />
              </kbd>
              qty
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold shadow-sm">
                Enter
              </kbd>
              edit / save qty
            </span>
          </div>
        </div>

        {/* Multi-tier Sort & Supplier Actions */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
          <button
            type="button"
            onClick={toggleGroupByChecked}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              groupByChecked
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {groupByChecked ? 'Normal Order' : 'Group Selected'}
          </button>

          <button
            type="button"
            onClick={toggleCarryForwardTop}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              carryForwardTop
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ArrowDownUp className="h-3.5 w-3.5" />
            {carryForwardTop ? 'Normal Order' : 'Carry Forward Top'}
          </button>

          <button
            type="button"
            onClick={toggleSortBySupplier}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              sortBySupplier
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            {sortBySupplier ? 'Normal Order' : 'Sort by Supplier'}
          </button>

          <div className="h-4 w-px bg-slate-200" />

          <button
            type="button"
            onClick={openAssignSupplierModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A] transition hover:border-[#0F766E] hover:bg-[#F0FDFA]"
          >
            <Truck className="h-3.5 w-3.5 text-[#0F766E]" />
            Assign Supplier
          </button>

          <button
            type="button"
            onClick={openImportPurchaseHistoryModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A] transition hover:border-[#0F766E] hover:bg-[#F0FDFA]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" />
            Import Purchase History
          </button>

          <div className="h-4 w-px bg-slate-200" />

          {/* Quick Filters */}
          <div className="inline-flex flex-wrap items-center gap-1">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'selected', label: 'Selected Only' },
                {
                  key: 'nosup',
                  label: `No Supplier (${summary.noSupplierCount})`,
                },
                {
                  key: 'notrec',
                  label: `Not Received (${summary.carriedCount})`,
                },
              ] as const
            ).map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setQuickFilter(chip.key)}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                  quickFilter === chip.key
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-[#0F766E]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Order Table */}
      <div className="overflow-hidden rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="sticky top-0 z-10 border-b border-[#CBE7DF] bg-[#ECFDF5] text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                <th className="w-10 py-3 pl-4 pr-2" />
                <th className="w-11 px-2 py-3 text-center">#</th>
                <th className="min-w-[240px] px-3 py-3">Medicine Name</th>
                <th className="px-3 py-3 text-center">Sold</th>
                <th className="px-3 py-3 text-center">Closing Stock</th>
                <th className="px-3 py-3 text-center">Order Qty (Strips)</th>
                <th className="px-3 py-3 text-center">Priority</th>
                <th className="min-w-[160px] px-3 py-3">Notes</th>
                <th className="w-14 py-3 pl-2 pr-4 text-center">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-16 text-center">
                    <ShoppingCart className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                    <div className="text-sm font-semibold text-slate-600">
                      {items.length === 0
                        ? 'No order data'
                        : 'No matching medicines'}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {items.length === 0
                        ? 'Upload a Marg ERP file or add medicines manually below'
                        : 'Try clearing your search or priority filter'}
                    </div>
                  </td>
                </tr>
              ) : (
                visibleRows.map(({ it, realIdx }, visIdx) => {
                  const stockNum =
                    parseFloat(String(it.stock).split(':')[0]) || 0;
                  const stockBadgeCls =
                    it.stock === '0'
                      ? 'bg-[#FFF1F2] text-[#B91C1C]'
                      : stockNum < 3
                        ? 'bg-[#FFFBEB] text-[#B45309]'
                        : 'bg-[#ECFDF5] text-[#15803D]';

                  const carriedFlag = isItemCarried(it);
                  const pendingEntry = carriedFlag
                    ? getPendingEntry(it.name)
                    : null;
                  const daysPending = pendingEntry
                    ? pendingDaysFor(it.name)
                    : null;

                  const leftStripeCls = carriedFlag
                    ? 'bg-[#E11D48]'
                    : it.pri === 'I'
                      ? 'bg-[#B91C1C]'
                      : it.pri === 'M'
                        ? 'bg-[#D97706]'
                        : 'bg-[#059669]';

                  const priSelectCls =
                    it.pri === 'I'
                      ? 'bg-[#FFF1F2] text-[#B91C1C] border-[#FECDD3]'
                      : it.pri === 'M'
                        ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                        : 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]';

                  const assignedSupName =
                    it.supplier && supplierNamesMap[it.supplier]
                      ? supplierNamesMap[it.supplier]
                      : null;

                  return (
                    <tr
                      key={`${it.name}-${realIdx}`}
                      ref={(el) => {
                        rowRefs.current[realIdx] = el;
                      }}
                      tabIndex={0}
                      onKeyDown={(e) => handleRowKeyDown(e, visIdx, realIdx)}
                      style={{ opacity: it.checked ? 1 : 0.48 }}
                      className={`group relative cursor-pointer scroll-my-20 transition-colors focus:bg-[#F0FDFA] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0F766E]/40 ${
                        carriedFlag
                          ? 'bg-[#FFF1F2]/35 hover:bg-[#FFF1F2]/60'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="relative py-2.5 pl-4 pr-2">
                        <span
                          className={`absolute bottom-0 left-0 top-0 w-[3px] ${leftStripeCls}`}
                        />
                        <input
                          type="checkbox"
                          checked={it.checked}
                          onChange={(e) =>
                            updateOrderItemCheck(realIdx, e.target.checked)
                          }
                          className="h-4 w-4 cursor-pointer rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                        />
                      </td>

                      <td className="px-2 py-2.5 text-center font-mono text-xs text-slate-400 tabular-nums">
                        {String(visIdx + 1).padStart(2, '0')}
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`font-semibold ${
                              carriedFlag ? 'text-[#9F1239]' : 'text-[#0F172A]'
                            }`}
                          >
                            {it.name}
                          </span>
                          {(it.carriedForward || pendingEntry !== null) && (
                            <span
                              title="Not received — carried forward"
                              className="inline-flex items-center rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-[#B91C1C]"
                            >
                              Not Received
                              {daysPending !== null ? ` · ${daysPending}d+` : ''}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openRowSupplierModal(realIdx);
                            }}
                            title={
                              assignedSupName
                                ? 'Supplier badlein'
                                : 'Supplier suggest karein'
                            }
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                              assignedSupName
                                ? 'bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                                : 'bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700'
                            }`}
                          >
                            {assignedSupName || '+ Supplier'}
                          </button>
                          {it.billMismatch && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                clearBillMismatch(realIdx);
                              }}
                              title="Bill mein alag power/product mila lagta hai — supplier se confirm karke yahan click karke hatayein"
                              aria-label="Clear bill strength mismatch alert"
                              className="inline-block h-2.5 w-2.5 rounded-full bg-[#DC2626] ring-2 ring-rose-200 transition hover:scale-125"
                            />
                          )}
                        </div>
                        {it.packing && (
                          <div className="text-[11px] text-[#64748B]">
                            {it.packing}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-center font-mono text-[13px] font-medium text-[#334155] tabular-nums">
                        {it.sold}
                      </td>

                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${stockBadgeCls}`}
                        >
                          {it.stock}
                        </span>
                      </td>

                      <td className="px-3 py-2.5 text-center">
                        <div
                          className={`inline-flex items-center rounded-lg border shadow-sm transition-colors ${
                            editingQty?.idx === realIdx
                              ? 'border-[#0F766E] bg-[#F0FDFA] ring-2 ring-[#0F766E]/25'
                              : savedFlashIdx === realIdx
                                ? 'border-[#059669] bg-[#ECFDF5] ring-2 ring-[#059669]/25'
                                : 'border-[#E2E8F0] bg-white'
                          }`}
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setEditingQty(null);
                              updateOrderItemQty(
                                realIdx,
                                Math.max(0, it.orderQty - 1)
                              );
                            }}
                            aria-label="Decrease quantity"
                            className="px-2 py-1 text-slate-400 transition hover:text-[#0F766E]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <input
                            ref={(el) => {
                              qtyInputRefs.current[realIdx] = el;
                            }}
                            type="number"
                            min={0}
                            value={
                              editingQty?.idx === realIdx
                                ? editingQty.value
                                : String(it.orderQty)
                            }
                            title="Strips mein order qty (Enter dabakar save karein)"
                            onFocus={(e) => {
                              setEditingQty({
                                idx: realIdx,
                                value: String(it.orderQty),
                              });
                              const target = e.currentTarget;
                              window.requestAnimationFrame(() =>
                                target.select()
                              );
                            }}
                            onChange={(e) =>
                              setEditingQty({
                                idx: realIdx,
                                value: e.target.value,
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                e.stopPropagation();
                                skipNextBlurCommitRef.current = true;
                                const raw =
                                  editingQty?.idx === realIdx
                                    ? editingQty.value
                                    : e.currentTarget.value;
                                commitQtyEdit(realIdx, raw, true);
                              } else if (e.key === 'Escape') {
                                e.preventDefault();
                                e.stopPropagation();
                                skipNextBlurCommitRef.current = true;
                                setEditingQty(null);
                                rowRefs.current[realIdx]?.focus();
                              }
                            }}
                            onBlur={(e) => {
                              if (skipNextBlurCommitRef.current) {
                                skipNextBlurCommitRef.current = false;
                                return;
                              }
                              if (editingQty?.idx === realIdx) {
                                commitQtyEdit(
                                  realIdx,
                                  e.currentTarget.value,
                                  false
                                );
                              }
                            }}
                            className="qty-inp w-12 border-none bg-transparent p-0 text-center font-mono text-[13px] font-bold text-[#0F766E] tabular-nums focus:outline-none focus:ring-0"
                          />
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setEditingQty(null);
                              updateOrderItemQty(realIdx, it.orderQty + 1);
                            }}
                            aria-label="Increase quantity"
                            className="px-2 py-1 text-slate-400 transition hover:text-[#0F766E]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </td>

                      <td className="px-3 py-2.5 text-center">
                        <select
                          value={it.pri}
                          onChange={(e) =>
                            updateOrderItemPri(
                              realIdx,
                              e.target.value as Priority
                            )
                          }
                          className={`cursor-pointer rounded-full border py-1 pl-2.5 pr-6 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 ${priSelectCls}`}
                        >
                          <option value="I">Imp</option>
                          <option value="M">Med</option>
                          <option value="R">Reg</option>
                        </select>
                      </td>

                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={it.notes}
                          placeholder="Note…"
                          onChange={(e) =>
                            updateOrderItemNotes(realIdx, e.target.value)
                          }
                          className={`w-full border-0 border-b border-slate-200 bg-transparent px-1 py-1 text-xs focus:border-[#0F766E] focus:outline-none focus:ring-0 ${
                            carriedFlag ||
                            it.notes.toLowerCase().includes('not received')
                              ? 'font-semibold text-[#B91C1C]'
                              : 'text-[#334155]'
                          }`}
                        />
                      </td>

                      <td className="py-2.5 pl-2 pr-4 text-center">
                        <button
                          type="button"
                          onClick={() => deleteOrderItem(realIdx)}
                          title="Remove"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#FFF1F2] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Medicine Not in List */}
      <AddMedicinePanel />
    </div>
  );
};
