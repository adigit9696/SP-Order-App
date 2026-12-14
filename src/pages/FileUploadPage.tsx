import React, { useRef, useState } from 'react';
import { ArrowRight, FileSpreadsheet, Info, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { extractData, parseCSV } from '../utils/margParsers';

export const FileUploadPage: React.FC = () => {
  const { loadStockData, items, fileName, goPage, showToast } = useApp();
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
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

      const parsed = extractData(rows);
      if (!parsed.length) {
        showToast(
          'Koi data nahi mila. Marg ERP se "IN/OUT & CLOSING STATEMENT" file export karein.'
        );
        return;
      }
      loadStockData(parsed, file.name);
    };

    if (file.name.toLowerCase().endsWith('.csv')) {
      reader.readAsText(file);
    } else {
      reader.readAsBinaryString(file);
    }
  };

  return (
    <div className="animate-page-in mx-auto max-w-5xl space-y-6">
      {/* Hero Banner */}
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
            Step 01 · Data Ingestion
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
            Daily Sales Report Upload
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-teal-50/85">
            Marg ERP se export ki hui file upload karein — Sale, Purchase aur
            Closing Stock sab ek saath process ho jayega.
          </p>
        </div>
      </div>

      {/* Drop Zone Card */}
      <div className="overflow-hidden rounded-2xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white p-6 shadow-card sm:p-8">
        {items.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B6DCD1] bg-[#F4FBF8] px-4 py-2.5 text-xs">
            <span className="font-medium text-[#0F172A]">
              Active session:{' '}
              <b className="text-[#0F766E]">
                {fileName || 'Manual Order'}
              </b>{' '}
              · <span className="font-mono">{items.length}</span> items loaded
            </span>
            <button
              type="button"
              onClick={() => goPage(3)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0D9488] active:scale-[0.98]"
            >
              Go to Order Sheet
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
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
            if (f) handleFile(f);
          }}
          className={`group cursor-pointer rounded-xl border-2 border-dashed px-6 py-12 text-center transition-all ${
            dragging
              ? 'scale-[1.005] border-[#0F766E] bg-[#CCFBF1]/45'
              : 'border-[#99F6E4] bg-[#F0FDFA]/55 hover:border-[#0F766E] hover:bg-[#F0FDFA]'
          }`}
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#99F6E4] bg-white text-[#0F766E] shadow-sm transition-transform duration-200 group-hover:-translate-y-1">
            <Upload className="h-6 w-6" />
          </div>
          <div className="text-base font-semibold text-[#0F172A]">
            Drop your Marg ERP file here
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Supports Excel (.xls, .xlsx) or CSV exports · strips:loose (X:Y)
            notation parsed automatically
          </div>
          <div className="mt-5">
            <span className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white shadow-sm transition group-hover:bg-[#0D9488]">
              <FileSpreadsheet className="h-4 w-4" />
              Browse Computer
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
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />
      </div>

      {/* Extraction Guide */}
      <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-6 shadow-card">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#92600A]">
          <Info className="h-4 w-4 shrink-0" />
          <span>Marg ERP se file kaise nikalein?</span>
        </div>
        <ol className="grid gap-3 sm:grid-cols-2">
          {[
            {
              step: '01',
              title: 'Open Stock & Sales Analysis',
              desc: (
                <>
                  Marg ERP kholein → Right side{' '}
                  <b className="text-[#451A03]">"Stock &amp; Sales Analysis"</b>
                </>
              ),
            },
            {
              step: '02',
              title: 'Or via Daily MIS Menu',
              desc: (
                <>
                  Menu → <b className="text-[#451A03]">Daily Reports</b> →{' '}
                  <b className="text-[#451A03]">Daily Analysis (MIS)</b>
                </>
              ),
            },
            {
              step: '03',
              title: 'Export Excel Statement',
              desc: (
                <>
                  Date select karein → <b className="text-[#451A03]">Excel</b>{' '}
                  button dabao
                </>
              ),
            },
            {
              step: '04',
              title: 'Upload Downloaded File',
              desc: (
                <>
                  Downloaded <span className="font-mono">.xlsx/.xls/.csv</span>{' '}
                  file upar drop karein
                </>
              ),
            },
          ].map((item) => (
            <li
              key={item.step}
              className="flex items-start gap-3 rounded-xl border border-[#FDE68A]/80 bg-white/75 p-3.5"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FEF3C7] font-mono text-xs font-bold text-[#92600A]">
                {item.step}
              </span>
              <div>
                <div className="text-xs font-semibold text-[#451A03]">
                  {item.title}
                </div>
                <div className="mt-0.5 text-xs text-[#78350F]">{item.desc}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};
