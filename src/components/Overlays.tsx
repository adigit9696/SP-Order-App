import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Check,
  FilePlus2,
  Loader2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AutoSaveBanner: React.FC = () => {
  const { pendingDraft, resumeDraft, discardDraft } = useApp();
  if (!pendingDraft) return null;

  const when = new Date(pendingDraft.savedAt).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="no-print border-b border-[#F1D48A] bg-[#FFF7E6] px-4 py-2.5 text-[#7A5A00] sm:px-8">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium sm:text-[13px]">
          <RotateCcw className="h-4 w-4 shrink-0 text-[#B45309]" />
          <span>
            Pichla order draft mila (
            <span className="font-mono font-semibold">{when}</span> ·{' '}
            <span className="font-mono font-semibold">
              {pendingDraft.items.length}
            </span>{' '}
            items) — kaam adhoora chhoot gaya tha.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resumeDraft}
            className="rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0D9488]"
          >
            Resume karein
          </button>
          <button
            type="button"
            onClick={discardDraft}
            className="rounded-lg border border-[#F1D48A] bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#7A5A00] transition hover:bg-white"
          >
            Discard
          </button>
        </div>
      </div>
    </div>
  );
};

export const FloatingOverlays: React.FC = () => {
  const { autoSaveBadge, toastMessage, currentPage } = useApp();
  const [showBackTop, setShowBackTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 280);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      {/* Auto-save indicator pill */}
      {currentPage === 3 && autoSaveBadge.visible && (
        <div
          className={`no-print fixed bottom-6 left-4 z-40 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-elevated transition-all lg:left-[280px] ${
            autoSaveBadge.saving
              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D]'
          }`}
        >
          {autoSaveBadge.saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          <span className="font-mono">{autoSaveBadge.text}</span>
        </div>
      )}

      {/* Back to top FAB */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Back to top"
        title="Back to top"
        className={`no-print fixed bottom-6 right-6 z-40 flex h-10 w-10 items-center justify-center rounded-full bg-[#0F766E] text-white shadow-elevated transition-all hover:bg-[#0D9488] active:scale-95 ${
          showBackTop
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <ArrowUp className="h-4 w-4" />
      </button>

      {/* Toast notification */}
      <div
        className={`no-print fixed bottom-6 right-20 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border-l-4 border-[#14B8A6] bg-[#0F172A] px-4 py-2.5 text-[13px] font-medium text-white shadow-elevated transition-all duration-300 ${
          toastMessage
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-8 opacity-0'
        }`}
      >
        <Check className="h-4 w-4 shrink-0 text-[#14B8A6]" />
        <span>{toastMessage}</span>
      </div>
    </>
  );
};

export const NewOrderModal: React.FC = () => {
  const {
    newOrderModalOpen,
    closeNewOrderModal,
    startBlankOrder,
    goPage,
    showToast,
  } = useApp();
  const [selectedOpt, setSelectedOpt] = useState<'blank' | 'upload'>('blank');

  if (!newOrderModalOpen) return null;

  const handleConfirm = () => {
    closeNewOrderModal();
    if (selectedOpt === 'blank') {
      startBlankOrder();
    } else {
      goPage(1);
      showToast('Nayi Marg ERP file upload karo');
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeNewOrderModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-7 shadow-elevated">
        <h3 className="text-xl font-bold tracking-tight text-[#0F172A]">
          New Order Sheet
        </h3>
        <p className="mt-1 text-xs text-[#64748B]">
          How would you like to create a new order?
        </p>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={() => setSelectedOpt('blank')}
            className={`flex w-full items-center gap-3.5 rounded-xl border p-4 text-left transition-all ${
              selectedOpt === 'blank'
                ? 'border-[#0F766E] bg-[#F0FDFA] ring-1 ring-[#0F766E]'
                : 'border-[#E2E8F0] bg-white hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                selectedOpt === 'blank'
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <FilePlus2 className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-[#0F172A]">
                Blank Order
              </div>
              <div className="text-xs text-[#64748B]">
                Start fresh and add medicines manually
              </div>
            </div>
            <div
              className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                selectedOpt === 'blank'
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-slate-300'
              }`}
            >
              {selectedOpt === 'blank' && <Check className="h-3 w-3" />}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedOpt('upload')}
            className={`flex w-full items-center gap-3.5 rounded-xl border p-4 text-left transition-all ${
              selectedOpt === 'upload'
                ? 'border-[#0F766E] bg-[#F0FDFA] ring-1 ring-[#0F766E]'
                : 'border-[#E2E8F0] bg-white hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                selectedOpt === 'upload'
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Upload className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-[#0F172A]">
                Upload New File
              </div>
              <div className="text-xs text-[#64748B]">
                Upload a new Marg ERP sales file
              </div>
            </div>
            <div
              className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                selectedOpt === 'upload'
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-slate-300'
              }`}
            >
              {selectedOpt === 'upload' && <Check className="h-3 w-3" />}
            </div>
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={closeNewOrderModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0D9488]"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
};

export const ConfirmModal: React.FC = () => {
  const { confirmDialog, setConfirmDialog } = useApp();
  if (!confirmDialog) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) setConfirmDialog(null);
      }}
    >
      <div className="animate-modal-in w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              confirmDialog.danger
                ? 'bg-[#FFF1F2] text-[#B91C1C]'
                : 'bg-[#F0FDFA] text-[#0F766E]'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#0F172A]">
              {confirmDialog.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              {confirmDialog.message}
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmDialog(null)}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmDialog.onConfirm}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition ${
              confirmDialog.danger
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[#0F766E] hover:bg-[#0D9488]'
            }`}
          >
            {confirmDialog.confirmLabel || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
};
