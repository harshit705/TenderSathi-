"use client";

import React from "react";
import { 
  WifiOff, 
  Terminal, 
  RefreshCw, 
  AlertTriangle,
  Play,
  ArrowRight
} from "lucide-react";

interface ApiOfflineScreenProps {
  error: string;
  onRetry: () => void;
  retrying: boolean;
}

export default function ApiOfflineScreen({ error, onRetry, retrying }: ApiOfflineScreenProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-slate-950 font-sans min-h-screen text-center animate-in fade-in duration-300">
      
      {/* Radar pulse radar connection off */}
      <div className="relative mb-6">
        <div className="absolute inset-0 rounded-full bg-rose-500/10 animate-ping" style={{ animationDuration: '3s' }} />
        <div className="w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 flex items-center justify-center relative">
          <WifiOff className="w-8 h-8 text-rose-500" />
        </div>
      </div>

      {/* Title */}
      <div className="space-y-2 max-w-md">
        <h2 className="text-xl font-extrabold text-slate-800 dark:text-white tracking-tight">
          FastAPI Server Offline
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-500 leading-relaxed">
          The TenderSathi frontend could not connect to the local Python backend. The runtime mock fallbacks have been removed to preserve production integrity.
        </p>
      </div>

      {/* Error detail */}
      <div className="my-6 p-3.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[10px] font-mono text-rose-600 dark:text-rose-400 max-w-sm break-all">
        <AlertTriangle className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />
        {error || "TypeError: Failed to fetch"}
      </div>

      {/* Quick guide how to launch uvicorn */}
      <div className="p-6 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 text-left max-w-md space-y-4 shadow-sm mb-8">
        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
          <Terminal className="w-4 h-4 text-blue-500" />
          How to start backend server:
        </h4>
        
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-500">
          <div className="flex gap-2">
            <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">1</span>
            <p>
              Open a new terminal window in your workspace root: <code className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono text-[10px]">c:\Users\m40T\Desktop\TenderSathi</code>
            </p>
          </div>
          <div className="flex gap-2">
            <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">2</span>
            <p>
              Navigate to the backend project and start uvicorn:
              <pre className="mt-1.5 p-2.5 rounded bg-slate-950 text-slate-200 font-mono text-[9px] overflow-x-auto leading-normal">
cd TenderProject&#10;..\.venv\Scripts\uvicorn app:app --port 8000 --reload
              </pre>
            </p>
          </div>
        </div>
      </div>

      {/* Try again button */}
      <button
        onClick={onRetry}
        disabled={retrying}
        className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-blue-500/20 cursor-pointer"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${retrying ? "animate-spin" : ""}`} />
        <span>{retrying ? "Connecting..." : "Retry Connection"}</span>
      </button>

    </div>
  );
}
