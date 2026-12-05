import React from 'react';
import { Lock, Menu, Wifi } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { NetStatus, PageNumber } from '../types/pharmacy';

const PAGE_TITLES: Record<PageNumber, { title: string; subtitle: string }> = {
  1: {
    title: 'File Upload',
    subtitle: 'Import Marg ERP Stock & Sale Reports (.xls, .xlsx, .csv)',
  },
  2: {
    title: 'Stock Report',
    subtitle: 'Inventory health, closing stock velocity & low-stock alerts',
  },
  3: {
    title: 'Order Sheet',
    subtitle: 'Review reorder quantities, priority tags & supplier assignments',
  },
  4: {
    title: 'PDF & Print',
    subtitle: 'Preview, sort by supplier & export purchase orders',
  },
  5: {
    title: 'Purchase Tracker',
    subtitle: 'Reconcile distributor bills & track pending shortfalls',
  },
  6: {
    title: 'Filter Orders',
    subtitle: 'Extract & edit existing exports cleanly',
  },
};

const NET_BADGE_CONFIG: Record<
  NetStatus,
  { label: string; dotClass: string; pillClass: string }
> = {
  idle: {
    label: 'Standalone',
    dotClass: 'bg-slate-400',
    pillClass: 'border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50',
  },
  waiting: {
    label: 'Connecting…',
    dotClass: 'bg-amber-500 animate-pulse',
    pillClass: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
  },
  connected: {
    label: 'Synced',
    dotClass: 'bg-emerald-500',
    pillClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  },
  disconnected: {
    label: 'Disconnected',
    dotClass: 'bg-rose-500',
    pillClass: 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100',
  },
};

export const Topbar: React.FC = () => {
  const { currentPage, setMobileNavOpen, lockApp, netStatus, openNetworkModal } =
    useApp();
  const meta = PAGE_TITLES[currentPage];
  const netUi = NET_BADGE_CONFIG[netStatus];

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <header className="no-print sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 sm:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div>
          <h2 className="text-base font-bold leading-tight tracking-tight text-[#0F172A] sm:text-lg">
            {meta.title}
          </h2>
          <p className="hidden text-xs text-[#64748B] sm:block">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="relative flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={openNetworkModal}
          title="PC-to-PC Network Sync Settings"
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${netUi.pillClass}`}
        >
          <span className={`h-2 w-2 rounded-full ${netUi.dotClass}`} />
          <Wifi className="hidden h-3.5 w-3.5 sm:inline" />
          <span>{netUi.label}</span>
        </button>

        <span className="hidden rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-xs font-medium text-[#475569] tabular-nums md:inline-flex">
          {todayFormatted}
        </span>

        <button
          type="button"
          onClick={lockApp}
          title="Lock terminal"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#0F766E]"
        >
          <Lock className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Lock</span>
        </button>
      </div>
    </header>
  );
};
