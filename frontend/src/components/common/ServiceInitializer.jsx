import React, { useState, useEffect, useCallback } from 'react';
import { Shield, CheckCircle2, AlertTriangle, RefreshCw, Loader2 } from 'lucide-react';
import { wakeServices } from '../../services/serviceHealth';

export const ServiceInitializer = ({ children }) => {
  const [state, setState] = useState({
    status: 'checking', // 'checking' | 'ready' | 'timeout'
    message: 'Connecting to API services...',
    attempt: 0,
    elapsedSeconds: 0,
    backendUp: false,
    gatewayUp: false,
    lastBackendError: null,
    lastGatewayError: null,
  });

  const runInitialization = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      status: 'checking',
      message: 'Connecting to API services...',
    }));

    const result = await wakeServices({
      onProgress: (progress) => {
        setState(progress);
      },
    });

    if (result.ready) {
      setState((prev) => ({ ...prev, status: 'ready', backendUp: true, gatewayUp: true }));
    } else {
      setState((prev) => ({
        ...prev,
        status: 'timeout',
        backendUp: result.backendUp,
        gatewayUp: result.gatewayUp,
        lastBackendError: result.lastBackendError,
        lastGatewayError: result.lastGatewayError,
        elapsedSeconds: result.elapsedSeconds,
      }));
    }
  }, []);

  useEffect(() => {
    // Allow tests or quick bypasses via test env when needed, otherwise wake services normally
    runInitialization();
  }, [runInitialization]);

  if (state.status === 'ready') {
    return children;
  }

  const isFailed = state.status === 'timeout';

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="w-full max-w-md glass-card p-6 sm:p-8 bg-white dark:bg-slate-900/95 shadow-2xl space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 text-white shadow-xl shadow-brand-500/20 flex items-center justify-center mb-4">
            <Shield className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            API Rate Limiter
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isFailed
              ? 'Services took longer than expected to respond.'
              : state.message}
          </p>
        </div>

        {/* Service Status Checklist */}
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Backend Management API
            </span>
            {state.backendUp ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-500 font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Ready
              </span>
            ) : isFailed ? (
              <span className="inline-flex items-center gap-1.5 text-amber-500 font-semibold">
                <AlertTriangle className="w-4 h-4" /> Unreachable
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-brand-500 font-semibold">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Starting
              </span>
            )}
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Distributed API Gateway
            </span>
            {state.gatewayUp ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-500 font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Ready
              </span>
            ) : isFailed ? (
              <span className="inline-flex items-center gap-1.5 text-amber-500 font-semibold">
                <AlertTriangle className="w-4 h-4" /> Unreachable
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-brand-500 font-semibold">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Starting
              </span>
            )}
          </div>
        </div>

        {/* Helpful Free-Tier Cold Start Context */}
        {!isFailed ? (
          <div className="text-center space-y-2">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Free-tier cloud services sleep after inactivity and may take 30–90 seconds to wake up on the first visit.
            </p>
            {state.elapsedSeconds > 0 && (
              <p className="text-[11px] font-mono text-slate-500">
                Elapsed: {state.elapsedSeconds}s · Attempt {state.attempt}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-600 dark:text-amber-400 leading-relaxed">
              The backend or gateway service may still be booting after a free-tier sleep or restart. Check your network connection or retry below.
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={runInitialization}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Connection</span>
              </button>
              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, status: 'ready' }))}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
              >
                Continue Anyway
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
