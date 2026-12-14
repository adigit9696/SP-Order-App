import React, { useRef, useState } from 'react';
import {
  ClipboardList,
  FileSpreadsheet,
  Info,
  Package,
  Truck,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { extractFilterOrders, parseFilterCSV } from '../utils/margParsers';

export const FilterOrdersPage: React.FC = () => {
  const { loadImportedOrder, showToast } = useApp();
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFilterFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const result = e.target?.result;
      if (!result) return;

      let rows: Record<string, unknown>[];
      try {
        if (file.name.toLowerCase().endsWith('.csv')) {
          rows = parseFilterCSV(String(result));
        } else {
          const XLSX = await import('xlsx');
          const wb = XLSX.read(result, { type: 'binary' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        showToast(`File read nahi hua: ${msg}`);
        return;
      }

      if (!rows.length) {
        showToast('File khali hai ya format samajh nahi aaya.');
        return;
      }

      const extracted = extractFilterOrders(rows);
      if (!extracted || !extracted.items.length) {
        showToast(
          'Koi valid data nahi mila. Yeh file "Export Excel" se banayi gayi honi chahiye.'
        );
        return;
      }

      loadImportedOrder(extracted.items, file.name, extracted.sourceType);
    };

    if (file.name.toLowerCase().endsWith('.csv')) {
      reader.readAsText(file);
    } else {
      reader.readAsBinaryString(file);
    }
  };

  return (
    <div className="animate-page-in mx-auto max-w-6xl space-y-6">
      {/* Teal Hero Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#042F2E] via-[#074440] to-[#0F766E] p-7 text-white shadow-card sm:p-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage: 'radial-gradient(#99F6E4 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <div className="relative z-10 max-w-2xl">
          <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-teal-300/30 bg-white/10 px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-100">
            Step 06 · Re-Import Workflow
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
            Filter Orders — Import an Exported Report
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-teal-50/85">
            Upload an Excel or CSV file previously exported from this app (Stock
            Report, Order Sheet, or Purchase Tracker) to automatically generate a
            fresh, editable order sheet.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Drop Zone */}
        <div className="overflow-hidden rounded-2xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white p-6 shadow-card lg:col-span-3">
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
              if (f) handleFilterFile(f);
            }}
            className={`group flex h-full min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all ${
              dragging
                ? 'scale-[1.005] border-[#0F766E] bg-[#CCFBF1]/45'
                : 'border-[#99F6E4] bg-[#F0FDFA]/55 hover:border-[#0F766E] hover:bg-[#F0FDFA]'
            }`}
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#99F6E4] bg-white text-[#0F766E] shadow-sm transition-transform group-hover:-translate-y-1">
              <Upload className="h-6 w-6" />
            </div>
            <div className="text-base font-semibold text-[#0F172A]">
              Drop an exported Excel file here
            </div>
            <div className="mt-1 text-xs text-[#64748B]">
              .xlsx or .csv from &quot;Export Excel&quot; on Stock Report, Order
              Sheet, or Purchase Tracker
            </div>
            <span className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white shadow-sm transition group-hover:bg-[#0D9488]">
              <FileSpreadsheet className="h-4 w-4" />
              Browse .xlsx / .csv File
            </span>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFilterFile(f);
              e.target.value = '';
            }}
          />
        </div>

        {/* Supported Formats Reference */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-card lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Info className="h-4 w-4 text-[#0F766E]" />
              <span>What files can I upload?</span>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
              3 Formats
            </span>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E]">
                  <Package className="h-3.5 w-3.5" />
                  1. Stock Report export
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0F766E]">
                  Auto-Calculated
                </span>
              </div>
              <div className="mt-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#334155]">
                Name, Packing, Purchase, Sale, Closing Stock, Status
              </div>
              <p className="mt-1.5 text-[11px] text-[#64748B]">
                Order quantities and priorities are recalculated automatically.
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
                  <ClipboardList className="h-3.5 w-3.5" />
                  2. Order Sheet export
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#1D4ED8]">
                  Direct Load
                </span>
              </div>
              <div className="mt-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#334155]">
                Name, Sold, Stock, Order Qty, Priority, Notes
              </div>
              <p className="mt-1.5 text-[11px] text-[#64748B]">
                Previously chosen quantities, priorities, and notes load as-is.
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309]">
                  <Truck className="h-3.5 w-3.5" />
                  3. Purchase Tracker export
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#B45309]">
                  Shortfall Recovery
                </span>
              </div>
              <div className="mt-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#334155]">
                Medicine Name, Closing Stock, Ordered (Strips), Received,
                Difference, Status
              </div>
              <p className="mt-1.5 text-[11px] text-[#64748B]">
                Pending shortfalls (Ordered − Received &gt; 0) become a fresh
                re-order list at the top.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
