import React, { useState, useMemo } from "react";
import {
  Download,
  CheckCircle2,
  AlertTriangle,
  X,
  FileCode,
  Layers,
  FolderTree,
  Search,
  RotateCcw,
  Sparkles,
  Archive,
  Info,
} from "lucide-react";
import { ProjectFile } from "../types";
import { FailedFileInfo, FileBatch } from "../lib/batchConverter";

interface BatchConversionSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalSourceFiles: number;
  convertedFilesCount: number;
  failedFiles: FailedFileInfo[];
  finalZipFiles: ProjectFile[];
  targetLanguage: string;
  targetFrontend: string;
  targetBackend: string;
  duration?: number;
  batches?: FileBatch[];
  onDownloadZip: () => void;
  onRetryFailedBatches?: () => void;
  isRetrying?: boolean;
}

export function BatchConversionSummaryModal({
  isOpen,
  onClose,
  totalSourceFiles,
  convertedFilesCount,
  failedFiles,
  finalZipFiles,
  targetLanguage,
  targetFrontend,
  targetBackend,
  duration,
  batches,
  onDownloadZip,
  onRetryFailedBatches,
  isRetrying = false,
}: BatchConversionSummaryModalProps) {
  const [activeTab, setActiveTab] = useState<"summary" | "files" | "failed">("summary");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const hasFailedFiles = failedFiles.length > 0;
  const is100Percent = !hasFailedFiles && convertedFilesCount >= totalSourceFiles && totalSourceFiles > 0;

  // Filtered files list for preview
  const filteredZipFiles = useMemo(() => {
    if (!searchQuery.trim()) return finalZipFiles;
    const q = searchQuery.toLowerCase();
    return finalZipFiles.filter((f) => f.path.toLowerCase().includes(q));
  }, [finalZipFiles, searchQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-[#0D101A] border border-[#20273D] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#1C2236] flex items-center justify-between bg-[#111524]">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                is100Percent
                  ? "bg-emerald-950/80 border border-emerald-600/60 text-emerald-400"
                  : hasFailedFiles
                  ? "bg-amber-950/80 border border-amber-600/60 text-amber-400"
                  : "bg-cyan-950/80 border border-cyan-600/60 text-cyan-400"
              }`}
            >
              {is100Percent ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : hasFailedFiles ? (
                <AlertTriangle className="w-5 h-5 text-amber-400" />
              ) : (
                <Archive className="w-5 h-5 text-cyan-400" />
              )}
            </div>

            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Conversion Complete &amp; ZIP Summary
                {is100Percent && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/60">
                    100% Converted
                  </span>
                )}
                {hasFailedFiles && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-700/60">
                    {failedFiles.length} Incomplete
                  </span>
                )}
              </h2>
              <p className="text-xs text-zinc-400">
                Review files included in the single combined project ZIP before downloading
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1C2236] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 pt-3 border-b border-[#1C2236] flex items-center gap-4 bg-[#0F121F]">
          <button
            onClick={() => setActiveTab("summary")}
            className={`pb-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === "summary"
                ? "border-cyan-400 text-cyan-300"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Overview &amp; Metrics
          </button>
          <button
            onClick={() => setActiveTab("files")}
            className={`pb-2 text-xs font-medium border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === "files"
                ? "border-cyan-400 text-cyan-300"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <span>ZIP File Contents</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#1A2035] text-zinc-300">
              {finalZipFiles.length}
            </span>
          </button>
          {hasFailedFiles && (
            <button
              onClick={() => setActiveTab("failed")}
              className={`pb-2 text-xs font-medium border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === "failed"
                  ? "border-amber-400 text-amber-300"
                  : "border-transparent text-amber-400/70 hover:text-amber-300"
              }`}
            >
              <span>Failed / Skipped Files</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-amber-950 text-amber-300 border border-amber-800">
                {failedFiles.length}
              </span>
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-4 text-xs">
          {activeTab === "summary" && (
            <div className="flex flex-col gap-4">
              {/* Status Alert */}
              {hasFailedFiles ? (
                <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-700/60 text-amber-200 flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-amber-300 text-xs">
                      Some batches could not be converted after retry attempts.
                    </p>
                    <p className="text-[11px] text-zinc-300 mt-1">
                      {failedFiles.length} file(s) failed or timed out. You can retry just the failed batches now, or choose to download the partial project ZIP.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-700/50 text-emerald-200 flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-emerald-300 text-xs">
                      All batches completed successfully!
                    </p>
                    <p className="text-[11px] text-zinc-300 mt-1">
                      {convertedFilesCount} of {totalSourceFiles} source files converted. Scaffolding and relative directory paths have been reconciled into a single project.
                    </p>
                  </div>
                </div>
              )}

              {/* 3 Metric Cards: Targeted, Converted, Final ZIP */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[#121626] border border-[#20273F]">
                  <span className="text-[11px] text-zinc-400 block font-medium">Source Files Targeted</span>
                  <span className="text-xl font-bold text-white font-mono mt-1 block">
                    {totalSourceFiles.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-zinc-500 font-mono">Input repository</span>
                </div>

                <div className="p-3 rounded-xl bg-[#121626] border border-[#20273F]">
                  <span className="text-[11px] text-zinc-400 block font-medium">Files Converted</span>
                  <span className="text-xl font-bold text-cyan-400 font-mono mt-1 block">
                    {convertedFilesCount.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-zinc-500 font-mono">
                    {totalSourceFiles > 0 ? Math.round((convertedFilesCount / totalSourceFiles) * 100) : 0}% success
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#121626] border border-[#20273F]">
                  <span className="text-[11px] text-zinc-400 block font-medium">Included in Final ZIP</span>
                  <span className="text-xl font-bold text-emerald-400 font-mono mt-1 block">
                    {finalZipFiles.length.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-zinc-500 font-mono">With project scaffolds</span>
                </div>
              </div>

              {/* Target Specifications Breakdown */}
              <div className="p-3.5 rounded-xl bg-[#101422] border border-[#1C2338] flex flex-col gap-2">
                <span className="text-[11px] font-semibold text-zinc-300 uppercase tracking-wider font-mono">
                  Target Stack Specifications
                </span>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="flex items-center justify-between p-2 rounded-lg bg-[#14192B] border border-[#202842]">
                    <span className="text-zinc-400">Target Language:</span>
                    <span className="font-semibold text-white font-mono uppercase">{targetLanguage}</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-[#14192B] border border-[#202842]">
                    <span className="text-zinc-400">Total Batches:</span>
                    <span className="font-semibold text-indigo-300 font-mono">
                      {batches ? batches.length : "Batch Pipeline"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-[#14192B] border border-[#202842]">
                    <span className="text-zinc-400">Target Frontend:</span>
                    <span className="font-medium text-cyan-300 truncate max-w-[180px]">{targetFrontend}</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-[#14192B] border border-[#202842]">
                    <span className="text-zinc-400">Target Backend:</span>
                    <span className="font-medium text-emerald-300 truncate max-w-[180px]">{targetBackend}</span>
                  </div>
                </div>
              </div>

              {/* Notice regarding single combined output */}
              <div className="p-3 rounded-lg bg-[#0F121C] border border-[#1E2538] flex items-center gap-2 text-zinc-400 text-[11px]">
                <Info className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>
                  All batch results have been assembled into one single, production-grade project archive preserving directory structure.
                </span>
              </div>
            </div>
          )}

          {activeTab === "files" && (
            <div className="flex flex-col gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter files by path or extension..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#111524] border border-[#202842] text-white text-xs focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>

              <div className="border border-[#1E253A] rounded-xl overflow-hidden max-h-72 overflow-y-auto divide-y divide-[#171C2E]">
                {filteredZipFiles.length === 0 ? (
                  <div className="p-6 text-center text-zinc-500 font-mono">No matching files found.</div>
                ) : (
                  filteredZipFiles.map((file, idx) => (
                    <div key={idx} className="p-2.5 flex items-center justify-between hover:bg-[#14192A] transition-colors">
                      <div className="flex items-center gap-2 min-w-0 font-mono text-[11px]">
                        <FileCode className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="text-zinc-300 truncate">{file.path}</span>
                      </div>
                      <span className="text-[10px] text-zinc-500 font-mono shrink-0 ml-2">
                        {file.content ? `${Math.round(file.content.length / 1024 * 10) / 10} KB` : "0 KB"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "failed" && hasFailedFiles && (
            <div className="flex flex-col gap-3">
              <p className="text-zinc-400 text-xs">
                The following source files could not be converted during the batch pipeline:
              </p>

              <div className="border border-amber-900/50 rounded-xl overflow-hidden max-h-72 overflow-y-auto divide-y divide-amber-950/40">
                {failedFiles.map((fail, idx) => (
                  <div key={idx} className="p-2.5 flex flex-col gap-1 bg-[#140F12]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-zinc-200 text-[11px] font-semibold truncate">
                        {fail.path}
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 border border-amber-800 shrink-0">
                        Batch {fail.batchNumber}
                      </span>
                    </div>
                    <span className="text-[10px] text-amber-400/90 font-mono">
                      Reason: {fail.reason}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#1C2236] flex items-center justify-between bg-[#111524]">
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-medium cursor-pointer transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {hasFailedFiles && onRetryFailedBatches && (
              <button
                onClick={onRetryFailedBatches}
                disabled={isRetrying}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/80 hover:bg-amber-900 text-amber-300 border border-amber-700/60 text-xs font-medium cursor-pointer transition-all active:scale-95 disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isRetrying ? "animate-spin" : ""}`} />
                <span>Retry Failed Batches ({failedFiles.length})</span>
              </button>
            )}

            <button
              id="confirm-download-final-zip-btn"
              onClick={() => {
                onDownloadZip();
                onClose();
              }}
              disabled={finalZipFiles.length === 0}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-semibold shadow-lg shadow-emerald-950/50 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                Download Full ZIP ({finalZipFiles.length} files)
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
