import React, { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  ExternalLink,
  FileText,
  KeyRound,
  Loader2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AISettingsModal: React.FC = () => {
  const {
    aiSettingsOpen,
    closeAISettingsModal,
    aiKeyValue,
    aiModelValue,
    saveAIConfig,
  } = useApp();

  const [keyInput, setKeyInput] = useState(aiKeyValue);
  const [modelInput, setModelInput] = useState(aiModelValue);

  useEffect(() => {
    if (aiSettingsOpen) {
      setKeyInput(aiKeyValue);
      setModelInput(aiModelValue);
    }
  }, [aiKeyValue, aiModelValue, aiSettingsOpen]);

  if (!aiSettingsOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAISettingsModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Photo Scan — Setup
              </h3>
              <p className="text-xs text-[#64748B]">
                Gemini Vision handwriting reader settings
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAISettingsModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#475569]">
          Ye feature aapke haath se mark ki hui printout ki photo padh kar Order
          Sheet ko automatically update karta hai. Iske liye ek free Google
          Gemini API key chahiye.
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Apni Gemini API Key yahan paste karein
            </label>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIza…"
              autoComplete="off"
              className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              AI Model naam
            </label>
            <input
              type="text"
              value={modelInput}
              onChange={(e) => setModelInput(e.target.value)}
              placeholder="gemini-3.6-flash"
              autoComplete="off"
              className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => saveAIConfig(keyInput, modelInput)}
            className="w-full rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D9488]"
          >
            Settings Save Karein
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] leading-relaxed text-[#64748B]">
          Free key banane ke liye{' '}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-[#0F766E] underline"
          >
            aistudio.google.com/apikey
            <ExternalLink className="h-2.5 w-2.5" />
          </a>{' '}
          par jaakar &ldquo;Create API Key&rdquo; dabayein. Key sirf isi
          browser mein save hoti hai aur photo seedhe Google Gemini API par jaati
          hai.
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={closeAISettingsModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Band Karein
          </button>
        </div>
      </div>
    </div>
  );
};

export const AILoadingModal: React.FC = () => {
  const { aiLoading } = useApp();
  if (!aiLoading) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="animate-modal-in w-72 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-8 text-center shadow-elevated">
        <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0F766E]" />
        <div className="mt-4 text-sm font-bold text-[#0F172A]">
          Photo analyze ho rahi hai…
        </div>
        <div className="mt-1 text-xs text-[#64748B]">
          Kuch second lag sakte hain
        </div>
      </div>
    </div>
  );
};

