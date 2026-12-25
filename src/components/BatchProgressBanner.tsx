import React from "react";
import {
  Layers,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileCode,
  Square,
  Sparkles,
} from "lucide-react";
import { BatchConversionProgress } from "../lib/batchConverter";

interface BatchProgressBannerProps {
  progress: BatchConversionProgress;
  onCancel?: () => void;
}

export function BatchProgressBanner({ progress, onCancel }: BatchProgressBannerProps) {
  if (!progress.isProcessing && !progress.hasErrors && progress.completedBatches === 0) {
    return null;
  }

  const {
    totalBatches,
    completedBatches,
    currentBatchNumber,
    currentBatchLabel,
    totalSourceFiles,
    convertedFilesCount,
    failedFilesCount,
    percent,
    statusText,
    isProcessing,
    hasErrors,
    elapsedSeconds,
  } = progress;

  const formatElapsed = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  return (
    <div
      id="batch-progress-banner"
      className="bg-[#0B0E17] border-b border-cyan-900/40 px-4 py-2.5 flex flex-col gap-2 shrink-0 shadow-md animate-fadeIn"
    >
      {/* Top row: Status message & metrics */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-md bg-cyan-950 border border-cyan-700/60 flex items-center justify-center shrink-0">
            {isProcessing ? (
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
            ) : hasErrors ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white truncate text-xs">
                {statusText}
              </span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 shrink-0">
                {percent}%
              </span>
            </div>

            {currentBatchLabel && isProcessing && (
              <span className="text-[11px] text-zinc-400 truncate font-mono">
                Current: <span className="text-zinc-200">{currentBatchLabel}</span>
              </span>
            )}
          </div>
        </div>

        {/* Right side stats & cancel button */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 font-mono text-[11px] text-zinc-400">
            <span className="flex items-center gap-1">
              <FileCode className="w-3 h-3 text-cyan-400" />
              <span>{convertedFilesCount}/{totalSourceFiles} files</span>
            </span>
            <span className="text-zinc-700">•</span>
            <span className="flex items-center gap-1">
              <Layers className="w-3 h-3 text-indigo-400" />
              <span>Batch {completedBatches}/{totalBatches}</span>
            </span>
            <span className="text-zinc-700">•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-400" />
              <span>{formatElapsed(elapsedSeconds)}</span>
            </span>
            {failedFilesCount > 0 && (
              <>
                <span className="text-zinc-700">•</span>
                <span className="text-amber-400 font-semibold">
                  {failedFilesCount} failed
                </span>
              </>
            )}
          </div>

          {isProcessing && onCancel && (
            <button
              onClick={onCancel}
              title="Stop remaining batches (already converted files are preserved)"
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 text-[11px] font-mono cursor-pointer transition-colors"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              <span>Stop</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-[#141826] rounded-full h-1.5 overflow-hidden border border-[#1E253A]">
        <div
          className={`h-full transition-all duration-300 ease-out ${
            hasErrors
              ? "bg-gradient-to-r from-cyan-500 via-amber-500 to-amber-400"
              : "bg-gradient-to-r from-blue-500 via-cyan-400 to-teal-400"
          }`}
          style={{ width: `${Math.min(100, Math.max(isProcessing ? 2 : 0, percent))}%` }}
        />
      </div>
    </div>
  );
}
