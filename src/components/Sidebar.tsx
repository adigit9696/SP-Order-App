import React from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Filter,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useSidebar } from '../context/SidebarContext';
import type { PageNumber } from '../types/pharmacy';
import { BrandMark } from './BrandMark';

interface NavStep {
  id: PageNumber;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_STEPS: NavStep[] = [
  { id: 1, label: '1. File Upload', shortLabel: 'File Upload', icon: Upload },
  { id: 2, label: '2. Stock Report', shortLabel: 'Stock Report', icon: Package },
  {
    id: 3,
    label: '3. Order Sheet',
    shortLabel: 'Order Sheet',
    icon: ClipboardList,
  },
  { id: 4, label: '4. PDF / Print', shortLabel: 'PDF / Print', icon: Printer },
  {
    id: 5,
    label: '5. Purchase Tracker',
    shortLabel: 'Purchase Tracker',
    icon: Truck,
  },
  { id: 6, label: '6. Filter Orders', shortLabel: 'Filter Orders', icon: Filter },
];

export const Sidebar: React.FC = () => {
  const {
    currentPage,
    goPage,
    completedPages,
    mobileNavOpen,
    setMobileNavOpen,
    items,
    purRows,
    staffName,
  } = useApp();
  const { sidebarCollapsed, toggleSidebarCollapsed } = useSidebar();

  const pendingNotReceived = purRows.filter(
    (r) => r.cls === 'row-pending'
  ).length;
  const checkedItemsCount = items.filter((i) => i.checked).length;

  const renderNavContent = (isMobileDrawer: boolean) => {
    const compact = sidebarCollapsed && !isMobileDrawer;

    return (
      <div className="flex h-full flex-col border-t-[3px] border-t-[#14B8A6] bg-[#0B4F4A] text-white">
        {/* Brand Header & Collapse/Expand Button */}
        <div
          className={`flex items-center border-b border-[#16655F] ${
            compact
              ? 'flex-col gap-2.5 px-2 py-3.5'
              : 'justify-between gap-2 px-4 py-3.5'
          }`}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <BrandMark className="h-9 w-9 shrink-0 shadow-sm ring-2 ring-[#5EEAD4]/40" />
            {!compact && (
              <div className="min-w-0">
                <div className="truncate text-[15px] font-bold tracking-tight text-white">
                  Sarita Pharmacy
                </div>
                <div className="truncate text-[11px] font-medium text-teal-200/90">
                  Order &amp; Stock System
                </div>
              </div>
            )}
          </div>

          {!isMobileDrawer ? (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`flex shrink-0 items-center justify-center rounded-lg border border-[#1E7A72] bg-[#0F5D57] text-teal-100 transition hover:bg-[#16766E] hover:text-white active:scale-95 ${
                compact ? 'h-8 w-10' : 'h-8 w-8'
              }`}
            >
              {compact ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="rounded-lg p-1.5 text-teal-200 hover:bg-[#136962] hover:text-white lg:hidden"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <div
          className={`flex-1 overflow-y-auto ${compact ? 'px-2 py-4' : 'px-3 py-5'}`}
        >
          {!compact && (
            <div className="mb-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-teal-200/75">
              Workflow Steps
            </div>
          )}
          <nav className="space-y-1.5" aria-label="Workflow navigation">
            {NAV_STEPS.map((step) => {
              const Icon = step.icon;
              const active = currentPage === step.id;
              const done = !active && completedPages.has(step.id);

              return (
                <button
                  key={step.id}
                  type="button"
                  title={compact ? step.label : undefined}
                  aria-label={step.label}
                  onClick={() => goPage(step.id)}
                  className={`group relative flex w-full items-center rounded-xl transition-all duration-150 active:scale-[0.98] ${
                    compact
                      ? 'justify-center px-2 py-2.5'
                      : 'justify-between px-3.5 py-2.5 text-left text-[13.5px]'
                  } ${
                    active
                      ? 'bg-white font-bold text-[#0B4F4A] shadow-sm'
                      : 'font-medium text-teal-50/90 hover:bg-[#136962] hover:text-white'
                  }`}
                >
                  <span
                    className={`flex items-center ${compact ? '' : 'gap-3'}`}
                  >
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        active
                          ? 'text-[#0F766E]'
                          : 'text-teal-200 group-hover:text-white'
                      }`}
                    />
                    {!compact && <span>{step.label}</span>}
                  </span>

                  {/* Expanded Mode Badges */}
                  {!compact && active && (
                    <span className="h-2 w-2 rounded-full bg-[#0F766E]" />
                  )}
                  {!compact &&
                    !active &&
                    step.id === 3 &&
                    items.length > 0 && (
                      <span className="rounded-full bg-[#136962] px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-100 tabular-nums group-hover:bg-[#198279]">
                        {checkedItemsCount}
                      </span>
                    )}
                  {!compact &&
                    !active &&
                    step.id === 5 &&
                    pendingNotReceived > 0 && (
                      <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B91C1C] tabular-nums">
                        {pendingNotReceived}
                      </span>
                    )}
                  {!compact &&
                    done &&
                    !(step.id === 3 && items.length > 0) &&
                    !(step.id === 5 && pendingNotReceived > 0) && (
                      <CheckCircle2 className="h-4 w-4 text-[#5EEAD4]" />
                    )}

                  {/* Collapsed Mode Compact Dot / Badge */}
                  {compact &&
                    step.id === 3 &&
                    items.length > 0 &&
                    checkedItemsCount > 0 && (
                      <span className="absolute right-1.5 top-1.5 rounded-full bg-[#14B8A6] px-1 font-mono text-[9px] font-bold leading-tight text-[#052E2B] tabular-nums">
                        {checkedItemsCount > 99 ? '99+' : checkedItemsCount}
                      </span>
                    )}
                  {compact && step.id === 5 && pendingNotReceived > 0 && (
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-[#F43F5E] px-1 font-mono text-[9px] font-bold leading-tight text-white tabular-nums">
                      {pendingNotReceived}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Store & Staff Identity Footer */}
        <div
          className={`border-t border-[#16655F] ${compact ? 'p-2' : 'p-3.5'}`}
        >
          {compact ? (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title={`Operator: ${staffName} — Click to expand sidebar`}
              aria-label="Expand sidebar"
              className="flex w-full flex-col items-center gap-1 rounded-xl border border-[#1E7A72] bg-[#083D39] px-1 py-2.5 text-teal-100 transition hover:bg-[#136962]"
            >
              <span className="h-2 w-2 rounded-full bg-[#34D399]" />
              <span className="max-w-[52px] truncate text-[10px] font-bold text-white">
                {staffName}
              </span>
            </button>
          ) : (
            <div className="rounded-xl border border-[#1E7A72] bg-[#083D39] p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5EEAD4]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                  Active Operator
                </span>
                <span className="font-mono text-[10px] font-medium text-teal-200/80">
                  Prayagraj
                </span>
              </div>
              <div className="truncate text-sm font-semibold text-white">
                {staffName}
              </div>
              <div className="truncate text-[11px] text-teal-200/80">
                5/1/1 Madhokunj Katra, Prayagraj
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Fixed Collapsible Sidebar */}
      <aside
        className={`no-print fixed left-0 top-0 z-40 hidden h-full border-r border-[#083B37] bg-[#0B4F4A] lg:block ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#083B37] bg-[#0B4F4A] shadow-2xl">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