export const AIReviewModal: React.FC = () => {
  const {
    aiReviewOpen,
    aiPendingChanges,
    updateAIReviewQty,
    updateAIReviewAccept,
    applyAIChanges,
    closeAIReviewModal,
  } = useApp();

  if (!aiReviewOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAIReviewModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Photo Se Mile Changes
              </h3>
              <p className="text-xs text-[#64748B]">
                Review handwritten marks before applying to sheet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAIReviewModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
          Jo sahi lage unhe checked rehne dein, jo galat lage unhe uncheck kar
          dein ya quantity edit kar dein, phir neeche Apply karein.
        </p>

        <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
          {aiPendingChanges.map((c, i) => (
            <div
              key={`${c.idx}-${c.name}`}
              className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5"
            >
              <input
                type="checkbox"
                checked={c.accept}
                onChange={(e) => updateAIReviewAccept(i, e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    {c.name}
                  </span>
                  {c.uncertain && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      Confirm karein
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xs">
                  {c.crossed ? (
                    <span className="font-semibold text-[#B91C1C]">
                      Skip karein (cut ki gayi)
                    </span>
                  ) : (
                    <label className="inline-flex items-center gap-2 text-[#475569]">
                      <span>Order Qty:</span>
                      <input
                        type="number"
                        min={0}
                        value={c.qty ?? 0}
                        onChange={(e) =>
                          updateAIReviewQty(
                            i,
                            parseInt(e.target.value, 10) || 0
                          )
                        }
                        className="h-7 w-16 rounded-md border border-[#CBD5E1] bg-white px-2 text-center font-mono text-xs font-bold text-[#0F766E] tabular-nums focus:border-[#0F766E] focus:outline-none"
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={closeAIReviewModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={applyAIChanges}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D9488]"
          >
            <Check className="h-3.5 w-3.5" />
            Apply Selected Changes
          </button>
        </div>
      </div>
    </div>
  );
};

export const AIDuplicateModal: React.FC = () => {
  const { aiDuplicatePrompt, confirmDuplicatePhoto, cancelDuplicatePhoto } =
    useApp();

  if (!aiDuplicatePrompt) return null;

  return (
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="animate-modal-in w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <h3 className="text-base font-bold text-[#0F172A]">
          Ye Photo Pehle Bhi Scan Ho Chuki Hai
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-[#475569]">
          &ldquo;{aiDuplicatePrompt.label}&rdquo; jaisi hi photo lag rahi hai
          (pehle scan ki gayi thi). Kya aap ise dobara scan karna chahte hain?
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={cancelDuplicatePhoto}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel — Re-upload Na Karein
          </button>
          <button
            type="button"
            onClick={confirmDuplicatePhoto}
            className="rounded-lg bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0D9488]"
          >
            Haan, Dobara Scan Karein
          </button>
        </div>
      </div>
    </div>
  );
};

export const BillLoadingModal: React.FC = () => {
  const { billLoading } = useApp();
  if (!billLoading) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="animate-modal-in w-72 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-8 text-center shadow-elevated">
        <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0F766E]" />
        <div className="mt-4 text-sm font-bold text-[#0F172A]">
          Bill PDF padhi ja rahi hai…
        </div>
        <div className="mt-1 text-xs text-[#64748B]">
          Ye seedhe browser mein ho raha hai — koi internet nahi chahiye
        </div>
      </div>
    </div>
  );
};

export const BillReviewModal: React.FC = () => {
  const {
    billReviewOpen,
    billCandidates,
    billRedDotCount,
    toggleBillCandidateAccept,
    applyBillScanRemovals,
    closeBillReviewModal,
  } = useApp();

  if (!billReviewOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeBillReviewModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Bill Se Match Hui Medicines
              </h3>
              <p className="text-xs text-[#64748B]">
                Offline PDF verification with strength/dosage conflict guard
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeBillReviewModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
          Jo medicines bill mein clearly mil gayi (90%+ match, sahi power ke
          saath) wo pehle se checked hain. Jo checked rahengi wahi Order Sheet
          se hatengi.
        </p>

        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
          {billCandidates.length ? (
            billCandidates.map((c, i) => (
              <div
                key={`${c.name}-${i}`}
                className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5"
              >
                <input
                  type="checkbox"
                  checked={c.accept}
                  onChange={(e) =>
                    toggleBillCandidateAccept(i, e.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      {c.name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        c.score >= 90
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {c.score >= 90
                        ? `Match: ${c.score}%`
                        : `Confirm karein — ${c.score}%`}
                    </span>
                  </div>
                  <div className="mt-1 truncate font-mono text-[11px] text-[#64748B]">
                    Bill mein mila: &ldquo;{c.line.substring(0, 70)}&rdquo;
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] py-6 text-center text-xs text-[#64748B]">
              Koi clear match nahi mila — sirf red-dot cases hain (neeche
              dekhein).
            </div>
          )}
        </div>

        {billRedDotCount > 0 && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-rose-600 align-middle" />
            {billRedDotCount} medicine(s) pe red dot laga diya jaayega (naam
            milta hai par power/product alag lagta hai) — wo list mein rahengi,
            supplier se check kar lein.
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={closeBillReviewModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={applyBillScanRemovals}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D9488]"
          >
            <Check className="h-3.5 w-3.5" />
            Selected Ko Delivered Maanein
          </button>
        </div>
      </div>
    </div>
  );
};
