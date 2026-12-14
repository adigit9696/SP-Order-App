import React from 'react';
import {
  Check,
  Loader2,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Wifi,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useSidebar } from '../context/SidebarContext';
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
  const {
    currentPage,
    setMobileNavOpen,
    autoSaveBadge,
    lockApp,
    netStatus,
    openNetworkModal,
  } = useApp();
  const { sidebarCollapsed, toggleSidebarCollapsed } = useSidebar();
  const meta = PAGE_TITLES[currentPage];
  const netUi = NET_BADGE_CONFIG[netStatus];

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <header className="no-print sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-[#B6DCD1] border-t-[3px] border-t-[#0F766E] bg-[#F4FBF8] px-4 transition-colors sm:px-7">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#B6DCD1] bg-white text-[#0F766E] shadow-sm hover:bg-[#ECFDF5] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden h-9 w-9 items-center justify-center rounded-lg border border-[#B6DCD1] bg-white text-[#0F766E] shadow-sm transition hover:bg-[#ECFDF5] active:scale-95 lg:inline-flex"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>

        <div>
          <h2 className="text-base font-bold leading-tight tracking-tight text-[#0F172A] sm:text-lg">
            {meta.title}
          </h2>
          <p className="hidden text-xs font-medium text-[#3B6B63] sm:block">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="relative flex items-center gap-2 sm:gap-2.5">
        {currentPage === 3 && autoSaveBadge.visible && (
          <div
            role="status"
            aria-live="polite"
            className={`animate-fade-slide-in inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold shadow-sm ${
              autoSaveBadge.saving
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                : 'border-[#6EE7B7] bg-[#ECFDF5] text-[#0F766E]'
            }`}
          >
            {autoSaveBadge.saving ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Check className="h-3 w-3" />
            )}
            <span className="font-mono tabular-nums">{autoSaveBadge.text}</span>
          </div>
        )}

        <button
          type="button"
          onClick={openNetworkModal}
          title="PC-to-PC Network Sync Settings"
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-sm transition active:scale-[0.98] ${netUi.pillClass}`}
        >
          <span className={`h-2 w-2 rounded-full ${netUi.dotClass}`} />
          <Wifi className="hidden h-3.5 w-3.5 sm:inline" />
          <span>{netUi.label}</span>
        </button>

        <span className="hidden rounded-full border border-[#B6DCD1] bg-white px-3 py-1 font-mono text-xs font-semibold text-[#0F766E] tabular-nums md:inline-flex">
          {todayFormatted}
        </span>

        <button
          type="button"
          onClick={lockApp}
          title="Lock terminal"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#B6DCD1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] shadow-sm transition hover:bg-[#ECFDF5] active:scale-[0.98]"
        >
          <Lock className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Lock</span>
        </button>
      </div>
    </header>
  );
};
