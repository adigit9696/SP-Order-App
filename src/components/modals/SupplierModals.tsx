import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Mail,
  MessageCircle,
  Plus,
  Search,
  Star,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { normalizeItemName } from '../../utils/margParsers';
import {
  getSupplierPrintHTML,
  openPrintWindow,
} from '../../utils/printEngine';
import { getSupplierHistory } from '../../utils/storage';

export const AssignSupplierModal: React.FC = () => {
  const {
    assignSupplierModalOpen,
    closeAssignSupplierModal,
    suppliers,
    assignSupplierToChecked,
    clearSupplierFromChecked,
  } = useApp();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers
      .filter((s) => !q || s.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [search, suppliers]);

  if (!assignSupplierModalOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAssignSupplierModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#0F172A]">
              Supplier Assign Karein
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              Ye sirf abhi <strong className="text-[#0F172A]">checked (selected)</strong>{' '}
              medicines ko chuni hui supplier ke saath tag karega.
            </p>
          </div>
          <button
            type="button"
            onClick={closeAssignSupplierModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search supplier..."
            className="h-9 w-full rounded-lg border border-[#E2E8F0] pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
          />
        </div>

        <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {filtered.length ? (
            filtered.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  assignSupplierToChecked(s.id);
                  setSearch('');
                }}
                title="Checked medicines ko is supplier se tag karein"
                className="flex w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left text-xs font-semibold text-[#0F172A] transition hover:border-[#0F766E] hover:bg-[#F0FDFA]"
              >
                <span className="truncate">{s.name}</span>
                <span className="text-[11px] font-medium text-[#0F766E]">
                  Assign
                </span>
              </button>
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] py-6 text-center text-xs text-[#64748B]">
              Koi supplier nahi mila — pehle PDF page se &ldquo;Send via
              WhatsApp/Email&rdquo; mein supplier add karein.
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              clearSupplierFromChecked();
              setSearch('');
            }}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Tag Hatayein
          </button>
          <button
            type="button"
            onClick={closeAssignSupplierModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Band Karein
          </button>
        </div>
      </div>
    </div>
  );
};

