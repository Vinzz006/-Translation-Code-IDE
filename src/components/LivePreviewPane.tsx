import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Globe,
  RefreshCw,
  ExternalLink,
  Monitor,
  Tablet,
  Smartphone,
  Play,
  AlertTriangle,
  X,
  Loader2,
  Server,
  RotateCcw,
} from "lucide-react";
import { ProjectFile } from "../types";
import { buildPreviewDocument } from "../lib/previewBuilder";
import type { MockSeedData, PreviewMockApiMap } from "../lib/mockSeedExtractor";

interface PreviewRuntimeError {
  message: string;
  source?: string;
  line?: number | null;
  column?: number | null;
  stack?: string;
}

interface LivePreviewPaneProps {
  previewUrl: string | null;
  previewHtml?: string | null;
  startCmd: string;
  targetLang: string;
  targetFrontend?: string;
  targetBackend?: string;
  terminalOutput?: string;
  onRun?: () => void;
  isTranslating?: boolean;
  translatedFiles: ProjectFile[];
  sourceFiles?: ProjectFile[];
  mockSeedData?: MockSeedData;
  previewMockApi?: PreviewMockApiMap;
  previewKey: number;
  viewportMode: "full" | "tablet" | "mobile";
  onSetViewportMode: (mode: "full" | "tablet" | "mobile") => void;
  onRefresh: () => void;
}

const LEGACY_PLACEHOLDER_CMD = "python -m http.server 3000 --bind 0.0.0.0";

