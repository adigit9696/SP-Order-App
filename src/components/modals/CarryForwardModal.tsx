import React, { useMemo, useState } from 'react';
import {
  Archive,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportFreqLogExcel } from '../../utils/excelExports';
import {
  buildSimpleListPrintHTML,
  openPrintWindow,
} from '../../utils/printEngine';
import {
  getNotReceivedLog,
  getPendingEntry,
  getPendingMap,
  pendingDaysFor,
} from '../../utils/storage';

export const CarryForwardModal: React.FC = () => {
  const {
    cfModalOpen,
    closeCarryForwardModal,
    cfModalTab,
    setCfModalTab,
    cfStaleThresholdDays,
    setCFStaleThresholdDays,
    deleteCarryForwardEntry,
    resetFrequencyLog,
    pendingVersion,
    showToast,
  } = useApp();

  const [pendingSearch, setPendingSearch] = useState('');
  const [freqSearch, setFreqSearch] = useState('');

  // Archive / Reset Frequency Log nested modal state
  const [freqArchiveOpen, setFreqArchiveOpen] = useState(false);
  const [freqResetMode, setFreqResetMode] = useState<'all' | 'older'>('all');
  const [freqCutoffDate, setFreqCutoffDate] = useState('');
  const [freqConfirmText, setFreqConfirmText] = useState<string | null>(null);

  const pendingKeys = useMemo(() => {
    void pendingVersion;
    const term = pendingSearch.trim().toUpperCase();
    const map = getPendingMap();
    return Object.keys(map)
      .filter((k) => !term || k.includes(term))
      .sort((a, b) => {
        const ea = getPendingEntry(a);
        const eb = getPendingEntry(b);
        return (
          new Date(ea?.since || 0).getTime() - new Date(eb?.since || 0).getTime()
        );
      });
  }, [pendingSearch, pendingVersion]);

  const freqKeys = useMemo(() => {
    void pendingVersion;
    const term = freqSearch.trim().toUpperCase();
    const log = getNotReceivedLog();
    return Object.keys(log)
      .filter((k) => log[k].count > 0 && (!term || k.includes(term)))
      .sort((a, b) => log[b].count - log[a].count);
  }, [freqSearch, pendingVersion]);

  const freqCutoffCount = useMemo(() => {
    if (!freqCutoffDate) return 0;
    const cutoff = new Date(`${freqCutoffDate}T23:59:59`);
    const log = getNotReceivedLog();
    return Object.keys(log).filter(
      (k) => log[k].lastDate && new Date(log[k].lastDate!) <= cutoff
    ).length;
  }, [freqCutoffDate, pendingVersion]);

  if (!cfModalOpen) return null;

  const handlePrintPending = () => {
    if (!pendingKeys.length) {
      showToast('Print karne ke liye koi data nahi hai');
      return;
    }
    const rows = pendingKeys.map((k) => {
      const days = pendingDaysFor(k);
      const entry = getPendingEntry(k);
      return [
        k,
        `${days === null ? 0 : days}d+`,
        entry && entry.ordQty ? entry.ordQty : '-',
        days !== null && days >= cfStaleThresholdDays ? 'Haan' : 'Nahi',
      ];
    });
    const html = buildSimpleListPrintHTML(
      'Carry Forward — Not Received Medicines',
      ['Medicine Name', 'Pending Since', 'Last Qty', 'Stale?'],
      rows
    );
    openPrintWindow(html, 'Sarita-Pharmacy-Carry-Forward', showToast);
  };

  const handlePrintFreq = () => {
    const log = getNotReceivedLog();
    if (!freqKeys.length) {
      showToast('Print karne ke liye koi data nahi hai');
      return;
    }
    const rows = freqKeys.map((k) => {
      const entry = log[k];
      return [
        k,
        entry.count,
        entry.lastDate
          ? new Date(entry.lastDate).toLocaleDateString('en-IN')
          : '-',
      ];
    });
    const html = buildSimpleListPrintHTML(
      'Not-Received Frequency Report',
      ['Medicine Name', 'Not Received Count', 'Last Occurrence'],
      rows
    );
    openPrintWindow(html, 'Sarita-Pharmacy-Frequency-Report', showToast);
  };

  const handleExportFreqLog = () => {
    const log = getNotReceivedLog();
    if (!Object.keys(log).length) {
      showToast('Abhi tak koi frequency data nahi hai');
      return;
    }
    if (freqResetMode === 'older' && !freqCutoffDate) {
      showToast('Pehle ek cutoff date chunein');
      return;
    }
    exportFreqLogExcel(log);
    setFreqArchiveOpen(false);
    const scopeText =
      freqResetMode === 'all'
        ? 'poora frequency data'
        : `${freqCutoffDate} tak ka data`;
    setFreqConfirmText(
      `Frequency Report ki Excel file download ho gayi hai. Agar file safely save ho gayi hai, to ${scopeText} ab reset kar sakte hain — agar file abhi save nahi hui, to "Nahi" dabayein.`
    );
  };

  return (
    <>
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeCarryForwardModal();
        }}
      >
        <div className="animate-modal-in w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold tracking-tight text-[#0F172A]">
                Carry Forward — Not Received Medicines
              </h3>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Persistent queue & repeated under-supply tracker
              </p>
            </div>
            <button
              type="button"
              onClick={closeCarryForwardModal}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="mt-4 flex gap-2 border-b border-[#E2E8F0] pb-3">
            <button
              type="button"
              onClick={() => setCfModalTab('pending')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                cfModalTab === 'pending'
                  ? 'bg-[#0F766E] text-white'
                  : 'border border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Abhi Pending ({pendingKeys.length})
            </button>
            <button
              type="button"
              onClick={() => setCfModalTab('report')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                cfModalTab === 'report'
                  ? 'bg-[#0F766E] text-white'
                  : 'border border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Frequency Report
            </button>
          </div>

          {cfModalTab === 'pending' ? (
            <div className="mt-3 space-y-3">
              <p className="text-xs leading-relaxed text-[#475569]">
                Ye medicines har naye Order Sheet mein automatically inject ho
                jaati hain jab tak inki Purchase entry na ho jaaye. Yahan se
                permanently retire kar sakte hain.
              </p>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                <span>Bahut purana (stale) maanein agar:</span>
                <input
                  type="number"
                  min={1}
                  value={cfStaleThresholdDays}
                  onChange={(e) =>
                    setCFStaleThresholdDays(parseInt(e.target.value, 10) || 15)
                  }
                  className="h-7 w-14 rounded-md border border-[#CBD5E1] px-2 text-center font-mono text-xs font-semibold text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none"
                />
                <span>din se zyada pending</span>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={pendingSearch}
                  onChange={(e) => setPendingSearch(e.target.value)}
                  placeholder="Medicine search karein..."
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                />
              </div>

              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {pendingKeys.length ? (
                  pendingKeys.map((k) => {
                    const days = pendingDaysFor(k);
                    const daysTxt = `${days === null ? 0 : days}d+`;
                    const entry = getPendingEntry(k);
                    const isStale =
                      days !== null && days >= cfStaleThresholdDays;
                    return (
                      <div
                        key={k}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                          isStale
                            ? 'border-rose-200 bg-rose-50/70'
                            : 'border-[#E2E8F0] bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-[#0F172A]">
                              {k}
                            </span>
                            {isStale && (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                Bahut Purana
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-[#64748B] tabular-nums">
                            Pending {daysTxt}
                            {entry?.ordQty
                              ? ` · Last Qty: ${entry.ordQty}`
                              : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteCarryForwardEntry(k)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-xl border border-dashed border-[#E2E8F0] py-8 text-center text-xs text-[#64748B]">
                    {pendingSearch
                      ? 'Koi match nahi mila.'
                      : 'Abhi koi medicine carry-forward mein nahi hai.'}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handlePrintPending}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5 text-[#0F766E]" />
                Print / Export Karein
              </button>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <p className="text-xs leading-relaxed text-[#475569]">
                Ye medicines kitni baar ab tak &ldquo;Not Received&rdquo; hui
                hain — jo baar-baar upar aati hain, unke supplier ko check karna
                zaroori ho sakta hai.
              </p>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={freqSearch}
                  onChange={(e) => setFreqSearch(e.target.value)}
                  placeholder="Medicine search karein..."
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                />
              </div>

              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {(() => {
                  const log = getNotReceivedLog();
                  if (!freqKeys.length) {
                    return (
                      <div className="rounded-xl border border-dashed border-[#E2E8F0] py-8 text-center text-xs text-[#64748B]">
                        {freqSearch
                          ? 'Koi match nahi mila.'
                          : 'Abhi tak koi "Not Received" history record nahi hai.'}
                      </div>
                    );
                  }
                  return freqKeys.map((k) => {
                    const entry = log[k];
                    const lastDateTxt = entry.lastDate
                      ? new Date(entry.lastDate).toLocaleDateString('en-IN')
                      : '—';
                    return (
                      <div
                        key={k}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                      >
                        <span className="truncate text-xs font-semibold text-[#0F172A]">
                          {k}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-[#64748B] tabular-nums">
                          {entry.count} baar · Last: {lastDateTxt}
                        </span>
                      </div>
                    );
                  });
                })()}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handlePrintFreq}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5 text-[#0F766E]" />
                  Print / Export
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFreqResetMode('all');
                    setFreqCutoffDate('');
                    setFreqArchiveOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
                >
                  <Archive className="h-3.5 w-3.5 text-[#0F766E]" />
                  Archive / Reset Data
                </button>
              </div>
            </div>
          )}

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={closeCarryForwardModal}
              className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Band Karein
            </button>
          </div>
        </div>
      </div>

      {/* Archive / Reset Frequency Data Submodal */}
      {freqArchiveOpen && (
        <div
          className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFreqArchiveOpen(false);
          }}
        >
          <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
            <h3 className="text-lg font-bold text-[#0F172A]">
              Archive / Reset Frequency Data
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
              Poora frequency data pehle Excel mein export ho jaayega (safety ke
              liye). Uske baad chuni hui scope ke hisaab se reset kar sakte
              hain.
            </p>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setFreqResetMode('all')}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  freqResetMode === 'all'
                    ? 'bg-[#0F766E] text-white'
                    : 'border border-[#E2E8F0] bg-white text-slate-600'
                }`}
              >
                Sab Reset Karein
              </button>
              <button
                type="button"
                onClick={() => setFreqResetMode('older')}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  freqResetMode === 'older'
                    ? 'bg-[#0F766E] text-white'
                    : 'border border-[#E2E8F0] bg-white text-slate-600'
                }`}
              >
                Sirf Purane Reset Karein
              </button>
            </div>

            {freqResetMode === 'older' && (
              <div className="mt-3 space-y-1.5">
                <input
                  type="date"
                  value={freqCutoffDate}
                  onChange={(e) => setFreqCutoffDate(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                />
                {freqCutoffDate && (
                  <p className="text-xs font-medium text-[#475569]">
                    {freqCutoffCount} medicine(s) is date tak reset hongi.
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleExportFreqLog}
              className="mt-4 w-full rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D9488]"
            >
              Excel Export Karein
            </button>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setFreqArchiveOpen(false)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Export Reset Confirmation */}
      {freqConfirmText && (
        <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="animate-modal-in w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
            <h3 className="text-base font-bold text-[#0F172A]">
              File Download Ho Gayi?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              {freqConfirmText}
            </p>
            <div className="mt-5 flex justify-between gap-2">
              <button
                type="button"
                onClick={() => setFreqConfirmText(null)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Nahi, Data Rehne Dein
              </button>
              <button
                type="button"
                onClick={() => {
                  resetFrequencyLog(freqResetMode, freqCutoffDate);
                  setFreqConfirmText(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#B91C1C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#991B1B]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Haan, Ab Reset Karein
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