export const RowSupplierModal: React.FC = () => {
  const {
    rowSupplierTargetIdx,
    closeRowSupplierModal,
    items,
    suppliers,
    assignSupplierToRow,
    assignSupplierByNameToRow,
    clearSupplierFromRow,
  } = useApp();
  const [search, setSearch] = useState('');

  const targetItem =
    rowSupplierTargetIdx !== null ? items[rowSupplierTargetIdx] : null;

  const { suggested, others } = useMemo(() => {
    if (!targetItem) return { suggested: [], others: [] };
    const hist = getSupplierHistory();
    const histEntry = hist[normalizeItemName(targetItem.name)] || {};
    const q = search.trim().toLowerCase();

    const sugNames = Object.keys(histEntry).sort(
      (a, b) => histEntry[b] - histEntry[a]
    );
    const sugUpper = new Set(sugNames.map((n) => n.toUpperCase()));

    const sugList = sugNames
      .filter((n) => !q || n.toLowerCase().includes(q))
      .map((name) => ({ name, count: histEntry[name] }));

    const rest = suppliers
      .filter(
        (s) =>
          !sugUpper.has(s.name.toUpperCase()) &&
          (!q || s.name.toLowerCase().includes(q))
      )
      .sort((a, b) => a.name.localeCompare(b.name));

    return { suggested: sugList, others: rest };
  }, [search, suppliers, targetItem]);

  if (rowSupplierTargetIdx === null || !targetItem) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setSearch('');
          closeRowSupplierModal();
        }
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-[#0F172A]">
              Supplier — {targetItem.name}
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Manual selection is remembered for all future orders
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              closeRowSupplierModal();
            }}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter supplier name..."
            className="h-9 w-full rounded-lg border border-[#E2E8F0] pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
          />
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
              Suggested — Purchase History Ke Hisaab Se
            </div>
            {suggested.length ? (
              <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {suggested.map((entry, idx) => (
                  <button
                    key={entry.name}
                    type="button"
                    onClick={() => {
                      assignSupplierByNameToRow(entry.name);
                      setSearch('');
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] px-3 py-2 text-left transition hover:border-[#0F766E]"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                      {idx === 0 && (
                        <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                      )}
                      <span className="truncate">{entry.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[#0F766E] tabular-nums">
                      {entry.count} baar supply ki
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#E2E8F0] px-3 py-3 text-center text-xs text-[#64748B]">
                Is medicine ke liye koi purchase history nahi mili — pehle
                &ldquo;Import Purchase History&rdquo; try karein.
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Baaki Saved Suppliers
            </div>
            <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
              {others.length ? (
                others.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      assignSupplierToRow(s.id);
                      setSearch('');
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left text-xs font-medium text-[#0F172A] transition hover:border-[#0F766E] hover:bg-white"
                  >
                    <span className="truncate">{s.name}</span>
                    {s.id === targetItem.supplier && (
                      <span className="text-[10px] font-bold text-[#0F766E]">
                        Current
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-[#E2E8F0] py-4 text-center text-xs text-[#64748B]">
                  Koi aur saved supplier nahi hai.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              clearSupplierFromRow();
              setSearch('');
            }}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Tag Hatayein
          </button>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              closeRowSupplierModal();
            }}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Band Karein
          </button>
        </div>
      </div>
    </div>
  );
};

export const ImportPurchaseHistoryModal: React.FC = () => {
  const {
    importPurchaseHistoryModalOpen,
    closeImportPurchaseHistoryModal,
    importSupplierPurchaseFiles,
    resetSupplierHistoryData,
    showToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusText, setStatusText] = useState('');
  const [busy, setBusy] = useState(false);

  if (!importPurchaseHistoryModalOpen) return null;

  const handleImport = async () => {
    const files = fileInputRef.current?.files
      ? Array.from(fileInputRef.current.files)
      : [];
    if (!files.length) {
      showToast('Pehle ek ya zyada files select karein');
      return;
    }
    setBusy(true);
    setStatusText('Process ho raha hai…');
    const res = await importSupplierPurchaseFiles(files);
    setStatusText(res.summaryText);
    setBusy(false);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeImportPurchaseHistoryModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Import Purchase History
              </h3>
              <p className="text-xs text-[#64748B]">
                Marg &ldquo;Party &amp; Product Wise Purchase&rdquo; (.xls /
                .xlsx)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeImportPurchaseHistoryModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#475569]">
          Marg ERP se &ldquo;Party &amp; Product Wise Purchase&rdquo; report
          upload karein. Isse har medicine ke liye sabse zyada baar supply karne
          wale distributor automatically suggest honge.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xls,.xlsx"
          multiple
          className="mt-3 block w-full rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs text-[#475569] file:mr-3 file:rounded-lg file:border-0 file:bg-[#0F766E] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#0D9488]"
        />

        {statusText && (
          <div className="mt-2.5 rounded-lg bg-[#F0FDFA] px-3 py-2 text-xs font-medium text-[#0F766E]">
            {statusText}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleImport()}
          className="mt-3 w-full rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D9488] disabled:opacity-60"
        >
          {busy ? 'Importing…' : 'Files Import Karein'}
        </button>

        <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] leading-relaxed text-[#64748B]">
          Naye mahine ki file baad mein bhi upload kar sakte hain — data purane
          data mein add ho jaata hai, overwrite nahi hota. &ldquo;CASH&rdquo;
          wali entries automatically skip ho jaati hain.
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              resetSupplierHistoryData();
              setStatusText('');
            }}
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            Poora History Reset Karein
          </button>
          <button
            type="button"
            onClick={closeImportPurchaseHistoryModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Band Karein
          </button>
        </div>
      </div>
    </div>
  );
};

export const PdfSupplierSortModal: React.FC = () => {
  const {
    pdfSupplierSortModal,
    closePdfSupplierSortModal,
    pdfSortSupplierId,
    choosePdfSupplierSort,
    clearPdfSupplierSort,
    items,
    suppliers,
    supplierNamesMap,
    showToast,
  } = useApp();

  const { supplierRows, unassignedCount } = useMemo(() => {
    const sel = items.filter((it) => it.checked && it.orderQty > 0);
    const counts: Record<string, number> = {};
    let unassigned = 0;
    sel.forEach((it) => {
      if (it.supplier && supplierNamesMap[it.supplier]) {
        counts[it.supplier] = (counts[it.supplier] || 0) + 1;
      } else {
        unassigned++;
      }
    });
    const list = Object.keys(counts)
      .sort((a, b) =>
        supplierNamesMap[a]
          .toUpperCase()
          .localeCompare(supplierNamesMap[b].toUpperCase())
      )
      .map((id) => ({
        id,
        name: supplierNamesMap[id],
        count: counts[id],
      }));
    return { supplierRows: list, unassignedCount: unassigned };
  }, [items, supplierNamesMap]);

  if (!pdfSupplierSortModal.open) return null;

  const handleSelectSupplier = (id: string) => {
    const mode = choosePdfSupplierSort(id);
    if (mode === 'print') {
      const sup = suppliers.find((s) => s.id === id);
      if (!sup) return;
      const html = getSupplierPrintHTML(items, sup);
      if (!html) {
        showToast(`"${sup.name}" ke liye is order mein koi medicine nahi hai`);
        return;
      }
      const d = new Date();
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      const fnameSafe = sup.name
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const opened = openPrintWindow(
        html,
        `Sarita-Pharmacy-Order-${fnameSafe}-${dd}-${mm}-${yyyy}`,
        showToast
      );
      if (opened) showToast(`"${sup.name}" ki list print ho rahi hai…`);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePdfSupplierSortModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              <Truck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                {pdfSupplierSortModal.mode === 'print'
                  ? 'Print Supplier PDF — Supplier Chunein'
                  : 'Sort by Supplier'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={closePdfSupplierSortModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
          Is order sheet ki medicines jin suppliers se tag hain, unki list
          neeche hai. Ek supplier chunein: uski medicines preview mein upar
          sort ho jaayengi, aur &ldquo;Print Supplier PDF&rdquo; se sirf usi ki
          list (naam + qty) print hogi.
        </p>

        <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {supplierRows.length ? (
            supplierRows.map((row) => {
              const active = row.id === pdfSortSupplierId;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => handleSelectSupplier(row.id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? 'border-[#0F766E] bg-[#F0FDFA]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0F766E]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate text-xs font-semibold text-[#0F172A]">
                    {active && (
                      <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                    )}
                    <span className="truncate">{row.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-[#0F766E] tabular-nums">
                    {row.count} item(s)
                  </span>
                </button>
              );
            })
          ) : (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] py-6 text-center text-xs text-[#64748B]">
              Is order mein koi medicine kisi supplier se tag nahi hai — pehle
              Order Sheet mein supplier tag karein.
            </div>
          )}
        </div>

        {unassignedCount > 0 && (
          <p className="mt-2 text-[11px] font-medium text-[#64748B]">
            {unassignedCount} medicine(s) mein abhi koi supplier tag nahi hai.
          </p>
        )}

        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            onClick={clearPdfSupplierSort}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Sort Hatayein
          </button>
          <button
            type="button"
            onClick={closePdfSupplierSortModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Band Karein
          </button>
        </div>
      </div>
    </div>
  );
};

export const SendSupplierModal: React.FC = () => {
  const {
    sendModalMode,
    closeSendModal,
    suppliers,
    addSupplier,
    deleteSupplier,
    selectSendSupplier,
  } = useApp();

  const [newName, setNewName] = useState('');
  const [newWa, setNewWa] = useState('');
  const [newEmail, setNewEmail] = useState('');

  if (!sendModalMode) return null;

  const relevant = suppliers.filter((s) =>
    sendModalMode === 'whatsapp' ? Boolean(s.whatsapp) : Boolean(s.email)
  );

  const handleAdd = () => {
    const added = addSupplier(newName, newWa, newEmail);
    if (added) {
      setNewName('');
      setNewWa('');
      setNewEmail('');
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSendModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              {sendModalMode === 'whatsapp' ? (
                <MessageCircle className="h-4 w-4" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                {sendModalMode === 'whatsapp'
                  ? 'Send Order via WhatsApp'
                  : 'Send Order via Email'}
              </h3>
              <p className="text-xs text-[#64748B]">
                Select or add supplier contact details
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeSendModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
          Pehle apna order PDF save/print kar lein — file manually attach karni
          hogi jab WhatsApp/Email khulega.
        </p>

        <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto pr-1">
          {relevant.length ? (
            relevant.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => selectSendSupplier(s.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-xs font-semibold text-[#0F172A] hover:text-[#0F766E]">
                    {s.name}
                  </div>
                  <div className="font-mono text-[11px] text-[#64748B]">
                    {sendModalMode === 'whatsapp' ? s.whatsapp : s.email}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => deleteSupplier(s.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] py-4 text-center text-xs text-[#64748B]">
              Koi saved supplier nahi hai — neeche add karein.
            </div>
          )}
        </div>

        <div className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Naya supplier add karein
          </div>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Supplier ka naam"
            className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={newWa}
              onChange={(e) => setNewWa(e.target.value)}
              placeholder="WhatsApp (91XXXXXXXXXX)"
              className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Email (optional)"
              className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#0F766E] bg-[#F0FDFA] px-3 py-2 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1]"
          >
            <Plus className="h-3.5 w-3.5" />
            Supplier Save Karein
          </button>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={closeSendModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Band Karein
          </button>
        </div>
      </div>
    </div>
  );
};

export const SendScopeModal: React.FC = () => {
  const {
    pendingSendSupplierId,
    items,
    doSendWithScope,
    cancelSendScope,
  } = useApp();

  if (!pendingSendSupplierId) return null;

  const taggedCount = items.filter(
    (it) => it.supplier === pendingSendSupplierId && it.checked && it.orderQty > 0
  ).length;
  const fullCount = items.filter((it) => it.checked && it.orderQty > 0).length;

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) cancelSendScope();
      }}
    >
      <div className="animate-modal-in w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <h3 className="text-lg font-bold text-[#0F172A]">Kya Bhejna Hai?</h3>
        <p className="mt-2 text-xs leading-relaxed text-[#475569]">
          Is supplier ke naam <strong className="text-[#0F172A]">{taggedCount}</strong>{' '}
          medicine(s) tag ki gayi hain. Kya sirf unhi ko bhejna hai, ya poora
          order ({fullCount} items)?
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={() => doSendWithScope('supplier')}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            Sirf Is Supplier Ki Dawaiyan
          </button>
          <button
            type="button"
            onClick={() => doSendWithScope('full')}
            className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D9488]"
          >
            Poora Order
          </button>
        </div>
      </div>
    </div>
  );
};
