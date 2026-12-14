import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ChevronDown,
  Clock,
  Copy,
  Download,
  GitCompare,
  History,
  Search,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fmtDateKeySort } from '../utils/margParsers';

export const OrderHistoryPanel: React.FC = () => {
  const {
    historyMap,
    activityLog,
    staffName,
    setStaffName,
    histSearch,
    setHistSearch,
    histViewingOrderNo,
    loadHistoryOrder,
    duplicateHistoryOrder,
    clearHistoryView,
    deleteHistoryOrder,
    openCompareModal,
    openArchiveModal,
    backupAllDataFile,
    stageRestoreBackupFile,
    jumpToHistoryTrigger,
    showToast,
  } = useApp();

  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (jumpToHistoryTrigger > 0) {
      setOpen(true);
      window.setTimeout(() => {
        panelRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 60);
    }
  }, [jumpToHistoryTrigger]);

  const dates = useMemo(
    () => Object.keys(historyMap).sort(fmtDateKeySort),
    [historyMap]
  );

  const totalOrders = useMemo(
    () => dates.reduce((s, d) => s + (historyMap[d] || []).length, 0),
    [dates, historyMap]
  );

  const allFlatOrders = useMemo(() => {
    const out: Array<{
      dateKey: string;
      orderNo: number;
      savedAt: string;
    }> = [];
    dates.forEach((d) => {
      const sorted = [...(historyMap[d] || [])].sort(
        (a, b) => b.orderNo - a.orderNo
      );
      sorted.forEach((rec) =>
        out.push({ dateKey: d, orderNo: rec.orderNo, savedAt: rec.savedAt })
      );
    });
    return out;
  }, [dates, historyMap]);

  // Real strip volume across last 7 saved dates
  const recentDates = useMemo(() => dates.slice(0, 7).reverse(), [dates]);

  const dateTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    dates.forEach((d) => {
      totals[d] = (historyMap[d] || []).reduce((s, r) => s + (r.total || 0), 0);
    });
    return totals;
  }, [dates, historyMap]);

  const totalRecentStrips = useMemo(
    () => recentDates.reduce((s, d) => s + (dateTotals[d] || 0), 0),
    [dateTotals, recentDates]
  );

  const maxStrips = useMemo(
    () => Math.max(1, ...recentDates.map((d) => dateTotals[d] || 0)),
    [dateTotals, recentDates]
  );

  const filteredDateGroups = useMemo(() => {
    const term = histSearch.trim().toLowerCase();
    return dates
      .map((d) => {
        const recs = [...(historyMap[d] || [])]
          .sort((a, b) => b.orderNo - a.orderNo)
          .filter((rec) => {
            if (!term) return true;
            if (d.toLowerCase().includes(term)) return true;
            if (String(rec.orderNo).includes(term)) return true;
            return (rec.items || []).some((it) =>
              (it.name || '').toLowerCase().includes(term)
            );
          });
        return { dateKey: d, recs };
      })
      .filter((g) => g.recs.length > 0);
  }, [dates, histSearch, historyMap]);

  const handleOpenCompare = () => {
    if (totalOrders < 2) {
      showToast('Compare karne ke liye kam se kam 2 saved orders chahiye');
      return;
    }
    openCompareModal();
  };

  return (
    <div
      ref={panelRef}
      className="overflow-hidden rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white shadow-card"
    >
      <input
        ref={restoreInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) stageRestoreBackupFile(f);
        }}
      />

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[#F0FDFA]/70"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <History className="h-4 w-4 text-[#0F766E]" />
          <span className="text-[13px] font-semibold text-[#0F172A]">
            Order History &amp; Activity Log
          </span>
          {totalOrders > 0 && (
            <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E] tabular-nums">
              {totalOrders} saved
            </span>
          )}
          <span className="rounded-full border border-[#B6DCD1] bg-[#F4FBF8] px-2 py-0.5 text-[10px] font-semibold text-[#0F766E]">
            Last 7 Days
          </span>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="border-t border-[#E2E8F0] p-4 sm:p-5">
          {/* Top controls + real 7-day volume summary */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Your name (activity log)
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder="Staff"
                    className="w-36 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs font-medium text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Select Order #
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={histViewingOrderNo || ''}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (v) {
                        setOpen(false);
                        loadHistoryOrder(v);
                      }
                    }}
                    className="rounded-lg border border-[#E2E8F0] bg-white py-1.5 pl-3 pr-8 text-xs font-medium text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
                  >
                    <option value="">-- Select order --</option>
                    {allFlatOrders.map((o) => (
                      <option key={o.orderNo} value={o.orderNo}>
                        Order #{o.orderNo} — {o.dateKey} ({o.savedAt})
                      </option>
                    ))}
                  </select>
                  {histViewingOrderNo && (
                    <button
                      type="button"
                      onClick={clearHistoryView}
                      className="rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Search History
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={histSearch}
                    onChange={(e) => setHistSearch(e.target.value)}
                    placeholder="Medicine, date ya Order #"
                    className="w-48 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-7 text-xs text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                  {histSearch && (
                    <button
                      type="button"
                      onClick={() => setHistSearch('')}
                      aria-label="Clear history search"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {recentDates.length > 0 && (
              <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Recent {recentDates.length}-Day Volume
                  </div>
                  <div className="font-mono text-sm font-bold text-[#0F766E] tabular-nums">
                    {totalRecentStrips} strips
                  </div>
                </div>
                <div className="flex h-7 items-end gap-1" aria-hidden="true">
                  {recentDates.map((d) => {
                    const tot = dateTotals[d] || 0;
                    const hPct = Math.max(18, Math.round((tot / maxStrips) * 100));
                    return (
                      <div
                        key={d}
                        title={`${d}: ${tot} strips`}
                        style={{ height: `${hPct}%` }}
                        className="w-2 rounded-sm bg-[#0F766E]/75"
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Compare, Archive & Backup Tools Bar */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenCompare}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#0F766E] hover:bg-[#F0FDFA]"
            >
              <GitCompare className="h-3.5 w-3.5 text-[#0F766E]" />
              Compare Orders
            </button>
            <button
              type="button"
              onClick={openArchiveModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#0F766E] hover:bg-[#F0FDFA]"
            >
              <Archive className="h-3.5 w-3.5 text-[#0F766E]" />
              Archive Old Orders
            </button>
            <button
              type="button"
              onClick={backupAllDataFile}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#0F766E] hover:bg-[#F0FDFA]"
            >
              <Download className="h-3.5 w-3.5 text-[#0F766E]" />
              Backup All Data
            </button>
            <button
              type="button"
              onClick={() => {
                if (restoreInputRef.current) restoreInputRef.current.value = '';
                restoreInputRef.current?.click();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#0F766E] hover:bg-[#F0FDFA]"
            >
              <Upload className="h-3.5 w-3.5 text-[#0F766E]" />
              Restore from Backup
            </button>
          </div>

          {/* Saved Orders List grouped by Date */}
          <div className="space-y-4">
            {totalOrders === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                No saved orders yet. Click <b>Save</b> above to archive today&apos;s
                order snapshot.
              </div>
            ) : filteredDateGroups.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                Koi match nahi mila.
              </div>
            ) : (
              filteredDateGroups.map(({ dateKey, recs }) => (
                <div key={dateKey} className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
                    <span className="font-mono">{dateKey}</span>
                    <span className="font-normal text-[#64748B]">
                      ({recs.length} order{recs.length > 1 ? 's' : ''})
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {recs.map((rec) => {
                      const viewing = histViewingOrderNo === rec.orderNo;
                      return (
                        <div
                          key={rec.orderNo}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 transition ${
                            viewing
                              ? 'border-[#0F766E] bg-[#F0FDFA]'
                              : 'border-[#E2E8F0] bg-white hover:bg-slate-50/75'
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                              Order #{rec.orderNo}
                            </span>
                            {viewing && (
                              <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                Viewing
                              </span>
                            )}
                            <span className="text-xs text-[#64748B]">
                              <b className="font-mono text-[#0F172A] tabular-nums">
                                {rec.count}
                              </b>{' '}
                              items ·{' '}
                              <b className="font-mono text-[#0F766E] tabular-nums">
                                {rec.total}
                              </b>{' '}
                              strips · saved {rec.savedAt}
                              {rec.fileName ? ` · ${rec.fileName}` : ''}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setOpen(false);
                                loadHistoryOrder(rec.orderNo);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[#0D9488] active:scale-[0.98]"
                            >
                              <Download className="h-3 w-3" />
                              Load
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpen(false);
                                duplicateHistoryOrder(rec.orderNo);
                              }}
                              title="Copy as new editable order"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.98]"
                            >
                              <Copy className="h-3 w-3" />
                              Duplicate
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteHistoryOrder(rec.orderNo)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FECDD3] bg-white px-2.5 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-[#FFF1F2]"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Activity Log */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#0F766E]" />
                Recent Activity
              </span>
              <span>Shared Counter Audit</span>
            </div>

            {activityLog.length === 0 ? (
              <div className="text-xs text-slate-400">No activity yet</div>
            ) : (
              <div className="space-y-1.5">
                {activityLog.slice(0, 10).map((a, idx) => (
                  <div
                    key={`${a.date}-${idx}`}
                    className="flex items-center justify-between gap-3 text-xs text-[#64748B]"
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />
                      <span>
                        <b className="font-semibold text-[#0F172A]">
                          {a.staffName}
                        </b>{' '}
                        {a.action}
                        {a.itemCount > 0 ? ` (${a.itemCount} items)` : ''}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                      {a.date}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
