import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, X } from 'lucide-react';
import { MEDICINE_DATABASE } from '../data/medicines';
import { useApp } from '../context/AppContext';
import type { Priority } from '../types/pharmacy';

export const AddMedicinePanel: React.FC = () => {
  const { addManualMedicine, showToast } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedName, setSelectedName] = useState('');
  const [qty, setQty] = useState(1);
  const [pri, setPri] = useState<Priority>('M');
  const [dropOpen, setDropOpen] = useState(false);
  const [hiIdx, setHiIdx] = useState(-1);

  const panelRootRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (q.length < 2) return [];
    const starts: string[] = [];
    const contains: string[] = [];
    for (let i = 0; i < MEDICINE_DATABASE.length; i++) {
      const m = MEDICINE_DATABASE[i];
      const u = m.toUpperCase();
      if (u.startsWith(q)) starts.push(m);
      else if (u.includes(q)) contains.push(m);
    }
    return starts.concat(contains).slice(0, 14);
  }, [query]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setDropOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      panelRootRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'end',
      });
      nameRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open || !dropOpen || query.trim().length < 2) return;
    const t = window.setTimeout(() => {
      const dd = dropdownRef.current;
      if (!dd) return;
      const rect = dd.getBoundingClientRect();
      const overlapBottom = rect.bottom - (window.innerHeight - 20);
      if (overlapBottom > 0) {
        window.scrollBy({ top: overlapBottom, behavior: 'smooth' });
      }
    }, 40);
    return () => window.clearTimeout(t);
  }, [open, dropOpen, query, suggestions.length]);

  const pickSuggestion = (med: string) => {
    setSelectedName(med);
    setQuery(med);
    setDropOpen(false);
    setHiIdx(-1);
    window.setTimeout(() => {
      qtyRef.current?.focus();
      qtyRef.current?.select();
    }, 40);
  };

  const handleAdd = () => {
    const finalName = (selectedName || query).trim();
    if (!finalName || finalName.length < 2) {
      showToast('Medicine naam daalo!');
      nameRef.current?.focus();
      return;
    }
    addManualMedicine(finalName, qty, pri);
    setQuery('');
    setSelectedName('');
    setQty(1);
    setPri('M');
    setDropOpen(false);
    setHiIdx(-1);
  };

  const highlightMatch = (text: string) => {
    const q = query.trim();
    if (q.length < 2) return text;
    const escaped = q.replace(/[.\-+*?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, idx) =>
      regex.test(part) ? (
        <mark
          key={idx}
          className="bg-transparent font-bold text-[#0F766E]"
        >
          {part}
        </mark>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );
  };

  return (
    <div ref={panelRootRef}>
      <div className="rounded-xl border border-[#CBE7DF] border-t-[3px] border-t-[#0F766E] bg-white shadow-card">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`flex w-full items-center justify-between px-4 py-3 text-left transition ${
            open
              ? 'rounded-t-[9px] border-b border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
              : 'rounded-[9px] text-[#0F172A] hover:bg-[#F0FDFA]/60'
          }`}
        >
          <span className="flex items-center gap-2 text-[13px] font-semibold">
            <Plus className="h-4 w-4 text-[#0F766E]" />
            Add Medicine Not in List
            <span className="hidden font-mono text-[11px] font-normal text-[#64748B] sm:inline">
              ({MEDICINE_DATABASE.length.toLocaleString('en-IN')} items catalog)
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <div className="rounded-b-[9px] bg-[#F0FDFA]/50 p-4 sm:p-5">
            <div className="flex flex-wrap items-end gap-3">
              <div ref={wrapRef} className="relative min-w-[240px] flex-1">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Medicine Name
                </label>
                <div className="relative">
                  <input
                    ref={nameRef}
                    type="text"
                    value={query}
                    autoComplete="off"
                    placeholder="e.g. CROCIN, MEFTAL, DOLO…"
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSelectedName('');
                      setHiIdx(-1);
                      setDropOpen(e.target.value.trim().length >= 2);
                    }}
                    onFocus={() => {
                      if (query.trim().length >= 2) setDropOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setHiIdx((i) => Math.min(i + 1, suggestions.length - 1));
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setHiIdx((i) => Math.max(i - 1, 0));
                      } else if (e.key === 'Enter') {
                        e.preventDefault();
                        if (hiIdx >= 0 && suggestions[hiIdx]) {
                          pickSuggestion(suggestions[hiIdx]);
                        } else {
                          setDropOpen(false);
                          qtyRef.current?.focus();
                          qtyRef.current?.select();
                        }
                      } else if (e.key === 'Escape') {
                        setDropOpen(false);
                      }
                    }}
                    className="w-full rounded-lg border border-[#99F6E4] bg-white py-2 pl-3.5 pr-8 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setSelectedName('');
                        setDropOpen(false);
                        setHiIdx(-1);
                        nameRef.current?.focus();
                      }}
                      aria-label="Clear medicine search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {dropOpen && query.trim().length >= 2 && (
                  <div
                    ref={dropdownRef}
                    className="animate-fade-slide-in absolute left-0 right-0 top-full z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-[#0F766E]/45 bg-white shadow-elevated"
                  >
                    {suggestions.length === 0 ? (
                      <div className="px-3.5 py-2.5 text-xs italic text-slate-400">
                        Nahi mila — naam likh ke manually add karein
                      </div>
                    ) : (
                      suggestions.map((med, i) => (
                        <button
                          key={med}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            pickSuggestion(med);
                          }}
                          onMouseEnter={() => setHiIdx(i)}
                          className={`block w-full whitespace-normal break-words border-b border-slate-100 px-3.5 py-2.5 text-left text-[13px] leading-snug transition-colors last:border-none ${
                            hiIdx === i
                              ? 'bg-[#ECFDF5] pl-4 font-semibold text-[#0F172A]'
                              : 'text-slate-700 hover:bg-[#F0FDFA]'
                          }`}
                        >
                          {highlightMatch(med)}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Qty (Strips)
                </label>
                <input
                  ref={qtyRef}
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) =>
                    setQty(Math.max(1, parseInt(e.target.value, 10) || 1))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAdd();
                    }
                  }}
                  className="w-24 rounded-lg border border-[#99F6E4] bg-white px-3 py-2 text-center font-mono text-sm font-bold text-[#0F766E] tabular-nums focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Priority
                </label>
                <select
                  value={pri}
                  onChange={(e) => setPri(e.target.value as Priority)}
                  className="rounded-lg border border-[#99F6E4] bg-white py-2 pl-3 pr-8 text-sm font-medium text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                >
                  <option value="I">Important</option>
                  <option value="M">Medium</option>
                  <option value="R">Regular</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="inline-flex h-[38px] items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0D9488] active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" />
                Add to Order
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom scroll space while adding / searching suggestions so full dropdown stays visible */}
      {open && (
        <div
          aria-hidden="true"
          className={dropOpen && query.trim().length >= 2 ? 'h-64' : 'h-16'}
        />
      )}
    </div>
  );
};
