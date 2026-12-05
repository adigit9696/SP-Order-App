import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  History,
  Repeat,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayDateKey } from '../../utils/margParsers';
import {
  getNotReceivedLog,
  getPendingMap,
  pendingDaysFor,
} from '../../utils/storage';

export const SnapshotModal: React.FC = () => {
  const {
    snapshotModalOpen,
    closeSnapshotModal,
    openCarryForwardModal,
    jumpToHistoryPanel,
    cfStaleThresholdDays,
    historyMap,
    pendingVersion,
  } = useApp();

  const summary = useMemo(() => {
    void pendingVersion;
    const map = getPendingMap();
    const pendingKeys = Object.keys(map);
    const staleCount = pendingKeys.filter((k) => {
      const d = pendingDaysFor(k);
      return d !== null && d >= cfStaleThresholdDays;
    }).length;

    const log = getNotReceivedLog();
    const topFreq = Object.keys(log)
      .filter((k) => log[k].count > 0)
      .sort((a, b) => log[b].count - log[a].count)
      .slice(0, 5)
      .map((k) => ({ name: k, count: log[k].count }));

    const todayRecs = historyMap[getTodayDateKey()] || [];
    const totalItems = todayRecs.reduce((s, r) => s + (r.count || 0), 0);
    const totalStrips = todayRecs.reduce((s, r) => s + (r.total || 0), 0);

    return {
      pendingTotal: pendingKeys.length,
      staleCount,
      topFreq,
      todayOrderCount: todayRecs.length,
      totalItems,
      totalStrips,
    };
  }, [cfStaleThresholdDays, historyMap, pendingVersion]);

  if (!snapshotModalOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSnapshotModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight text-[#0F172A]">
                Today&apos;s Snapshot
              </h3>
              <p className="text-xs text-[#64748B]">
                Live store summary across carry-forward, frequency & saved orders
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeSnapshotModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Stale Carry Forward */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309]">
              <AlertTriangle className="h-3.5 w-3.5" />
              Stale Carry-Forward
            </div>
            <div className="mt-1.5 text-xs font-medium text-[#0F172A]">
              {summary.pendingTotal ? (
                <>
                  {summary.staleCount > 0
                    ? `${summary.staleCount} medicine(s) ${cfStaleThresholdDays}+ din se pending hain`
                    : 'Koi bhi stale nahi hai'}{' '}
                  <span className="text-[#64748B]">
                    (total {summary.pendingTotal} carry-forward mein)
                  </span>
                </>
              ) : (
                <span className="text-[#64748B]">
                  Abhi koi medicine carry-forward mein nahi hai.
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                closeSnapshotModal();
                openCarryForwardModal('pending');
              }}
              className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F766E] transition hover:bg-slate-50"
            >
              Carry Forward Panel Kholein
            </button>
          </div>

          {/* Top 5 Frequency */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
              <Repeat className="h-3.5 w-3.5" />
              Sabse Zyada Not-Received (Top 5)
            </div>
            <div className="mt-2 space-y-1">
              {summary.topFreq.length ? (
                summary.topFreq.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate font-medium text-[#0F172A]">
                      {item.name}
                    </span>
                    <span className="shrink-0 font-mono font-bold text-[#0F766E] tabular-nums">
                      {item.count} baar
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-xs text-[#64748B]">
                  Abhi tak koi &ldquo;Not Received&rdquo; history nahi hai.
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                closeSnapshotModal();
                openCarryForwardModal('report');
              }}
              className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F766E] transition hover:bg-slate-50"
            >
              Poora Report Dekhein
            </button>
          </div>

          {/* Today's Saved Orders */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#334155]">
              <Archive className="h-3.5 w-3.5" />
              Aaj Ke Saved Orders
            </div>
            <div className="mt-1.5 text-xs font-medium text-[#0F172A]">
              {summary.todayOrderCount ? (
                <div className="flex items-center justify-between rounded-lg bg-white px-2.5 py-2">
                  <span>{summary.todayOrderCount} order(s) saved aaj</span>
                  <span className="font-mono font-semibold text-[#0F766E] tabular-nums">
                    {summary.totalItems} items · {summary.totalStrips} strips
                  </span>
                </div>
              ) : (
                <span className="text-[#64748B]">
                  Aaj tak koi order save nahi hua.
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={jumpToHistoryPanel}
              className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F766E] transition hover:bg-slate-50"
            >
              <History className="h-3 w-3" />
              History Dekhein
            </button>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={closeSnapshotModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Band Karein
          </button>
        </div>
      </div>
    </div>
  );
};
