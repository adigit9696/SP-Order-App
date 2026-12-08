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
  const { splashVisible, skipSplash, isUnlocked, unlockApp } = useApp();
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
      }, 120);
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
        }, 180);
      } else {
        setErrorMsg('Incorrect password. Please try again.');
        setPassword('');
        setShaking(true);
        window.setTimeout(() => setShaking(false), 450);
        inputRef.current?.focus();
      }
    } catch {
      setErrorMsg('Unable to verify password in this browser.');
    }
  };

  if (!splashVisible && isUnlocked) return null;

  if (splashVisible) {
    return (
      <div
        onClick={skipSplash}
        className="flex min-h-screen cursor-pointer flex-col items-center justify-center bg-[#0F766E] px-6 text-center text-white"
      >
        <div className="mx-auto flex max-w-md flex-col items-center">
          <div className="mb-6 flex h-28 w-28 items-center justify-center rounded-full border-2 border-[#CCFBF1] bg-white p-1.5 shadow-lg">
            <img
              src={storeLogoUrl}
              alt="Sarita Pharmacy logo"
              className="h-full w-full rounded-full object-contain"
            />
          </div>

          <span className="mb-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-[#CCFBF1]">
            Order Management
          </span>
          <h1 className="mb-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Sarita Pharmacy
          </h1>
          <div className="relative mb-5 h-[3px] w-44 overflow-hidden rounded-full bg-white/25">
            <div className="animate-progress-fill absolute inset-y-0 left-0 rounded-full bg-white" />
          </div>
          <p className="font-mono text-xs text-[#CCFBF1]">
            Prayagraj, Uttar Pradesh · Est. 2024
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-8 text-[#0F172A]">
      <div
        className={`w-full max-w-md transition-all duration-200 ${
          exiting ? '-translate-y-2 opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <div
          className={`w-full overflow-hidden rounded-2xl border bg-white text-[#0F172A] shadow-elevated transition-colors ${
            errorMsg
              ? 'border-[#E11D48] ring-4 ring-[#E11D48]/15'
              : 'border-[#E2E8F0]'
          } ${shaking ? 'animate-shake' : ''}`}
        >
          <div className="h-1.5 w-full bg-[#0F766E]" />
          <div className="p-7 sm:p-8">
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
                  <p className="mt-2 text-xs font-medium text-[#E11D48]">
                    {errorMsg}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0F766E] focus:ring-offset-2 active:scale-[0.99]"
              >
                <span>Unlock System</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
