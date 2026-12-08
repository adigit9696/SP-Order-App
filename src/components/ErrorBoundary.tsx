import React from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import storeLogoUrl from '../assets/sarita-logo.png';
import { clearAutoSavedDraftStorage } from '../utils/storage';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4 text-[#0F172A]">
        <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-7 shadow-elevated">
          <div className="flex items-center gap-3">
            <img
              src={storeLogoUrl}
              alt="Sarita Pharmacy"
              className="h-11 w-11 shrink-0 rounded-full border border-[#E2E8F0] bg-white p-0.5 object-contain"
            />
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                App Recovery Mode
              </h2>
              <p className="text-xs text-[#64748B]">
                Sarita Pharmacy · Order Management
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3 text-xs text-[#B91C1C]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-semibold">
                Screen load hone mein dikkat aayi
              </div>
              <div className="mt-1 break-all font-mono text-[11px] opacity-90">
                {this.state.message}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D9488]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload App
            </button>
            <button
              type="button"
              onClick={() => {
                clearAutoSavedDraftStorage();
                window.location.reload();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Draft &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
