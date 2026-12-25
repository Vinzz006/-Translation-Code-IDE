import React, { useState, useMemo } from "react";
import {
  FolderTree,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Search,
  ChevronDown,
  ChevronRight,
  Filter,
  Sliders,
  X,
  FileCode,
  FileText,
  Info,
  Layers,
  ArrowRight,
} from "lucide-react";
import {
  FolderScanAuditReport,
  FILE_CAP_OPTIONS,
  formatAuditReportAsMarkdown,
  DropReason,
} from "../lib/scanAudit";
import { FileCategory } from "../lib/fileClassification";

interface FolderScanAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: FolderScanAuditReport | null;
  fileCap: number;
  onUpdateFileCap?: (newCap: number) => void;
  onToggleIncludePath?: (path: string, include: boolean) => void;
  onIncludeGroup?: (paths: string[]) => void;
  checkedPaths?: Set<string>;
}

export function FolderScanAuditModal({
  isOpen,
  onClose,
  report,
  fileCap,
  onUpdateFileCap,
  onToggleIncludePath,
  onIncludeGroup,
  checkedPaths,
}: FolderScanAuditModalProps) {
  const [activeTab, setActiveTab] = useState<"dropped" | "unchecked" | "all">("dropped");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDropReason, setSelectedDropReason] = useState<string>("all");
  const [expandedDropGroups, setExpandedDropGroups] = useState<Set<string>>(new Set(["all_initial"]));
  const [expandedUncheckedGroups, setExpandedUncheckedGroups] = useState<Set<string>>(new Set(["all_initial"]));
  const [copied, setCopied] = useState(false);

  // Initialize all groups expanded on report change
  React.useEffect(() => {
    if (report) {
      const dropReasons = new Set(report.droppedSummary.map((s) => s.reason));
      setExpandedDropGroups(dropReasons);
      const uncheckCats = new Set(report.uncheckedSummary.map((s) => s.category));
      setExpandedUncheckedGroups(uncheckCats);
    }
  }, [report?.timestamp]);

  if (!isOpen || !report) return null;

  const toggleDropGroup = (reason: string) => {
    setExpandedDropGroups((prev) => {
      const next = new Set(prev);
      if (next.has(reason)) next.delete(reason);
      else next.add(reason);
      return next;
    });
  };

  const toggleUncheckGroup = (cat: string) => {
    setExpandedUncheckedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const handleCopyReport = () => {
    const md = formatAuditReportAsMarkdown(report);
    navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Filtered Dropped Files
  const filteredDroppedGroups = report.droppedSummary
    .filter((g) => selectedDropReason === "all" || g.reason === selectedDropReason)
    .map((g) => {
      if (!searchQuery.trim()) return g;
      const q = searchQuery.toLowerCase();
      const matching = g.files.filter((f) => f.toLowerCase().includes(q));
      return { ...g, files: matching, count: matching.length };
    })
    .filter((g) => g.count > 0);

  // Filtered Unchecked Files
  const filteredUncheckedGroups = report.uncheckedSummary
    .map((g) => {
      if (!searchQuery.trim()) return g;
      const q = searchQuery.toLowerCase();
      const matching = g.files.filter((f) => f.toLowerCase().includes(q));
      return { ...g, files: matching, count: matching.length };
    })
    .filter((g) => g.count > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#0E1018] border border-[#252B3E] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#121522] border-b border-[#21263A] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              <FolderTree className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-white tracking-wide truncate">
                  Folder Ingestion & File Audit
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono font-medium shrink-0">
                  {report.rawBrowserTotal.toLocaleString()} Scanned
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate">
                Full transparency log of scanned, filtered, and conversion-included files
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Configurable File Cap Selector */}
            {onUpdateFileCap && (
              <div className="flex items-center gap-1.5 bg-[#161A28] border border-[#262C42] rounded-md px-2 py-1">
                <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                <span className="text-[10px] text-zinc-400 uppercase font-mono tracking-wider">Cap:</span>
                <select
                  value={fileCap}
                  onChange={(e) => onUpdateFileCap(Number(e.target.value))}
                  className="bg-transparent text-white font-mono text-[11px] outline-none cursor-pointer"
                  title="Configure maximum file processing cap"
                >
                  {FILE_CAP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#121522] text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              onClick={handleCopyReport}
              className="px-2.5 py-1 text-xs rounded bg-[#171B2B] hover:bg-[#20253B] border border-[#282F48] text-zinc-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Copy markdown audit report to clipboard"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copied" : "Copy Log"}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-[#1E2235] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Overview Three-Card Flow Metrics */}
        <div className="p-4 bg-[#090B10] border-b border-[#1E2235] shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Card 1: Raw Scanned */}
            <div className="p-3 rounded-lg bg-[#111420] border border-[#202538] flex flex-col justify-between">
              <div className="flex items-center justify-between text-zinc-400 text-xs">
                <span>1. Raw Folder Scan</span>
                <span className="text-[10px] font-mono text-zinc-500 uppercase">Disk / Browser</span>
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono text-white">
                  {report.rawBrowserTotal.toLocaleString()}
                </span>
                <span className="text-[11px] text-zinc-400">files detected</span>
              </div>
              <p className="text-[10px] text-zinc-500 mt-1">
                Every file detected in the selected directory
              </p>
            </div>

            {/* Card 2: Loaded in Source Tree */}
            <div className="p-3 rounded-lg bg-[#111420] border border-[#202538] flex flex-col justify-between">
              <div className="flex items-center justify-between text-zinc-400 text-xs">
                <span>2. Source Tree Loaded</span>
                {report.droppedFiles.length > 0 ? (
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-950/80 text-amber-400 border border-amber-800/60">
                    -{report.droppedFiles.length.toLocaleString()} dropped
                  </span>
                ) : (
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                    100% loaded
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono text-cyan-300">
                  {report.loadedInTreeTotal.toLocaleString()}
                </span>
                <span className="text-[11px] text-zinc-400">text & code files</span>
              </div>
              <p className="text-[10px] text-zinc-500 mt-1">
                Parsed and available in the file explorer
              </p>
            </div>

            {/* Card 3: Included in Conversion */}
            <div className="p-3 rounded-lg bg-[#111420] border border-[#202538] flex flex-col justify-between">
              <div className="flex items-center justify-between text-zinc-400 text-xs">
                <span>3. Included for Conversion</span>
                {report.uncheckedFiles.length > 0 ? (
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/60">
                    {report.uncheckedFiles.length.toLocaleString()} unchecked
                  </span>
                ) : (
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                    all checked
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono text-emerald-400">
                  {report.initiallyCheckedTotal.toLocaleString()}
                </span>
                <span className="text-[11px] text-zinc-400">active scope</span>
              </div>
              <p className="text-[10px] text-zinc-500 mt-1">
                Targeted for code translation pipeline
              </p>
            </div>
          </div>

          {/* Hard File Cap Alert (if cap was hit) */}
          {report.hitFileCap && (
            <div className="mt-3 p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/60 flex items-start gap-2.5 text-xs text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-semibold text-white">File Cap Reached: </span>
                Your folder contains more than the current limit of{" "}
                <span className="font-mono text-rose-300 font-semibold">{report.fileCap.toLocaleString()} files</span>.{" "}
                {report.fileCapExceededCount.toLocaleString()} files were skipped. You can change the cap to{" "}
                <span className="font-semibold">Unlimited</span> or a higher limit in the cap dropdown above.
              </div>
            </div>
          )}
        </div>

        {/* Tab & Search Filter Bar */}
        <div className="px-5 py-2.5 bg-[#0E1018] border-b border-[#1E2235] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab("dropped")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === "dropped"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm"
                  : "text-zinc-400 hover:text-white hover:bg-[#161A28]"
              }`}
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Dropped During Scan ({report.droppedFiles.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("unchecked")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === "unchecked"
                  ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-sm"
                  : "text-zinc-400 hover:text-white hover:bg-[#161A28]"
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Unchecked by Default ({report.uncheckedFiles.length})</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search file path..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#141724] border border-[#23283B] rounded-md pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-500 transition-colors"
            />
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {activeTab === "dropped" && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-[#121522] border border-[#21263A] text-zinc-300 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <span className="font-semibold text-white">Why are files dropped? </span>
                  Files are only excluded if they are dependencies (e.g. <code className="text-amber-300 font-mono">node_modules</code>), version control data (<code className="text-amber-300 font-mono">.git</code>), system caches, binary media (images, audio, PDF), or unreadable binaries. Every dropped file is recorded below so you can verify no source code was missed.
                </div>
              </div>

              {filteredDroppedGroups.length === 0 ? (
                <div className="p-8 text-center text-zinc-500 border border-dashed border-[#202538] rounded-xl">
                  {searchQuery ? "No dropped files match your search query." : "Zero files were dropped during scanning! All scanned files entered the Source Tree."}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDroppedGroups.map((group) => {
                    const isExpanded = expandedDropGroups.has(group.reason);
                    return (
                      <div
                        key={group.reason}
                        className="rounded-lg bg-[#111420] border border-[#21263A] overflow-hidden transition-all"
                      >
                        <button
                          type="button"
                          onClick={() => toggleDropGroup(group.reason)}
                          className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-[#161A28] cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                            )}
                            <span className="font-semibold text-zinc-200 truncate">
                              {group.label}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-[#181D2E] text-amber-300 border border-amber-900/60 shrink-0">
                              {group.count.toLocaleString()} files
                            </span>
                          </div>
                          <span className="text-[11px] text-zinc-500 font-mono">
                            {isExpanded ? "Collapse" : "Expand"}
                          </span>
                        </button>

                        {isExpanded && (
                          <div className="border-t border-[#1C2030] bg-[#0A0C14] p-3 max-h-60 overflow-y-auto font-mono text-[11px] space-y-1">
                            {group.files.map((filePath, fIdx) => (
                              <div
                                key={fIdx}
                                className="px-2 py-1 rounded hover:bg-[#141724] text-zinc-400 hover:text-zinc-200 flex items-center justify-between truncate"
                              >
                                <span className="truncate">{filePath}</span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-zinc-900 text-zinc-500 border border-zinc-800 shrink-0 ml-2">
                                  skipped
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === "unchecked" && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-[#121522] border border-[#21263A] text-zinc-300 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <span className="font-semibold text-white">Why are these unchecked by default? </span>
                  These files <span className="text-white font-medium">are in your Source Tree</span>, but unchecked by default (such as IDE/Eclipse metadata, auto-generated source maps, or unrecognized files) so that the translation AI focuses on real source code. You can include any group or file below with one click.
                </div>
              </div>

              {filteredUncheckedGroups.length === 0 ? (
                <div className="p-8 text-center text-zinc-500 border border-dashed border-[#202538] rounded-xl">
                  {searchQuery ? "No unchecked files match your search query." : "All files in the Source Tree are currently checked for conversion!"}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredUncheckedGroups.map((group) => {
                    const isExpanded = expandedUncheckedGroups.has(group.category);
                    return (
                      <div
                        key={group.category}
                        className="rounded-lg bg-[#111420] border border-[#21263A] overflow-hidden transition-all"
                      >
                        <div className="px-4 py-2.5 flex items-center justify-between bg-[#131624] border-b border-[#1E2335]">
                          <button
                            type="button"
                            onClick={() => toggleUncheckGroup(group.category)}
                            className="flex items-center gap-2 min-w-0 cursor-pointer text-left"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                            )}
                            <span className="font-semibold text-zinc-200 truncate">
                              {group.label}
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${group.badgeClass} shrink-0`}>
                              {group.count.toLocaleString()} files
                            </span>
                          </button>

                          {onIncludeGroup && (
                            <button
                              type="button"
                              onClick={() => onIncludeGroup(group.files)}
                              className="px-2.5 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 text-[11px] font-medium transition-colors cursor-pointer shrink-0 ml-3"
                              title="Include all files in this category in conversion"
                            >
                              Include All in Group
                            </button>
                          )}
                        </div>

                        {isExpanded && (
                          <div className="bg-[#0A0C14] p-3 max-h-60 overflow-y-auto font-mono text-[11px] space-y-1">
                            {group.files.map((filePath, fIdx) => {
                              const isChecked = checkedPaths ? checkedPaths.has(filePath) : false;
                              return (
                                <div
                                  key={fIdx}
                                  className="px-2 py-1 rounded hover:bg-[#141724] text-zinc-400 hover:text-zinc-200 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 truncate">
                                    {onToggleIncludePath && (
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={(e) => onToggleIncludePath(filePath, e.target.checked)}
                                        className="w-3.5 h-3.5 rounded border-[#383E54] bg-[#141724] text-blue-500 cursor-pointer accent-blue-500 shrink-0"
                                      />
                                    )}
                                    <span className="truncate">{filePath}</span>
                                  </div>
                                  <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono shrink-0 ${group.badgeClass}`}>
                                    {isChecked ? "included" : "unchecked"}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#121522] border-t border-[#21263A] flex items-center justify-between shrink-0">
          <div className="text-[11px] text-zinc-500 font-mono truncate">
            Reconciled: {report.rawBrowserTotal.toLocaleString()} raw = {report.loadedInTreeTotal.toLocaleString()} tree + {report.droppedFiles.length.toLocaleString()} dropped
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold text-xs shadow-md transition-all cursor-pointer active:scale-95"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
