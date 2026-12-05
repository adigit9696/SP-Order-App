import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import storeLogoUrl from '../assets/sarita-logo.png';
import { useApp } from '../context/AppContext';
import {
  PW_HASH,
  markSessionAuthenticated,
  sha256Hex,
} from '../utils/storage';

export const SplashLockGate: React.FC = () => {
  const { splashVisible, isUnlocked, unlockApp } = useApp();
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [shaking, setShaking] = useState(false);
  const [exiting, setExiting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!splashVisible && !isUnlocked) {
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 180);
      return () => window.clearTimeout(t);
    }
  }, [splashVisible, isUnlocked]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = password.trim();
    if (!val) {
      inputRef.current?.focus();
      return;
    }

    try {
      const hash = await sha256Hex(val);
      if (hash === PW_HASH) {
        markSessionAuthenticated();
        setErrorMsg('');
        setPassword('');
        setExiting(true);
        window.setTimeout(() => {
          setExiting(false);
          unlockApp();
        }, 280);
      } else {
        setErrorMsg('Incorrect password. Please try again.');
        setPassword('');
        setShaking(true);
        window.setTimeout(() => setShaking(false), 450);
        inputRef.current?.focus();
      }
    } catch {
      setErrorMsg('Secure hashing unavailable in this browser context.');
    }
  };

  if (!splashVisible && isUnlocked) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#042F2E] text-white">
      {/* Deep teal gradient & subtle dot matrix */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#042F2E] via-[#074440] to-[#0F766E] opacity-95" />
      <div
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage: 'radial-gradient(#80d5cb 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      />

      {splashVisible ? (
        <div className="relative z-10 mx-auto flex max-w-md flex-col items-center px-6 text-center">
          <div className="relative mb-8 flex h-44 w-44 items-center justify-center">
            <div className="animate-float-glow pointer-events-none absolute h-28 w-28 rounded-full bg-[#9cf2e8]/20 blur-2xl" />
            <div className="animate-pulse-ring pointer-events-none absolute inset-4 rounded-full border border-[#80d5cb]/40" />
            <div className="animate-pulse-ring-delayed pointer-events-none absolute inset-0 rounded-full border border-[#80d5cb]/25" />
            <div className="pointer-events-none absolute -inset-4 rounded-full border border-[#80d5cb]/10" />
            <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 border-[#80d5cb]/75 bg-white p-1.5 shadow-2xl">
              <img
                src={storeLogoUrl}
                alt="Sarita Pharmacy logo"
                className="h-full w-full rounded-full object-contain"
              />
            </div>
          </div>

          <span className="mb-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-[#80d5cb]">
            Order Management
          </span>
          <h1 className="mb-5 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Sarita Pharmacy
          </h1>
          <div className="relative mb-6 h-[3px] w-44 overflow-hidden rounded-full bg-white/15">
            <div className="animate-progress-fill absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#80d5cb] to-white" />
          </div>
          <p className="font-mono text-xs text-[#9cf2e8]/80">
            Prayagraj, Uttar Pradesh · Est. 2024
          </p>
        </div>
      ) : (
        <div
          className={`relative z-10 w-full max-w-md px-4 transition-all duration-300 ${
            exiting ? '-translate-y-4 opacity-0' : 'translate-y-0 opacity-100'
          }`}
        >
          <div
            className={`w-full rounded-2xl border bg-white p-8 text-[#0F172A] shadow-2xl transition-colors ${
              errorMsg
                ? 'border-[#E11D48] ring-4 ring-[#E11D48]/15'
                : 'border-slate-200/80'
            } ${shaking ? 'animate-shake' : ''}`}
          >
            <div className="mb-6 flex items-center gap-3.5">
              {errorMsg ? (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]">
                  <ShieldAlert className="h-5 w-5" />
                </div>
              ) : (
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[#E2E8F0] bg-white p-0.5 shadow-sm">
                  <img
                    src={storeLogoUrl}
                    alt="Sarita Pharmacy"
                    className="h-full w-full rounded-full object-contain"
                  />
                </div>
              )}
              <div>
                <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
                  {errorMsg ? 'Authentication Failed' : 'Welcome Back'}
                </h2>
                <p className="text-xs text-[#64748B]">
                  Sarita Pharmacy · Secure Counter Access
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="lock-pw"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    ref={inputRef}
                    id="lock-pw"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Enter access password"
                    autoComplete="current-password"
                    className={`w-full rounded-lg border bg-[#F8FAFC] py-2.5 pl-3.5 pr-11 font-mono text-sm tracking-[0.2em] text-[#0F172A] transition placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
                      errorMsg
                        ? 'border-[#E11D48] focus:border-[#E11D48] focus:ring-[#E11D48]/20'
                        : 'border-[#E2E8F0] focus:border-[#0F766E] focus:ring-[#0F766E]/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700"
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errorMsg && (
                  <p className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                    {errorMsg}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0D9488] active:scale-[0.99]"
              >
                <span>Unlock Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 font-mono text-[11px] text-slate-400">
              <span>Madhokunj Katra, Prayagraj</span>
              <span>8h Session</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
