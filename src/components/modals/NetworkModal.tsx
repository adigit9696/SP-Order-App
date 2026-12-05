import React, { useState } from 'react';
import { Copy, Laptop, Link2, RotateCcw, Wifi, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NetStatus } from '../../types/pharmacy';

const MODAL_STATUS_TEXT: Record<NetStatus, { text: string; dot: string }> = {
  idle: { text: 'Standalone — koi connection nahi', dot: 'bg-slate-400' },
  waiting: { text: 'Connecting…', dot: 'bg-amber-500 animate-pulse' },
  connected: {
    text: 'Connected — data sync ho raha hai',
    dot: 'bg-emerald-500',
  },
  disconnected: {
    text: 'Disconnected — dobara jodein',
    dot: 'bg-rose-500',
  },
};

export const NetworkModal: React.FC = () => {
  const {
    networkModalOpen,
    closeNetworkModal,
    netStatus,
    netHostCode,
    netHostHint,
    netStartHost,
    netStartJoin,
    netDisconnect,
    showToast,
  } = useApp();

  const [selectedRole, setSelectedRole] = useState<'host' | 'join' | null>(
    null
  );
  const [joinCodeInput, setJoinCodeInput] = useState('');

  if (!networkModalOpen) return null;

  const statusInfo = MODAL_STATUS_TEXT[netStatus];

  const handleCopyCode = async () => {
    if (!netHostCode) return;
    try {
      await navigator.clipboard.writeText(netHostCode);
      showToast('Code copy ho gaya');
    } catch {
      showToast('Code select karke copy karein');
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeNetworkModal();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              <Wifi className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight text-[#0F172A]">
                Network Settings
              </h3>
              <p className="text-xs text-[#64748B]">
                2 PCs real-time P2P sync (browser-only WebRTC)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeNetworkModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#475569]">
          2 PCs ko same WiFi par jodkar Order Sheet, Order History aur Activity
          Log real-time mein share karein — koi installation nahi chahiye.
        </p>

        {/* Live Status Bar */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
          <span className={`h-2.5 w-2.5 rounded-full ${statusInfo.dot}`} />
          <span className="flex-1 text-xs font-semibold text-[#0F172A]">
            {statusInfo.text}
          </span>
          <button
            type="button"
            onClick={() => {
              netDisconnect();
              setJoinCodeInput('');
              setSelectedRole(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        {/* Role Selector */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setSelectedRole('host')}
            className={`rounded-xl border p-3.5 text-left transition ${
              selectedRole === 'host'
                ? 'border-[#0F766E] bg-[#F0FDFA] ring-2 ring-[#0F766E]/20'
                : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
              <Laptop className="h-3.5 w-3.5 text-[#0F766E]" />
              Shop PC (Host)
            </div>
            <div className="mt-1 text-[11px] text-[#64748B]">
              Yahan se code banayein
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRole('join')}
            className={`rounded-xl border p-3.5 text-left transition ${
              selectedRole === 'join'
                ? 'border-[#0F766E] bg-[#F0FDFA] ring-2 ring-[#0F766E]/20'
                : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
              <Link2 className="h-3.5 w-3.5 text-[#0F766E]" />
              Owner PC (Join)
            </div>
            <div className="mt-1 text-[11px] text-[#64748B]">
              Shop PC ka 6-digit code enter karein
            </div>
          </button>
        </div>

        {/* Host Panel */}
        {selectedRole === 'host' && (
          <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-white p-4">
            {!netHostHint ? (
              <button
                type="button"
                onClick={netStartHost}
                className="w-full rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D9488]"
              >
                Session Shuru Karein — Code Banayein
              </button>
            ) : (
              <div className="space-y-2.5 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Ye code Owner PC par enter karein
                </div>
                <input
                  readOnly
                  value={netHostCode}
                  placeholder="……"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] py-2.5 text-center font-mono text-2xl font-bold tracking-[0.28em] text-[#0F766E] outline-none"
                />
                <div className="text-xs text-[#64748B]">{netHostHint}</div>
                {netHostCode && (
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                  >
                    <Copy className="h-3.5 w-3.5 text-[#0F766E]" />
                    Copy Code
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Join Panel */}
        {selectedRole === 'join' && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="text-center text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Shop PC ka 6-digit code yahan enter karein
            </div>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={6}
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-xl border border-[#CBD5E1] bg-white py-2.5 text-center font-mono text-2xl font-bold tracking-[0.28em] text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
            <button
              type="button"
              onClick={() => netStartJoin(joinCodeInput)}
              className="w-full rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D9488]"
            >
              Connect Karein
            </button>
          </div>
        )}

        <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] leading-relaxed text-[#64748B]">
          Session shuru karte hi ek 6-digit code milega — code banane/jodne ke
          liye brief internet chahiye, uske baad Order Sheet, Order History,
          Activity Log aur Carry Forward seedhe PC-se-PC sync hote hain. Stock
          Report/Purchase files har PC par alag upload karni hongi.
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={closeNetworkModal}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Band Karein
          </button>
        </div>
      </div>
    </div>
  );
};
