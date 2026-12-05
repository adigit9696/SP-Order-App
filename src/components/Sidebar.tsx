import React from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Filter,
  Package,
  Printer,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { PageNumber } from '../types/pharmacy';
import { BrandMark } from './BrandMark';

interface NavStep {
  id: PageNumber;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_STEPS: NavStep[] = [
  { id: 1, label: '1. File Upload', icon: Upload },
  { id: 2, label: '2. Stock Report', icon: Package },
  { id: 3, label: '3. Order Sheet', icon: ClipboardList },
  { id: 4, label: '4. PDF / Print', icon: Printer },
  { id: 5, label: '5. Purchase Tracker', icon: Truck },
  { id: 6, label: '6. Filter Orders', icon: Filter },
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

  const pendingNotReceived = purRows.filter(
    (r) => r.cls === 'row-pending'
  ).length;

  const navContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <BrandMark className="h-9 w-9 shrink-0 shadow-sm" />
          <div>
            <div className="text-[16px] font-bold tracking-tight text-[#0F766E]">
              Sarita Pharmacy
            </div>
            <div className="text-[11px] font-medium text-[#64748B]">
              Order &amp; Stock System
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3.5 py-5">
        <div className="mb-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Workflow Steps
        </div>
        <nav className="space-y-1.5" aria-label="Workflow navigation">
          {NAV_STEPS.map((step) => {
            const Icon = step.icon;
            const active = currentPage === step.id;
            const done = !active && completedPages.has(step.id);

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => goPage(step.id)}
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition-all duration-150 ${
                  active
                    ? 'bg-[#0F766E] font-semibold text-white shadow-sm shadow-[#0F766E]/20'
                    : 'font-medium text-slate-600 hover:bg-[#F0FDFA] hover:text-[#0F766E]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      active
                        ? 'text-teal-100'
                        : 'text-slate-400 group-hover:text-[#0F766E]'
                    }`}
                  />
                  <span>{step.label}</span>
                </span>

                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-200" />
                )}
                {!active && step.id === 3 && items.length > 0 && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 tabular-nums group-hover:bg-teal-100/80 group-hover:text-[#0F766E]">
                    {items.filter((i) => i.checked).length}
                  </span>
                )}
                {!active && step.id === 5 && pendingNotReceived > 0 && (
                  <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B91C1C] tabular-nums">
                    {pendingNotReceived}
                  </span>
                )}
                {done &&
                  !(step.id === 3 && items.length > 0) &&
                  !(step.id === 5 && pendingNotReceived > 0) && (
                    <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                  )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Store & Staff Identity Footer */}
      <div className="border-t border-slate-100 p-3.5">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
              Active Operator
            </span>
            <span className="font-mono text-[10px] font-medium text-slate-400">
              Est. 2024
            </span>
          </div>
          <div className="truncate text-sm font-semibold text-[#0F172A]">
            {staffName}
          </div>
          <div className="truncate text-[11px] text-[#64748B]">
            5/1/1 Madhokunj Katra, Prayagraj
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print fixed left-0 top-0 z-40 hidden h-full w-64 border-r border-[#E2E8F0] bg-white lg:block">
        {navContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#E2E8F0] bg-white shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
