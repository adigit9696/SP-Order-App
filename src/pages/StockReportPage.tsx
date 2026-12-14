import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronLeft,
  FileSpreadsheet,
  Package,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportStockExcel } from '../utils/excelExports';
import { daysRemaining, isLowStock, isZeroStock } from '../utils/margParsers';

export const StockReportPage: React.FC = () => {
  const {
    data,
    fileName,
    goPage,
    lowStockThreshold,
    setLowStockThreshold,
    stockSearch,
    setStockSearch,
    lowStockOnly,
    setLowStockOnly,
    showToast,
  } = useApp();

  const stats = useMemo(() => {
    const totalSale = data.reduce((s, r) => s + r.saleQty, 0);
    const totalPur = data.reduce((s, r) => s + r.purQty, 0);
    const zeroStock = data.filter(isZeroStock).length;
    const lowStock = data.filter((r) =>
      isLowStock(r, lowStockThreshold)
    ).length;
    return { totalSale, totalPur, zeroStock, lowStock };
  }, [data, lowStockThreshold]);

  const filteredData = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return data.filter((r) => {
      const matchesName = !q || r.name.toLowerCase().includes(q);
      const zero = isZeroStock(r);
      const low = isLowStock(r, lowStockThreshold);
      const matchesAlert = !lowStockOnly || zero || low;
      return matchesName && matchesAlert;
    });
  }, [data, lowStockOnly, lowStockThreshold, stockSearch]);

  const [visibleLimit, setVisibleLimit] = useState(250);

  useEffect(() => {
    setVisibleLimit(250);
  }, [stockSearch, lowStockOnly, data]);

  const displayedData = useMemo(
    () => filteredData.slice(0, visibleLimit),
    [filteredData, visibleLimit]
  );

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const handleExport = () => {
    if (!data.length) {
      showToast('No stock data to export — upload a file first.');
      return;
    }
    const fname = exportStockExcel(data, lowStockThreshold);
    showToast(`Stock report exported as ${fname}`);
  };

  return (
    <div className="animate-page-in mx-auto max-w-7xl space-y-5">
      {/* Breadcrumb & Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => goPage(1)}
              className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-medium text-[#15803D] hover:underline"
            >
              ✓ 1. File Upload
            </button>
            <span className="text-slate-300">›</span>
            <span className="rounded-full bg-[#0F766E] px-2.5 py-0.5 font-semibold text-white">
              2. Stock Report
            </span>
            <span className="text-slate-300">›</span>
            <button
              type="button"
              onClick={() => goPage(3)}
              className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-500 hover:bg-slate-200 hover:text-slate-700"
            >
              3. Order Sheet
            </button>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Stock Report
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {fileName
              ? `${fileName} · ${todayFormatted} · ${data.length} medicines`
              : 'Upload a Marg ERP file to view stock data'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => goPage(1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-card transition hover:bg-slate-50 hover:text-[#0F172A]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            New File
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !lowStockOnly;
              setLowStockOnly(next);
              showToast(
                next
                  ? 'Showing low / zero stock medicines'
                  : 'Showing all medicines'
              );
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-card transition ${
              lowStockOnly
                ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309] ring-2 ring-[#F59E0B]/20'
                : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
            Low Stock
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-[#64748B] shadow-card">
            <span>Threshold:</span>
            <input
              type="number"
              min={1}
              max={30}
              value={lowStockThreshold}
              onChange={(e) =>
                setLowStockThreshold(parseInt(e.target.value, 10) || 3)
              }
              title="Days of stock remaining considered 'low'"
              className="w-11 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none focus:ring-1 focus:ring-[#0F766E]"
            />
            <span>days</span>
          </label>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-card transition hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" />
            Export Excel
          </button>

          <button
            type="button"
            onClick={() => goPage(3)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0D9488]"
          >
            Order Sheet
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Summary Chips */}
      {data.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-card">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
            <span className="h-2 w-2 rounded-full bg-slate-500" />
            <span>Medicines</span>
            <b className="font-mono text-[#0F172A] tabular-nums">
              {data.length}
            </b>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs text-[#15803D]">
            <span className="h-2 w-2 rounded-full bg-[#059669]" />
            <span>Total Sale</span>
            <b className="font-mono tabular-nums">
              {Math.round(stats.totalSale).toLocaleString('en-IN')}
            </b>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1 text-xs text-[#1D4ED8]">
            <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
            <span>Total Purchase</span>
            <b className="font-mono tabular-nums">
              {Math.round(stats.totalPur).toLocaleString('en-IN')}
            </b>
          </div>

          {stats.zeroStock > 0 && (
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1 text-xs text-[#B91C1C]">
              <span className="h-2 w-2 rounded-full bg-[#E11D48]" />
              <span>Stock Zero</span>
              <b className="font-mono tabular-nums">{stats.zeroStock}</b>
            </div>
          )}

          {stats.lowStock > 0 && (
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1 text-xs text-[#B45309]">
              <span className="h-2 w-2 rounded-full bg-[#D97706]" />
              <span>Low Stock (&lt;{lowStockThreshold}d)</span>
              <b className="font-mono tabular-nums">{stats.lowStock}</b>
            </div>
          )}
        </div>
      )}

      {/* Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white p-3 shadow-card">
        <div className="relative w-full max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={stockSearch}
            onChange={(e) => setStockSearch(e.target.value)}
            placeholder="Search medicines…"
            className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-9 pr-8 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
          />
          {stockSearch && (
            <button
              type="button"
              onClick={() => setStockSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="font-mono text-xs text-[#64748B] tabular-nums">
          Showing <b className="text-[#0F172A]">{displayedData.length}</b> of{' '}
          {filteredData.length} matched ({data.length} total)
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="sticky top-0 z-10 border-b border-[#CBE7DF] bg-[#ECFDF5] text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                <th className="w-12 px-4 py-3 text-center">#</th>
                <th className="min-w-[220px] px-4 py-3">Medicine Name</th>
                <th className="px-4 py-3">Packing</th>
                <th className="px-4 py-3 text-center">Purchase</th>
                <th className="px-4 py-3 text-center">Sale</th>
                <th className="px-4 py-3 text-center">Closing Stock</th>
                <th className="px-4 py-3 text-center">Days Left</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center">
                    <Package className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                    <div className="text-sm font-semibold text-slate-600">
                      No stock data
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {data.length
                        ? 'Try adjusting your search or Low Stock filter'
                        : 'Upload a Marg ERP file to see stock report'}
                    </div>
                  </td>
                </tr>
              ) : (
                displayedData.map((r, i) => {
                  const zero = isZeroStock(r);
                  const low = isLowStock(r, lowStockThreshold);
                  const dr = daysRemaining(r);

                  return (
                    <tr
                      key={`${r.name}-${i}`}
                      className={`transition-colors hover:bg-[#F0FDFA]/65 ${
                        zero
                          ? 'bg-[#FFF1F2]/35'
                          : low
                            ? 'bg-[#FFFBEB]/35'
                            : ''
                      }`}
                    >
                      <td className="px-4 py-2.5 text-center font-mono text-xs text-slate-400 tabular-nums">
                        {String(i + 1).padStart(2, '0')}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                        {r.name}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#64748B]">
                        {r.packing || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-center font-mono text-[13px] font-medium text-[#334155] tabular-nums">
                        {r.purQty > 0 ? (
                          r.rawPur
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center font-mono text-[13px] font-medium text-[#334155] tabular-nums">
                        {r.saleQty > 0 ? (
                          r.rawSale
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-center font-mono text-[13px] font-bold tabular-nums ${
                          zero
                            ? 'text-[#B91C1C]'
                            : low
                              ? 'text-[#B45309]'
                              : 'text-[#15803D]'
                        }`}
                      >
                        {r.rawClsg}
                      </td>
                      <td
                        className="px-4 py-2.5 text-center font-mono text-xs font-semibold tabular-nums"
                        title="Estimated days of stock remaining at current sale rate"
                      >
                        {dr === null ? (
                          <span className="text-slate-300">—</span>
                        ) : dr < 1 ? (
                          <span className="text-[#B91C1C]">&lt;1d</span>
                        ) : (
                          <span
                            className={
                              low ? 'text-[#B45309]' : 'text-[#475569]'
                            }
                          >
                            {Math.round(dr)}d
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {zero ? (
                          <span className="inline-flex items-center rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-[#B91C1C]">
                            ZERO
                          </span>
                        ) : low ? (
                          <span className="inline-flex items-center rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-[#B45309]">
                            LOW
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                            <Check className="h-3 w-3" />
                            OK
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filteredData.length > displayedData.length && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#CBE7DF] bg-[#F4FBF8] px-4 py-3 text-xs">
            <span className="font-mono text-[#0F766E]">
              {filteredData.length - displayedData.length} more rows hidden for
              smooth PC performance
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 250)}
                className="rounded-lg border border-[#B6DCD1] bg-white px-3 py-1.5 font-semibold text-[#0F766E] transition hover:bg-[#ECFDF5]"
              >
                Show Next 250
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filteredData.length)}
                className="rounded-lg bg-[#0F766E] px-3 py-1.5 font-semibold text-white transition hover:bg-[#0D9488]"
              >
                Show All ({filteredData.length})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