export function LivePreviewPane({
  previewUrl,
  previewHtml,
  startCmd,
  targetLang,
  targetFrontend = "React 18 + Tailwind CSS (Vite)",
  targetBackend = "Python (FastAPI + Pydantic)",
  terminalOutput,
  onRun,
  isTranslating,
  translatedFiles,
  sourceFiles,
  mockSeedData,
  previewMockApi,
  previewKey,
  viewportMode,
  onSetViewportMode,
  onRefresh,
}: LivePreviewPaneProps) {
  const [runtimeError, setRuntimeError] = useState<PreviewRuntimeError | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const computedPreview = useMemo(() => {
    return buildPreviewDocument({
      files: translatedFiles || [],
      sourceFiles: sourceFiles || [],
      mockSeedData,
      previewMockApi,
      targetLang,
      targetFrontend,
      targetBackend,
      terminalOutput,
      startCmd: startCmd && startCmd !== LEGACY_PLACEHOLDER_CMD ? startCmd : "",
    });
  }, [translatedFiles, sourceFiles, mockSeedData, previewMockApi, targetLang, targetFrontend, targetBackend, terminalOutput, startCmd]);

  const effectiveHtml = useMemo(() => {
    if (typeof previewHtml === "string" && previewHtml.trim().length > 0) {
      return previewHtml;
    }
    if (computedPreview.mode !== "empty" && computedPreview.html.trim().length > 0) {
      return computedPreview.html;
    }
    return "";
  }, [previewHtml, computedPreview]);

  const isBackendMode = computedPreview.mode === "backend";
  const hasPreviewContent = effectiveHtml.length > 0;
  const cleanStartCmd =
    startCmd && startCmd.trim() && startCmd.trim() !== LEGACY_PLACEHOLDER_CMD
      ? startCmd.trim()
      : "";

  // Reset runtime error whenever preview content changes or refreshes
  useEffect(() => {
    setRuntimeError(null);
  }, [previewKey, effectiveHtml]);

  // Listen for runtime error postMessages from the preview iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "PREVIEW_RUNTIME_ERROR") {
        setRuntimeError({
          message: String(data.message || "Unknown runtime error in generated preview"),
          source: data.source ? String(data.source) : undefined,
          line: typeof data.line === "number" ? data.line : null,
          column: typeof data.column === "number" ? data.column : null,
          stack: data.stack ? String(data.stack) : undefined,
        });
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Create and manage a Blob URL of the rendered HTML for "Open in New Tab"
  useEffect(() => {
    if (!effectiveHtml) {
      setBlobUrl(null);
      return;
    }
    const blob = new Blob([effectiveHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [effectiveHtml]);

  const handleRefreshClick = () => {
    setRuntimeError(null);
    onRefresh();
  };

  const handleResetMockData = () => {
    try {
      window.localStorage.removeItem("__preview_mock_api_store_v1__");
      window.localStorage.removeItem("__preview_mock_api_store_v2__");
      window.localStorage.removeItem("__preview_mock_api_store_v3__");
      window.localStorage.removeItem("__preview_mock_api_store_v4__");
    } catch {
      // Ignore storage access errors in restricted contexts
    }
    try {
      iframeRef.current?.contentWindow?.postMessage({ type: "PREVIEW_RESET_MOCK_DATA" }, "*");
    } catch {
      // Ignore postMessage failures if frame is detached
    }
    setRuntimeError(null);
    onRefresh();
  };

  const addressLabel = hasPreviewContent
    ? computedPreview.entryFile
      ? `sandbox://${computedPreview.entryFile}`
      : isBackendMode
      ? "sandbox://api-tester"
      : previewUrl || "sandbox://live-preview"
    : "sandbox://awaiting-build";

  const openInTabHref = blobUrl || previewUrl || undefined;

  return (
    <div className="preview-container w-full h-full min-h-0 flex flex-col bg-[#0A0A0A]">
      {/* Top bar */}
      <div className="h-8 bg-[#141414] border-b border-[#262626] flex items-center justify-between px-3 gap-2 shrink-0 select-none">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`flex items-center gap-1.5 text-[11px] font-mono font-medium shrink-0 ${
              isBackendMode ? "text-amber-400" : "text-emerald-400"
            }`}
          >
            {isBackendMode ? (
              <Server className="w-3 h-3 shrink-0" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            )}
            <span>{isBackendMode ? "API TESTER" : "LIVE PREVIEW"}</span>
          </div>

          {hasPreviewContent && !isBackendMode && (
            <div className="flex items-center gap-1.5 shrink-0">
              <div
                title="Simulated Spring Boot /api/* endpoints are active inside this preview. The downloaded ZIP keeps the real backend controllers."
                className="flex items-center gap-1.5 bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 px-2 py-0.5 rounded text-[10px] font-mono shrink-0"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                <span>Mock API Active (In-Browser Sandbox)</span>
              </div>
              <button
                type="button"
                onClick={handleResetMockData}
                title="Clear cached mock API data, re-seed safe defaults, and reload preview"
                className="flex items-center gap-1 bg-[#1A1A1A] hover:bg-[#262626] border border-[#2E2E2E] text-zinc-300 hover:text-white px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Reset Mock Data &amp; Retry</span>
              </button>
            </div>
          )}

          {cleanStartCmd && (
            <div
              title={cleanStartCmd}
              className="hidden sm:flex items-center gap-1 bg-[#1A1A1A] border border-[#262626] text-[#888888] px-2 py-0.5 rounded text-[10px] font-mono truncate max-w-xs"
            >
              <span className="text-[#555555]">CMD:</span>
              <span className="truncate">{cleanStartCmd}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[#0D0D0D] border border-[#262626] rounded px-2 py-0.5 text-[11px] font-mono text-[#CCCCCC] gap-1.5 max-w-sm truncate">
            <Globe className="w-3 h-3 text-blue-400 shrink-0" />
            <span className="truncate">{addressLabel}</span>
          </div>

          {/* Viewport Modes */}
          <div className="hidden md:flex items-center bg-[#1A1A1A] rounded p-0.5 border border-[#262626]">
            <button
              onClick={() => onSetViewportMode("full")}
              title="Full Width"
              className={`p-1 rounded text-xs cursor-pointer ${
                viewportMode === "full" ? "bg-[#2A2A2A] text-white" : "text-[#777777] hover:text-white"
              }`}
            >
              <Monitor className="w-3 h-3" />
            </button>
            <button
              onClick={() => onSetViewportMode("tablet")}
              title="Tablet (768px)"
              className={`p-1 rounded text-xs cursor-pointer ${
                viewportMode === "tablet" ? "bg-[#2A2A2A] text-white" : "text-[#777777] hover:text-white"
              }`}
            >
              <Tablet className="w-3 h-3" />
            </button>
            <button
              onClick={() => onSetViewportMode("mobile")}
              title="Mobile (375px)"
              className={`p-1 rounded text-xs cursor-pointer ${
                viewportMode === "mobile" ? "bg-[#2A2A2A] text-white" : "text-[#777777] hover:text-white"
              }`}
            >
              <Smartphone className="w-3 h-3" />
            </button>
          </div>

          {/* Refresh Button */}
          <button
            onClick={handleRefreshClick}
            title="Reload Preview Frame"
            className="p-1 rounded hover:bg-[#222222] text-[#888888] hover:text-white transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          {/* Open in New Tab via Blob URL */}
          {openInTabHref ? (
            <a
              href={openInTabHref}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Rendered Preview in New Tab"
              className="p-1 rounded hover:bg-[#222222] text-[#888888] hover:text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span
              title="No rendered preview yet"
              className="p-1 rounded text-[#444444] cursor-not-allowed"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      </div>

      {/* Runtime Error Banner */}
      {runtimeError && !isTranslating && (
        <div className="bg-rose-950/90 border-b border-rose-500/40 px-3 py-2 flex items-start justify-between gap-3 shrink-0 text-xs">
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-semibold text-rose-200 flex items-center gap-2 flex-wrap">
                <span>Runtime Error in Preview</span>
                {runtimeError.line ? (
                  <span className="font-mono text-[10px] text-rose-300/80">
                    Line {runtimeError.line}
                    {runtimeError.column ? `:${runtimeError.column}` : ""}
                  </span>
                ) : null}
              </div>
              <pre className="text-[11px] font-mono text-rose-100/90 whitespace-pre-wrap break-words mt-0.5 max-h-24 overflow-auto">
                {runtimeError.message}
                {runtimeError.source ? `\nSource: ${runtimeError.source}` : ""}
              </pre>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleRefreshClick}
              className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-semibold cursor-pointer"
            >
              Reload
            </button>
            <button
              onClick={() => setRuntimeError(null)}
              title="Dismiss Error"
              className="p-1 rounded hover:bg-rose-900/60 text-rose-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Frame Container */}
      <div
        className={`flex-1 min-h-0 w-full bg-[#07090E] overflow-auto relative flex ${
          !hasPreviewContent ? "items-center justify-center p-4" : viewportMode === "full" ? "items-stretch justify-stretch p-0" : "items-stretch justify-center p-3"
        }`}
      >
        {/* Loading Overlay while Translating */}
        {isTranslating && (
          <div className="absolute inset-0 z-20 bg-[#07090E]/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-center px-6">
            <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            <div>
              <p className="text-sm font-semibold text-white">Translating &amp; building preview...</p>
              <p className="text-xs text-zinc-400 mt-1">
                Assembling converted files for live rendering in the sandbox.
              </p>
            </div>
          </div>
        )}

        {!hasPreviewContent ? (
          <div className="w-full max-w-lg p-6 bg-[#0E111A] border border-[#1E2538] rounded-2xl shadow-2xl flex flex-col items-center text-center animate-fadeIn">
            <div className="w-14 h-14 rounded-2xl bg-[#141A28] border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-4 shadow-[0_0_20px_rgba(6,182,212,0.2)]">
              <Globe className="w-7 h-7" />
            </div>

            <h3 className="text-base font-bold text-white mb-1.5">
              Live Application Preview
            </h3>

            <p className="text-xs text-zinc-400 max-w-sm mb-5 leading-relaxed">
              Confirm your target frameworks above, then click{" "}
              <span className="text-cyan-400 font-semibold">Transition &amp; Run</span>{" "}
              to render your converted frontend UI or backend API tester right here.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 mb-6 text-xs font-mono">
              <span className="px-3 py-1.5 rounded-lg bg-[#141724] border border-indigo-500/40 text-indigo-300 font-medium shadow-sm flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
                Frontend: {targetFrontend}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 font-medium shadow-sm flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                Backend: {targetBackend}
              </span>
            </div>

            {onRun && (
              <button
                id="preview-empty-run-btn"
                onClick={onRun}
                disabled={isTranslating}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-500 hover:from-blue-500 hover:to-teal-400 text-white font-semibold text-xs transition-all shadow-[0_0_16px_rgba(6,182,212,0.35)] active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {isTranslating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Translating &amp; Building...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Transition &amp; Run</span>
                  </>
                )}
              </button>
            )}
          </div>
        ) : (
          <div
            className={`min-h-[280px] h-full bg-white shadow-2xl transition-all duration-300 flex flex-col ${
              viewportMode === "mobile"
                ? "w-[375px] shrink-0 border-4 border-[#222222] rounded"
                : viewportMode === "tablet"
                ? "w-[768px] shrink-0 border-2 border-[#222222] rounded"
                : "w-full flex-1"
            }`}
          >
            <iframe
              ref={iframeRef}
              key={previewKey}
              srcDoc={effectiveHtml}
              className="w-full h-full min-h-[280px] border-0 bg-white flex-1"
              title="Live Application Preview"
              sandbox="allow-scripts allow-same-origin allow-forms"
            />
          </div>
        )}
      </div>
    </div>
  );
}
