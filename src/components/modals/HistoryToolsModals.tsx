import React, { useMemo, useState } from 'react';
import {
  Archive,
  GitCompare,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { OrderHistoryRecord } from '../../types/pharmacy';
import { exportArchiveOrdersExcel } from '../../utils/excelExports';
import { normalizeItemName, parseDateKeyToDate } from '../../utils/margParsers';
import { findHistRecordByOrderNo } from '../../utils/storage';

export const CompareOrdersModal: React.FC = () => {
  const { compareModalOpen, closeCompareModal, historyMap } = useApp();
  const [orderANo, setOrderANo] = useState('');
  const [orderBNo, setOrderBNo] = useState('');

  const allOrders = useMemo(() => {
    const out: Array<{ dateKey: string; rec: OrderHistoryRecord }> = [];
    Object.keys(historyMap).forEach((dk) => {
      (historyMap[dk] || []).forEach((rec) => out.push({ dateKey: dk, rec }));
    });
    return out.sort((a, b) => b.rec.orderNo - a.rec.orderNo);
  }, [historyMap]);

  const diffResult = useMemo(() => {
    if (!orderANo || !orderBNo) {
      return { status: 'select' as const };
    }
    if (orderANo === orderBNo) {
      return { status: 'same' as const };
    }
    const foundA = findHistRecordByOrderNo(orderANo);
    const foundB = findHistRecordByOrderNo(orderBNo);
    if (!foundA || !foundB) {
      return { status: 'missing' as const };
    }

    const mapA: Record<string, OrderHistoryRecord['items'][number]> = {};
    (foundA.rec.items || []).forEach((it) => {
      mapA[normalizeItemName(it.name)] = it;
    });
    const mapB: Record<string, OrderHistoryRecord['items'][number]> = {};
    (foundB.rec.items || []).forEach((it) => {
      mapB[normalizeItemName(it.name)] = it;
    });

    const added: OrderHistoryRecord['items'] = [];
    const removed: OrderHistoryRecord['items'] = [];
    const changed: Array<{
      name: string;
      parts: string[];
    }> = [];

    Object.keys(mapB).forEach((k) => {
      if (!mapA[k]) added.push(mapB[k]);
    });
    Object.keys(mapA).forEach((k) => {
      if (!mapB[k]) {
        removed.push(mapA[k]);
      } else {
        const a = mapA[k];
        const b = mapB[k];
        if (
          a.orderQty !== b.orderQty ||
          a.pri !== b.pri ||
          Boolean(a.checked) !== Boolean(b.checked)
        ) {
          const parts: string[] = [];
          if (a.orderQty !== b.orderQty) {
            parts.push(`Qty: ${a.orderQty} -> ${b.orderQty}`);
          }
          if (a.pri !== b.pri) {
            parts.push(`Priority: ${a.pri} -> ${b.pri}`);
          }
          if (Boolean(a.checked) !== Boolean(b.checked)) {
            parts.push(
              `Selected: ${a.checked ? 'Haan' : 'Nahi'} -> ${b.checked ? 'Haan' : 'Nahi'}`
            );
          }
          changed.push({ name: a.name, parts });
        }
      }
    });

    return { status: 'ready' as const, added, removed, changed };
  }, [orderANo, orderBNo]);

  if (!compareModalOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCompareModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              <GitCompare className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Compare Orders
              </h3>
              <p className="text-xs text-[#64748B]">
                Compare any two saved Order Numbers from history
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCompareModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Order A
            </label>
            <select
              value={orderANo}
              onChange={(e) => setOrderANo(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="">-- Select --</option>
              {allOrders.map((o) => (
                <option key={o.rec.orderNo} value={o.rec.orderNo}>
                  Order #{o.rec.orderNo} — {o.dateKey} ({o.rec.savedAt})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Order B
            </label>
            <select
              value={orderBNo}
              onChange={(e) => setOrderBNo(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="">-- Select --</option>
              {allOrders.map((o) => (
                <option key={o.rec.orderNo} value={o.rec.orderNo}>
                  Order #{o.rec.orderNo} — {o.dateKey} ({o.rec.savedAt})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 max-h-80 space-y-3 overflow-y-auto pr-1">
          {diffResult.status === 'select' && (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] py-8 text-center text-xs text-[#64748B]">
              Dono orders select karein.
            </div>
          )}
          {diffResult.status === 'same' && (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] py-8 text-center text-xs text-[#64748B]">
              Alag-alag orders select karein.
            </div>
          )}
          {diffResult.status === 'missing' && (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] py-8 text-center text-xs text-[#64748B]">
              Record nahi mila.
            </div>
          )}
          {diffResult.status === 'ready' && (
            <>
              <div>
                <div className="mb-1.5 text-xs font-bold text-[#15803D]">
                  + Added in Order #{orderBNo} ({diffResult.added.length})
                </div>
                {diffResult.added.length ? (
                  <div className="space-y-1">
                    {diffResult.added.map((it) => (
                      <div
                        key={it.name}
                        className="flex items-center justify-between rounded-lg bg-[#ECFDF5] px-3 py-1.5 text-xs"
                      >
                        <span className="font-medium text-[#0F172A]">
                          {it.name}
                        </span>
                        <span className="font-mono font-semibold text-[#15803D] tabular-nums">
                          Qty {it.orderQty}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-[#64748B]">Koi nahi.</div>
                )}
              </div>

              <div>
                <div className="mb-1.5 text-xs font-bold text-[#B91C1C]">
                  - Removed (Order #{orderANo} mein thi, ab nahi) (
                  {diffResult.removed.length})
                </div>
                {diffResult.removed.length ? (
                  <div className="space-y-1">
                    {diffResult.removed.map((it) => (
                      <div
                        key={it.name}
                        className="flex items-center justify-between rounded-lg bg-[#FEF2F2] px-3 py-1.5 text-xs"
                      >
                        <span className="font-medium text-[#0F172A]">
                          {it.name}
                        </span>
                        <span className="font-mono font-semibold text-[#B91C1C] tabular-nums">
                          Qty thi {it.orderQty}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-[#64748B]">Koi nahi.</div>
                )}
              </div>

              <div>
                <div className="mb-1.5 text-xs font-bold text-[#B45309]">
                  ~ Changed ({diffResult.changed.length})
                </div>
                {diffResult.changed.length ? (
                  <div className="space-y-1">
                    {diffResult.changed.map((c) => (
                      <div
                        key={c.name}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#FFFBEB] px-3 py-1.5 text-xs"
                      >
                        <span className="truncate font-medium text-[#0F172A]">
                          {c.name}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-[#B45309] tabular-nums">
                          {c.parts.join(' · ')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-[#64748B]">Koi nahi.</div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={closeCompareModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Band Karein
          </button>
        </div>
      </div>
    </div>
  );
};

export const ArchiveOrdersModal: React.FC = () => {
  const {
    archiveModalOpen,
    closeArchiveModal,
    historyMap,
    deleteArchivedOrders,
    showToast,
  } = useApp();
  const [cutoffStr, setCutoffStr] = useState('');
  const [stagedConfirm, setStagedConfirm] = useState<
    Array<{ dateKey: string; rec: OrderHistoryRecord }> | null
  >(null);

  const matchingOrders = useMemo(() => {
    if (!cutoffStr) return [];
    const cutoff = new Date(`${cutoffStr}T23:59:59`);
    const matches: Array<{ dateKey: string; rec: OrderHistoryRecord }> = [];
    Object.keys(historyMap).forEach((dk) => {
      (historyMap[dk] || []).forEach((rec) => {
        if (parseDateKeyToDate(dk) <= cutoff) {
          matches.push({ dateKey: dk, rec });
        }
      });
    });
    return matches;
  }, [cutoffStr, historyMap]);

  if (!archiveModalOpen && !stagedConfirm) return null;

  const handleExportArchive = () => {
    if (!matchingOrders.length) {
      showToast('Pehle ek date chunein jisse pehle orders ho');
      return;
    }
    exportArchiveOrdersExcel(matchingOrders, cutoffStr);
    closeArchiveModal();
    setStagedConfirm(matchingOrders);
  };

  return (
    <>
      {archiveModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeArchiveModal();
          }}
        >
          <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
                  <Archive className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#0F172A]">
                    Archive Old Orders
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Export history to Excel before removing local copies
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeArchiveModal}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#475569]">
              Ek date chunein — usi din tak ke saare saved orders ek Excel file
              mein export ho jaayenge. Download hone ke baad hi local storage se
              hataane ka option aayega.
            </p>

            <div className="mt-4">
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Is date tak ke orders archive karein
              </label>
              <input
                type="date"
                value={cutoffStr}
                onChange={(e) => setCutoffStr(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
              {cutoffStr && (
                <p className="mt-2 text-xs font-medium text-[#475569]">
                  {matchingOrders.length
                    ? `${matchingOrders.length} saved order(s) is date tak archive honge.`
                    : 'Is date tak koi saved order nahi hai.'}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportArchive}
              className="mt-4 w-full rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D9488]"
            >
              Excel Export Karein
            </button>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={closeArchiveModal}
                className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {stagedConfirm && (
        <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="animate-modal-in w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
            <h3 className="text-base font-bold text-[#0F172A]">
              File Download Ho Gayi?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              {stagedConfirm.length} saved order(s) ki Excel file download ho
              gayi hai. Agar file safely save ho gayi hai, to in{' '}
              {stagedConfirm.length} order(s) ko ab local storage se hata sakte
              hain.
            </p>
            <div className="mt-5 flex justify-between gap-2">
              <button
                type="button"
                onClick={() => setStagedConfirm(null)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Nahi, Records Rehne Dein
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteArchivedOrders(stagedConfirm);
                  setStagedConfirm(null);
                  setCutoffStr('');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#B91C1C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#991B1B]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Haan, Ab Hata Dein
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const RestoreBackupConfirmModal: React.FC = () => {
  const { restorePendingData, confirmRestoreBackup, cancelRestoreBackup } =
    useApp();

  if (!restorePendingData) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) cancelRestoreBackup();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#B91C1C]">
            <RotateCcw className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#0F172A]">
              Backup Se Restore Karein?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              Is file mein{' '}
              <strong className="text-[#0F172A]">
                {restorePendingData.count} data section(s)
              </strong>{' '}
              hain (backup banayi gayi thi: {restorePendingData.whenTxt}). Restore
              karne se is PC ka ABHI ka saara data (History, Carry Forward,
              Suppliers, settings) is backup se OVERWRITE ho jaayega — ye undo
              nahi ho sakta. Kya aap sure hain?
            </p>
          </div>
        </div>
        <div className="mt-6 flex justify-between gap-2">
          <button
            type="button"
            onClick={cancelRestoreBackup}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmRestoreBackup}
            className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991B1B]"
          >
            Haan, Overwrite Karke Restore Karein
          </button>
        </div>
      </div>
    </div>
  );
};
